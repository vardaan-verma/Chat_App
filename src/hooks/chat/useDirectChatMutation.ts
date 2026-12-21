import { InfiniteData, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  createOrGetAOneOnOneChat,
  deleteChatForEveryone,
  deleteChatForMe,
} from "@/services/chat";
import { useAppDispatch } from "@/hooks";
import { setCurrentChat } from "@/lib/redux/slices/current-chat-slice";
import { queryKeys } from "@/lib/config";
import { ChatType } from "@/types";
import { useRouter } from "next/navigation";

export function useCreateDirectChatMutation() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: createOrGetAOneOnOneChat,
    onSuccess: (data) => {
      dispatch(setCurrentChat(data));
      queryClient.setQueryData(queryKeys.chats.detail(data._id), data);
      router.push(`/chats?chat=${data._id}`);
    },
  });
}

export function useDeleteDirectChatMutation() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      chatId,
      forEveryone,
    }: {
      chatId: string;
      forEveryone: boolean;
    }) =>
      forEveryone ? deleteChatForEveryone(chatId) : deleteChatForMe(chatId),
    onSuccess: (_data, variables) => {
      dispatch(setCurrentChat(null));
      queryClient.removeQueries({
        queryKey: queryKeys.chats.detail(variables.chatId),
      });
      queryClient.removeQueries({
        queryKey: queryKeys.messages.infinite(variables.chatId, 20),
      });
      queryClient.setQueryData<InfiniteData<{ chats: ChatType[] }>>(
        queryKeys.chats.infinite(20),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              chats: page.chats.filter((c) => c._id !== variables.chatId),
            })),
          };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.chats.infinite(20),
      });
    },
    onError: (error) => {
      const msg =
        error && typeof error === "object" && "message" in error
          ? String((error as { message: unknown }).message)
          : "Failed to delete conversation.";
      toast.error(msg);
    },
  });
}
