"use client";

import { Wallet } from "lucide-react";

import type { TestnetBalance } from "@/features/approvals/schemas/approval";

interface TestnetBalancePanelProps {
  balance: TestnetBalance | null;
}

export function TestnetBalancePanel({ balance }: TestnetBalancePanelProps) {
  // Show the server-verified Sepolia token balance; users fund their wallet through a testnet faucet.
  return (
    <section className="mb-6 rounded-2xl border border-white/[0.08] bg-[#17121f] p-5">
      <div>
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-neon-magenta">
          <Wallet aria-hidden="true" className="size-4" />
          Sepolia USDC balance
        </p>
        <p className="mt-2 text-2xl font-semibold text-white">
          {balance?.balance_usdc ?? "0"} USDC
        </p>
        <p className="mt-1 text-xs text-white/45">
          Live on-chain balance for the wallet saved on the Wallet page. Get
          testnet USDC from a Sepolia faucet and send it directly to that wallet.
        </p>
      </div>
    </section>
  );
}
