import { api, handleApiResponse } from "../api-client";
import { getChatApiUrl } from "@/config";
import { ApiResponse } from "@/types";

export type PaymentStatus = "PENDING" | "PAID" | "CANCELLED";

export interface PaymentQRCode {
  id: string;
  label: string;
  upiLink?: string | null;
  mimeType: string;
  sizeBytes: number;
  isActive: boolean;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  imagePath: string;
  referencedCount?: number;
}

export interface PaymentRecord {
  id: string;
  clientId: string | null;
  clientUserId: string;
  clientDisplayName: string;
  clientAvatarId: string | null;
  amountInr: string;
  remarks?: string | null;
  status: PaymentStatus;
  qrCodeId: string | null;
  qrLabel: string | null;
  replacedById: string | null;
  approvedAt: string | null;
  approvedById: string | null;
  approvedByName: string | null;
  cancelledAt: string | null;
  cancelledById: string | null;
  cancelledByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentAuditRecord {
  id: string;
  action: string;
  actorId: string | null;
  actorUserId: string;
  targetUserId: string | null;
  qrCodeId: string | null;
  paymentRequestId: string | null;
  amountInr: string | null;
  details: string | null;
  createdAt: string;
}

export interface ClientPaymentSummary {
  activeQr: PaymentQRCode | null;
  activeRequest: PaymentRecord | null;
  latestRequest: PaymentRecord | null;
  recentPayments?: PaymentRecord[];
  totalPendingAmount?: string;
}

export function buildUpiRedirectUrl(
  upiLink?: string | null,
  amountInr?: string | null,
): string | null {
  if (!upiLink) return null;
  let raw = upiLink.trim();
  if (!raw) return null;
  if (/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z0-9.\-]{2,64}$/.test(raw)) {
    raw = `upi://pay?pa=${raw}&pn=InsureTalk&cu=INR`;
  }
  if (
    /^upi:\/\/pay/i.test(raw) &&
    !/[?&]am=/i.test(raw) &&
    amountInr &&
    Number(amountInr) > 0
  ) {
    const sep = raw.includes("?") ? "&" : "?";
    const cu = /[?&]cu=/i.test(raw) ? "" : "&cu=INR";
    return `${raw}${sep}am=${encodeURIComponent(amountInr)}${cu}`;
  }
  return raw;
}

export function resolveQrImageUrl(qrId: string, version?: string): string {
  const base = `${getChatApiUrl()}/api/v1/payments/qr/${qrId}/image`;
  if (version) {
    return `${base}?v=${encodeURIComponent(version)}`;
  }
  return base;
}

export function formatInr(amount: string | number): string {
  const num = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(num)) return `₹${amount}`;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

// ==================== CLIENT ENDPOINTS ====================

export async function getActiveQrCode(): Promise<PaymentQRCode | null> {
  const response =
    await api.get<ApiResponse<{ qrCode: PaymentQRCode | null }>>(
      "/payments/active-qr",
    );
  return handleApiResponse(response).qrCode;
}

export async function getMyPaymentSummary(): Promise<ClientPaymentSummary> {
  const response =
    await api.get<ApiResponse<ClientPaymentSummary>>("/payments/my");
  return handleApiResponse<ClientPaymentSummary>(response);
}

export async function getMyPaymentHistory(
  page = 1,
  limit = 10,
): Promise<{
  payments: PaymentRecord[];
  activeQr?: PaymentQRCode | null;
  totalPendingAmount?: string;
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
}> {
  const response = await api.get<
    ApiResponse<{
      payments: PaymentRecord[];
      activeQr?: PaymentQRCode | null;
      totalPendingAmount?: string;
      pagination: {
        page: number;
        limit: number;
        total: number;
        hasMore: boolean;
      };
    }>
  >("/payments/my/history", { params: { page, limit } });
  return handleApiResponse(response);
}

// ==================== ADMIN ENDPOINTS ====================

export async function listAdminQrCodes(): Promise<{ qrCodes: PaymentQRCode[] }> {
  const response =
    await api.get<ApiResponse<{ qrCodes: PaymentQRCode[] }>>(
      "/admin/payments/qr",
    );
  return handleApiResponse(response);
}

