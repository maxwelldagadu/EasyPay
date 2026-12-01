from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.analytics.service import answer_transaction_question, get_spending_summary
from app.authentication.dependencies import CurrentSession
from app.database.session import get_db
from app.schemas.analytics import (
    AnalyticsQueryRead,
    AnalyticsQueryRequest,
    AnalyticsSummaryRead,
)

router = APIRouter(prefix="/analytics", tags=["transaction analytics"])
DatabaseSession = Annotated[AsyncSession, Depends(get_db)]


@router.get("/summary", response_model=AnalyticsSummaryRead)
async def read_analytics_summary(
    current_session: CurrentSession,
    database: DatabaseSession,
) -> AnalyticsSummaryRead:
    # Serve chart data exclusively from this authenticated user's confirmed transaction records.
    return await get_spending_summary(database, current_session.user.id)


@router.post("/query", response_model=AnalyticsQueryRead)
async def query_transaction_analytics(
    request: AnalyticsQueryRequest,
    current_session: CurrentSession,
    database: DatabaseSession,
) -> AnalyticsQueryRead:
    # Keep natural-language analytics read-only and resolve its answer from deterministic database queries.
    return await answer_transaction_question(
        database,
        current_session.user.id,
        request.query,
    )
