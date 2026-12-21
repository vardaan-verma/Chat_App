import {
  InfiniteData,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { markMessagesAsRead } from "@/services/message";
import { ChatType, MessagesPageData, StatusEnum } from "@/types";
import { queryKeys } from "@/lib/config";
import { useAppSelector } from "@/hooks";

export function useMarkAsReadMutation() {
  const queryClient = useQueryClient();
  const currentUserId = useAppSelector((state) => state.user.user?.id);

  return useMutation({
    mutationFn: markMessagesAsRead,
    onSuccess: (data) => {
      queryClient.setQueryData<InfiniteData<{ chats: ChatType[] }>>(
        queryKeys.chats.infinite(20),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              chats: page.chats.map((chat) =>
                chat._id === data.chatId
                  ? { ...chat, unreadCount: data.unreadCount }
                  : chat,
              ),
            })),
          };
        },
      );

      if (currentUserId && data.messageIds.length > 0) {
        const idSet = new Set(data.messageIds);
        queryClient.setQueryData<InfiniteData<MessagesPageData>>(
          queryKeys.messages.infinite(data.chatId, 20),
          (old) => {
            if (!old) return old;
            return {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                messages: page.messages.map((msg) => {
                  if (!idSet.has(msg._id)) return msg;
                  const alreadyRead = msg.readBy.some(
                    (r) => r.userId === currentUserId,
                  );
                  return {
                    ...msg,
                    readBy: alreadyRead
                      ? msg.readBy
                      : [
                          ...msg.readBy,
                          {
                            userId: currentUserId,
                            readAt: data.readAt as unknown as Date,
                          },
                        ],
                    status: StatusEnum.READ,
                  };
                }),
              })),
            };
          },
        );
      }
    },
  });
}
