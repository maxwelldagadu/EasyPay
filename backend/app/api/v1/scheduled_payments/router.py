from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.authentication.dependencies import CurrentSession
from app.database.session import get_db
from app.models.agent import Agent
from app.scheduled_payments.service import (
    cancel_payment_schedule,
    create_payment_schedule,
    list_scheduled_approval_notifications,
    list_payment_schedules,
)
from app.schemas.scheduled_payments import (
    PaymentScheduleCreate,
    PaymentScheduleList,
    PaymentScheduleRead,
    ScheduledApprovalNotificationsRead,
)

router = APIRouter(prefix="/schedules", tags=["scheduled payments"])
DatabaseSession = Annotated[AsyncSession, Depends(get_db)]


def _schedule_read(schedule, agent_name: str) -> PaymentScheduleRead:
    # Keep the response contract explicit because the network label is deployment configuration.
    return PaymentScheduleRead(
        id=schedule.id,
        agent_id=schedule.agent_id,
        agent_name=agent_name,
        recipient_address=schedule.recipient_address,
        amount_usdc=schedule.amount_usdc,
        network=settings.ethereum_testnet_name,
        interval_days=schedule.interval_days,
        next_run_at=schedule.next_run_at,
        last_generated_at=schedule.last_generated_at,
        last_approval_id=schedule.last_approval_id,
        last_error=schedule.last_error,
        is_active=schedule.is_active,
        created_at=schedule.created_at,
        updated_at=schedule.updated_at,
    )


@router.get("", response_model=PaymentScheduleList)
async def read_payment_schedules(
    current_session: CurrentSession,
    database: DatabaseSession,
) -> PaymentScheduleList:
    # Return only schedules belonging to the authenticated user.
    rows = await list_payment_schedules(database, current_session.user.id)
    schedules = [_schedule_read(schedule, agent_name) for schedule, agent_name in rows]
    return PaymentScheduleList(schedules=schedules, total=len(schedules))


@router.get("/notifications", response_model=ScheduledApprovalNotificationsRead)
async def read_scheduled_approval_notifications(
    current_session: CurrentSession,
    database: DatabaseSession,
) -> ScheduledApprovalNotificationsRead:
    # Keep dashboard reminders read-only and scoped to the authenticated user's pending approvals.
    notifications, total = await list_scheduled_approval_notifications(
        database,
        current_session.user.id,
    )
    return ScheduledApprovalNotificationsRead(notifications=notifications, total=total)


@router.post("", response_model=PaymentScheduleRead, status_code=status.HTTP_201_CREATED)
async def create_schedule(
    request: PaymentScheduleCreate,
    current_session: CurrentSession,
    database: DatabaseSession,
) -> PaymentScheduleRead:
    # Persist a schedule only after its owner, agent policy, and time have been validated.
    schedule = await create_payment_schedule(database, current_session.user.id, request)
    agent = await database.get(Agent, schedule.agent_id)
    if agent is None or agent.user_id != current_session.user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")
    return _schedule_read(schedule, agent.name)


@router.delete("/{schedule_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_schedule(
    schedule_id: str,
    current_session: CurrentSession,
    database: DatabaseSession,
) -> Response:
    # Stop future approval generation while retaining the schedule record for its history.
    await cancel_payment_schedule(database, current_session.user.id, schedule_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
