import {
  api,
  handleApiResponse,
  handleApiError,
  withConnectionCheck,
} from "../api-client";
import {
  ApiResponse,
  AttachmentResponse,
  ChatType,
  MessageType,
} from "@/types";
import { BackendMessage, mapMessage } from "../chat/mappers";

// Pin a message in a chat
export const pinMessage = async ({
  chatId,
  messageId,
  token,
}: {
  chatId: string;
  token: string;
  messageId: string;
}): Promise<ChatType> => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.post<ApiResponse<ChatType>>(
        `/chats/${chatId}/pin/${messageId}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return handleApiResponse(response);
    });
  } catch (error) {
    return handleApiError(error);
  }
};

// Unpin a message in a chat
export const unpinMessage = async ({
  chatId,
  messageId,
  token,
}: {
  chatId: string;
  messageId: string;
  token: string;
}): Promise<ChatType> => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.delete<ApiResponse<ChatType>>(
        `/chats/${chatId}/pin/${messageId}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return handleApiResponse(response);
    });
  } catch (error) {
    return handleApiError(error);
  }
};

// Get all messages with pagination support
export const getAllMessages = async ({
  chatId,
  page,
  limit,
  before,
  after,
}: {
  chatId: string;
  token?: string;
  page?: number;
  limit?: number;
  before?: string;
  after?: string;
}): Promise<{
  messages: MessageType[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}> => {
  const params = new URLSearchParams();
  if (page !== undefined) params.append("page", page.toString());
  if (limit !== undefined) params.append("limit", limit.toString());
  if (before !== undefined) params.append("before", before);
  if (after !== undefined) params.append("after", after);

  const queryString = params.toString();
  const url = queryString
    ? `/messages/${chatId}?${queryString}`
    : `/messages/${chatId}`;

  try {
    return await withConnectionCheck(async () => {
      const response = await api.get<
        ApiResponse<{
          messages: BackendMessage[];
          pagination: {
            total: number;
            page: number;
            limit: number;
            hasMore: boolean;
          };
        }>
      >(url);
      const result = handleApiResponse(response);
      return {
        messages: result.messages.map(mapMessage),
        total: result.pagination.total,
        page: result.pagination.page,
        limit: result.pagination.limit,
        hasMore: result.pagination.hasMore,
      };
    });
  } catch (error) {
    return handleApiError(error);
  }
};

export const sendMessage = async ({
  chatId,
  content,
  attachments,
  replyToId,
  clientMessageId: providedClientMessageId,
  onUploadProgress,
  signal,
}: {
  chatId: string;
  content: string;
  token?: string;
  attachments?: Array<File | AttachmentResponse>;
  replyToId?: string;
  clientMessageId?: string;
  onUploadProgress?: (percent: number) => void;
  signal?: AbortSignal;
}) => {
  try {
    return await withConnectionCheck(async () => {
      const clientMessageId =
        providedClientMessageId ||
        (typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

      const fileAttachments = (attachments || []).filter(
        (f): f is File => typeof File !== "undefined" && f instanceof File,
      );

      if (fileAttachments.length > 0) {
        const formData = new FormData();
        formData.append("content", content);
        formData.append("clientMessageId", clientMessageId);
        if (replyToId) formData.append("replyToId", replyToId);
        for (const file of fileAttachments) {
          formData.append("attachments", file);
        }

        const response = await api.post<ApiResponse<BackendMessage>>(
          `/messages/${chatId}`,
          formData,
          {
            withCredentials: true,
            headers: {
              "Content-Type": "multipart/form-data",
            },
            signal,
            onUploadProgress: (evt: { loaded: number; total?: number }) => {
              if (onUploadProgress && evt.total) {
                onUploadProgress(Math.round((evt.loaded * 100) / evt.total));
              }
            },
          } as unknown as Parameters<typeof api.post>[2],
        );
        return mapMessage(handleApiResponse(response));
      }

      const response = await api.post<ApiResponse<BackendMessage>>(
        `/messages/${chatId}`,
        {
          content,
          replyToId,
          clientMessageId,
        },
        {
          withCredentials: true,
          signal,
        } as unknown as Parameters<typeof api.post>[2],
      );
      return mapMessage(handleApiResponse(response));
    });
  } catch (error) {
    return handleApiError(error);
  }
};

export const deleteMessage = async ({
  chatId,
  messageId,
  forEveryone,
}: {
  chatId: string;
  messageId: string;
  forEveryone?: boolean;
  token?: string;
}) => {
  try {
    return await withConnectionCheck(async () => {
      const url = forEveryone
        ? `/messages/${chatId}/${messageId}`
        : `/messages/${chatId}/${messageId}/me`;
      const response = await api.delete<
        ApiResponse<{ chatId: string; messageId: string }>
      >(url, { withCredentials: true });
      return handleApiResponse(response);
    });
  } catch (error) {
    return handleApiError(error);
  }
};

export const updateReaction = async ({
  chatId,
  messageId,
  emoji,
  token,
}: {
  chatId: string;
  messageId: string;
  emoji: string;
  token: string;
}): Promise<MessageType> => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.patch<ApiResponse<MessageType>>(
        `/messages/${chatId}/${messageId}/reaction`,
        { emoji },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return handleApiResponse(response);
    });
  } catch (error) {
    return handleApiError(error);
  }
};

// Edit a message
export const editMessage = async ({
  chatId,
  messageId,
  content,
  replyToId,
  token,
}: {
  chatId: string;
  messageId: string;
  content: string;
  replyToId?: string;
  token: string;
}) => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.patch<ApiResponse<MessageType>>(
        `/messages/${chatId}/${messageId}/edit`,
        { content, replyToId },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return handleApiResponse(response);
    });
  } catch (error) {
    return handleApiError(error);
  }
};

// Mark messages as read with improved error handling
export const markMessagesAsRead = async ({
  chatId,
  messageIds,
  token,
}: {
  chatId: string;
  messageIds?: string[];
  token?: string;
}): Promise<{
  chatId: string;
  readCount: number;
  unreadCount: number;
  messageIds: string[];
  readAt: string;
}> => {
  try {
    return await withConnectionCheck(async () => {
      const response = await api.post<
        ApiResponse<{
          chatId: string;
          readCount: number;
          unreadCount: number;
          messageIds: string[];
          readAt: string;
        }>
      >(
        `/messages/${chatId}/read`,
        { messageIds },
        token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
      );
      return handleApiResponse(response);
    });
  } catch (error) {
    return handleApiError(error);
  }
};
