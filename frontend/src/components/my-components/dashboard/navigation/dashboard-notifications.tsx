"use client";

import { ArrowUpRight, Bell } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import type { ScheduledApprovalNotifications } from "@/features/scheduled-payments/schemas/schedule";
import { getScheduledApprovalNotificationsAction } from "@/server-actions/scheduled-payments/actions";

const NOTIFICATION_REFRESH_INTERVAL_MS = 30_000;

export function DashboardNotifications() {
  const [notificationState, setNotificationState] = useState<
    | { status: "loading" }
    | { status: "ready"; notifications: ScheduledApprovalNotifications }
    | { status: "error"; message: string }
  >({ status: "loading" });

  useEffect(() => {
    // Poll the server-side, owner-scoped notification action so due approvals appear without a manual page refresh.
    let active = true;
    async function refreshNotifications() {
      try {
        const result = await getScheduledApprovalNotificationsAction();
        if (!active) return;
        setNotificationState(
          result.ok
            ? { status: "ready", notifications: result.data }
            : { status: "error", message: result.message },
        );
      } catch (error) {
        if (!active) return;
        setNotificationState({
          status: "error",
          message: error instanceof Error ? error.message : "Unable to load scheduled payment notifications.",
        });
      }
    }

    void refreshNotifications();
    const intervalId = window.setInterval(() => void refreshNotifications(), NOTIFICATION_REFRESH_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

  const pendingCount = notificationState.status === "ready"
    ? notificationState.notifications.total
    : 0;

  return (
    <details className="group relative">
      <summary
        aria-label="Open transaction notifications"
        className="relative grid size-10 cursor-pointer list-none place-items-center rounded-xl border border-white/[0.08] bg-white/[0.025] text-white/65 transition-colors hover:border-neon-purple/35 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-magenta [&::-webkit-details-marker]:hidden"
      >
        <Bell aria-hidden="true" className="size-[18px]" />
        {pendingCount > 0 && (
          <span
            aria-label={`${pendingCount} scheduled approvals need review`}
            className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-neon-magenta px-1 text-[10px] font-bold text-white"
          >
            {pendingCount > 9 ? "9+" : pendingCount}
          </span>
        )}
      </summary>
      <section
        aria-label="Transaction notifications"
        className="fixed left-1/2 right-auto top-[calc(76px+0.75rem)] z-50 w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-white/10 bg-[#17121f] p-4 shadow-2xl shadow-black/50 lg:absolute lg:left-auto lg:right-0 lg:top-12 lg:translate-x-0"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Notifications</h2>
            <p className="mt-1 text-xs text-white/45">Payment and account activity</p>
          </div>
          <Bell aria-hidden="true" className="size-4 text-neon-magenta" />
        </div>
        {notificationState.status === "loading" ? (
          <p className="mt-4 rounded-xl border border-white/10 px-4 py-5 text-center text-sm text-white/50" role="status">
            Checking for scheduled approvals…
          </p>
        ) : notificationState.status === "error" ? (
          <p className="mt-4 rounded-xl border border-red-300/15 bg-red-500/[0.06] px-4 py-5 text-center text-sm text-red-100/75" role="alert">
            {notificationState.message}
          </p>
        ) : notificationState.notifications.total === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-white/10 px-4 py-5 text-center">
            <p className="text-sm font-medium text-white/70">You’re all caught up</p>
            <p className="mt-1 text-xs leading-5 text-white/40">
              No scheduled payments currently need your approval.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            {notificationState.notifications.notifications.map((notification) => (
              <Link
                className="block rounded-xl border border-neon-magenta/20 bg-neon-magenta/[0.06] p-3 transition-colors hover:bg-neon-magenta/[0.1]"
                href="/approvals"
                key={notification.approval_id}
              >
                <p className="text-sm font-semibold text-white">
                  {notification.agent_name} · {notification.amount_usdc} USDC
                </p>
                <p className="mt-1 truncate font-mono text-[10px] text-white/50">
                  {notification.recipient_address}
                </p>
                <p className="mt-1 text-[10px] text-neon-magenta">
                  Due now — review and authorize with the agent PIN
                </p>
              </Link>
            ))}
            {notificationState.notifications.total > notificationState.notifications.notifications.length && (
              <p className="px-1 text-xs text-white/45">
                Showing the latest {notificationState.notifications.notifications.length} of {notificationState.notifications.total} approvals.
              </p>
            )}
          </div>
        )}
        <Link
          className="mt-3 flex items-center justify-between rounded-lg px-2 py-2 text-xs font-medium text-neon-magenta transition-colors hover:bg-white/[0.04]"
          href="/transactions"
        >
          View transactions
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Link>
      </section>
    </details>
  );
}
