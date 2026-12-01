import { AnalyticsDashboard } from "@/components/my-components/dashboard/analytics/analytics-dashboard";
import { getAnalyticsSummaryAction } from "@/server-actions/analytics/actions";

// Load actual spending data through authenticated server actions without letting the model invent metrics.
export const instant = false;

export default async function AnalyticsPage() {
  const result = await getAnalyticsSummaryAction();
  return (
    <AnalyticsDashboard
      initialError={result.ok ? null : result.message}
      initialSummary={result.ok ? result.data : null}
    />
  );
}
