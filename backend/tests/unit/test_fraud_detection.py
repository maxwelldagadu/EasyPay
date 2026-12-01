import asyncio
from datetime import UTC, datetime
from decimal import Decimal

from app.fraud_detection.service import assess_payment_risk


class RiskSession:
    # Return deterministic history aggregates so each independent risk signal can be tested.
    def __init__(self, values):
        self.values = iter(values)

    async def scalar(self, _statement):
        return next(self.values)


def _assess(session, *, amount=Decimal("90"), approved_recipients=None):
    return asyncio.run(
        assess_payment_risk(
            session,
            owner_id="user-1",
            agent_id="agent-1",
            recipient_address="0x" + "a" * 40,
            amount_usdc=amount,
            max_transaction_usdc=Decimal("100"),
            approved_recipients=approved_recipients or [],
            now=datetime(2026, 12, 1, tzinfo=UTC),
        )
    )


def test_unapproved_near_limit_payment_is_flagged_medium_risk():
    # The allowlist and amount heuristics flag unusual requests without inventing transaction history.
    risk = _assess(RiskSession([0, 0, None]))

    assert risk.level == "medium"
    assert risk.score == 45
    assert len(risk.flags) == 2


def test_duplicate_and_high_frequency_requests_are_blocking_risk():
    # Repeated matching attempts combine with recent frequency to reach the deterministic block threshold.
    risk = _assess(RiskSession([1, 4, Decimal("20")]))

    assert risk.level == "high"
    assert risk.score == 100
    assert any("matching payment request" in flag for flag in risk.flags)


def test_known_small_payment_with_no_suspicious_history_is_low_risk():
    # An approved recipient and ordinary amount stay low risk when the database shows no warning signals.
    risk = _assess(
        RiskSession([0, 0, None]),
        amount=Decimal("10"),
        approved_recipients=["0x" + "a" * 40],
    )

    assert risk.level == "low"
    assert risk.score == 0
    assert risk.flags == []


def test_unapproved_recipient_alone_is_visible_as_medium_risk():
    # Unknown recipients remain approvable but must surface a warning in the approval interface.
    risk = _assess(
        RiskSession([0, 0, None]),
        amount=Decimal("10"),
    )

    assert risk.level == "medium"
    assert risk.score == 25
    assert "approved-recipient list" in risk.flags[0]
