import { Skeleton } from "@/components/ui/skeleton";

export function AnalyticsSkeleton() {
  // Mirror the analytics heading, metric cards, agent comparison, and query controls while data loads.
  return (
    <div aria-label="Loading analytics" className="animate-pulse">
      <div className="mb-8 space-y-2">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-4 w-full max-w-2xl" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            className="rounded-2xl border border-white/[0.08] bg-[#17121f] p-5"
            key={index}
          >
            <Skeleton className="h-3 w-32" />
            <Skeleton className="mt-4 h-6 w-40" />
          </div>
        ))}
      </div>

      <section className="mt-6 rounded-2xl border border-white/[0.08] bg-[#17121f] p-5">
        <Skeleton className="h-4 w-36" />
        <div className="mt-5 space-y-5">
          {Array.from({ length: 3 }, (_, index) => (
            <div className="space-y-2" key={index}>
              <div className="flex justify-between gap-4">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-white/[0.08] bg-[#17121f] p-5">
        <Skeleton className="h-4 w-52" />
        <Skeleton className="mt-2 h-3 w-full max-w-2xl" />
        <div className="mt-4 flex flex-wrap gap-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton className="h-8 w-40 rounded-full" key={index} />
          ))}
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <Skeleton className="h-11 min-w-0 grow rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl sm:w-24" />
        </div>
      </section>
    </div>
  );
}
