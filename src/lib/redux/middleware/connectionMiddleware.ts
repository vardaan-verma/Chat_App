import type { Middleware } from "@reduxjs/toolkit";
import { setConnectionState } from "@/lib/redux/slices/connection-slice";
import { clearAuth } from "@/lib/redux/slices/user-slice";
import { setCurrentChat } from "@/lib/redux/slices/current-chat-slice";
import { ConnectionState } from "@/types";
import {
  INITIALIZE_SOCKET,
  TERMINATE_SOCKET,
  InitializeSocketPayload,
} from "@/lib/redux/chatSocketActions";
import {
  initializeSocket,
  getSocket,
  disconnectSocket,
} from "@/features/socket/connection";
import { emitUserOnline } from "@/features/socket/events";
import { ChatEventEnum } from "@/lib/socket-event";
import { fetchCurrentUser } from "@/services/auth/auth-operations";
import { queryClient } from "@/lib/redux/middleware";
import { queryKeys } from "@/lib/config";

const attachedSockets = new WeakSet<object>();

export const connectionMiddleware: Middleware =
  (store) => (next) => (action) => {
    if (typeof action !== "object" || !action || !("type" in action)) {
      return next(action);
    }

    switch (action.type) {
      case INITIALIZE_SOCKET: {
        const existing = getSocket();
        const isExistingActive = Boolean(
          existing &&
            (existing.connected ||
              (existing as unknown as { active?: boolean }).active),
        );

        const { token } = (
          action as unknown as { payload: InitializeSocketPayload }
        ).payload;

        if (!token) {
          return next(action);
        }

        if (isExistingActive && existing && attachedSockets.has(existing)) {
          return next(action);
        }

        const socket = initializeSocket(token);
        if (attachedSockets.has(socket)) {
          return next(action);
        }
        attachedSockets.add(socket);

        let hasConnectedOnce = false;
        let authCheckInFlight = false;

        if (!socket.connected) {
          store.dispatch(setConnectionState(ConnectionState.CONNECTING));
        }

        const verifyAuthOrTerminate = async () => {
          if (authCheckInFlight) return;
          authCheckInFlight = true;
          try {
            await fetchCurrentUser();
            // Session is still valid; ensure socket continues reconnecting
            const current = getSocket();
            if (current && !current.connected) {
              store.dispatch(setConnectionState(ConnectionState.RECONNECTING));
              current.connect();
            }
          } catch (err: unknown) {
            const status =
              err && typeof err === "object" && "statusCode" in err
                ? Number((err as { statusCode?: unknown }).statusCode)
                : 0;
            if (status === 401 || status === 403) {
              store.dispatch({ type: TERMINATE_SOCKET });
              store.dispatch(clearAuth());
            }
          } finally {
            authCheckInFlight = false;
          }
        };

        socket.on("connect", () => {
          const isReconnect = hasConnectedOnce;
          hasConnectedOnce = true;

          store.dispatch(setConnectionState(ConnectionState.CONNECTED));
          emitUserOnline();

          const currentChat = store.getState().currentChat.currentChat;
          if (currentChat?._id) {
            socket.emit(
              ChatEventEnum.JOIN_CHAT_EVENT,
              { chatId: currentChat._id },
              (response: { ok?: boolean; success?: boolean }) => {
                if (response && response.ok === false && response.success === false) {
                  store.dispatch(setCurrentChat(null));
                }
              },
            );
          }

          if (isReconnect && queryClient) {
            void queryClient.invalidateQueries({
              queryKey: queryKeys.chats.all,
            });
            void queryClient.invalidateQueries({
              queryKey: queryKeys.payments.all,
            });
            if (currentChat?._id) {
              void queryClient.invalidateQueries({
                queryKey: queryKeys.messages.infinite(currentChat._id, 20),
              });
            }
          }
        });

        socket.on("connect_error", (error: Error) => {
          const msg = error?.message || "";
          if (
            msg.includes("Authentication required") ||
            msg.includes("Invalid or expired session")
          ) {
            void verifyAuthOrTerminate();
            return;
          }
          store.dispatch(setConnectionState(ConnectionState.RECONNECTING));
        });

        socket.on("disconnect", (reason: string) => {
          if (reason === "io client disconnect") {
            store.dispatch(setConnectionState(ConnectionState.DISCONNECTED));
            return;
          }

          if (reason === "io server disconnect") {
            store.dispatch(setConnectionState(ConnectionState.RECONNECTING));
            void verifyAuthOrTerminate();
            return;
          }

          // Transport drop / ping timeout -> Socket.IO retries automatically
          store.dispatch(setConnectionState(ConnectionState.RECONNECTING));
        });

        socket.io.on("reconnect_attempt", () => {
          store.dispatch(setConnectionState(ConnectionState.RECONNECTING));
        });

        socket.io.on("reconnect_error", () => {
          store.dispatch(setConnectionState(ConnectionState.RECONNECTING));
        });

        socket.io.on("reconnect_failed", () => {
          store.dispatch(setConnectionState(ConnectionState.FAILED));
        });

        socket.on(ChatEventEnum.SOCKET_ERROR_EVENT, (errMsg: unknown) => {
          console.warn("Socket room/operation notice:", errMsg);
        });

        break;
      }
      case TERMINATE_SOCKET: {
        disconnectSocket();
        store.dispatch(setConnectionState(ConnectionState.DISCONNECTED));
        break;
      }
    }

    return next(action);
  };
