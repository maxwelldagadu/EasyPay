import { Skeleton } from "@/components/ui/skeleton";

export function ScheduleSkeleton() {
  // Match schedule-card structure while the server action retrieves the owner's schedules.
  return (
    <div aria-label="Loading scheduled payments" className="space-y-3">
      {Array.from({ length: 3 }, (_, index) => (
        <div className="rounded-2xl border border-white/[0.08] bg-[#17121f] p-5" key={index}>
          <Skeleton className="h-5 w-48" />
          <Skeleton className="mt-4 h-4 w-full max-w-[420px]" />
          <Skeleton className="mt-2 h-4 w-56" />
        </div>
      ))}
    </div>
  );
}
