import {
  api,
  handleApiResponse,
  handleApiError,
  withConnectionCheck,
} from "../api-client";
import { ApiResponse, ChatType } from "@/types";
import {
  BackendConversation,
  mapConversation,
} from "./mappers";

// Fetch all chats (cookie-authenticated)
export const fetchChats = async (
  _token: string,
  limit?: number,
  page: number = 1,
): Promise<{
  chats: ChatType[];
  totals: number;
  page: number;
  limit: number;
  hasMore: boolean;
}> => {
  const params = new URLSearchParams();
  if (page !== undefined) params.append("page", page.toString());
  if (limit !== undefined) params.append("limit", limit.toString());
  const queryString = params.toString();
  const url = queryString ? `/chats?${queryString}` : `/chats`;

  try {
    return await withConnectionCheck(async () => {
      const response = await api.get<
        ApiResponse<{
          chats: BackendConversation[];
          pagination: {
            total: number;
            page: number;
            limit: number;
            hasMore: boolean;
          };
        }>
      >(url);

      const responseData = handleApiResponse(response);

      return {
        chats: responseData.chats.map((c) => mapConversation(c)),
        totals: responseData.pagination.total,
        page: responseData.pagination.page,
        limit: responseData.pagination.limit,
        hasMore: responseData.pagination.hasMore,
      };
    });
  } catch (error) {
    return handleApiError(error);
  }
};

// Get chat by id
export const getChatById = async ({
  chatId,
}: {
  chatId: string;
  token?: string;
}): Promise<ChatType> => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.get<ApiResponse<BackendConversation>>(
        `/chats/chat/${chatId}`,
      );
      return mapConversation(handleApiResponse(response));
    });
  } catch (error) {
    return handleApiError(error);
  }
};

// Open or create direct conversation (ADMIN specifies clientId; CLIENT opens with ADMIN)
export const createDirectChat = async (clientId?: string): Promise<ChatType> => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.post<ApiResponse<BackendConversation>>(
        "/chats/direct",
        clientId ? { clientId } : {},
      );
      return mapConversation(handleApiResponse(response));
    });
  } catch (error) {
    return handleApiError(error);
  }
};

// Admin-only group creation
export const createAdminGroupChat = async (payload: {
  title: string;
  description?: string;
  memberIds: string[];
}): Promise<ChatType> => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.post<ApiResponse<BackendConversation>>(
        "/chats/group",
        payload,
      );
      return mapConversation(handleApiResponse(response));
    });
  } catch (error) {
    return handleApiError(error);
  }
};

export const updateAdminGroupChat = async (
  chatId: string,
  payload: { title?: string; description?: string },
): Promise<ChatType> => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.patch<ApiResponse<BackendConversation>>(
        `/chats/group/${chatId}`,
        payload,
      );
      return mapConversation(handleApiResponse(response));
    });
  } catch (error) {
    return handleApiError(error);
  }
};

export const addAdminGroupMembers = async (
  chatId: string,
  memberIds: string[],
): Promise<ChatType> => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.post<ApiResponse<BackendConversation>>(
        `/chats/group/${chatId}/members`,
        { memberIds },
      );
      return mapConversation(handleApiResponse(response));
    });
  } catch (error) {
    return handleApiError(error);
  }
};

export const removeAdminGroupMember = async (
  chatId: string,
  userId: string,
): Promise<{ chatId: string; removedUserId: string }> => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.delete<
        ApiResponse<{ chatId: string; removedUserId: string }>
      >(`/chats/group/${chatId}/members/${userId}`);
      return handleApiResponse(response);
    });
  } catch (error) {
    return handleApiError(error);
  }
};

export const deleteChatForMe = async (
  chatId: string,
): Promise<{ chatId: string }> => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.delete<ApiResponse<{ chatId: string }>>(
        `/chats/${chatId}/me`,
        { withCredentials: true },
      );
      return handleApiResponse(response);
    });
  } catch (error) {
    return handleApiError(error);
  }
};

export const deleteChatForEveryone = async (
  chatId: string,
): Promise<{ chatId: string }> => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.delete<ApiResponse<{ chatId: string }>>(
        `/chats/chat/${chatId}`,
        { withCredentials: true },
      );
      return handleApiResponse(response);
    });
  } catch (error) {
    return handleApiError(error);
  }
};


export async function ringConversation(
  chatId: string,
): Promise<{ chatId: string; count: number }> {
  const response = await api.post<
    ApiResponse<{ chatId: string; count: number }>
  >(`/chats/${chatId}/ring`);
  return handleApiResponse<{ chatId: string; count: number }>(response);
}
