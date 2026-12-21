import { InfiniteData, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  updateGroupChat,
  addNewParticipantInGroupChat,
  removeParticipantFromGroupChat,
  leaveGroupChat,
  deleteChatForEveryone,
  deleteChatForMe,
} from "@/services/chat";
import { queryKeys } from "@/lib/config";
import { createGroup } from "@/actions/user";
import { useAppDispatch } from "@/hooks";
import { setCurrentChat } from "@/lib/redux/slices/current-chat-slice";
import { ChatType } from "@/types";

export function useCreateGroupChatMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createGroup,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.infinite(20) });
      queryClient.setQueryData(queryKeys.chats.detail(data._id), data);
    },
  });
}

export function useUpdateGroupChatMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateGroupChat,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.infinite(20) });
      queryClient.invalidateQueries({
        queryKey: queryKeys.groupChat.detail(data._id),
      });
      queryClient.setQueryData(queryKeys.chats.detail(data._id), data);
    },
  });
}

export function useDeleteGroupChatMutation() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  return useMutation({
    mutationFn: ({
      chatId,
      forEveryone = false,
    }: {
      chatId: string;
      forEveryone?: boolean;
      token?: string;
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
          : "Failed to delete group.";
      toast.error(msg);
    },
  });
}

export function useAddParticipantMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addNewParticipantInGroupChat,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.infinite(20) });
      queryClient.setQueryData(queryKeys.groupChat.detail(data._id), data);
    },
  });
}

export function useRemoveParticipantMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeParticipantFromGroupChat,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.infinite(20) });
      queryClient.setQueryData(queryKeys.groupChat.detail(data._id), data);
    },
  });
}

export function useLeaveGroupChatMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: leaveGroupChat,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.chats.infinite(20) });
      queryClient.setQueryData(queryKeys.groupChat.detail(data._id), data);
    },
  });
}
