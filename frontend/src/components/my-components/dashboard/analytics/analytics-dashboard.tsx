"use client";

import { useState, useTransition, type FormEvent } from "react";
import { LoaderCircle, Send } from "lucide-react";

import { DashboardPageHeading } from "@/components/my-components/dashboard/shared/dashboard-page-heading";
import type {
  AnalyticsQuery,
  AnalyticsSummary,
} from "@/features/analytics/schemas/analytics";
import {
  askTransactionAnalyticsAction,
} from "@/server-actions/analytics/actions";

const exampleQuestions = [
  "How much have all my agents spent this month?",
  "Show me payments above 50 USDC.",
  "Which agent has spent the most?",
  "Show me all failed transactions.",
];

function usdc(value: string): string {
  // Format exact decimal strings for display without using them to perform financial calculations.
  return `${Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USDC`;
}

interface AnalyticsDashboardProps {
  initialSummary: AnalyticsSummary | null;
  initialError: string | null;
}

export function AnalyticsDashboard({
  initialSummary,
  initialError,
}: AnalyticsDashboardProps) {
  const [summary] = useState(initialSummary);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<AnalyticsQuery | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [isPending, startTransition] = useTransition();

  function askQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await askTransactionAnalyticsAction(query);
      if (result.ok) setAnswer(result.data);
      else setError(result.message);
    });
  }

  const highestAgentSpend = Math.max(
    0,
    ...(summary?.agent_spending.map((agent) => Number(agent.total_spent_usdc)) ?? []),
  );

  return (
    <div className="mx-auto max-w-[1200px]">
      <DashboardPageHeading
        description="Explore confirmed USDC spending and ask questions answered from your transaction records."
        eyebrow="Insights"
        title="Analytics"
      />

      {error && !summary ? (
        <section className="rounded-2xl border border-red-300/15 bg-red-500/[0.06] p-6">
          <h2 className="font-semibold text-white">Could not load analytics</h2>
          <p className="mt-2 text-sm text-red-100/75">{error}</p>
        </section>
      ) : (
        <>
          {error && <p className="mb-4 text-sm text-red-200" role="alert">{error}</p>}
          <section aria-label="Spending summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Total confirmed spending", usdc(summary?.total_spent_usdc ?? "0")],
              ["Spent this month", usdc(summary?.month_spent_usdc ?? "0")],
              ["Confirmed payments", String(summary?.confirmed_transactions ?? 0)],
              ["Failed attempts", String(summary?.failed_transactions ?? 0)],
            ].map(([label, value]) => (
              <article className="rounded-2xl border border-white/[0.08] bg-[#17121f] p-5" key={label}>
                <p className="text-xs text-white/45">{label}</p>
                <p className="mt-3 text-xl font-semibold text-white">{value}</p>
              </article>
            ))}
          </section>

          <section className="mt-6 rounded-2xl border border-white/[0.08] bg-[#17121f] p-5">
            <h2 className="text-sm font-semibold text-white">Spending by agent</h2>
            {summary?.agent_spending.length ? (
              <div className="mt-5 space-y-4">
                {summary.agent_spending.map((agent) => {
                  const amount = Number(agent.total_spent_usdc);
                  const width = highestAgentSpend > 0 ? (amount / highestAgentSpend) * 100 : 0;
                  return (
                    <div key={agent.agent_id}>
                      <div className="mb-2 flex justify-between gap-4 text-xs">
                        <span className="text-white/75">{agent.agent_name}</span>
                        <span className="text-white/50">{usdc(agent.total_spent_usdc)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full bg-neon-purple"
                          style={{ width: `${width}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-sm text-white/45">Agent spending appears after confirmed transactions.</p>
            )}
          </section>

          <section className="mt-6 rounded-2xl border border-white/[0.08] bg-[#17121f] p-5">
            <h2 className="text-sm font-semibold text-white">Ask about your transactions</h2>
            <p className="mt-1 text-xs text-white/45">
              Answers are computed from your stored records; unsupported questions are rejected rather than guessed.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {exampleQuestions.map((example) => (
                <button
                  className="rounded-full border border-white/10 px-3 py-1.5 text-left text-xs text-white/55 hover:border-neon-purple/40 hover:text-white"
                  key={example}
                  onClick={() => setQuery(example)}
                  type="button"
                >
                  {example}
                </button>
              ))}
            </div>
            <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={askQuestion}>
              <input
                aria-label="Ask about transactions"
                className="h-11 min-w-0 grow rounded-xl border border-white/10 bg-[#10120f] px-3 text-sm text-white"
                maxLength={500}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="How much have my agents spent this month?"
                value={query}
              />
              <button
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-neon-purple px-4 text-sm font-semibold text-white disabled:opacity-50"
                disabled={isPending || query.trim().length < 2}
                type="submit"
              >
                {isPending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Send aria-hidden="true" className="size-4" />}
                Ask
              </button>
            </form>

            {answer && (
              <div className="mt-5 rounded-xl border border-white/[0.07] bg-black/10 p-4">
                <p className="text-sm text-white">{answer.answer}</p>
                {answer.transactions.length > 0 && (
                  <ul className="mt-4 divide-y divide-white/[0.07]">
                    {answer.transactions.map((transaction) => (
                      <li className="flex flex-wrap justify-between gap-2 py-3 text-xs" key={transaction.id}>
                        <span className="text-white/70">
                          {transaction.agent_name} · {transaction.status} · {transaction.recipient_address.slice(0, 8)}…{transaction.recipient_address.slice(-4)}
                        </span>
                        <span className="font-semibold text-white">{usdc(transaction.amount_usdc)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
