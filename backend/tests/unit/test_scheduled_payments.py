import asyncio
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from types import SimpleNamespace

from app.models.payment_approval import PaymentApproval
from app.scheduled_payments.service import (
    list_payment_schedules,
    list_scheduled_approval_notifications,
    process_due_schedules,
)


class Rows:
    # Match SQLAlchemy's scalar result shape for the worker's bounded due-schedule query.
    def __init__(self, values):
        self.values = values

    def all(self):
        return self.values


class ScheduleSession:
    # Capture generated approval rows and return controlled agent and history queries.
    def __init__(self, schedule, agent):
        self.schedule = schedule
        self.agent = agent
        self.added = []
        self.commits = 0

    async def scalars(self, _statement):
        return Rows([self.schedule])

    async def scalar(self, statement):
        query = str(statement).lower()
        if "from agents" in query:
            return self.agent
        if "count(" in query:
            return 0
        if "avg(" in query:
            return None
        return Decimal("0")

    def add(self, item):
        self.added.append(item)

    async def commit(self):
        self.commits += 1


class ScheduleListSession:
    # Return an empty owned schedule result while ensuring the listing query builds successfully.
    async def execute(self, _statement):
        return Rows([])


class NotificationSession:
    # Capture generated SQL while returning an owned pending approval summary.
    def __init__(self):
        self.statements = []

    async def scalar(self, statement):
        self.statements.append(str(statement.compile(compile_kwargs={"literal_binds": True})))
        return 2

    async def execute(self, statement):
        self.statements.append(str(statement.compile(compile_kwargs={"literal_binds": True})))
        created_at = datetime.now(UTC)
        return Rows([("approval-1", "Shopping Assistant", Decimal("25"), "0x" + "a" * 40, created_at)])


def _schedule(interval_days):
    return SimpleNamespace(
        id="schedule-1",
        user_id="user-1",
        agent_id="agent-1",
        recipient_address="0x" + "a" * 40,
        amount_usdc=Decimal("20"),
        interval_days=interval_days,
        next_run_at=datetime.now(UTC) - timedelta(days=2),
        last_generated_at=None,
        last_approval_id=None,
        last_error=None,
        is_active=True,
    )


def _agent():
    return SimpleNamespace(
        id="agent-1",
        user_id="user-1",
        is_active=True,
        budget_usdc=Decimal("500"),
        max_transaction_usdc=Decimal("100"),
        daily_limit_usdc=Decimal("100"),
        weekly_limit_usdc=Decimal("250"),
        monthly_limit_usdc=Decimal("500"),
        max_transaction_count=None,
        approved_recipients=["0x" + "a" * 40],
        restricted_recipients=[],
    )


def test_due_recurring_schedule_creates_pending_pin_approval():
    # A worker occurrence only creates a pending approval and advances the next recurring due date.
    schedule = _schedule(30)
    session = ScheduleSession(schedule, _agent())

    generated = asyncio.run(process_due_schedules(session))

    approval = next(item for item in session.added if isinstance(item, PaymentApproval))
    assert generated == 1
    assert approval.status == "pending"
    assert approval.schedule_id == schedule.id
    assert approval.expires_at > datetime.now(UTC)
    assert schedule.is_active is True
    assert schedule.next_run_at > datetime.now(UTC)
    assert session.commits == 1


def test_due_one_time_schedule_deactivates_after_generating_approval():
    # One-time schedules stop after creating their sole PIN-protected approval request.
    schedule = _schedule(None)
    session = ScheduleSession(schedule, _agent())

    generated = asyncio.run(process_due_schedules(session))

    assert generated == 1
    assert schedule.is_active is False
    assert schedule.last_generated_at is not None


def test_listing_schedules_builds_agent_scoped_query():
    # The owner-scoped schedule join must stay importable and return an empty collection for new users.
    schedules = asyncio.run(list_payment_schedules(ScheduleListSession(), "user-1"))

    assert schedules == []


def test_scheduled_approval_notifications_are_owner_scoped():
    # Notification summaries must include only this user's pending scheduled approvals.
    session = NotificationSession()

    notifications, total = asyncio.run(
        list_scheduled_approval_notifications(session, "user-1")
    )

    assert total == 2
    assert len(notifications) == 1
    assert notifications[0].approval_id == "approval-1"
    assert all("payment_approvals.user_id = 'user-1'" in query for query in session.statements)
    assert all("payment_approvals.schedule_id IS NOT NULL" in query for query in session.statements)
    assert all("payment_approvals.status = 'pending'" in query for query in session.statements)


def test_high_risk_schedule_stays_due_without_creating_approval(monkeypatch):
    # Fraud-blocked occurrences remain visibly due rather than becoming impossible-to-approve pending rows.
    async def high_risk(*_args, **_kwargs):
        from app.fraud_detection.service import PaymentRiskAssessment

        return PaymentRiskAssessment(score=75, level="high", flags=["Duplicate payment attempt."])

    monkeypatch.setattr("app.scheduled_payments.service._payment_risk_assessment", high_risk)
    schedule = _schedule(30)
    original_due_time = schedule.next_run_at
    session = ScheduleSession(schedule, _agent())

    generated = asyncio.run(process_due_schedules(session))

    assert generated == 0
    assert not any(isinstance(item, PaymentApproval) for item in session.added)
    assert schedule.is_active is True
    assert schedule.next_run_at == original_due_time
    assert "blocked by fraud controls" in schedule.last_error
