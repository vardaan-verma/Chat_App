import type { Middleware } from "@reduxjs/toolkit";
import {
  setOnlineUserIds,
  addOnlineUser,
  removeOnlineUser,
} from "@/lib/redux/slices/online-users-slice";
import { getSocket } from "@/features/socket/connection";
import { ChatEventEnum } from "@/lib/socket-event";
import { INITIALIZE_SOCKET } from "@/lib/redux/chatSocketActions";

const attachedOnlineSockets = new WeakSet<object>();

export const onlineStatusMiddleware: Middleware =
  (store) => (next) => (action) => {
    if (typeof action !== "object" || !action || !("type" in action)) {
      return next(action);
    }

    if (action.type === INITIALIZE_SOCKET) {
      const socket = getSocket();
      if (socket && !attachedOnlineSockets.has(socket)) {
        attachedOnlineSockets.add(socket);

        socket.on(
          ChatEventEnum.ONLINE_USERS_LIST_EVENT,
          (data: { onlineUserIds?: string[] } | string[]) => {
            const ids = Array.isArray(data)
              ? data
              : Array.isArray(data?.onlineUserIds)
                ? data.onlineUserIds
                : [];
            store.dispatch(setOnlineUserIds(ids));
          },
        );

        socket.on(
          ChatEventEnum.USER_IS_ONLINE_EVENT,
          (data: { userId: string }) => {
            if (data?.userId) {
              store.dispatch(addOnlineUser(data.userId));
            }
          },
        );

        socket.on(
          ChatEventEnum.USER_IS_OFFLINE_EVENT,
          (data: { userId: string }) => {
            if (data?.userId) {
              store.dispatch(removeOnlineUser(data.userId));
            }
          },
        );
      }
    }

    return next(action);
  };
