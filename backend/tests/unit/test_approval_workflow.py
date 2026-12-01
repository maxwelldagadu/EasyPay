import asyncio
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.agents.pin_security import hash_pin
from app.approvals.service import approve_payment


class ApprovalSession:
    # Provide an owner-scoped approval row and record workflow persistence operations.
    def __init__(self, approval):
        self.approval = approval
        self.statements = []
        self.commits = 0

    async def scalar(self, statement):
        self.statements.append(str(statement.compile(compile_kwargs={"literal_binds": True})))
        return self.approval

    async def commit(self):
        self.commits += 1

    async def refresh(self, _record):
        pass


def _approval(**overrides):
    values = {
        "id": "approval-1",
        "user_id": "user-1",
        "agent_id": "agent-1",
        "status": "pending",
        "expires_at": datetime.now(UTC) + timedelta(minutes=5),
        "recipient_address": "0x" + "a" * 40,
        "amount_usdc": Decimal("20"),
        "risk_level": "low",
        "pin_failed_attempts": 0,
        "pin_locked_until": None,
        "approved_at": None,
    }
    return SimpleNamespace(**(values | overrides))


def _agent(**overrides):
    values = {
        "id": "agent-1",
        "is_active": True,
        "approved_recipients": ["0x" + "a" * 40],
        "restricted_recipients": [],
        "approval_pin_hash": hash_pin("1234"),
        "pin_failed_attempts": 0,
        "pin_locked_until": None,
    }
    return SimpleNamespace(**(values | overrides))


async def _allow_controls(*_args, **_kwargs):
    # Isolate PIN workflow assertions from separate balance and spending-limit queries.
    return None


def _allow_agent_lookup(monkeypatch, agent):
    async def get_agent(_session, _owner_id, _agent_id, **_kwargs):
        return agent

    monkeypatch.setattr("app.approvals.service.get_owned_agent", get_agent)
    monkeypatch.setattr("app.approvals.service._validate_approval_controls", _allow_controls)


def test_approval_lookup_is_scoped_to_the_authenticated_owner():
    # A request for another user's approval must be indistinguishable from a missing record.
    session = ApprovalSession(None)

    with pytest.raises(HTTPException) as error:
        asyncio.run(approve_payment(session, "user-2", "approval-1", "1234"))

    assert error.value.status_code == 404
    assert "payment_approvals.user_id = 'user-2'" in session.statements[0]
    assert session.commits == 0


def test_wrong_pin_records_failure_without_approving_payment(monkeypatch):
    # Incorrect PINs leave the payment pending and increment the agent's lockout counter.
    approval = _approval()
    agent = _agent()
    session = ApprovalSession(approval)
    _allow_agent_lookup(monkeypatch, agent)

    with pytest.raises(HTTPException) as error:
        asyncio.run(approve_payment(session, "user-1", approval.id, "9999"))

    assert error.value.status_code == 403
    assert approval.status == "pending"
    assert approval.pin_failed_attempts == 1
    assert agent.pin_failed_attempts == 1
    assert session.commits == 1


def test_fifth_wrong_pin_locks_agent_and_blocks_correct_pin(monkeypatch):
    # The lockout is agent-specific and applies even when the subsequent PIN is correct.
    approval = _approval()
    agent = _agent()
    session = ApprovalSession(approval)
    _allow_agent_lookup(monkeypatch, agent)

    for _ in range(5):
        with pytest.raises(HTTPException) as error:
            asyncio.run(approve_payment(session, "user-1", approval.id, "9999"))
        assert error.value.status_code == 403

    assert agent.pin_locked_until is not None
    with pytest.raises(HTTPException) as locked_error:
        asyncio.run(approve_payment(session, "user-1", approval.id, "1234"))

    assert locked_error.value.status_code == 429
    assert approval.status == "pending"


def test_valid_pin_approves_only_pending_request_and_resets_agent_lockout(monkeypatch):
    # A valid PIN approves this specific pending request and clears an expired lockout.
    approval = _approval()
    agent = _agent(
        pin_failed_attempts=3,
        pin_locked_until=datetime.now(UTC) - timedelta(seconds=1),
    )
    session = ApprovalSession(approval)
    _allow_agent_lookup(monkeypatch, agent)

    result = asyncio.run(approve_payment(session, "user-1", approval.id, "1234"))

    assert result is approval
    assert approval.status == "approved"
    assert approval.approved_at is not None
    assert agent.pin_failed_attempts == 0
    assert agent.pin_locked_until is None


def test_expired_request_is_marked_expired_without_checking_pin(monkeypatch):
    # Expiration is enforced before PIN verification and persisted as a terminal state.
    approval = _approval(expires_at=datetime.now(UTC) - timedelta(seconds=1))
    session = ApprovalSession(approval)
    agent = _agent()
    _allow_agent_lookup(monkeypatch, agent)
    monkeypatch.setattr(
        "app.approvals.service.verify_pin",
        lambda *_args: pytest.fail("Expired approvals must not verify a PIN."),
    )

    with pytest.raises(HTTPException) as error:
        asyncio.run(approve_payment(session, "user-1", approval.id, "1234"))

    assert error.value.status_code == 409
    assert approval.status == "expired"
    assert session.commits == 1


def test_payment_controls_are_rechecked_before_accepting_pin(monkeypatch):
    # A PIN cannot bypass a balance or spending-control failure at approval time.
    approval = _approval()
    session = ApprovalSession(approval)
    agent = _agent()
    _allow_agent_lookup(monkeypatch, agent)

    async def reject_controls(*_args, **_kwargs):
        raise HTTPException(status_code=409, detail="Insufficient USDC balance.")

    monkeypatch.setattr("app.approvals.service._validate_approval_controls", reject_controls)
    monkeypatch.setattr(
        "app.approvals.service.verify_pin",
        lambda *_args: pytest.fail("The PIN must not be checked after controls reject the payment."),
    )

    with pytest.raises(HTTPException) as error:
        asyncio.run(approve_payment(session, "user-1", approval.id, "1234"))

    assert error.value.status_code == 409
    assert approval.status == "pending"
    assert agent.pin_failed_attempts == 0
