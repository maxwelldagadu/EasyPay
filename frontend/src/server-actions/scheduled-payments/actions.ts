"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  paymentScheduleListSchema,
  paymentScheduleSchema,
  scheduledApprovalNotificationsSchema,
  type PaymentSchedule,
  type ScheduledApprovalNotification,
} from "@/features/scheduled-payments/schemas/schedule";
import {
  AgentApiError,
  getAgentApiError,
  requestAgentApi,
} from "@/features/agents/services/server-api";

export type ScheduleActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string };

async function apiError(error: unknown): Promise<ScheduleActionResult<never>> {
  if (error instanceof AgentApiError) return { ok: false, message: error.message };
  throw error;
}

export async function getPaymentSchedulesAction(): Promise<
  ScheduleActionResult<PaymentSchedule[]>
> {
  try {
    const response = await requestAgentApi("/schedules");
    if (!response.ok) return { ok: false, message: await getAgentApiError(response) };
    const parsed = paymentScheduleListSchema.safeParse(await response.json());
    return parsed.success
      ? { ok: true, data: parsed.data.schedules }
      : { ok: false, message: "The scheduling service returned an unexpected response." };
  } catch (error) {
    return apiError(error);
  }
}

export async function getScheduledApprovalNotificationsAction(): Promise<
  ScheduleActionResult<{ notifications: ScheduledApprovalNotification[]; total: number }>
> {
  try {
    const response = await requestAgentApi("/schedules/notifications");
    if (!response.ok) return { ok: false, message: await getAgentApiError(response) };
    const parsed = scheduledApprovalNotificationsSchema.safeParse(await response.json());
    return parsed.success
      ? { ok: true, data: parsed.data }
      : { ok: false, message: "The scheduling service returned an unexpected notification response." };
  } catch (error) {
    return apiError(error);
  }
}

export async function createPaymentScheduleAction(input: {
  agentId: string;
  recipientAddress: string;
  amountUsdc: string;
  nextRunAt: string;
  intervalDays: number | null;
}): Promise<ScheduleActionResult<PaymentSchedule>> {
  const parsed = z.object({
    agentId: z.string().min(1).max(100),
    recipientAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
    amountUsdc: z.string().regex(/^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/),
    nextRunAt: z.string().datetime({ offset: true }),
    intervalDays: z.number().int().min(1).max(365).nullable(),
  }).safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid schedule details." };
  }
  try {
    const response = await requestAgentApi("/schedules", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        agent_id: parsed.data.agentId,
        recipient_address: parsed.data.recipientAddress,
        amount_usdc: parsed.data.amountUsdc,
        next_run_at: parsed.data.nextRunAt,
        interval_days: parsed.data.intervalDays,
      }),
    });
    if (!response.ok) return { ok: false, message: await getAgentApiError(response) };
    const schedule = paymentScheduleSchema.safeParse(await response.json());
    if (!schedule.success) {
      return { ok: false, message: "The scheduling service returned an invalid schedule." };
    }
    revalidatePath("/scheduled-payments");
    return { ok: true, data: schedule.data };
  } catch (error) {
    return apiError(error);
  }
}

export async function cancelPaymentScheduleAction(
  scheduleId: string,
): Promise<ScheduleActionResult<null>> {
  const id = z.string().regex(/^[\w-]{1,100}$/).safeParse(scheduleId);
  if (!id.success) return { ok: false, message: "Invalid schedule." };
  try {
    const response = await requestAgentApi(`/schedules/${encodeURIComponent(id.data)}`, {
      method: "DELETE",
    });
    if (!response.ok) return { ok: false, message: await getAgentApiError(response) };
    revalidatePath("/scheduled-payments");
    return { ok: true, data: null };
  } catch (error) {
    return apiError(error);
  }
}
