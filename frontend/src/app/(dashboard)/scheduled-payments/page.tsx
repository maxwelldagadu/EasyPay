import { ScheduleDashboard } from "@/components/my-components/dashboard/scheduled-payments/schedule-dashboard";
import { getAgentsForDashboard } from "@/features/agents/services/agent-queries";
import { getPaymentSchedulesAction } from "@/server-actions/scheduled-payments/actions";

// Load owner-scoped agents on the server before offering them as schedule targets.
export const instant = false;

export default async function ScheduledPaymentsPage() {
  const [agents, schedules] = await Promise.all([
    getAgentsForDashboard(),
    getPaymentSchedulesAction(),
  ]);

  return (
    <ScheduleDashboard
      agents={agents.data ?? []}
      agentsError={agents.error}
      initialSchedules={schedules.ok ? schedules.data : []}
      schedulesError={schedules.ok ? null : schedules.message}
    />
  );
}
