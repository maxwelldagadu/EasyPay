from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.pin_security import verify_pin
from app.agents.repository import get_owned_agent
from app.blockchain.service import BlockchainService
from app.core.config import settings
from app.fraud_detection.service import PaymentRiskAssessment, assess_payment_risk
from app.models.agent import Agent
from app.models.payment_approval import PaymentApproval
from app.models.testnet_balance import TestnetBalance
from app.models.transaction import Transaction
from app.schemas.approvals import PaymentApprovalCreate

APPROVAL_LIFETIME = timedelta(minutes=15)
PIN_MAX_FAILURES = 5
PIN_LOCK_DURATION = timedelta(minutes=15)


def _utc_now() -> datetime:
    return datetime.now(UTC)


async def get_testnet_balance(session: AsyncSession, owner_id: str) -> TestnetBalance:
    balance = await session.get(TestnetBalance, owner_id)
    if balance is None:
        balance = TestnetBalance(user_id=owner_id, balance_usdc=Decimal("0"))
        session.add(balance)
        await session.commit()
        await session.refresh(balance)
    return balance


async def get_live_testnet_balance(
    session: AsyncSession,
    owner_id: str,
    blockchain: BlockchainService | None = None,
) -> TestnetBalance:
    # Read the saved wallet's actual USDC balance; never trust a user-entered balance as funds.
    balance = await get_testnet_balance(session, owner_id)
    if not balance.wallet_address:
        balance.balance_usdc = Decimal("0")
    else:
        try:
            chain = blockchain or BlockchainService()
            balance.balance_usdc = await chain.get_usdc_balance(balance.wallet_address)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"USDC testnet balance is unavailable: {exc}",
            ) from exc
    await session.commit()
    await session.refresh(balance)
    return balance


async def get_confirmed_spending(
    session: AsyncSession,
    owner_id: str,
    agent_id: str,
    since: datetime | None = None,
) -> Decimal:
    # Treat only successful on-chain records as spent, using confirmation time for period limits.
    statement = select(func.coalesce(func.sum(Transaction.amount_usdc), Decimal("0"))).where(
        Transaction.user_id == owner_id,
        Transaction.agent_id == agent_id,
        Transaction.status == "confirmed",
        Transaction.confirmed_at.is_not(None),
    )
    if since is not None:
        statement = statement.where(Transaction.confirmed_at >= since)
    total = await session.scalar(statement)
    return Decimal(str(total or 0))


async def _confirmed_transaction_count(
    session: AsyncSession,
    owner_id: str,
    agent_id: str,
) -> int:
    # Failed, pending, and merely approved attempts do not consume the successful-transaction cap.
    total = await session.scalar(
        select(func.count(Transaction.id)).where(
            Transaction.user_id == owner_id,
            Transaction.agent_id == agent_id,
            Transaction.status == "confirmed",
            Transaction.confirmed_at.is_not(None),
        )
    )
    return int(total or 0)


async def _validate_approval_controls(
    session: AsyncSession,
    agent: Agent,
    owner_id: str,
    amount: Decimal,
    blockchain: BlockchainService | None = None,
) -> None:
    balance = await get_live_testnet_balance(session, owner_id, blockchain)
    if not balance.wallet_address:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Connect and save your Sepolia wallet on the Wallet page before requesting payments.",
        )
    if amount > balance.balance_usdc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Insufficient USDC balance.",
        )
    await _validate_agent_spending_limits(session, agent, owner_id, amount)


async def _validate_agent_spending_limits(
    session: AsyncSession,
    agent: Agent,
    owner_id: str,
    amount: Decimal,
) -> None:
    # Reuse the same deterministic limit checks for immediate and scheduled payment requests.
    if not agent.is_active:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This agent is paused.")

    now = _utc_now()
    spent_total = await get_confirmed_spending(session, owner_id, agent.id)
    spent_daily = await get_confirmed_spending(session, owner_id, agent.id, now - timedelta(days=1))
    spent_weekly = await get_confirmed_spending(session, owner_id, agent.id, now - timedelta(days=7))
    spent_monthly = await get_confirmed_spending(session, owner_id, agent.id, now - timedelta(days=30))
    limits = (
        ("budget", agent.budget_usdc, spent_total),
        ("maximum transaction", agent.max_transaction_usdc, Decimal("0")),
        ("daily limit", agent.daily_limit_usdc, spent_daily),
        ("weekly limit", agent.weekly_limit_usdc, spent_weekly),
        ("monthly limit", agent.monthly_limit_usdc, spent_monthly),
    )
    for label, limit, spent in limits:
        if label == "maximum transaction":
            if amount > limit:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Amount exceeds the configured {label}.")
        elif spent + amount > limit:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"This agent has reached or would exceed its configured {label}.",
            )
    if agent.max_transaction_count is not None:
        confirmed_count = await _confirmed_transaction_count(session, owner_id, agent.id)
        if confirmed_count >= agent.max_transaction_count:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This agent has reached its configured transaction count limit.",
            )


def _validate_agent_recipient(agent: Agent, recipient: str) -> None:
    # Recheck allowlists at approval and execution so stale requests cannot outlive changed permissions.
    normalized_recipient = recipient.lower()
    approved = {address.lower() for address in agent.approved_recipients}
    restricted = {address.lower() for address in agent.restricted_recipients}
    if normalized_recipient in restricted:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This recipient is restricted.")
    if approved and normalized_recipient not in approved:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This recipient is not approved.")


