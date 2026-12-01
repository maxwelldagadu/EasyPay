import { AnalyticsSkeleton } from "@/components/my-components/dashboard/analytics/analytics-skeleton";

export default function AnalyticsLoading() {
  // Use shadcn skeletons while the authenticated summary query is pending.
  return (
    <div className="mx-auto max-w-[1200px]">
      <AnalyticsSkeleton />
    </div>
  );
}
