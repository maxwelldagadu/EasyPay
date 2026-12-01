import { Skeleton } from "@/components/ui/skeleton";

export function WalletSkeleton() {
  // Mirror the wallet heading, connection details, USDC balance, and connect controls while the route loads.
  return (
    <div aria-label="Loading wallet" className="animate-pulse" role="status">
      <div className="mb-8 space-y-2">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-4 w-full max-w-2xl" />
      </div>

      <div className="grid gap-6 sm:grid-cols-1 lg:grid-cols-3 lg:grid-rows-2 lg:gap-4">
        <section className="rounded-3xl border border-white/[0.08] bg-[#17121f] p-6 lg:col-span-2 lg:row-span-1">
          <div className="mb-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Skeleton className="size-8 rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-36" />
              </div>
            </div>
            <Skeleton className="h-9 w-20 rounded-xl" />
          </div>
          <Skeleton className="h-4 w-full max-w-md" />
        </section>

        <section className="rounded-3xl border border-white/[0.08] bg-[#17121f] p-6 lg:col-span-1 lg:row-span-1">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-3 w-36" />
              <Skeleton className="h-9 w-40" />
            </div>
            <Skeleton className="size-9 rounded-xl" />
          </div>
          <Skeleton className="h-3 w-44" />
        </section>
      </div>

      <div className="mt-8 flex items-center gap-4">
        <Skeleton className="h-10 w-36 rounded-xl" />
        <Skeleton className="h-10 w-40 rounded-xl" />
      </div>

      <section className="mt-8 rounded-3xl border border-dashed border-white/10 bg-[#17121f]/70 p-8">
        <Skeleton className="mx-auto h-4 w-full max-w-xl" />
        <Skeleton className="mx-auto mt-2 h-4 w-full max-w-lg" />
        <Skeleton className="mx-auto mt-2 h-4 w-full max-w-md" />
      </section>
    </div>
  );
}