export async function uploadAdminQrCode(payload: {
  file: File;
  label: string;
  upiLink?: string;
  activate?: boolean;
}): Promise<{ qrCode: PaymentQRCode }> {
  const form = new FormData();
  form.append("qrImage", payload.file);
  form.append("label", payload.label);
  if (payload.upiLink && payload.upiLink.trim()) {
    form.append("upiLink", payload.upiLink.trim());
  }
  form.append("activate", payload.activate ? "true" : "false");

  const response = await api.post<ApiResponse<{ qrCode: PaymentQRCode }>>(
    "/admin/payments/qr",
    form,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return handleApiResponse(response);
}

export async function updateAdminQrUpiLink(
  qrId: string,
  upiLink: string | null,
): Promise<{ qrCode: PaymentQRCode }> {
  const response = await api.patch<ApiResponse<{ qrCode: PaymentQRCode }>>(
    `/admin/payments/qr/${qrId}/upi-link`,
    { upiLink: upiLink?.trim() || null },
  );
  return handleApiResponse(response);
}

export async function activateAdminQrCode(
  qrId: string,
): Promise<{ qrCode: PaymentQRCode }> {
  const response = await api.patch<ApiResponse<{ qrCode: PaymentQRCode }>>(
    `/admin/payments/qr/${qrId}/activate`,
  );
  return handleApiResponse(response);
}

export async function deactivateAdminQrCode(
  qrId: string,
  confirmNoActiveQr: boolean,
): Promise<{ qrCode: PaymentQRCode }> {
  const response = await api.patch<ApiResponse<{ qrCode: PaymentQRCode }>>(
    `/admin/payments/qr/${qrId}/deactivate`,
    { confirmNoActiveQr },
  );
  return handleApiResponse(response);
}

export async function archiveAdminQrCode(
  qrId: string,
  confirmNoActiveQr = false,
): Promise<{ qrCode: PaymentQRCode }> {
  const response = await api.patch<ApiResponse<{ qrCode: PaymentQRCode }>>(
    `/admin/payments/qr/${qrId}/archive`,
    { confirmNoActiveQr },
  );
  return handleApiResponse(response);
}

export async function deleteAdminQrCode(qrId: string): Promise<{ id: string }> {
  const response = await api.delete<ApiResponse<{ id: string }>>(
    `/admin/payments/qr/${qrId}`,
  );
  return handleApiResponse(response);
}

export async function assignClientPayment(payload: {
  clientId: string;
  amount: string;
  remarks?: string;
}): Promise<{ payment: PaymentRecord; replacedPaymentId: string | null }> {
  const response = await api.post<
    ApiResponse<{ payment: PaymentRecord; replacedPaymentId: string | null }>
  >("/admin/payments/assign", payload);
  return handleApiResponse(response);
}

export async function approveClientPayment(
  paymentId: string,
): Promise<{ payment: PaymentRecord }> {
  const response = await api.patch<ApiResponse<{ payment: PaymentRecord }>>(
    `/admin/payments/${paymentId}/approve`,
  );
  return handleApiResponse(response);
}

export async function cancelClientPayment(
  paymentId: string,
): Promise<{ payment: PaymentRecord }> {
  const response = await api.patch<ApiResponse<{ payment: PaymentRecord }>>(
    `/admin/payments/${paymentId}/cancel`,
  );
  return handleApiResponse(response);
}

export async function correctApprovedPayment(
  paymentId: string,
  reason: string,
): Promise<{ payment: PaymentRecord }> {
  const response = await api.patch<ApiResponse<{ payment: PaymentRecord }>>(
    `/admin/payments/${paymentId}/correct`,
    { reason },
  );
  return handleApiResponse(response);
}

export async function listAdminPayments(params: {
  status?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}): Promise<{
  payments: PaymentRecord[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
}> {
  const response = await api.get<
    ApiResponse<{
      payments: PaymentRecord[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        hasMore: boolean;
      };
    }>
  >("/admin/payments", { params });
  return handleApiResponse(response);
}

export async function listAdminPaymentAudit(
  page = 1,
  limit = 15,
): Promise<{
  logs: PaymentAuditRecord[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
}> {
  const response = await api.get<
    ApiResponse<{
      logs: PaymentAuditRecord[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        hasMore: boolean;
      };
    }>
  >("/admin/payments/audit", { params: { page, limit } });
  return handleApiResponse(response);
}
