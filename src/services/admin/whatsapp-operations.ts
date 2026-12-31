import { api } from "../api-client";
import type { ApiResponse } from "@/types";

export interface WhatsappSessionStatus {
  connected: boolean;
  status: "DISCONNECTED" | "CONNECTING" | "CONNECTED";
  phoneNumber: string | null;
  displayName: string | null;
  qrDataUrl: string | null;
  lastConnectedAt: string | null;
  lastError: string | null;
}

export interface WhatsappOtpJobSummary {
  id: string;
  requestId: string;
  phone: string;
  customerName: string;
  amountInr: number;
  upiAmountInr: number;
  cashAmountInr: number;
  status: string;
  suspiciousRepeatPhone: boolean;
  attempts: number;
  createdAt: string;
  verifiedAt: string | null;
  expiresAt: string;
}

export interface AdminWhatsappGatewayOverview {
  allowOtpBypass: boolean;
  session: WhatsappSessionStatus;
  recentOtpJobs: WhatsappOtpJobSummary[];
}

function unwrapData<T>(payload: ApiResponse<T> | T): T {
  if (
    payload &&
    typeof payload === "object" &&
    "data" in payload &&
    (payload as ApiResponse<T>).data !== undefined
  ) {
    return (payload as ApiResponse<T>).data;
  }
  return payload as T;
}

export async function getAdminWhatsappGateway(): Promise<AdminWhatsappGatewayOverview> {
  const res = await api.get<
    ApiResponse<AdminWhatsappGatewayOverview> | AdminWhatsappGatewayOverview
  >("/admin/whatsapp");
  return unwrapData(res.data);
}

export async function connectAdminWhatsapp(): Promise<WhatsappSessionStatus> {
  const res = await api.post<
    | ApiResponse<{ session: WhatsappSessionStatus }>
    | { session: WhatsappSessionStatus }
  >("/admin/whatsapp/connect");
  return unwrapData<{ session: WhatsappSessionStatus }>(res.data).session;
}

export async function disconnectAdminWhatsapp(): Promise<WhatsappSessionStatus> {
  const res = await api.post<
    | ApiResponse<{ session: WhatsappSessionStatus }>
    | { session: WhatsappSessionStatus }
  >("/admin/whatsapp/disconnect");
  return unwrapData<{ session: WhatsappSessionStatus }>(res.data).session;
}

export async function updateAdminWhatsappBypassPolicy(
  allowOtpBypass: boolean,
): Promise<{ allowOtpBypass: boolean }> {
  const res = await api.patch<
    ApiResponse<{ allowOtpBypass: boolean }> | { allowOtpBypass: boolean }
  >("/admin/whatsapp/bypass-policy", { allowOtpBypass });
  return unwrapData<{ allowOtpBypass: boolean }>(res.data);
}
