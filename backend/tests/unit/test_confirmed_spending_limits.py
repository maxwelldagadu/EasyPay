import asyncio
from decimal import Decimal
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.approvals.service import _validate_approval_controls


class SpendingSession:
    # Return controlled totals while retaining generated SQL for status-filter assertions.
    def __init__(self, *, spending: Decimal = Decimal("0"), transaction_count: int = 0):
        self.spending = spending
        self.transaction_count = transaction_count
        self.queries: list[str] = []

    async def get(self, _model, _owner_id):
        return SimpleNamespace(balance_usdc=Decimal("1000"))

    async def scalar(self, statement):
        query = str(statement.compile(compile_kwargs={"literal_binds": True}))
        self.queries.append(query)
        return self.transaction_count if "count(" in query.lower() else self.spending


def _agent(**overrides):
    values = {
        "id": "agent-1",
        "is_active": True,
        "budget_usdc": Decimal("100"),
        "max_transaction_usdc": Decimal("50"),
        "daily_limit_usdc": Decimal("100"),
        "weekly_limit_usdc": Decimal("100"),
        "monthly_limit_usdc": Decimal("100"),
        "max_transaction_count": None,
    }
    return SimpleNamespace(**(values | overrides))


def test_only_confirmed_transactions_are_used_for_spending_limits():
    # Approval and transaction-in-progress rows are excluded from all spent totals.
    session = SpendingSession()

    asyncio.run(
        _validate_approval_controls(
            session,
            _agent(),
            "user-1",
            Decimal("40"),
        )
    )

    assert len(session.queries) == 4
    assert all("transactions.status = 'confirmed'" in query for query in session.queries)
    assert all("transactions.confirmed_at IS NOT NULL" in query for query in session.queries)
    assert all("payment_approvals" not in query for query in session.queries)


def test_transaction_count_limit_counts_confirmed_transactions_only():
    # Enforce the configured count against successful records rather than PIN approvals.
    session = SpendingSession(transaction_count=2)

    with pytest.raises(HTTPException) as error:
        asyncio.run(
            _validate_approval_controls(
                session,
                _agent(max_transaction_count=2),
                "user-1",
                Decimal("40"),
            )
        )

    assert "transaction count limit" in error.value.detail
    count_query = session.queries[-1]
    assert "count(transactions.id)" in count_query.lower()
    assert "transactions.status = 'confirmed'" in count_query
    assert "transactions.confirmed_at IS NOT NULL" in count_query
