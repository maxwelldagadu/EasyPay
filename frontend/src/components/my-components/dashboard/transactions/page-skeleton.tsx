import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the transactions table layout so loading keeps the page stable.
export function PageSkeleton() {
  // Match the transaction table's six columns and row spacing during manual refreshes.
  return (
    <div aria-label="Loading transactions" className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#17121f]" role="status">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-white/10 bg-[#10120f]/50">
            {["w-16", "w-16", "w-24", "w-16", "w-16", "w-16"].map((width, index) => (
              <th className="px-6 py-4" key={index}>
                <Skeleton className={`h-3 ${width}`} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {Array.from({ length: 5 }, (_, row) => (
            <tr key={row}>
              <td className="px-6 py-4"><Skeleton className="h-4 w-24" /></td>
              <td className="px-6 py-4"><Skeleton className="h-4 w-20" /></td>
              <td className="px-6 py-4"><Skeleton className="h-4 w-32" /></td>
              <td className="px-6 py-4"><Skeleton className="h-4 w-24" /></td>
              <td className="px-6 py-4"><Skeleton className="h-4 w-28" /></td>
              <td className="px-6 py-4"><Skeleton className="h-4 w-24" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}