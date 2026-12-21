import {
  InfiniteData,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { ChatType, MessagesPageData, MessageType, StatusEnum } from "@/types";
import { queryKeys } from "@/lib/config";
import { useAppSelector } from "@/hooks";
import { sendMessage } from "@/services/message/message-operations";

function createClientMessageId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function useSendMessageMutation() {
  const queryClient = useQueryClient();
  const sender = useAppSelector((state) => state.user.user!);
  return useMutation({
    mutationFn: async (variable: {
      chatId: string;
      content: string;
      clientMessageId?: string;
      token?: string;
      attachments?: File[];
      replyToId?: string;
      onUploadProgress?: (percent: number) => void;
      signal?: AbortSignal;
    }) => {
      return sendMessage({
        chatId: variable.chatId,
        content: variable.content,
        clientMessageId: variable.clientMessageId,
        attachments: variable.attachments,
        replyToId: variable.replyToId,
        onUploadProgress: variable.onUploadProgress,
        signal: variable.signal,
      });
    },
    onMutate: async (variable) => {
      const { chatId, content, replyToId, attachments = [] } = variable;
      const clientMessageId =
        variable.clientMessageId || createClientMessageId();
      variable.clientMessageId = clientMessageId;

      await queryClient.cancelQueries({
        queryKey: queryKeys.messages.infinite(chatId, 20),
      });
      const previousMessages = queryClient.getQueryData(
        queryKeys.messages.infinite(chatId, 20),
      );

      const placeholderAttachments = attachments.map((file) => ({
        name: file.name,
        url: "",
        size: String(file.size),
        type: file.type.startsWith("image/")
          ? ("image" as const)
          : file.type.startsWith("video/")
            ? ("video" as const)
            : ("raw" as const),
        public_id: "",
      }));

      const optimisticMessage: MessageType = {
        _id: `temp-${clientMessageId}`,
        clientMessageId,
        pendingFiles: attachments,
        chatId,
        content,
        createdAt: new Date(),
        updatedAt: new Date(),
        reactions: [],
        replyToId: replyToId,
        sender: {
          avatarUrl: sender?.avatarUrl || "",
          userId: sender?.id || "",
          name: sender?.name || sender?.username || "You",
        },
        receivers: [],
        attachments: placeholderAttachments,
        status: StatusEnum.SENDING,
        isPinned: false,
        edited: {
          isEdited: false,
          editedAt: new Date(),
        },
        edits: [],
        readBy: [],
        deletedFor: [],
      };

      queryClient.setQueryData<InfiniteData<MessagesPageData>>(
        queryKeys.messages.infinite(chatId, 20),
        (old) => {
          if (!old) return old;
          const existingFailed = old.pages.some((page) =>
            page.messages.some(
              (m) => m.clientMessageId === clientMessageId,
            ),
          );

          if (existingFailed) {
            return {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                messages: page.messages.map((m) =>
                  m.clientMessageId === clientMessageId
                    ? { ...m, status: StatusEnum.SENDING }
                    : m,
                ),
              })),
            };
          }

          const newPages = [...old.pages];
          if (newPages[0]) {
            newPages[0] = {
              ...newPages[0],
              messages: [optimisticMessage, ...newPages[0].messages],
            };
          }
          return { ...old, pages: newPages };
        },
      );

      queryClient.setQueryData<InfiniteData<{ chats: ChatType[] }>>(
        queryKeys.chats.infinite(20),
        (old) => {
          if (!old) return old;
          const newChats = old.pages.map((page) => ({
            ...page,
            chats: page.chats.map((chat) =>
              chat._id === chatId
                ? { ...chat, lastMessage: optimisticMessage }
                : chat,
            ),
          }));
          return { ...old, pages: newChats };
        },
      );

      return { previousMessages, optimisticMessage, clientMessageId };
    },
    onError: (error, variables, context) => {
      if (context?.clientMessageId) {
        queryClient.setQueryData<InfiniteData<MessagesPageData>>(
          queryKeys.messages.infinite(variables.chatId, 20),
          (old) => {
            if (!old) return old;
            return {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                messages: page.messages.map((msg) =>
                  msg.clientMessageId === context.clientMessageId ||
                  msg._id === context.optimisticMessage._id
                    ? { ...msg, status: StatusEnum.FAILED }
                    : msg,
                ),
              })),
            };
          },
        );
      }
      console.error("Error sending message:", error);
    },
    onSuccess: (data, variables, context) => {
      queryClient.setQueryData<InfiniteData<MessagesPageData>>(
        queryKeys.messages.infinite(variables.chatId, 20),
        (old) => {
          if (!old || !context?.optimisticMessage) return old;
          const realMessageExists = old.pages.some((page) =>
            page.messages.some((msg) => msg._id === data._id),
          );

          if (realMessageExists) {
            return {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                messages: page.messages.filter(
                  (msg) =>
                    msg._id !== context.optimisticMessage._id &&
                    msg.clientMessageId !== context.clientMessageId,
                ),
              })),
            };
          }

          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              messages: page.messages.map((msg) =>
                msg._id === context.optimisticMessage._id ||
                (context.clientMessageId &&
                  msg.clientMessageId === context.clientMessageId)
                  ? data
                  : msg,
              ),
            })),
          };
        },
      );

      queryClient.setQueryData<InfiniteData<{ chats: ChatType[] }>>(
        queryKeys.chats.infinite(20),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              chats: page.chats.map((chat) =>
                chat._id === variables.chatId
                  ? { ...chat, lastMessage: data }
                  : chat,
              ),
            })),
          };
        },
      );
    },
  });
}
