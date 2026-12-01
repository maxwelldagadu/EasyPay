import { z } from "zod";

const decimal = z.union([z.string(), z.number()]).transform(String);

export const agentSpendingSchema = z.object({
  agent_id: z.string(),
  agent_name: z.string(),
  total_spent_usdc: decimal,
});

export const analyticsSummarySchema = z.object({
  total_spent_usdc: decimal,
  month_spent_usdc: decimal,
  confirmed_transactions: z.number().int().nonnegative(),
  failed_transactions: z.number().int().nonnegative(),
  agent_spending: z.array(agentSpendingSchema),
});

export const analyticsTransactionSchema = z.object({
  id: z.string(),
  agent_name: z.string(),
  recipient_address: z.string(),
  amount_usdc: decimal,
  asset: z.string(),
  status: z.string(),
  tx_hash: z.string().nullable(),
  created_at: z.string(),
  confirmed_at: z.string().nullable(),
});

export const analyticsQuerySchema = z.object({
  answer: z.string(),
  metric_usdc: decimal.nullable(),
  transactions: z.array(analyticsTransactionSchema),
});

export type AnalyticsSummary = z.infer<typeof analyticsSummarySchema>;
export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;
