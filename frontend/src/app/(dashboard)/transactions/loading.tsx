import { Skeleton } from "@/components/ui/skeleton";
import { PageSkeleton } from "@/components/my-components/dashboard/transactions/page-skeleton";

export default function TransactionsLoading() {
  // Show the same title, refresh action, and table shape while the server fetches transactions.
  return (
    <div className="mx-auto max-w-[1320px]">
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-4 w-full max-w-2xl" />
        </div>
        <Skeleton className="h-10 w-24 shrink-0 rounded-xl" />
      </div>
      <PageSkeleton />
    </div>
  );
}
