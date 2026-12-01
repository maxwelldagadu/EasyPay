"use client";

import { Clock, CheckCircle2, AlertCircle } from "lucide-react";
import type { ReactNode } from "react";

interface TransactionRowProps {
  tx: {
    id: string;
    agent_id: string;
    agent_name: string;
    recipient_address: string;
    amount_usdc: string;
    asset: string;
    network: string;
    status: string;
    tx_hash: string | null;
    created_at: string;
    confirmed_at: string | null;
  };
}

// Renders a single on-chain transaction row with status styling and truncation.
export function TransactionRow({ tx }: TransactionRowProps) {
  const statusColors: Record<string, string> = {
    pending: "text-neon-purple",
    submitted: "text-neon-purple",
    confirmed: "text-emerald-400",
    failed: "text-red-400",
    rejected: "text-red-400",
  };

  const statusIcons: Record<string, ReactNode> = {
    confirmed: <CheckCircle2 className="size-4 text-emerald-400" />,
    failed: <AlertCircle className="size-4 text-red-400" />,
    rejected: <AlertCircle className="size-4 text-red-400" />,
  };

  const statusColor = statusColors[tx.status] ?? "text-white/45";
  const statusIcon = statusIcons[tx.status] ?? <Clock className="size-4 text-white/45" />;
  const statusLabels: Record<string, string> = {
    pending: "Awaiting wallet",
    submitted: "Confirming",
    confirmed: "Confirmed",
    failed: "Failed",
    rejected: "Rejected",
  };
  const shortHash = tx.tx_hash
    ? `${tx.tx_hash.slice(0, 6)}…${tx.tx_hash.slice(-4)}`
    : "—";
  const shortAddress = `${tx.recipient_address.slice(0, 6)}…${tx.recipient_address.slice(-4)}`;

  return (
    <tr className="group block border-b border-white/[0.07] px-3 py-2 last:border-b-0 hover:bg-white/[0.02] md:table-row md:border-b md:px-0 md:py-0">
      <td data-label="Agent" className="grid grid-cols-[82px_minmax(0,1fr)] items-center px-2 py-2 before:text-[10px] before:uppercase before:tracking-wide before:text-white/35 before:content-[attr(data-label)] md:table-cell md:px-6 md:py-4 md:before:hidden">
        <span className="min-w-0 truncate text-xs text-white md:text-sm">{tx.agent_name}</span>
      </td>
      <td data-label="Amount" className="grid grid-cols-[82px_minmax(0,1fr)] items-center px-2 py-2 before:text-[10px] before:uppercase before:tracking-wide before:text-white/35 before:content-[attr(data-label)] md:table-cell md:px-6 md:py-4 md:before:hidden">
        <span className="text-xs font-semibold text-white md:text-sm">{tx.amount_usdc} USDC</span>
      </td>
      <td data-label="Recipient" className="grid grid-cols-[82px_minmax(0,1fr)] items-center px-2 py-2 before:text-[10px] before:uppercase before:tracking-wide before:text-white/35 before:content-[attr(data-label)] md:table-cell md:px-6 md:py-4 md:before:hidden">
        <span className="truncate text-[11px] text-white/70 font-mono md:text-sm">{shortAddress}</span>
      </td>
      <td data-label="Status" className="grid grid-cols-[82px_minmax(0,1fr)] items-center px-2 py-2 before:text-[10px] before:uppercase before:tracking-wide before:text-white/35 before:content-[attr(data-label)] md:table-cell md:px-6 md:py-4 md:before:hidden">
        <span className={`inline-flex items-center gap-1 text-[11px] md:gap-1.5 md:text-xs ${statusColor}`}>
          {statusIcon}
          {statusLabels[tx.status] ?? tx.status}
        </span>
      </td>
      <td data-label="Date" className="grid grid-cols-[82px_minmax(0,1fr)] items-center px-2 py-2 before:text-[10px] before:uppercase before:tracking-wide before:text-white/35 before:content-[attr(data-label)] md:table-cell md:px-6 md:py-4 md:before:hidden">
        <span className="text-[11px] text-white/45 md:text-sm">
          {new Date(tx.created_at).toLocaleDateString()}
        </span>
      </td>
      <td data-label="Tx hash" className="grid grid-cols-[82px_minmax(0,1fr)] items-center px-2 py-2 before:text-[10px] before:uppercase before:tracking-wide before:text-white/35 before:content-[attr(data-label)] md:table-cell md:px-6 md:py-4 md:before:hidden">
        <span className="truncate text-[11px] text-white/45 font-mono md:text-xs">{shortHash}</span>
      </td>
    </tr>
  );
}