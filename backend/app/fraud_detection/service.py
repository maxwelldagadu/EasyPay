from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.payment_approval import PaymentApproval
from app.models.transaction import Transaction


@dataclass(frozen=True)
class PaymentRiskAssessment:
    score: int
    level: str
    flags: list[str]


async def assess_payment_risk(
    session: AsyncSession,
    *,
    owner_id: str,
    agent_id: str,
    recipient_address: str,
    amount_usdc: Decimal,
    max_transaction_usdc: Decimal,
    approved_recipients: list[str],
    now: datetime | None = None,
) -> PaymentRiskAssessment:
    # Evaluate an instruction against persisted activity; the AI never supplies or overrides this result.
    checked_at = now or datetime.now(UTC)
    recipient = recipient_address.lower()
    approved = {address.lower() for address in approved_recipients}
    flags: list[str] = []
    score = 0

    if recipient not in approved:
        flags.append("Recipient is not on this agent's approved-recipient list.")
        score += 25

    if amount_usdc >= max_transaction_usdc * Decimal("0.8"):
        flags.append("Amount is close to the agent's per-transaction limit.")
        score += 20

    duplicate_count = await session.scalar(
        select(func.count(PaymentApproval.id)).where(
            PaymentApproval.user_id == owner_id,
            PaymentApproval.agent_id == agent_id,
            func.lower(PaymentApproval.recipient_address) == recipient,
            PaymentApproval.amount_usdc == amount_usdc,
            PaymentApproval.status.in_(("pending", "approved")),
            PaymentApproval.created_at >= checked_at - timedelta(minutes=10),
        )
    )
    if duplicate_count:
        flags.append("A matching payment request was created in the last 10 minutes.")
        score += 55

    recent_count = await session.scalar(
        select(func.count(PaymentApproval.id)).where(
            PaymentApproval.user_id == owner_id,
            PaymentApproval.agent_id == agent_id,
            PaymentApproval.created_at >= checked_at - timedelta(minutes=5),
        )
    )
    if (recent_count or 0) >= 4:
        flags.append("This agent has received an unusually high number of recent requests.")
        score += 25

    recent_average = await session.scalar(
        select(func.avg(Transaction.amount_usdc)).where(
            Transaction.user_id == owner_id,
            Transaction.agent_id == agent_id,
            Transaction.status == "confirmed",
            Transaction.confirmed_at >= checked_at - timedelta(days=90),
        )
    )
    if recent_average:
        average = Decimal(str(recent_average))
        if amount_usdc >= max(average * Decimal("3"), Decimal("10")):
            flags.append("Amount is unusually high compared with this agent's recent payments.")
            score += 30

    bounded_score = min(score, 100)
    level = "high" if bounded_score >= 65 else "medium" if bounded_score >= 25 else "low"
    return PaymentRiskAssessment(score=bounded_score, level=level, flags=flags)
