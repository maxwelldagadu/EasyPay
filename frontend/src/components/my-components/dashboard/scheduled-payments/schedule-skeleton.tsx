import { Skeleton } from "@/components/ui/skeleton";

export function ScheduleSkeleton() {
  // Mirror the page heading, creation form, and saved schedule cards while protected data loads.
  return (
    <div aria-label="Loading scheduled payments" className="animate-pulse">
      <div className="mb-8 space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-full max-w-2xl" />
      </div>

      <div className="mb-8 grid gap-4 rounded-2xl border border-white/[0.08] bg-[#17121f] p-5 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-3 w-full max-w-md" />
        </div>
        {Array.from({ length: 5 }, (_, index) => (
          <div className="space-y-2" key={index}>
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
        ))}
        <div className="md:col-span-2">
          <Skeleton className="h-11 w-40 rounded-xl" />
        </div>
      </div>

      <section>
        <Skeleton className="mb-4 h-5 w-32" />
        <div className="space-y-3">
          {Array.from({ length: 2 }, (_, index) => (
            <div
              className="rounded-2xl border border-white/[0.08] bg-[#17121f] p-5"
              key={index}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-3">
                  <Skeleton className="h-3 w-48" />
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-3 w-full max-w-sm" />
                  <Skeleton className="h-3 w-56" />
                  <Skeleton className="h-3 w-40" />
                </div>
                <Skeleton className="h-10 w-24 shrink-0 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
