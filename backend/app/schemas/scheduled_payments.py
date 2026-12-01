import re
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class PaymentScheduleCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    agent_id: str = Field(min_length=1, max_length=100)
    recipient_address: str = Field(min_length=42, max_length=42)
    amount_usdc: Decimal = Field(gt=0, max_digits=20, decimal_places=6)
    next_run_at: datetime
    interval_days: int | None = Field(default=None, ge=1, le=365)

    @field_validator("recipient_address")
    @classmethod
    def validate_recipient(cls, value: str) -> str:
        # Normalize the wallet address once so recurring executions compare consistently.
        normalized = value.strip().lower()
        if not re.fullmatch(r"0x[a-fA-F0-9]{40}", normalized):
            raise ValueError("Recipient address must be a valid 20-byte EVM address")
        return normalized

    @field_validator("next_run_at")
    @classmethod
    def require_timezone(cls, value: datetime) -> datetime:
        # Require an explicit timezone to avoid scheduling payments in an ambiguous local time.
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Scheduled time must include a timezone")
        return value


class PaymentScheduleRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    agent_id: str
    agent_name: str
    recipient_address: str
    amount_usdc: Decimal
    network: str
    interval_days: int | None
    next_run_at: datetime
    last_generated_at: datetime | None
    last_approval_id: str | None
    last_error: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class PaymentScheduleList(BaseModel):
    schedules: list[PaymentScheduleRead]
    total: int


class ScheduledApprovalNotification(BaseModel):
    approval_id: str
    agent_name: str
    amount_usdc: Decimal
    recipient_address: str
    created_at: datetime


class ScheduledApprovalNotificationsRead(BaseModel):
    notifications: list[ScheduledApprovalNotification]
    total: int
