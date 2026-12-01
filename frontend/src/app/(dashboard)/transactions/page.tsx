import { TransactionsDashboard } from "@/components/my-components/dashboard/transactions/transactions-dashboard";
import type { Transaction } from "@/features/transactions/schemas/transaction";
import {
  confirmPaymentAction,
  getTransactionsAction,
} from "@/server-actions/transactions/actions";

export default async function TransactionsPage() {
  // Load the authenticated transaction history on the server to avoid effect-driven initial state updates.
  let initialTransactions: Transaction[] = [];
  let initialError: string | null = null;

  try {
    const result = await getTransactionsAction();
    if (!result.ok) {
      initialError = result.message;
    } else {
      // Resolve submitted receipts during the initial server load so confirmed statuses render immediately.
      initialTransactions = await Promise.all(
        result.data.map(async (transaction) => {
          if (
            !transaction.tx_hash ||
            !["pending", "submitted"].includes(transaction.status)
          ) {
            return transaction;
          }
          const confirmation = await confirmPaymentAction({
            transactionId: transaction.id,
            txHash: transaction.tx_hash,
          });
          if (!confirmation.ok) {
            initialError ??= confirmation.message;
            return transaction;
          }
          return confirmation.data;
        }),
      );
    }
  } catch (error) {
    initialError = error instanceof Error
      ? error.message
      : "Could not load transactions.";
  }

  return (
    <TransactionsDashboard
      initialError={initialError}
      initialTransactions={initialTransactions}
    />
  );
}
