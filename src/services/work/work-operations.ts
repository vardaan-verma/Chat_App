import { api, handleApiResponse } from "../api-client";
import { ApiResponse } from "@/types";
import type { PaymentRecord } from "../payment/payment-operations";

export const WORK_SERVICES = [
  "Insurance",
  "PUC Certificate",
  "Phone Number Update",
  "Others",
] as const;

export type WorkServiceOption = (typeof WORK_SERVICES)[number];
export type WorkMode = "ONLINE" | "OFFLINE";
export type WorkStatus = "PENDING" | "DONE";

export interface WorkClientOption {
  id: string;
  userId: string;
  displayName: string | null;
  avatarId?: string | null;
  avatarUrl?: string | null;
}

export interface WorkLogRecord {
  id: string;
  batchId?: string | null;
  mode: WorkMode;
  status: WorkStatus;
  employeeId: string;
  employeeUserId: string;
  employeeName: string;
  clientId: string | null;
  clientUserId: string | null;
  clientName: string | null;
  clientAvatarId?: string | null;
  clientAvatarUrl?: string | null;
  customerName: string;
  vehicleNumber: string;
  customerContact: string;
  services: string[];
  otherServiceNote: string | null;
  amountInr: number;
  upiAmountInr: number;
  cashAmountInr: number;
  isPaid: boolean;
  paidAt: string | null;
  otpPhone?: string | null;
  otpVerified?: boolean;
  otpBypassReason?: string | null;
  otpVerifiedAt?: string | null;
  paymentRequestId: string | null;
  paymentStatus: "PENDING" | "PAID" | "CANCELLED" | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClientTodayWorkGroup {
  clientId: string;
  clientUserId: string;
  clientName: string;
  clientAvatarId: string | null;
  clientAvatarUrl: string | null;
  totalWorksCount: number;
  doneCount: number;
  pendingCount: number;
  unbilledDoneCount: number;
  unbilledTotalAmountInr: number;
  billedTotalAmountInr: number;
  totalAmountInr: number;
  latestAt: string;
  works: WorkLogRecord[];
}

export interface EmployeeWorkSummary {
  employeeId: string;
  employeeUserId: string;
  employeeName: string;
  clientsServedCount: number;
  onlineDoneCount: number;
  onlinePendingCount: number;
  offlineCount: number;
  offlineUpiCount: number;
  offlineUpiTotalInr: number;
  offlineCashTotalInr: number;
  onlineTotalInr: number;
  offlinePaidTotalInr: number;
}

export interface AdminTodayWorksResponse {
  date: string;
  onlineByClient: ClientTodayWorkGroup[];
  offlineWorks: WorkLogRecord[];
  employeeSummary: EmployeeWorkSummary[];
}

export interface RegisterWorkItemInput {
  service: string;
  otherServiceNote?: string;
  customerName: string;
  vehicleNumber: string;
  customerContact: string;
  amountInr?: number;
  upiAmountInr?: number;
  cashAmountInr?: number;
}

export async function listWorkClients(): Promise<WorkClientOption[]> {
  const res = await api.get<ApiResponse<{ clients: WorkClientOption[] }>>(
    "/works/clients",
  );
  return handleApiResponse(res).clients;
}

export async function registerWork(payload: {
  mode: WorkMode;
  clientId?: string;
  markDone?: boolean;
  isPaid?: boolean;
  otpJobId?: string;
  otp?: string;
  otpBypassReason?: string;
  alternatePhone?: string;
  items?: RegisterWorkItemInput[];
  customerName?: string;
  vehicleNumber?: string;
  customerContact?: string;
  services?: string[];
  otherServiceNote?: string;
  amountInr?: number;
  upiAmountInr?: number;
  cashAmountInr?: number;
}): Promise<{ work: WorkLogRecord; works: WorkLogRecord[] }> {
  const res = await api.post<
    ApiResponse<{ work: WorkLogRecord; works?: WorkLogRecord[] }>
  >("/works", payload);
  const data = handleApiResponse(res);
  return {
    work: data.work,
    works: data.works ?? [data.work],
  };
}

export async function listMyWorks(params?: {
  mode?: WorkMode;
  status?: WorkStatus;
  date?: string;
}): Promise<WorkLogRecord[]> {
  const res = await api.get<ApiResponse<{ works: WorkLogRecord[] }>>(
    "/works/my",
    params ? { params } : undefined,
  );
  return handleApiResponse(res).works;
}

export async function listClientWorks(params?: {
  status?: WorkStatus;
  date?: string;
}): Promise<WorkLogRecord[]> {
  const res = await api.get<ApiResponse<{ works: WorkLogRecord[] }>>(
    "/works/client/my",
    params ? { params } : undefined,
  );
  return handleApiResponse(res).works;
}

export async function markWorkDone(workId: string): Promise<WorkLogRecord> {
  const res = await api.patch<ApiResponse<{ work: WorkLogRecord }>>(
    `/works/${workId}/done`,
  );
  return handleApiResponse(res).work;
}

export async function markOfflineWorkPaid(
  workId: string,
  payload: {
    amountInr?: number;
    upiAmountInr?: number;
    cashAmountInr?: number;
    bypassReason?: string;
  },
): Promise<WorkLogRecord> {
  const res = await api.patch<ApiResponse<{ work: WorkLogRecord }>>(
    `/works/${workId}/offline-payment`,
    payload,
  );
  return handleApiResponse(res).work;
}

export interface OfflinePaymentPolicy {
  allowOtpBypass: boolean;
  whatsappConnected: boolean;
  whatsappStatus: string;
  whatsappPhone: string | null;
  whatsappDisplayName: string | null;
}

export interface SendOfflineOtpResponse {
  jobId: string;
  requestId: string;
  phone: string;
  maskedPhone: string;
  customerName: string;
  totalAmountInr: number;
  expiresAt: string;
  allowOtpBypass: boolean;
  suspiciousRepeatPhone?: boolean;
}

export async function getOfflinePaymentPolicy(): Promise<OfflinePaymentPolicy> {
  const res = await api.get<ApiResponse<OfflinePaymentPolicy>>(
    "/works/offline/policy",
  );
  return handleApiResponse(res);
}

export async function sendOfflinePaymentOtp(payload: {
  workIds?: string[];
  alternatePhone: string;
  upiAmountInr: number;
  cashAmountInr: number;
  customerName?: string;
  vehicleNumbers?: string[];
  servicesSummary?: string;
}): Promise<SendOfflineOtpResponse> {
  const res = await api.post<ApiResponse<SendOfflineOtpResponse>>(
    "/works/offline/send-otp",
    payload,
  );
  return handleApiResponse(res);
}

export async function getOfflineOtpStatus(jobId: string): Promise<{
  id: string;
  status: string;
  phone: string;
  expiresAt: string;
  verifiedAt: string | null;
}> {
  const res = await api.get<
    ApiResponse<{
      job: {
        id: string;
        status: string;
        phone: string;
        expiresAt: string;
        verifiedAt: string | null;
      };
    }>
  >(`/works/offline/otp-status/${jobId}`);
  return handleApiResponse(res).job;
}

export async function verifyOfflinePaymentOtp(payload: {
  jobId: string;
  otp: string;
  upiAmountInr?: number;
  cashAmountInr?: number;
}): Promise<{ work: WorkLogRecord; works: WorkLogRecord[] }> {
  const res = await api.post<
    ApiResponse<{ work: WorkLogRecord; works: WorkLogRecord[] }>
  >("/works/offline/verify-otp", payload);
  return handleApiResponse(res);
}

export async function markOfflinePaidBypass(payload: {
  workIds: string[];
  upiAmountInr: number;
  cashAmountInr: number;
  bypassReason: string;
  alternatePhone?: string;
}): Promise<{ work: WorkLogRecord; works: WorkLogRecord[] }> {
  const res = await api.post<
    ApiResponse<{ work: WorkLogRecord; works: WorkLogRecord[] }>
  >("/works/offline/mark-paid-bypass", payload);
  return handleApiResponse(res);
}

export async function getAdminTodayWorks(params?: {
  date?: string;
  employeeId?: string;
}): Promise<AdminTodayWorksResponse> {
  const res = await api.get<ApiResponse<AdminTodayWorksResponse>>(
    "/works/admin/today",
    params ? { params } : undefined,
  );
  return handleApiResponse(res);
}

export async function askPaymentForClientWorks(payload: {
  clientId: string;
  workIds?: string[];
  date?: string;
  remarks?: string;
}): Promise<{ payment: PaymentRecord; billedWorksCount: number }> {
  const res = await api.post<
    ApiResponse<{ payment: PaymentRecord; billedWorksCount: number }>
  >("/works/admin/ask-payment", payload);
  return handleApiResponse(res);
}
