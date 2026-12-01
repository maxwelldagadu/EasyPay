from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class AgentSpendingRead(BaseModel):
    agent_id: str
    agent_name: str
    total_spent_usdc: Decimal


class AnalyticsSummaryRead(BaseModel):
    total_spent_usdc: Decimal
    month_spent_usdc: Decimal
    confirmed_transactions: int
    failed_transactions: int
    agent_spending: list[AgentSpendingRead]


class AnalyticsTransactionRead(BaseModel):
    id: str
    agent_name: str
    recipient_address: str
    amount_usdc: Decimal
    asset: str
    status: str
    tx_hash: str | None
    created_at: datetime
    confirmed_at: datetime | None


class AnalyticsQueryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    query: str = Field(min_length=2, max_length=500)


class AnalyticsQueryRead(BaseModel):
    answer: str
    metric_usdc: Decimal | None = None
    transactions: list[AnalyticsTransactionRead] = Field(default_factory=list)
