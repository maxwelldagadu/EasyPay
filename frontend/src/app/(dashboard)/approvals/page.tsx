"use client";

import { useEffect, useState, useTransition } from "react";
import { useAccount, useChainId, useWriteContract } from "wagmi";
import { sepolia } from "wagmi/chains";
import { parseUnits, type Address } from "viem";

import { ApprovalError } from "@/components/my-components/dashboard/approvals/approval-error";
import { ApprovalList } from "@/components/my-components/dashboard/approvals/approval-list";
import { ApprovalPageSkeleton } from "@/components/my-components/dashboard/approvals/approval-page-skeleton";
import { TestnetBalancePanel } from "@/components/my-components/dashboard/approvals/testnet-balance-panel";
import { DashboardPageHeading } from "@/components/my-components/dashboard/shared/dashboard-page-heading";
import {
  approvePaymentAction,
  loadApprovalDashboardAction,
  rejectPaymentAction,
} from "@/server-actions/approvals/actions";
import { getScheduledApprovalNotificationsAction } from "@/server-actions/scheduled-payments/actions";
import { useApprovalStore } from "@/stores/approvals/approval-store";
import { WagmiProviderWrapper } from "@/components/wagmi-provider";
import {
  confirmPaymentAction,
  executePaymentAction,
} from "@/server-actions/transactions/actions";

const USDC_TRANSFER_ABI = [
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "recipient", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;
const SCHEDULED_APPROVAL_REFRESH_INTERVAL_MS = 5_000;

// Keep route-level orchestration concise; UI sections live in dedicated approval components.
export default function ApprovalsPage() {
  return (
    <WagmiProviderWrapper>
      <ApprovalsPageContent />
    </WagmiProviderWrapper>
  );
}

function ApprovalsPageContent() {
  const approvals = useApprovalStore((state) => state.approvals);
  const balance = useApprovalStore((state) => state.balance);
  const initialize = useApprovalStore((state) => state.initialize);
  const upsertApproval = useApprovalStore((state) => state.upsertApproval);
  const [error, setError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, startTransition] = useTransition();
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const { address } = useAccount();
  const chainId = useChainId();
  const { writeContractAsync } = useWriteContract();

  useEffect(() => {
    let mounted = true;
    loadApprovalDashboardAction()
      .then((result) => {
        if (!mounted) return;
        if (result.ok) initialize(result.data.approvals, result.data.balance);
        else setError(result.message);
      })
      .catch((loadError: unknown) => {
        if (mounted) {
          setError(loadError instanceof Error ? loadError.message : "Could not load approvals.");
        }
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [initialize]);

  useEffect(() => {
    if (isLoading) return;
    let active = true;
    let requestInFlight = false;
    async function refreshDueApprovals() {
      if (
        !active ||
        requestInFlight ||
        document.visibilityState === "hidden"
      ) {
        return;
      }
      requestInFlight = true;
      try {
        const notificationResult = await getScheduledApprovalNotificationsAction();
        if (!active) return;
        if (!notificationResult.ok) {
          setSyncError(notificationResult.message);
          return;
        }

        const hasUnseenApproval = notificationResult.data.notifications.some(
          (notification) =>
            !approvals.some(
              (approval) =>
                approval.id === notification.approval_id &&
                approval.status === "pending",
            ),
        );
        if (!hasUnseenApproval) {
          setSyncError(null);
          return;
        }

        // Fetch full approval details only when a new scheduled request exists, avoiding repeated wallet RPC checks.
        const dashboardResult = await loadApprovalDashboardAction();
        if (!active) return;
        if (!dashboardResult.ok) {
          setSyncError(dashboardResult.message);
          return;
        }
        initialize(dashboardResult.data.approvals, dashboardResult.data.balance);
        setSyncError(null);
      } catch (refreshError) {
        if (active) {
          setSyncError(
            refreshError instanceof Error
              ? refreshError.message
              : "Could not check for due approval requests.",
          );
        }
      } finally {
        requestInFlight = false;
      }
    }

    const intervalId = window.setInterval(
      () => void refreshDueApprovals(),
      SCHEDULED_APPROVAL_REFRESH_INTERVAL_MS,
    );
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void refreshDueApprovals();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [approvals, initialize, isLoading]);

  function approve(approvalId: string, pin: string) {
    setError(null);
    setApprovingId(approvalId);
    startTransition(async () => {
      try {
        const result = await approvePaymentAction(approvalId, pin);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        upsertApproval(result.data);
        if (!address) {
          setError("Connect a Sepolia wallet before executing the approved payment.");
          return;
        }
        if (chainId !== sepolia.id) {
          setError("Switch your wallet to the Sepolia testnet before execution.");
          return;
        }
        const contractAddress =
          process.env.NEXT_PUBLIC_USDC_TESTNET_CONTRACT_ADDRESS as Address | undefined;
        if (!contractAddress) {
          setError("The Sepolia USDC contract address is not configured.");
          return;
        }
        const prepared = await executePaymentAction({
          approvalId: result.data.id,
          walletAddress: address,
        });
        if (!prepared.ok) {
          setError(prepared.message);
          return;
        }
        try {
          const txHash = await writeContractAsync({
            chainId: sepolia.id,
            address: contractAddress,
            abi: USDC_TRANSFER_ABI,
            functionName: "transfer",
            args: [
              result.data.recipient_address as Address,
              parseUnits(result.data.amount_usdc, 6),
            ],
          });
          const confirmed = await confirmPaymentAction({
            transactionId: prepared.data.id,
            txHash,
          });
          if (!confirmed.ok) {
            setError(confirmed.message);
            return;
          }
          const refreshed = await loadApprovalDashboardAction();
          if (!refreshed.ok) {
            setError(refreshed.message);
            return;
          }
          initialize(refreshed.data.approvals, refreshed.data.balance);
          setError(null);
        } catch (walletError) {
          setError(
            walletError instanceof Error
              ? walletError.message
              : "The wallet did not authorize the USDC transfer.",
          );
        }
      } finally {
        setApprovingId(null);
      }
    });
  }

  function reject(approvalId: string) {
    setError(null);
    startTransition(async () => {
      const result = await rejectPaymentAction(approvalId);
      if (result.ok) upsertApproval(result.data);
      else setError(result.message);
    });
  }

  return (
    <div className="mx-auto max-w-[1100px]">
      <DashboardPageHeading
        description="Review proposed transactions and authorize each payment explicitly."
        eyebrow="Financial controls"
        title="Payment approvals"
      />
      {isLoading && approvals.length === 0 ? (
        <ApprovalPageSkeleton />
      ) : (
        <>
          <TestnetBalancePanel balance={balance} />
          <ApprovalError message={error ?? syncError} />
          <ApprovalList
            approvals={approvals}
            approvingId={approvingId}
            isPending={isPending}
            onApprove={approve}
            onReject={reject}
          />
        </>
      )}
    </div>
  );
}
