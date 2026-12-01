import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from web3.exceptions import TransactionNotFound

from app.blockchain.service import BlockchainService


def test_missing_transaction_receipt_is_treated_as_pending():
    # A missing receipt is expected while a transaction is still being mined.
    service = object.__new__(BlockchainService)
    service._w3 = SimpleNamespace(
        eth=SimpleNamespace(
            get_transaction_receipt=AsyncMock(
                side_effect=TransactionNotFound("transaction not found")
            )
        )
    )

    result = asyncio.run(service.get_transaction_receipt("0x" + "1" * 64))

    assert result is None


def test_receipt_rpc_errors_are_not_hidden_as_pending():
    # Surface RPC failures so operators and callers can distinguish them from pending transactions.
    service = object.__new__(BlockchainService)
    service._w3 = SimpleNamespace(
        eth=SimpleNamespace(
            get_transaction_receipt=AsyncMock(side_effect=RuntimeError("RPC unavailable"))
        )
    )

    with pytest.raises(RuntimeError, match="RPC unavailable"):
        asyncio.run(service.get_transaction_receipt("0x" + "1" * 64))
