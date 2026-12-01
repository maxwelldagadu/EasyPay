import asyncio
from datetime import UTC, datetime
from decimal import Decimal

import pytest
from fastapi import HTTPException

from app.analytics.service import _month_start, answer_transaction_question


class AnalyticsSession:
    # Store statement text to verify analytics remains owner-scoped and database-backed.
    def __init__(self, scalar_value=Decimal("12.34")):
        self.scalar_value = scalar_value
        self.statements = []

    async def scalar(self, statement):
        self.statements.append(str(statement.compile(compile_kwargs={"literal_binds": True})))
        return self.scalar_value

    async def execute(self, statement):
        self.statements.append(str(statement.compile(compile_kwargs={"literal_binds": True})))
        return self

    def all(self):
        return []


def test_month_start_uses_utc_calendar_boundary():
    # Monthly analytics begins at midnight UTC on the first calendar day.
    assert _month_start(datetime(2026, 12, 18, 15, tzinfo=UTC)) == datetime(2026, 12, 1, tzinfo=UTC)


def test_month_spending_answer_uses_confirmed_database_total():
    # The result text reflects the aggregate returned by the database rather than AI-generated values.
    session = AnalyticsSession()

    answer = asyncio.run(
        answer_transaction_question(session, "user-1", "How much have all agents spent this month?")
    )

    assert answer.metric_usdc == Decimal("12.34")
    assert "12.34 USDC" in answer.answer
    assert "transactions.user_id = 'user-1'" in session.statements[0]
    assert "transactions.status = 'confirmed'" in session.statements[0]


def test_failed_transaction_search_is_owner_scoped():
    # Transaction details are filtered by status and the authenticated user before returning.
    session = AnalyticsSession()

    answer = asyncio.run(
        answer_transaction_question(session, "user-1", "Show me all failed transactions.")
    )

    assert answer.transactions == []
    assert "transactions.user_id = 'user-1'" in session.statements[0]
    assert "transactions.status = 'failed'" in session.statements[0]


def test_unsupported_analytics_question_is_rejected():
    # Unknown question types fail explicitly instead of returning fabricated analytics.
    with pytest.raises(HTTPException) as error:
        asyncio.run(answer_transaction_question(AnalyticsSession(), "user-1", "Tell me a joke"))

    assert error.value.status_code == 422
