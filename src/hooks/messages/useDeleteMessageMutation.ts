import {
  InfiniteData,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/lib/config";
import { ChatType, MessageType, MessagesPageData } from "@/types";
import { deleteMessage } from "@/services/message/message-operations";

export function useDeleteMessageMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      message,
      forEveryone,
    }: {
      message: MessageType;
      forEveryone: boolean;
      token?: string;
    }) => {
      return deleteMessage({
        chatId: message.chatId,
        messageId: message._id,
        forEveryone,
      });
    },
    onMutate: async (variable) => {
      const { message } = variable;
      const chatId = message.chatId;
      const messageId = message._id;
      await queryClient.cancelQueries({
        queryKey: queryKeys.messages.infinite(chatId, 20),
      });

      const previousMessages = queryClient.getQueryData(
        queryKeys.messages.infinite(chatId, 20),
      );
      const previousChats = queryClient.getQueryData(
        queryKeys.chats.infinite(20),
      );

      queryClient.setQueryData<InfiniteData<MessagesPageData>>(
        queryKeys.messages.infinite(chatId, 20),
        (old) => {
          if (!old) return;

          const newPages = old.pages.map((page: MessagesPageData) => ({
            ...page,
            messages: page.messages.filter((m) => m._id !== messageId),
          }));
          return { ...old, pages: newPages };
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
              chats: page.chats.map((c) =>
                c._id === chatId && c.lastMessage?._id === messageId
                  ? { ...c, lastMessage: null }
                  : c,
              ),
            })),
          };
        },
      );

      return { previousMessages, previousChats };
    },
    onSuccess: (_data, variable) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.chats.infinite(20),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.messages.infinite(variable.message.chatId, 20),
      });
    },
    onError: (error, variable, context) => {
      const msg =
        error && typeof error === "object" && "message" in error
          ? String((error as { message: unknown }).message)
          : "Failed to delete message.";
      toast.error(msg);
      if (context?.previousMessages) {
        queryClient.setQueryData(
          queryKeys.messages.infinite(variable.message.chatId, 20),
          context.previousMessages,
        );
      }
      if (context?.previousChats) {
        queryClient.setQueryData(
          queryKeys.chats.infinite(20),
          context.previousChats,
        );
      }
    },
  });
}
