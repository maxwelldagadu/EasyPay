import { z } from "zod";

const decimal = z.union([z.string(), z.number()]).transform(String);

export const paymentScheduleSchema = z.object({
  id: z.string(),
  agent_id: z.string(),
  agent_name: z.string(),
  recipient_address: z.string(),
  amount_usdc: decimal,
  network: z.string(),
  interval_days: z.number().int().positive().max(365).nullable(),
  next_run_at: z.string(),
  last_generated_at: z.string().nullable(),
  last_approval_id: z.string().nullable(),
  last_error: z.string().nullable(),
  is_active: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const paymentScheduleListSchema = z.object({
  schedules: z.array(paymentScheduleSchema),
  total: z.number().int().nonnegative(),
});

export const scheduledApprovalNotificationsSchema = z.object({
  notifications: z.array(z.object({
    approval_id: z.string(),
    agent_name: z.string(),
    amount_usdc: decimal,
    recipient_address: z.string(),
    created_at: z.string(),
  })),
  total: z.number().int().nonnegative(),
});

export const paymentScheduleFormSchema = z.object({
  agentId: z.string().min(1, "Choose an agent."),
  recipientAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Enter a valid wallet address."),
  amountUsdc: z.string().regex(/^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/, "Enter a valid USDC amount.")
    .refine((value) => Number(value) > 0, "Amount must be greater than zero."),
  nextRunAt: z.string().min(1, "Choose when the payment should be requested."),
  intervalDays: z.string().refine(
    (value) => value === "" || (/^[1-9]\d{0,2}$/.test(value) && Number(value) <= 365),
    "Repeat interval must be between 1 and 365 days.",
  ),
});

export type PaymentSchedule = z.infer<typeof paymentScheduleSchema>;
export type ScheduledApprovalNotification = z.infer<
  typeof scheduledApprovalNotificationsSchema
>["notifications"][number];
export type ScheduledApprovalNotifications = z.infer<
  typeof scheduledApprovalNotificationsSchema
>;
