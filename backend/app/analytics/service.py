import re
from datetime import UTC, datetime
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.agent import Agent
from app.models.transaction import Transaction
from app.schemas.analytics import (
    AgentSpendingRead,
    AnalyticsQueryRead,
    AnalyticsSummaryRead,
    AnalyticsTransactionRead,
)

AMOUNT_QUERY = re.compile(r"\b(?:above|over|greater than)\s+\$?(\d+(?:\.\d{1,6})?)\b")


def _money(value: Decimal) -> str:
    # Format database-derived currency values consistently without converting through float.
    return f"{value.quantize(Decimal('0.01')):,.2f}"


def _month_start(now: datetime) -> datetime:
    # Anchor monthly analytics to the current UTC calendar month, not a rolling 30-day window.
    return datetime(now.year, now.month, 1, tzinfo=UTC)


async def get_spending_summary(
    session: AsyncSession,
    owner_id: str,
    now: datetime | None = None,
) -> AnalyticsSummaryRead:
    # Aggregate only confirmed transfers as spending while retaining failed transaction counts separately.
    current_time = now or datetime.now(UTC)
    month_start = _month_start(current_time)
    total_spent = await session.scalar(
        select(func.coalesce(func.sum(Transaction.amount_usdc), Decimal("0"))).where(
            Transaction.user_id == owner_id,
            Transaction.status == "confirmed",
            Transaction.confirmed_at.is_not(None),
        )
    )
    month_spent = await session.scalar(
        select(func.coalesce(func.sum(Transaction.amount_usdc), Decimal("0"))).where(
            Transaction.user_id == owner_id,
            Transaction.status == "confirmed",
            Transaction.confirmed_at.is_not(None),
            Transaction.confirmed_at >= month_start,
        )
    )
    counts = await session.execute(
        select(
            func.count(Transaction.id).filter(Transaction.status == "confirmed"),
            func.count(Transaction.id).filter(Transaction.status == "failed"),
        ).where(Transaction.user_id == owner_id)
    )
    confirmed_count, failed_count = counts.one()
    agent_rows = await session.execute(
        select(
            Agent.id,
            Agent.name,
            func.coalesce(func.sum(Transaction.amount_usdc), Decimal("0")),
        )
        .outerjoin(
            Transaction,
            and_(
                Transaction.agent_id == Agent.id,
                Transaction.user_id == owner_id,
                Transaction.status == "confirmed",
                Transaction.confirmed_at.is_not(None),
            ),
        )
        .where(Agent.user_id == owner_id)
        .group_by(Agent.id, Agent.name)
        .order_by(func.coalesce(func.sum(Transaction.amount_usdc), Decimal("0")).desc())
    )
    return AnalyticsSummaryRead(
        total_spent_usdc=Decimal(str(total_spent or 0)),
        month_spent_usdc=Decimal(str(month_spent or 0)),
        confirmed_transactions=int(confirmed_count or 0),
        failed_transactions=int(failed_count or 0),
        agent_spending=[
            AgentSpendingRead(
                agent_id=agent_id,
                agent_name=agent_name,
                total_spent_usdc=Decimal(str(amount or 0)),
            )
            for agent_id, agent_name, amount in agent_rows.all()
        ],
    )


async def _transaction_results(
    session: AsyncSession,
    owner_id: str,
    *,
    status_filter: str | None = None,
    amount_above: Decimal | None = None,
) -> list[AnalyticsTransactionRead]:
    # Apply every filter alongside the authenticated owner constraint before returning transaction details.
    statement = (
        select(Transaction, Agent.name)
        .join(Agent, Agent.id == Transaction.agent_id)
        .where(Transaction.user_id == owner_id, Agent.user_id == owner_id)
    )
    if status_filter is not None:
        statement = statement.where(Transaction.status == status_filter)
    if amount_above is not None:
        statement = statement.where(Transaction.amount_usdc > amount_above)
    result = await session.execute(statement.order_by(Transaction.created_at.desc()).limit(25))
    return [
        AnalyticsTransactionRead(
            id=transaction.id,
            agent_name=agent_name,
            recipient_address=transaction.recipient_address,
            amount_usdc=transaction.amount_usdc,
            asset=transaction.asset,
            status=transaction.status,
            tx_hash=transaction.tx_hash,
            created_at=transaction.created_at,
            confirmed_at=transaction.confirmed_at,
        )
        for transaction, agent_name in result.all()
    ]


