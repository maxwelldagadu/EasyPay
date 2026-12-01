"use server";

import { z } from "zod";

import {
  analyticsQuerySchema,
  analyticsSummarySchema,
  type AnalyticsQuery,
  type AnalyticsSummary,
} from "@/features/analytics/schemas/analytics";
import {
  AgentApiError,
  getAgentApiError,
  requestAgentApi,
} from "@/features/agents/services/server-api";

export type AnalyticsActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string };

async function actionError<T>(error: unknown): Promise<AnalyticsActionResult<T>> {
  if (error instanceof AgentApiError) return { ok: false, message: error.message };
  throw error;
}

export async function getAnalyticsSummaryAction(): Promise<
  AnalyticsActionResult<AnalyticsSummary>
> {
  try {
    const response = await requestAgentApi("/analytics/summary");
    if (!response.ok) return { ok: false, message: await getAgentApiError(response) };
    const parsed = analyticsSummarySchema.safeParse(await response.json());
    return parsed.success
      ? { ok: true, data: parsed.data }
      : { ok: false, message: "The analytics service returned an unexpected response." };
  } catch (error) {
    return actionError(error);
  }
}

export async function askTransactionAnalyticsAction(
  query: string,
): Promise<AnalyticsActionResult<AnalyticsQuery>> {
  const parsedQuery = z.string().trim().min(2).max(500).safeParse(query);
  if (!parsedQuery.success) {
    return { ok: false, message: "Enter a transaction question." };
  }
  try {
    const response = await requestAgentApi("/analytics/query", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: parsedQuery.data }),
    });
    if (!response.ok) return { ok: false, message: await getAgentApiError(response) };
    const parsed = analyticsQuerySchema.safeParse(await response.json());
    return parsed.success
      ? { ok: true, data: parsed.data }
      : { ok: false, message: "The analytics service returned an invalid answer." };
  } catch (error) {
    return actionError(error);
  }
}
