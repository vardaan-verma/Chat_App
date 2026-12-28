import type { Middleware } from "@reduxjs/toolkit";
import { toast } from "sonner";
import {
  INITIALIZE_SOCKET,
  TERMINATE_SOCKET,
} from "@/lib/redux/chatSocketActions";
import {
  MessageType,
  ChatType,
  MessagesPageData,
  StatusEnum,
} from "@/types/ChatType";
import { getSocket } from "@/features/socket/connection";
import { ChatEventEnum } from "@/lib/socket-event";
import { InfiniteData } from "@tanstack/react-query";
import { queryKeys } from "@/lib/config";
import { setCurrentChat } from "../slices/current-chat-slice";
import { setUser } from "../slices/user-slice";
import { resolveBackendAvatarUrl } from "@/lib/avatars";
import { queryClient } from "@/lib/redux/middleware";
import {
  BackendConversation,
  BackendMessage,
  mapConversation,
  mapMessage,
} from "@/services/chat/mappers";

const attachedMessageSockets = new WeakSet<object>();
const countedUnreadMessageIds = new Set<string>();

export const messageEventsMiddleware: Middleware =
  (store) => (next) => (action) => {
    if (typeof action !== "object" || !action || !("type" in action)) {
      return next(action);
    }

    if (action.type === TERMINATE_SOCKET) {
      countedUnreadMessageIds.clear();
      return next(action);
    }

    if (action.type === INITIALIZE_SOCKET) {
      const socket = getSocket();
      if (socket && !attachedMessageSockets.has(socket)) {
        attachedMessageSockets.add(socket);

        socket.on(
          ChatEventEnum.MESSAGE_RECEIVED_EVENT,
          (rawMessage: MessageType | BackendMessage) => {
            const message: MessageType =
              "_id" in rawMessage ? rawMessage : mapMessage(rawMessage);
            const currentUserId = store.getState().user.user?.id;

            if (
              currentUserId &&
              message.sender.userId !== currentUserId &&
              socket.connected
            ) {
              socket.emit(ChatEventEnum.MESSAGE_DELIVERED_EVENT, {
                chatId: message.chatId,
                messageId: message._id,
              });
            }

            if (queryClient) {
              let alreadyKnownInCache = false;
              queryClient.setQueryData<InfiniteData<MessagesPageData>>(
                queryKeys.messages.infinite(message.chatId, 20),
                (old) => {
                  if (!old) return old;

                  const realMessageExists = old.pages.some((page) =>
                    page.messages.some(
                      (msg: MessageType) => msg._id === message._id,
                    ),
                  );

                  if (realMessageExists) {
                    alreadyKnownInCache = true;
                    return old;
                  }

                  let hasOptimisticMessage = false;
                  const newPages = old.pages.map((page) => ({
                    ...page,
                    messages: page.messages.map((msg) => {
                      const matchedByClientId =
                        Boolean(message.clientMessageId) &&
                        msg.clientMessageId === message.clientMessageId;
                      const matchedByContentFallback =
                        msg._id.startsWith("temp-") &&
                        !msg.clientMessageId &&
                        msg.content === message.content &&
                        msg.sender.userId === message.sender.userId &&
                        Math.abs(
                          new Date(msg.createdAt).getTime() -
                            new Date(message.createdAt).getTime(),
                        ) < 15000;

                      if (matchedByClientId || matchedByContentFallback) {
                        hasOptimisticMessage = true;
                        return message;
                      }
                      return msg;
                    }),
                  }));

                  if (hasOptimisticMessage) {
                    return { ...old, pages: newPages };
                  } else {
                    const addPages = [...old.pages];
                    if (addPages[0]) {
                      addPages[0] = {
                        ...addPages[0],
                        messages: [message, ...addPages[0].messages],
                      };
                    }
                    return { ...old, pages: addPages };
                  }
                },
              );

              const isIncomingUnread =
                Boolean(currentUserId) &&
                message.sender.userId !== currentUserId &&
                !message.readBy.some((r) => r.userId === currentUserId) &&
                !alreadyKnownInCache &&
                !countedUnreadMessageIds.has(message._id);

              if (isIncomingUnread) {
                countedUnreadMessageIds.add(message._id);
              }

              let foundChatInList = false;
              queryClient.setQueryData<InfiniteData<{ chats: ChatType[] }>>(
                queryKeys.chats.infinite(20),
                (old) => {
                  if (!old) return old;
                  let updatedChat: ChatType | null = null;
                  const strippedPages = old.pages.map((page) => ({
                    ...page,
                    chats: page.chats.filter((chat) => {
                      if (chat._id === message.chatId) {
                        foundChatInList = true;
                        const alreadyMatchesLast =
                          chat.lastMessage?._id === message._id;
                        updatedChat = {
                          ...chat,
                          lastMessage: message,
                          updatedAt: message.createdAt,
                          unreadCount:
                            isIncomingUnread && !alreadyMatchesLast
                              ? (chat.unreadCount || 0) + 1
                              : chat.unreadCount || 0,
                        };
                        return false;
                      }
                      return true;
                    }),
                  }));

                  if (!updatedChat) return old;
                  return {
                    ...old,
                    pages: strippedPages.map((page, idx) =>
                      idx === 0
                        ? { ...page, chats: [updatedChat!, ...page.chats] }
                        : page,
                    ),
                  };
                },
              );

              if (!foundChatInList) {
                void queryClient.invalidateQueries({
                  queryKey: queryKeys.chats.all,
                });
              }
            }
          },
        );

        socket.on(
          ChatEventEnum.MESSAGE_DELIVERED_EVENT,
          (data: { chatId: string; messageId: string }) => {
            if (!data?.chatId || !data?.messageId || !queryClient) return;
            queryClient.setQueryData<InfiniteData<MessagesPageData>>(
              queryKeys.messages.infinite(data.chatId, 20),
              (old) => {
                if (!old) return old;
                return {
                  ...old,
                  pages: old.pages.map((page) => ({
                    ...page,
                    messages: page.messages.map((msg) => {
                      if (
                        msg._id === data.messageId &&
                        msg.status !== StatusEnum.READ
                      ) {
                        return { ...msg, status: StatusEnum.DELIVERED };
                      }
                      return msg;
                    }),
                  })),
                };
              },
            );
          },
        );

        socket.on(
          ChatEventEnum.MESSAGE_READ_EVENT,
          (data: {
            chatId: string;
            userId: string;
            messageIds: string[];
            readAt: string;
            unreadCount?: number;
          }) => {
            if (!data?.chatId || !Array.isArray(data.messageIds) || !queryClient)
              return;
            const currentUserId = store.getState().user.user?.id;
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
                        (r) => r.userId === data.userId,
                      );
                      const readBy = alreadyRead
                        ? msg.readBy
                        : [
                            ...msg.readBy,
                            {
                              userId: data.userId,
                              readAt: data.readAt as unknown as Date,
                            },
                          ];
                      return {
                        ...msg,
                        readBy,
                        status: StatusEnum.READ,
                      };
                    }),
                  })),
                };
              },
            );

            // Only update the conversation list badge when THIS user read their own messages
            if (currentUserId && data.userId === currentUserId) {
              for (const mid of data.messageIds) {
                countedUnreadMessageIds.add(mid);
              }
              queryClient.setQueryData<InfiniteData<{ chats: ChatType[] }>>(
                queryKeys.chats.infinite(20),
                (old) => {
                  if (!old) return old;
                  return {
                    ...old,
                    pages: old.pages.map((page) => ({
                      ...page,
                      chats: page.chats.map((chat) => {
                        if (chat._id !== data.chatId) return chat;
                        const nextUnread =
                          typeof data.unreadCount === "number"
                            ? data.unreadCount
                            : Math.max(
                                0,
                                (chat.unreadCount || 0) - data.messageIds.length,
                              );
                        return { ...chat, unreadCount: nextUnread };
                      }),
                    })),
                  };
                },
              );
            }
          },
        );

        socket.on(
          ChatEventEnum.MESSAGE_REACTION_EVENT,
          (newMessage: MessageType) => {
            if (queryClient) {
              queryClient.setQueryData<InfiniteData<MessagesPageData>>(
                queryKeys.messages.infinite(newMessage.chatId, 20),
                (old) => {
                  if (!old) return;
                  const newPages = old.pages.map((page) => {
                    const newMessages: MessageType[] = page.messages.map(
                      (message) => {
                        return message._id === newMessage._id
                          ? newMessage
                          : message;
                      },
                    );
                    return { ...page, messages: newMessages };
                  });
                  return { ...old, pages: newPages };
                },
              );
            }
          },
        );

        socket.on(
          ChatEventEnum.MESSAGE_PINNED_EVENT,
          (data: { chatId: string; messageId: string }) => {
            if (queryClient) {
              queryClient.setQueryData<InfiniteData<MessagesPageData>>(
                queryKeys.messages.infinite(data.chatId, 20),
                (old) => {
                  if (!old) return old;

                  const newPages = old.pages.map((page) => ({
                    ...page,
                    messages: page.messages.map((msg: MessageType) =>
                      msg._id === data.messageId
                        ? { ...msg, isPinned: true }
                        : msg,
                    ),
                  }));

                  return { ...old, pages: newPages };
                },
              );
            }
          },
        );

        socket.on(
          ChatEventEnum.MESSAGE_UNPINNED_EVENT,
          (data: { chatId: string; messageId: string }) => {
            if (queryClient) {
              queryClient.setQueryData<InfiniteData<MessagesPageData>>(
                queryKeys.messages.infinite(data.chatId, 20),
                (old) => {
                  if (!old) return old;

                  const newPages = old.pages.map((page) => ({
                    ...page,
                    messages: page.messages.map((msg: MessageType) =>
                      msg._id === data.messageId
                        ? { ...msg, isPinned: false }
                        : msg,
                    ),
                  }));

                  return { ...old, pages: newPages };
                },
              );
            }
          },
        );

        socket.on(
          ChatEventEnum.MESSAGE_DELETE_EVENT,
          (data: { chatId: string; messageId: string }) => {
            if (queryClient) {
              queryClient.setQueryData<InfiniteData<MessagesPageData>>(
                queryKeys.messages.infinite(data.chatId, 20),
                (old) => {
                  if (!old) return old;

                  const newPages = old.pages.map((page) => ({
                    ...page,
                    messages: page.messages.filter(
                      (msg) => msg._id !== data.messageId,
                    ),
                  }));

                  return { ...old, pages: newPages };
                },
              );
              queryClient.setQueryData<InfiniteData<{ chats: ChatType[] }>>(
                queryKeys.chats.infinite(20),
                (old) => {
                  if (!old) return old;
                  const newPages = old.pages.map((page) => ({
                    ...page,
                    chats: page.chats.map((chat) => {
                      if (chat._id === data.chatId) {
                        return {
                          ...chat,
                          lastMessage:
                            chat.lastMessage?._id === data.messageId
                              ? null
                              : chat.lastMessage,
                        };
                      }
                      return chat;
                    }),
                  }));
                  return { ...old, pages: newPages };
                },
              );
              void queryClient.invalidateQueries({
                queryKey: queryKeys.chats.infinite(20),
              });
            }
          },
        );

        socket.on(
          ChatEventEnum.MESSAGE_EDITED_EVENT,
          (message: MessageType) => {
            if (queryClient) {
              queryClient.setQueryData<InfiniteData<MessagesPageData>>(
                queryKeys.messages.infinite(message.chatId, 20),
                (old) => {
                  if (!old) return old;

                  const newPages = old.pages.map((page) => {
                    const newMessages: MessageType[] = page.messages.map(
                      (msg) => (msg._id === message._id ? message : msg),
                    );
                    return { ...page, messages: newMessages };
                  });
                  return { ...old, pages: newPages };
                },
              );
              queryClient.setQueryData<InfiniteData<{ chats: ChatType[] }>>(
                queryKeys.chats.infinite(20),
                (old) => {
                  if (!old) return old;
                  const newPages = old.pages.map((page) => ({
                    ...page,
                    chats: page.chats.map((chat) => {
                      if (chat._id === message.chatId) {
                        return {
                          ...chat,
                          lastMessage:
                            chat.lastMessage?._id === message._id
                              ? message
                              : chat.lastMessage,
                        };
                      }
                      return chat;
                    }),
                  }));
                  return { ...old, pages: newPages };
                },
              );
            }
          },
        );

        socket.on(
          ChatEventEnum.NEW_CHAT_EVENT,
          (rawChat: ChatType | BackendConversation) => {
            const currentUserId = store.getState().user.user?.id;
            const chat: ChatType =
              "_id" in rawChat
                ? rawChat
                : mapConversation(rawChat, currentUserId);
            if (queryClient) {
              queryClient.setQueryData(queryKeys.chats.detail(chat._id), chat);
              queryClient.setQueryData<InfiniteData<{ chats: ChatType[] }>>(
                queryKeys.chats.infinite(20),
                (old) => {
                  if (!old) return old;
                  const alreadyListed = old.pages.some((p) =>
                    p.chats.some((c) => c._id === chat._id),
                  );
                  if (alreadyListed) return old;
                  const newPages = old.pages.map((page, idx) =>
                    idx === 0
                      ? { ...page, chats: [chat, ...page.chats] }
                      : page,
                  );
                  return { ...old, pages: newPages };
                },
              );
            }
          },
        );

        socket.on(
          ChatEventEnum.CHAT_UPDATED_EVENT,
          (rawChat: ChatType | BackendConversation) => {
            const currentUserId = store.getState().user.user?.id;
            const chat: ChatType =
              "_id" in rawChat
                ? rawChat
                : mapConversation(rawChat, currentUserId);
            if (queryClient) {
              queryClient.setQueryData(queryKeys.chats.detail(chat._id), chat);
              queryClient.setQueryData<InfiniteData<{ chats: ChatType[] }>>(
                queryKeys.chats.infinite(20),
                (old) => {
                  if (!old) return old;
                  const newPages = old.pages.map((page) => ({
                    ...page,
                    chats: page.chats.map((c) =>
                      c._id === chat._id ? chat : c,
                    ),
                  }));
                  return { ...old, pages: newPages };
                },
              );
            }
          },
        );

        const removeChatFromCache = (deletedId: string) => {
          if (store.getState().currentChat.currentChat?._id === deletedId) {
            store.dispatch(setCurrentChat(null));
          }
          if (queryClient) {
            queryClient.removeQueries({
              queryKey: queryKeys.chats.detail(deletedId),
            });
            queryClient.removeQueries({
              queryKey: queryKeys.messages.infinite(deletedId, 20),
            });
            queryClient.setQueryData<InfiniteData<{ chats: ChatType[] }>>(
              queryKeys.chats.infinite(20),
              (old) => {
                if (!old) return old;
                const newPages = old.pages.map((page) => ({
                  ...page,
                  chats: page.chats.filter((c) => c._id !== deletedId),
                }));
                return { ...old, pages: newPages };
              },
            );
          }
        };

        socket.on(
          ChatEventEnum.CHAT_DELETED_EVENT,
          (raw: ChatType | { chatId?: string; _id?: string }) => {
            const deletedId =
              (raw as { chatId?: string }).chatId ||
              (raw as { _id?: string })._id;
            if (deletedId) {
              removeChatFromCache(deletedId);
            }
          },
        );

        socket.on(
          ChatEventEnum.REMOVED_FROM_CHAT,
          (raw: { chatId?: string; _id?: string }) => {
            const removedId = raw?.chatId || raw?._id;
            if (removedId) {
              removeChatFromCache(removedId);
            }
          },
        );

        socket.on(ChatEventEnum.PAYMENT_UPDATED_EVENT, () => {
          queryClient?.invalidateQueries({ queryKey: queryKeys.payments.all });
        });

        socket.on(ChatEventEnum.PAYMENT_QR_UPDATED_EVENT, () => {
          queryClient?.invalidateQueries({ queryKey: queryKeys.payments.all });
        });

        socket.on(
          ChatEventEnum.ADMIN_RING_EVENT,
          (payload: { title?: string; body?: string; fromName?: string }) => {
            if (typeof window !== "undefined") {
              window.dispatchEvent(
                new CustomEvent("insuretalk:ring", { detail: payload }),
              );
            }
          },
        );

        socket.on(
          ChatEventEnum.USER_AVATAR_UPDATED_EVENT,
          (payload: {
            userId?: string;
            avatarId?: string | null;
            avatarUrl?: string | null;
          }) => {
            if (!payload?.userId) return;
            const resolvedUrl = resolveBackendAvatarUrl(
              payload.avatarUrl,
              payload.avatarId,
            );

            const state = store.getState();
            const currentUser = state.user.user;
            if (currentUser && currentUser.id === payload.userId) {
              store.dispatch(
                setUser({
                  ...currentUser,
                  avatarId:
                    payload.avatarId !== undefined
                      ? payload.avatarId
                      : currentUser.avatarId,
                  avatarUrl: resolvedUrl,
                }),
              );
            }

            const activeChat = state.currentChat.currentChat;
            if (
              activeChat &&
              activeChat.participants.some(
                (p: { userId: string }) => p.userId === payload.userId,
              )
            ) {
              const updatedParticipants = activeChat.participants.map(
                (p: { userId: string; name?: string; avatarUrl?: string; role?: string; joinedAt?: Date }) =>
                  p.userId === payload.userId
                    ? { ...p, avatarUrl: resolvedUrl }
                    : p,
              );
              const isDirectPeer =
                activeChat.type === "direct" && payload.userId !== currentUser?.id;
              store.dispatch(
                setCurrentChat({
                  ...activeChat,
                  ...(isDirectPeer ? { avatarUrl: resolvedUrl } : {}),
                  participants: updatedParticipants,
                }),
              );
            }

            queryClient?.invalidateQueries({ queryKey: queryKeys.chats.all });
            queryClient?.invalidateQueries({ queryKey: ["messages"] });
            queryClient?.invalidateQueries({ queryKey: ["admin"] });
          },
        );

        socket.on(
          "workUpdated",
          (payload: {
            eventType?: string;
            work?: {
              customerName?: string;
              vehicleNumber?: string;
              services?: string[];
              amountInr?: number;
            };
          }) => {
            if (payload?.eventType === "WORK_COMPLETED" && payload.work) {
              toast.success(
                `Work Completed: ${payload.work.vehicleNumber || ""} (${payload.work.customerName || "Work"}) — ₹${payload.work.amountInr ?? ""}`,
              );
            }
          },
        );
      }
    }
    return next(action);
  };