async def answer_transaction_question(
    session: AsyncSession,
    owner_id: str,
    query: str,
) -> AnalyticsQueryRead:
    # Convert supported natural-language questions into fixed, owner-scoped database operations.
    normalized_query = query.casefold().strip()
    amount_match = AMOUNT_QUERY.search(normalized_query)

    if "budget" in normalized_query and ("left" in normalized_query or "remaining" in normalized_query):
        agents = await session.scalars(
            select(Agent).where(
                Agent.user_id == owner_id,
                Agent.deleted_at.is_(None),
            )
        )
        matches = [
            agent
            for agent in agents.all()
            if agent.name.casefold() in normalized_query
        ]
        if not matches:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Include the name of one of your agents to check its remaining budget.",
            )
        agent = matches[0]
        spent = await session.scalar(
            select(func.coalesce(func.sum(Transaction.amount_usdc), Decimal("0"))).where(
                Transaction.user_id == owner_id,
                Transaction.agent_id == agent.id,
                Transaction.status == "confirmed",
                Transaction.confirmed_at.is_not(None),
            )
        )
        remaining = max(Decimal("0"), agent.budget_usdc - Decimal(str(spent or 0)))
        return AnalyticsQueryRead(
            answer=f"{agent.name} has {_money(remaining)} USDC remaining in its configured budget.",
            metric_usdc=remaining,
        )

    if "most" in normalized_query and ("agent" in normalized_query or "spent" in normalized_query):
        summary = await get_spending_summary(session, owner_id)
        if not summary.agent_spending or summary.agent_spending[0].total_spent_usdc == 0:
            return AnalyticsQueryRead(answer="No confirmed agent spending is recorded yet.", metric_usdc=Decimal("0"))
        top_agent = summary.agent_spending[0]
        return AnalyticsQueryRead(
            answer=(
                f"{top_agent.agent_name} has spent the most: "
                f"{_money(top_agent.total_spent_usdc)} USDC confirmed."
            ),
            metric_usdc=top_agent.total_spent_usdc,
        )

    if "failed" in normalized_query and "transaction" in normalized_query:
        transactions = await _transaction_results(session, owner_id, status_filter="failed")
        return AnalyticsQueryRead(
            answer=f"Found {len(transactions)} failed transaction(s) in the latest 25 matching records.",
            transactions=transactions,
        )

    if amount_match is not None and ("payment" in normalized_query or "transaction" in normalized_query):
        threshold = Decimal(amount_match.group(1))
        transactions = await _transaction_results(
            session,
            owner_id,
            amount_above=threshold,
        )
        return AnalyticsQueryRead(
            answer=(
                f"Found {len(transactions)} transaction(s) above {_money(threshold)} USDC "
                "in the latest 25 matching records."
            ),
            transactions=transactions,
        )

    if "spent" in normalized_query or "spending" in normalized_query:
        if "month" in normalized_query:
            now = datetime.now(UTC)
            month_start = _month_start(now)
            amount = await session.scalar(
                select(func.coalesce(func.sum(Transaction.amount_usdc), Decimal("0"))).where(
                    Transaction.user_id == owner_id,
                    Transaction.status == "confirmed",
                    Transaction.confirmed_at >= month_start,
                )
            )
            total = Decimal(str(amount or 0))
            return AnalyticsQueryRead(
                answer=f"All agents have spent {_money(total)} USDC so far this month, based on confirmed transactions.",
                metric_usdc=total,
            )
        summary = await get_spending_summary(session, owner_id)
        return AnalyticsQueryRead(
            answer=f"All agents have spent {_money(summary.total_spent_usdc)} USDC in confirmed transactions.",
            metric_usdc=summary.total_spent_usdc,
        )

    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail=(
            "I can answer spending totals, monthly spending, top-spending agent, remaining agent budget, "
            "failed transactions, or transactions above an amount."
        ),
    )
