import { OverviewSkeleton } from "@/components/my-components/dashboard/overview/overview-skeleton";

export default function DashboardLoading() {
  // Preserve the overview layout while the signed-in user's agents are fetched.
  return (
    <div className="w-full">
      <OverviewSkeleton />
    </div>
  );
}
