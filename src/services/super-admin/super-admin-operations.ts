import { api, handleApiResponse } from "../api-client";
import { ApiResponse } from "@/types";

export interface SuperAdminManagedAdmin {
  id: string;
  userId: string;
  displayName: string | null;
  avatarId?: string | null;
  avatarUrl?: string | null;
  role: "ADMIN";
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
  updatedAt?: string;
  lastLoginAt: string | null;
  clientCount: number;
  employeeCount: number;
}

export interface AdminCredentials {
  userId: string;
  password: string;
}

export async function listAdmins(
  search?: string,
): Promise<{ admins: SuperAdminManagedAdmin[] }> {
  const params = search?.trim() ? { search: search.trim() } : undefined;
  const response = await api.get<
    ApiResponse<{ admins: SuperAdminManagedAdmin[] }>
  >("/super-admin/admins", params ? { params } : undefined);
  return handleApiResponse<{ admins: SuperAdminManagedAdmin[] }>(response);
}

export async function createAdmin(payload: {
  userId?: string;
  displayName?: string;
  password?: string;
  avatarId?: string;
}): Promise<{ user: SuperAdminManagedAdmin; credentials: AdminCredentials }> {
  const response = await api.post<
    ApiResponse<{ user: SuperAdminManagedAdmin; credentials: AdminCredentials }>
  >("/super-admin/admins", payload);
  return handleApiResponse<{
    user: SuperAdminManagedAdmin;
    credentials: AdminCredentials;
  }>(response);
}

export async function suspendAdmin(
  id: string,
): Promise<{ user: SuperAdminManagedAdmin }> {
  const response = await api.post<ApiResponse<{ user: SuperAdminManagedAdmin }>>(
    `/super-admin/admins/${id}/suspend`,
  );
  return handleApiResponse<{ user: SuperAdminManagedAdmin }>(response);
}

export async function unsuspendAdmin(
  id: string,
  password: string,
): Promise<{ user: SuperAdminManagedAdmin; credentials: AdminCredentials }> {
  const response = await api.post<
    ApiResponse<{ user: SuperAdminManagedAdmin; credentials: AdminCredentials }>
  >(`/super-admin/admins/${id}/unsuspend`, { password });
  return handleApiResponse<{
    user: SuperAdminManagedAdmin;
    credentials: AdminCredentials;
  }>(response);
}

export async function resetAdminPassword(
  id: string,
  password?: string,
): Promise<{ credentials: AdminCredentials }> {
  const response = await api.post<
    ApiResponse<{ credentials: AdminCredentials }>
  >(`/super-admin/admins/${id}/reset-password`, password ? { password } : {});
  return handleApiResponse<{ credentials: AdminCredentials }>(response);
}

export interface FactoryResetSummary {
  deletedUsers: number;
  deletedConversations: number;
  deletedMessages: number;
  deletedAttachments: number;
  deletedPaymentQRs: number;
  deletedPayments: number;
  deletedWorkLogs: number;
  deletedR2Objects: number;
  deletedLocalFiles: number;
  preservedSuperAdminUserId: string;
}

export async function factoryResetPlatform(payload: {
  password: string;
  confirmation: string;
}): Promise<FactoryResetSummary> {
  const response = await api.post<ApiResponse<FactoryResetSummary>>(
    "/super-admin/factory-reset",
    payload,
  );
  return handleApiResponse<FactoryResetSummary>(response);
}
