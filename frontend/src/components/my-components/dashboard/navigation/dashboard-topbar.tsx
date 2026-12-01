import Link from "next/link";
import Image from "next/image";

import { DashboardMobileMenu } from "@/components/my-components/dashboard/navigation/dashboard-mobile-menu";
import { DashboardNotifications } from "@/components/my-components/dashboard/navigation/dashboard-notifications";
import { DashboardSignOutButton } from "@/components/my-components/dashboard/navigation/dashboard-sign-out-button";

interface DashboardTopbarProps {
  userName: string;
}

// Keep account controls and platform safety context visible across every dashboard feature.
export function DashboardTopbar({ userName }: DashboardTopbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#10120f]/95 backdrop-blur-xl">
      <div className="flex h-[76px] w-full items-center justify-between gap-4 px-4 sm:px-7 lg:px-10 2xl:px-[clamp(2.5rem,2.4vw,4rem)]">
        <Link aria-label="EasyPay dashboard overview" className="flex items-center gap-3" href="/dashboard">
          <Image
            alt="EasyPay"
            className="h-10 w-auto 2xl:h-12"
            height={48}
            priority
            src="/easypay-logo.svg"
            width={220}
          />
        </Link>

        <div className="flex items-center gap-2 sm:gap-4">
          <DashboardNotifications />
          <div className="hidden min-w-0 text-right sm:block">
            <p className="max-w-40 truncate text-sm font-medium text-white/85">
              {userName}
            </p>
          </div>
          <DashboardMobileMenu />
          <div className="hidden lg:block">
            <DashboardSignOutButton />
          </div>
        </div>
      </div>
    </header>
  );
}
