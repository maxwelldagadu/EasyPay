"""add scheduled payments and transaction risk assessment

Revision ID: 20261201_007
Revises: 20261122_006
Create Date: 2026-12-01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261201_007"
down_revision: Union[str, None] = "20261122_006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Persist schedules independently so one-time and recurring due dates survive API restarts.
    op.create_table(
        "payment_schedules",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=255), nullable=False),
        sa.Column("agent_id", sa.String(length=36), nullable=False),
        sa.Column("recipient_address", sa.String(length=42), nullable=False),
        sa.Column("amount_usdc", sa.Numeric(precision=20, scale=6), nullable=False),
        sa.Column("interval_days", sa.Integer(), nullable=True),
        sa.Column("next_run_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_generated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_approval_id", sa.String(length=36), nullable=True),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "amount_usdc > 0",
            name=op.f("ck_payment_schedules_schedule_amount_positive"),
        ),
        sa.CheckConstraint(
            "interval_days IS NULL OR (interval_days >= 1 AND interval_days <= 365)",
            name=op.f("ck_payment_schedules_schedule_interval_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["agent_id"],
            ["agents.id"],
            name=op.f("fk_payment_schedules_agent_id_agents"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_payment_schedules")),
    )
    op.create_index(
        "ix_payment_schedules_user_id",
        "payment_schedules",
        ["user_id"],
        unique=False,
    )
    op.create_index(
        "ix_payment_schedules_owner_active",
        "payment_schedules",
        ["user_id", "is_active"],
        unique=False,
    )
    op.create_index(
        "ix_payment_schedules_due",
        "payment_schedules",
        ["is_active", "next_run_at"],
        unique=False,
    )

    # Keep recurring-payment provenance and server-calculated risk data with each approval.
    op.add_column(
        "payment_approvals",
        sa.Column("schedule_id", sa.String(length=36), nullable=True),
    )
    op.add_column(
        "payment_approvals",
        sa.Column("risk_score", sa.Integer(), server_default="0", nullable=False),
    )
    op.add_column(
        "payment_approvals",
        sa.Column("risk_level", sa.String(length=10), server_default="low", nullable=False),
    )
    op.add_column(
        "payment_approvals",
        sa.Column(
            "risk_flags",
            sa.JSON(),
            server_default=sa.text("'[]'"),
            nullable=False,
        ),
    )
    op.create_foreign_key(
        "fk_payment_approvals_schedule_id_payment_schedules",
        "payment_approvals",
        "payment_schedules",
        ["schedule_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_check_constraint(
        op.f("ck_payment_approvals_approval_risk_level_valid"),
        "payment_approvals",
        "risk_level IN ('low', 'medium', 'high')",
    )
    op.create_check_constraint(
        op.f("ck_payment_approvals_approval_risk_score_valid"),
        "payment_approvals",
        "risk_score >= 0 AND risk_score <= 100",
    )


def downgrade() -> None:
    # Remove added approval metadata before dropping the referenced schedule table.
    op.drop_constraint(
        "ck_payment_approvals_approval_risk_score_valid",
        "payment_approvals",
        type_="check",
    )
    op.drop_constraint(
        "ck_payment_approvals_approval_risk_level_valid",
        "payment_approvals",
        type_="check",
    )
    op.drop_constraint(
        "fk_payment_approvals_schedule_id_payment_schedules",
        "payment_approvals",
        type_="foreignkey",
    )
    op.drop_column("payment_approvals", "risk_flags")
    op.drop_column("payment_approvals", "risk_level")
    op.drop_column("payment_approvals", "risk_score")
    op.drop_column("payment_approvals", "schedule_id")
    op.drop_index("ix_payment_schedules_due", table_name="payment_schedules")
    op.drop_index("ix_payment_schedules_owner_active", table_name="payment_schedules")
    op.drop_index("ix_payment_schedules_user_id", table_name="payment_schedules")
    op.drop_table("payment_schedules")
