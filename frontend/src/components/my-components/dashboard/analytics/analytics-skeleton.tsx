import { Skeleton } from "@/components/ui/skeleton";

export function AnalyticsSkeleton() {
  // Keep the summary and comparison layout stable while database totals are loading.
  return (
    <div aria-label="Loading analytics" className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton className="h-28 rounded-2xl" key={index} />
        ))}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
