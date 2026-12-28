import { api, handleApiResponse } from "../api-client";
import { ApiResponse } from "@/types";

export interface AdminClientUser {
  id: string;
  userId: string;
  displayName: string | null;
  avatarId?: string | null;
  avatarUrl?: string | null;
  role: "ADMIN" | "EMPLOYEE" | "CLIENT";
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
  updatedAt?: string;
  lastLoginAt: string | null;
}

export async function listClients(
  search?: string,
  role?: "CLIENT" | "EMPLOYEE" | "ALL",
): Promise<{ users: AdminClientUser[] }> {
  const params: Record<string, string> = {};
  if (search?.trim()) params.search = search.trim();
  if (role) params.role = role;
  const response = await api.get<ApiResponse<{ users: AdminClientUser[] }>>(
    "/admin/users",
    Object.keys(params).length > 0 ? { params } : undefined,
  );
  return handleApiResponse<{ users: AdminClientUser[] }>(response);
}

export async function createClient(payload: {
  userId?: string;
  displayName?: string;
  password?: string;
  avatarId?: string;
  role?: "CLIENT" | "EMPLOYEE";
}): Promise<{ user: AdminClientUser; initialPassword: string }> {
  const response = await api.post<
    ApiResponse<{ user: AdminClientUser; initialPassword: string }>
  >("/admin/users", payload);
  return handleApiResponse<{ user: AdminClientUser; initialPassword: string }>(
    response,
  );
}

export async function updateClientAvatar(
  id: string,
  avatarId: string,
): Promise<{ user: AdminClientUser }> {
  const response = await api.patch<ApiResponse<{ user: AdminClientUser }>>(
    `/admin/users/${id}/avatar`,
    { avatarId },
  );
  return handleApiResponse<{ user: AdminClientUser }>(response);
}

export async function suspendClient(
  id: string,
): Promise<{ user: AdminClientUser }> {
  const response = await api.patch<ApiResponse<{ user: AdminClientUser }>>(
    `/admin/users/${id}/suspend`,
  );
  return handleApiResponse<{ user: AdminClientUser }>(response);
}

export async function reactivateClient(
  id: string,
): Promise<{ user: AdminClientUser }> {
  const response = await api.patch<ApiResponse<{ user: AdminClientUser }>>(
    `/admin/users/${id}/reactivate`,
  );
  return handleApiResponse<{ user: AdminClientUser }>(response);
}

export async function resetClientPassword(
  id: string,
  password?: string,
): Promise<{ userId: string; newPassword: string }> {
  const response = await api.post<
    ApiResponse<{ userId: string; newPassword: string }>
  >(`/admin/users/${id}/reset-password`, password ? { password } : {});
  return handleApiResponse<{ userId: string; newPassword: string }>(response);
}

export async function deleteClient(id: string): Promise<{ id: string }> {
  const response = await api.delete<ApiResponse<{ id: string }>>(
    `/admin/users/${id}`,
  );
  return handleApiResponse<{ id: string }>(response);
}


export async function ringClient(id: string): Promise<{ id: string }> {
  const response = await api.post<ApiResponse<{ id: string }>>(
    `/admin/users/${id}/ring`,
  );
  return handleApiResponse<{ id: string }>(response);
}
