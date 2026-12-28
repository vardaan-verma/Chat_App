import { api, handleApiResponse } from "../api-client";
import { unregisterWebFcmToken } from "@/lib/fcm";
import { ApiResponse } from "@/types";

export interface BackendUser {
  id: string;
  userId: string;
  displayName: string | null;
  avatarId?: string | null;
  avatarUrl?: string | null;
  role: "SUPER_ADMIN" | "ADMIN" | "EMPLOYEE" | "CLIENT";
  status: "ACTIVE" | "SUSPENDED";
}

export async function loginWithUserId(payload: {
  userId: string;
  password: string;
}): Promise<{ user: BackendUser; socketToken?: string | null }> {
  const response = await api.post<
    ApiResponse<{ user: BackendUser; socketToken?: string | null }>
  >("/auth/login", payload);
  return handleApiResponse<{ user: BackendUser; socketToken?: string | null }>(
    response,
  );
}

export async function logoutSession(): Promise<void> {
  await unregisterWebFcmToken();
  const response = await api.post<ApiResponse<null>>("/auth/logout");
  handleApiResponse<null>(response);
}

export async function fetchCurrentUser(): Promise<{
  user: BackendUser;
  socketToken?: string | null;
}> {
  const response = await api.get<
    ApiResponse<{ user: BackendUser; socketToken?: string | null }>
  >("/auth/me");
  return handleApiResponse<{ user: BackendUser; socketToken?: string | null }>(
    response,
  );
}

export async function uploadMyProfileAvatar(
  fileBlob: Blob,
  fileName = "avatar.webp",
): Promise<{ user: BackendUser }> {
  const formData = new FormData();
  formData.append("avatar", fileBlob, fileName);
  const response = await api.put<ApiResponse<{ user: BackendUser }>>(
    "/profile/avatar",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return handleApiResponse<{ user: BackendUser }>(response);
}

export async function deleteMyProfileAvatar(): Promise<{ user: BackendUser }> {
  const response = await api.delete<ApiResponse<{ user: BackendUser }>>(
    "/profile/avatar",
  );
  return handleApiResponse<{ user: BackendUser }>(response);
}

export async function changeMyPassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const response = await api.post<ApiResponse<null>>(
    "/auth/change-password",
    payload,
  );
  handleApiResponse<null>(response);
}
