import { Skeleton } from "@/components/ui/skeleton";

export function OverviewSkeleton() {
  // Mirror the workspace heading, metrics, agent cards, and information panels while agent data loads.
  return (
    <div aria-label="Loading dashboard overview" className="animate-pulse" role="status">
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-full max-w-2xl" />
        </div>
        <Skeleton className="h-12 w-36 shrink-0 rounded-xl" />
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <article
            className="rounded-2xl border border-white/[0.08] bg-[#17121f] p-5"
            key={index}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-3">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-9 w-20" />
              </div>
              <Skeleton className="size-10 rounded-xl" />
            </div>
            <Skeleton className="mt-3 h-3 w-40" />
          </article>
        ))}
      </section>

      <div className="mt-9 flex items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-6 w-28" />
        </div>
        <Skeleton className="h-4 w-16" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => (
          <article
            className="rounded-2xl border border-white/[0.08] bg-[#17121f] p-5 sm:p-6"
            key={index}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3.5">
                <Skeleton className="size-11 shrink-0 rounded-xl" />
                <div className="space-y-2">
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="h-3 w-28" />
                </div>
              </div>
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
            <div className="mt-5 space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
            <div className="mt-5 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
              {Array.from({ length: 2 }, (_, metricIndex) => (
                <div
                  className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5"
                  key={metricIndex}
                >
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="mt-3 h-5 w-32" />
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-between gap-3 border-t border-white/[0.06] pt-4">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-28" />
            </div>
          </article>
        ))}
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => (
          <section
            className="rounded-2xl border border-white/[0.08] bg-[#17121f] p-5 sm:p-6"
            key={index}
          >
            <Skeleton className="h-3 w-32" />
            <Skeleton className="mt-3 h-5 w-56" />
            <div className="mt-3 space-y-2">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-3/4" />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
