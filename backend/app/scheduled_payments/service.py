from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.repository import get_owned_agent
from app.approvals.service import (
    _payment_risk_assessment,
    _validate_agent_recipient,
    _validate_agent_spending_limits,
)
from app.core.config import settings
from app.models.agent import Agent
from app.models.payment_approval import PaymentApproval
from app.models.payment_schedule import PaymentSchedule
from app.schemas.scheduled_payments import (
    PaymentScheduleCreate,
    ScheduledApprovalNotification,
)

SCHEDULED_APPROVAL_LIFETIME = timedelta(days=7)
SCHEDULE_PROCESS_BATCH_SIZE = 50
SCHEDULED_NOTIFICATION_LIMIT = 10


def _utc_now() -> datetime:
    return datetime.now(UTC)


async def create_payment_schedule(
    session: AsyncSession,
    owner_id: str,
    request: PaymentScheduleCreate,
) -> PaymentSchedule:
    # Validate ownership and current policy before persisting a future payment instruction.
    agent = await get_owned_agent(session, owner_id, request.agent_id)
    if agent is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")
    _validate_agent_recipient(agent, request.recipient_address)
    if not agent.is_active:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This agent is paused.")
    if request.amount_usdc > agent.max_transaction_usdc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Amount exceeds the configured maximum transaction.",
        )
    if request.next_run_at <= _utc_now():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Scheduled time must be in the future.",
        )

    schedule = PaymentSchedule(
        id=str(uuid4()),
        user_id=owner_id,
        agent_id=agent.id,
        recipient_address=request.recipient_address,
        amount_usdc=request.amount_usdc,
        interval_days=request.interval_days,
        next_run_at=request.next_run_at.astimezone(UTC),
        is_active=True,
    )
    session.add(schedule)
    await session.commit()
    await session.refresh(schedule)
    return schedule


async def list_payment_schedules(
    session: AsyncSession,
    owner_id: str,
) -> list[tuple[PaymentSchedule, str]]:
    # Join through the owned agent so schedules never disclose another user's agent names.
    result = await session.execute(
        select(PaymentSchedule, Agent.name)
        .join(Agent, Agent.id == PaymentSchedule.agent_id)
        .where(
            PaymentSchedule.user_id == owner_id,
            Agent.user_id == owner_id,
        )
        .order_by(PaymentSchedule.next_run_at.asc(), PaymentSchedule.created_at.desc())
    )
    return list(result.all())


async def list_scheduled_approval_notifications(
    session: AsyncSession,
    owner_id: str,
) -> tuple[list[ScheduledApprovalNotification], int]:
    # Surface only this owner's unexpired scheduled approvals, keeping the global notification menu lightweight.
    pending = (
        PaymentApproval.user_id == owner_id,
        PaymentApproval.schedule_id.is_not(None),
        PaymentApproval.status == "pending",
        PaymentApproval.expires_at > _utc_now(),
    )
    total = await session.scalar(
        select(func.count(PaymentApproval.id)).where(*pending)
    )
    result = await session.execute(
        select(
            PaymentApproval.id,
            Agent.name,
            PaymentApproval.amount_usdc,
            PaymentApproval.recipient_address,
            PaymentApproval.created_at,
        )
        .join(Agent, Agent.id == PaymentApproval.agent_id)
        .where(*pending, Agent.user_id == owner_id)
        .order_by(PaymentApproval.created_at.desc())
        .limit(SCHEDULED_NOTIFICATION_LIMIT)
    )
    notifications = [
        ScheduledApprovalNotification(
            approval_id=approval_id,
            agent_name=agent_name,
            amount_usdc=amount_usdc,
            recipient_address=recipient_address,
            created_at=created_at,
        )
        for approval_id, agent_name, amount_usdc, recipient_address, created_at in result.all()
    ]
    return notifications, int(total or 0)


async def cancel_payment_schedule(
    session: AsyncSession,
    owner_id: str,
    schedule_id: str,
) -> None:
    # Soft-cancel the schedule to preserve its history and prevent any future approval generation.
    schedule = await session.scalar(
        select(PaymentSchedule)
        .where(
            PaymentSchedule.id == schedule_id,
            PaymentSchedule.user_id == owner_id,
        )
        .with_for_update()
    )
    if schedule is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Schedule not found")
    schedule.is_active = False
    schedule.last_error = None
    await session.commit()


async def process_due_schedules(session: AsyncSession) -> int:
    # Lock due rows so multiple API workers cannot generate duplicate approvals for one occurrence.
    now = _utc_now()
    result = await session.scalars(
        select(PaymentSchedule)
        .where(
            PaymentSchedule.is_active.is_(True),
            PaymentSchedule.next_run_at <= now,
        )
        .order_by(PaymentSchedule.next_run_at.asc())
        .limit(SCHEDULE_PROCESS_BATCH_SIZE)
        .with_for_update(skip_locked=True)
    )
    due_schedules = list(result.all())
    generated = 0

    for schedule in due_schedules:
        agent = await get_owned_agent(session, schedule.user_id, schedule.agent_id)
        if agent is None:
            schedule.is_active = False
            schedule.last_error = "The assigned agent was deleted."
            continue
        if not agent.is_active:
            schedule.last_error = "The assigned agent is paused; reactivate it to generate this approval."
            continue

        try:
            _validate_agent_recipient(agent, schedule.recipient_address)
            await _validate_agent_spending_limits(
                session,
                agent,
                schedule.user_id,
                schedule.amount_usdc,
            )
        except HTTPException as exc:
            # Keep the due date intact so a user can fix the policy and the worker can retry safely.
            schedule.last_error = str(exc.detail)
            continue

        risk = await _payment_risk_assessment(
            session,
            schedule.user_id,
            agent,
            schedule.recipient_address,
            schedule.amount_usdc,
        )
        if risk.level == "high":
            # Leave high-risk occurrences due so no unusable approval is created and corrected policies can be retried.
            schedule.last_error = (
                "This occurrence is blocked by fraud controls. " + " ".join(risk.flags)
            )
            continue

        approval = PaymentApproval(
            id=str(uuid4()),
            user_id=schedule.user_id,
            agent_id=schedule.agent_id,
            schedule_id=schedule.id,
            original_instruction=(
                f"Scheduled payment: {schedule.amount_usdc} USDC to "
                f"{schedule.recipient_address}"
            ),
            recipient_address=schedule.recipient_address,
            amount_usdc=schedule.amount_usdc,
            asset="USDC",
            network=settings.ethereum_testnet_name,
            status="pending",
            expires_at=now + SCHEDULED_APPROVAL_LIFETIME,
            pin_failed_attempts=0,
            risk_score=risk.score,
            risk_level=risk.level,
            risk_flags=risk.flags,
        )
        session.add(approval)
        schedule.last_generated_at = now
        schedule.last_approval_id = approval.id
        schedule.last_error = None
        if schedule.interval_days is None:
            schedule.is_active = False
        else:
            next_run = schedule.next_run_at.astimezone(UTC)
            interval = timedelta(days=schedule.interval_days)
            while next_run <= now:
                next_run += interval
            schedule.next_run_at = next_run
        generated += 1

    if due_schedules:
        await session.commit()
    return generated
