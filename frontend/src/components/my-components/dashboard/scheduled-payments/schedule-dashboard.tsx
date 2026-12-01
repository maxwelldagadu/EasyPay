"use client";

import Link from "next/link";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { CalendarClock, LoaderCircle, Plus, Trash2 } from "lucide-react";

import { DashboardPageHeading } from "@/components/my-components/dashboard/shared/dashboard-page-heading";
import type { Agent } from "@/features/agents/types";
import {
  paymentScheduleFormSchema,
  type PaymentSchedule,
} from "@/features/scheduled-payments/schemas/schedule";
import {
  cancelPaymentScheduleAction,
  createPaymentScheduleAction,
  getPaymentSchedulesAction,
} from "@/server-actions/scheduled-payments/actions";

const SCHEDULE_REFRESH_INTERVAL_MS = 5_000;

interface ScheduleDashboardProps {
  agents: Agent[];
  agentsError: string | null;
  initialSchedules: PaymentSchedule[];
  schedulesError: string | null;
}

function recurrenceLabel(intervalDays: number | null): string {
  // Explain the saved cadence without implying that any occurrence will execute automatically.
  return intervalDays === null
    ? "One-time"
    : `Every ${intervalDays} day${intervalDays === 1 ? "" : "s"}`;
}

function localDate(value: string): string {
  // Render ISO timestamps in the user's local timezone while keeping storage in UTC.
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function ScheduleDashboard({
  agents,
  agentsError,
  initialSchedules,
  schedulesError,
}: ScheduleDashboardProps) {
  const [schedules, setSchedules] = useState(initialSchedules);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(schedulesError);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [agentId, setAgentId] = useState(agents[0]?.id ?? "");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [amountUsdc, setAmountUsdc] = useState("");
  const [nextRunAt, setNextRunAt] = useState("");
  const [repeatMode, setRepeatMode] = useState("");
  const [customInterval, setCustomInterval] = useState("");

  useEffect(() => {
    // Keep due schedule approvals visible without requiring users to reload this route.
    let active = true;
    let requestInFlight = false;
    async function refreshSchedules() {
      if (
        !active ||
        requestInFlight ||
        isPending ||
        document.visibilityState === "hidden"
      ) {
        return;
      }
      requestInFlight = true;
      try {
        const result = await getPaymentSchedulesAction();
        if (!active) return;
        if (!result.ok) {
          setSyncError(result.message);
          return;
        }
        setSchedules(result.data);
        setSyncError(null);
      } catch (refreshError) {
        if (active) {
          setSyncError(
            refreshError instanceof Error
              ? refreshError.message
              : "Could not check for due scheduled payments.",
          );
        }
      } finally {
        requestInFlight = false;
      }
    }

    const intervalId = window.setInterval(
      () => void refreshSchedules(),
      SCHEDULE_REFRESH_INTERVAL_MS,
    );
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void refreshSchedules();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isPending]);

  function submitSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsed = paymentScheduleFormSchema.safeParse({
      agentId,
      recipientAddress,
      amountUsdc,
      nextRunAt,
      intervalDays: repeatMode === "custom"
        ? customInterval
        : repeatMode,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the schedule details.");
      return;
    }
    const intervalDays = repeatMode === "custom"
      ? Number(parsed.data.intervalDays)
      : parsed.data.intervalDays === "" ? null : Number(parsed.data.intervalDays);
    if (intervalDays !== null && (intervalDays < 1 || intervalDays > 365)) {
      setError("Repeat interval must be between 1 and 365 days.");
      return;
    }
    const dueAt = new Date(parsed.data.nextRunAt);
    if (!Number.isFinite(dueAt.getTime()) || dueAt.getTime() <= Date.now()) {
      setError("Choose a future date and time.");
      return;
    }

    startTransition(async () => {
      const result = await createPaymentScheduleAction({
        agentId: parsed.data.agentId,
        recipientAddress: parsed.data.recipientAddress,
        amountUsdc: parsed.data.amountUsdc,
        nextRunAt: dueAt.toISOString(),
        intervalDays,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSchedules((current) => [result.data, ...current]);
      setError(null);
      setRecipientAddress("");
      setAmountUsdc("");
      setNextRunAt("");
      setRepeatMode("");
      setCustomInterval("");
    });
  }

  function cancelSchedule(scheduleId: string) {
    setError(null);
    startTransition(async () => {
      const result = await cancelPaymentScheduleAction(scheduleId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSchedules((current) =>
        current.map((schedule) =>
          schedule.id === scheduleId
            ? { ...schedule, is_active: false, last_error: null }
            : schedule,
        ),
      );
    });
  }

  return (
    <div className="mx-auto max-w-[1100px]">
      <DashboardPageHeading
        description="Plan future USDC payments. Every due occurrence becomes an approval request and still requires the agent's PIN."
        eyebrow="Planning"
        title="Scheduled payments"
      />

      <form
        className="mb-8 grid gap-4 rounded-2xl border border-white/[0.08] bg-[#17121f] p-5 md:grid-cols-2"
        onSubmit={submitSchedule}
      >
        <div className="md:col-span-2">
          <h2 className="text-sm font-semibold text-white">Create a schedule</h2>
          <p className="mt-1 text-xs text-white/45">
            EasyPay will request approval when due; it will never send a payment by itself.
          </p>
        </div>
        <label className="text-xs text-white/55">
          Agent
          <select
            className="mt-2 h-11 w-full cursor-pointer rounded-xl border border-white/10 bg-[#10120f] px-3 text-sm text-white outline-none transition-colors focus:border-neon-purple focus:ring-2 focus:ring-neon-purple/40"
            disabled={agents.length === 0 || isPending}
            onChange={(event) => setAgentId(event.target.value)}
            required
            value={agentId}
          >
            {agents.map((agent) => (
              <option className="cursor-pointer" key={agent.id} value={agent.id}>{agent.name}</option>
            ))}
          </select>
        </label>
        <label className="text-xs text-white/55">
          Recipient wallet
          <input
            autoComplete="off"
            className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#10120f] px-3 font-mono text-xs text-white outline-none transition-colors focus:border-neon-purple focus:ring-2 focus:ring-neon-purple/40"
            onChange={(event) => setRecipientAddress(event.target.value)}
            placeholder="0x..."
            required
            value={recipientAddress}
          />
        </label>
        <label className="text-xs text-white/55">
          Amount (USDC)
          <input
            className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#10120f] px-3 text-sm text-white outline-none transition-colors focus:border-neon-purple focus:ring-2 focus:ring-neon-purple/40"
            inputMode="decimal"
            onChange={(event) => setAmountUsdc(event.target.value)}
            placeholder="25.00"
            required
            value={amountUsdc}
          />
        </label>
        <label className="text-xs text-white/55">
          Select payment date and time
          <input
            className="schedule-datetime-input mt-2 h-11 w-full cursor-pointer rounded-xl border border-white/10 bg-[#10120f] 
            px-3 text-sm text-white outline-none transition-colors focus:border-neon-purple focus:ring-2 focus:ring-neon-purple/40"
            onChange={(event) => setNextRunAt(event.target.value)}
            required
            type="datetime-local"
            value={nextRunAt}
          />
        </label>
        <label className="text-xs text-white/55">
          Repeat
          <select
            className="mt-2 h-11 w-full cursor-pointer rounded-xl border border-white/10 bg-[#10120f] px-3 text-sm
             text-white outline-none transition-colors focus:border-neon-purple focus:ring-2 focus:ring-neon-purple/40"
            onChange={(event) => setRepeatMode(event.target.value)}
            value={repeatMode}
          >
            <option className="cursor-pointer" value="">One time</option>
            <option className="cursor-pointer" value="1">Every day</option>
            <option className="cursor-pointer" value="7">Every 7 days</option>
            <option className="cursor-pointer" value="30">Every 30 days</option>
            <option className="cursor-pointer" value="custom">Custom interval</option>
          </select>
        </label>
        {repeatMode === "custom" && (
          <label className="text-xs text-white/55">
            Repeat interval (days)
            <input
              className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#10120f] px-3 text-sm text-white outline-none transition-colors focus:border-neon-purple focus:ring-2 focus:ring-neon-purple/40"
              max={365}
              min={1}
              onChange={(event) => setCustomInterval(event.target.value)}
              placeholder="30"
              type="number"
            />
          </label>
        )}
        {agentsError && (
          <p className="text-sm text-red-200 md:col-span-2">{agentsError}</p>
        )}
        {agents.length === 0 && !agentsError && (
          <p className="text-sm text-white/50 md:col-span-2">
            Create an active agent before scheduling payments. <Link className="text-neon-magenta" href="/agents/new">Create agent</Link>
          </p>
        )}
        {error && <p className="text-sm text-red-200 md:col-span-2" role="alert">{error}</p>}
        <div className="md:col-span-2">
          <button
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-neon-purple px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={agents.length === 0 || isPending}
            type="submit"
          >
            {isPending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Plus aria-hidden="true" className="size-4" />}
            Schedule payment
          </button>
        </div>
      </form>

      <section>
        <h2 className="mb-4 text-sm font-semibold text-white">Your schedules</h2>
        {syncError && (
          <p className="mb-4 text-sm text-amber-200" role="status">
            Live schedule updates are temporarily unavailable: {syncError}
          </p>
        )}
        {schedulesError && schedules.length === 0 ? (
          <p className="rounded-xl border border-red-300/15 bg-red-500/[0.06] p-4 text-sm text-red-100/75" role="alert">
            {schedulesError}
          </p>
        ) : schedules.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center">
            <CalendarClock aria-hidden="true" className="mx-auto size-7 text-white/30" />
            <p className="mt-3 text-sm text-white/55">No scheduled payments yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {schedules.map((schedule) => (
              <article
                className="rounded-2xl border border-white/[0.08] bg-[#17121f] p-5"
                key={schedule.id}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-neon-magenta">{schedule.agent_name} · {recurrenceLabel(schedule.interval_days)}</p>
                    <h3 className="mt-1 font-semibold text-white">{schedule.amount_usdc} USDC</h3>
                    <p className="mt-2 break-all font-mono text-xs text-white/55">{schedule.recipient_address}</p>
                    <p className="mt-2 text-xs text-white/45">
                      {schedule.is_active ? "Next due" : schedule.last_generated_at ? "Last approval generated" : "Cancelled"}: {localDate(schedule.is_active ? schedule.next_run_at : schedule.last_generated_at ?? schedule.next_run_at)}
                    </p>
                    {schedule.last_error && (
                      <p className="mt-2 text-xs text-amber-200" role="status">{schedule.last_error}</p>
                    )}
                    {schedule.last_approval_id && (
                      <Link className="mt-2 inline-block cursor-pointer text-xs text-neon-magenta" href="/approvals">
                        Review scheduled approval
                      </Link>
                    )}
                  </div>
                  {schedule.is_active && (
                    <button
                      aria-label={`Cancel ${schedule.agent_name} payment schedule`}
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-white/10 px-3 text-xs text-white/60 hover:border-red-300/30 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={isPending}
                      onClick={() => cancelSchedule(schedule.id)}
                      type="button"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                      Cancel
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
