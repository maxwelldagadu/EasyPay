import { AgentListSkeleton } from "@/components/my-components/dashboard/agents/agent-list-skeleton";

export default function AgentsLoading() {
  // Preserve the agents page layout while the authenticated agent list loads.
  return (
    <div className="mx-auto max-w-[1320px]">
      <AgentListSkeleton />
    </div>
  );
}
