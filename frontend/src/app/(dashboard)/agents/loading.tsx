import { AgentListSkeleton } from "@/components/my-components/dashboard/agents/agent-list-skeleton";

export default function AgentsLoading() {
  // Preserve the agents page layout while the authenticated agent list loads.
  return (
    <div className="w-full">
      <AgentListSkeleton />
    </div>
  );
}
