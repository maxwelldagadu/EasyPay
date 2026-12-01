import { WalletSkeleton } from "@/components/my-components/dashboard/wallet/wallet-skeleton";

export default function WalletLoading() {
  // Preserve the wallet page's card and control layout while the route is being prepared.
  return (
    <div className="mx-auto max-w-[1100px]">
      <WalletSkeleton />
    </div>
  );
}