async def _payment_risk_assessment(
    session: AsyncSession,
    owner_id: str,
    agent: Agent,
    recipient: str,
    amount: Decimal,
) -> PaymentRiskAssessment:
    # Keep fraud rules independent from conversational parsing and bind them to server-side agent policy.
    return await assess_payment_risk(
        session,
        owner_id=owner_id,
        agent_id=agent.id,
        recipient_address=recipient,
        amount_usdc=amount,
        max_transaction_usdc=agent.max_transaction_usdc,
        approved_recipients=agent.approved_recipients,
    )


async def create_payment_approval(
    session: AsyncSession,
    owner_id: str,
    request: PaymentApprovalCreate,
) -> PaymentApproval:
    agent = await get_owned_agent(session, owner_id, request.agent_id)
    if agent is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")

    recipient = request.recipient_address.lower()
    _validate_agent_recipient(agent, recipient)

    await _validate_approval_controls(session, agent, owner_id, request.amount_usdc)
    risk = await _payment_risk_assessment(session, owner_id, agent, recipient, request.amount_usdc)
    if risk.level == "high":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Payment blocked by fraud controls: {' '.join(risk.flags)}",
        )
    now = _utc_now()
    approval = PaymentApproval(
        id=str(uuid4()),
        user_id=owner_id,
        agent_id=agent.id,
        original_instruction=request.original_instruction,
        recipient_address=recipient,
        amount_usdc=request.amount_usdc,
        asset="USDC",
        network=settings.ethereum_testnet_name,
        status="pending",
        expires_at=now + APPROVAL_LIFETIME,
        pin_failed_attempts=0,
        risk_score=risk.score,
        risk_level=risk.level,
        risk_flags=risk.flags,
    )
    session.add(approval)
    await session.commit()
    await session.refresh(approval)
    return approval


async def list_payment_approvals(session: AsyncSession, owner_id: str) -> list[tuple[PaymentApproval, Agent, TestnetBalance]]:
    # Refresh the cached value from Sepolia before exposing available funds in approval cards.
    await get_live_testnet_balance(session, owner_id)
    now = _utc_now()
    pending = (
        await session.scalars(
            select(PaymentApproval).where(
                PaymentApproval.user_id == owner_id,
                PaymentApproval.status == "pending",
            )
        )
    ).all()
    for approval in pending:
        if approval.expires_at <= now:
            approval.status = "expired"
    if pending:
        await session.commit()

    rows = await session.execute(
        select(PaymentApproval, Agent, TestnetBalance)
        .join(Agent, Agent.id == PaymentApproval.agent_id)
        .outerjoin(TestnetBalance, TestnetBalance.user_id == PaymentApproval.user_id)
        .where(PaymentApproval.user_id == owner_id)
        .order_by(PaymentApproval.created_at.desc())
    )
    return [
        (approval, agent, balance or TestnetBalance(user_id=owner_id, balance_usdc=Decimal("0")))
        for approval, agent, balance in rows.all()
    ]


async def approve_payment(
    session: AsyncSession,
    owner_id: str,
    approval_id: str,
    approval_pin: str,
) -> PaymentApproval:
    approval = await session.scalar(
        select(PaymentApproval)
        .where(PaymentApproval.id == approval_id, PaymentApproval.user_id == owner_id)
        .with_for_update()
    )
    if approval is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval request not found")
    if approval.status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This approval is no longer pending")
    if approval.expires_at <= _utc_now():
        approval.status = "expired"
        await session.commit()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This approval has expired")

    agent = await get_owned_agent(session, owner_id, approval.agent_id, for_update=True)
    if agent is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")
    _validate_agent_recipient(agent, approval.recipient_address)
    if approval.risk_level == "high":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This payment was blocked by fraud controls and cannot be approved.",
        )
    await _validate_approval_controls(session, agent, owner_id, approval.amount_usdc)

    now = _utc_now()
    if agent.pin_locked_until is not None:
        lock_expires = agent.pin_locked_until
        if lock_expires.tzinfo is None:
            lock_expires = lock_expires.replace(tzinfo=UTC)
        if lock_expires > now:
            raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="PIN verification is temporarily locked")

    if not verify_pin(approval_pin, agent.approval_pin_hash):
        agent.pin_failed_attempts += 1
        approval.pin_failed_attempts = agent.pin_failed_attempts
        if agent.pin_failed_attempts >= PIN_MAX_FAILURES:
            agent.pin_locked_until = now + PIN_LOCK_DURATION
            approval.pin_locked_until = agent.pin_locked_until
        await session.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Agent approval PIN is incorrect",
        )

    approval.status = "approved"
    approval.approved_at = now
    agent.pin_failed_attempts = 0
    agent.pin_locked_until = None
    await session.commit()
    await session.refresh(approval)
    return approval


async def reject_payment(session: AsyncSession, owner_id: str, approval_id: str) -> PaymentApproval:
    approval = await session.scalar(
        select(PaymentApproval)
        .where(PaymentApproval.id == approval_id, PaymentApproval.user_id == owner_id)
        .with_for_update()
    )
    if approval is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval request not found")
    if approval.status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This approval is no longer pending")
    approval.status = "rejected"
    approval.rejected_at = _utc_now()
    await session.commit()
    await session.refresh(approval)
    return approval
