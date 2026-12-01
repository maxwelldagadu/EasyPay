import asyncio
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.models.agent import Agent
from app.models.payment_approval import PaymentApproval
from app.models.testnet_balance import TestnetBalance as BalanceModel
from app.models.transaction import Transaction
from app.payments.service import PaymentsService


class PaymentSession:
    # Return controlled persisted rows for execution and receipt-confirmation paths.
    def __init__(self, *, approval=None, agent=None, balance=None, transaction=None):
        self.approval = approval
        self.agent = agent
        self.balance = balance
        self.transaction = transaction
        self.added = []
        self.commits = 0

    async def get(self, model, _key):
        return {
            PaymentApproval: self.approval,
            Agent: self.agent,
            BalanceModel: self.balance,
            Transaction: self.transaction,
        }.get(model)

    def add(self, item):
        self.added.append(item)

    async def commit(self):
        self.commits += 1

    async def refresh(self, _record):
        pass


class TransactionRows:
    # Provide an empty SQLAlchemy result for transaction-history query assertions.
    def all(self):
        return []


class TransactionListSession:
    # Preserve the generated statement so ownership filters can be checked directly.
    def __init__(self):
        self.statement = None

    async def execute(self, statement):
        self.statement = str(statement.compile(compile_kwargs={"literal_binds": True}))
        return TransactionRows()


class FakeBlockchain:
    # Keep unit tests offline and record whether a wallet RPC would have been attempted.
    def __init__(self, receipt=None):
        self.receipt = receipt
        self.receipt_calls = 0

    def is_valid_address(self, address):
        return address.startswith("0x") and len(address) == 42

    def to_checksum_address(self, address):
        return address.lower()

    async def get_transaction_receipt(self, _tx_hash):
        self.receipt_calls += 1
        return self.receipt


def _approval(**overrides):
    values = {
        "id": "approval-1",
        "user_id": "user-1",
        "agent_id": "agent-1",
        "status": "approved",
        "expires_at": datetime.now(UTC) + timedelta(minutes=5),
        "recipient_address": "0x" + "a" * 40,
        "amount_usdc": Decimal("20"),
        "risk_level": "low",
    }
    return SimpleNamespace(**(values | overrides))


def _agent(**overrides):
    values = {
        "id": "agent-1",
        "user_id": "user-1",
        "name": "Test agent",
        "approved_recipients": [],
        "restricted_recipients": [],
    }
    return SimpleNamespace(**(values | overrides))


def _transaction(**overrides):
    now = datetime.now(UTC)
    values = {
        "id": "transaction-1",
        "user_id": "user-1",
        "agent_id": "agent-1",
        "approval_id": "approval-1",
        "idempotency_key": "idempotency-1",
        "recipient_address": "0x" + "a" * 40,
        "amount_usdc": Decimal("20"),
        "asset": "USDC",
        "network": "sepolia",
        "status": "pending",
        "tx_hash": None,
        "gas_used": None,
        "gas_price_wei": None,
        "block_number": None,
        "error_message": None,
        "confirmed_at": None,
        "created_at": now,
        "updated_at": now,
    }
    return SimpleNamespace(**(values | overrides))


def test_payment_execution_rejects_an_approval_owned_by_another_user():
    # Ownership is checked before any wallet or balance operations can run.
    session = PaymentSession(approval=_approval(user_id="other-user"))
    blockchain = FakeBlockchain()
    service = PaymentsService(session, blockchain)

    with pytest.raises(HTTPException) as error:
        asyncio.run(
            service.execute_approved_payment(
                "user-1", "approval-1", "idempotency-1", "0x" + "b" * 40
            )
        )

    assert error.value.status_code == 404
    assert blockchain.receipt_calls == 0
    assert session.commits == 0


def test_payment_execution_rejects_pending_approval():
    # Wallet execution is inaccessible until the user has approved the request with its agent PIN.
    session = PaymentSession(approval=_approval(status="pending"))
    service = PaymentsService(session, FakeBlockchain())

    with pytest.raises(HTTPException) as error:
        asyncio.run(
            service.execute_approved_payment(
                "user-1", "approval-1", "idempotency-1", "0x" + "b" * 40
            )
        )

    assert error.value.status_code == 409
    assert "not in an executable state" in error.value.detail


def test_confirmation_rejects_transaction_owned_by_another_user():
    # A valid chain hash cannot be used to confirm another account's transaction.
    transaction = _transaction(user_id="other-user")
    session = PaymentSession(transaction=transaction)
    blockchain = FakeBlockchain(receipt={"status": 1})
    service = PaymentsService(session, blockchain)

    with pytest.raises(HTTPException) as error:
        asyncio.run(
            service.confirm_transaction(
                "user-1", transaction.id, "0x" + "1" * 64
            )
        )

    assert error.value.status_code == 404
    assert blockchain.receipt_calls == 0


def test_confirmation_rejects_malformed_hash_before_rpc_lookup():
    # Malformed wallet input must not trigger an external receipt lookup.
    transaction = _transaction()
    session = PaymentSession(transaction=transaction)
    blockchain = FakeBlockchain(receipt={"status": 1})
    service = PaymentsService(session, blockchain)

    with pytest.raises(HTTPException) as error:
        asyncio.run(service.confirm_transaction("user-1", transaction.id, "0x1234"))

    assert error.value.status_code == 422
    assert blockchain.receipt_calls == 0


def test_transaction_history_is_scoped_to_owner_and_optional_agent():
    # Both owner joins and the optional agent filter constrain returned payment history.
    session = TransactionListSession()
    service = PaymentsService(session, FakeBlockchain())

    result = asyncio.run(service.list_transactions("user-1", "agent-1"))

    assert result == []
    assert "transactions.user_id = 'user-1'" in session.statement
    assert "agents.user_id = 'user-1'" in session.statement
    assert "transactions.agent_id = 'agent-1'" in session.statement


@pytest.mark.parametrize(
    ("receipt", "expected_status"),
    [({"status": 1, "blockNumber": 42}, "confirmed"), ({"status": 0}, "failed")],
)
def test_confirmation_uses_chain_receipt_for_final_status(receipt, expected_status):
    # Only the verified receipt determines whether an on-chain transfer succeeded or reverted.
    transaction = _transaction()
    approval = _approval()
    agent = _agent()
    session = PaymentSession(
        approval=approval,
        agent=agent,
        transaction=transaction,
    )
    service = PaymentsService(session, FakeBlockchain(receipt=receipt))

    result = asyncio.run(
        service.confirm_transaction(
            "user-1", transaction.id, "0x" + "1" * 64
        )
    )

    assert result.status == expected_status
    assert transaction.tx_hash == "0x" + "1" * 64
    if expected_status == "confirmed":
        assert transaction.confirmed_at is not None
        assert transaction.block_number == 42
    else:
        assert transaction.error_message == "On-chain transaction reverted"
