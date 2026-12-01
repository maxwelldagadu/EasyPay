import { ScheduleSkeleton } from "@/components/my-components/dashboard/scheduled-payments/schedule-skeleton";

export default function ScheduledPaymentsLoading() {
  // Keep the dashboard route in its loading state until protected schedule data is ready.
  return (
    <div className="mx-auto max-w-[1100px]">
      <ScheduleSkeleton />
    </div>
  );
}
