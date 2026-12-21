import type { Middleware } from "@reduxjs/toolkit";
import { emitJoinChat, emitLeaveChat } from "@/features/socket/events";
import {
  JOIN_CHAT_ROOM,
  LEAVE_CHAT_ROOM,
  JoinChatPayload,
} from "@/lib/redux/chatSocketActions";

export const chatRoomMiddleware: Middleware = () => (next) => (action) => {
  if (typeof action !== "object" || !action || !("type" in action)) {
    return next(action);
  }

  switch (action.type) {
    case JOIN_CHAT_ROOM: {
      const { chatId } = (action as unknown as { payload: JoinChatPayload })
        .payload;
      emitJoinChat(chatId);
      break;
    }
    case LEAVE_CHAT_ROOM: {
      const { chatId } = (action as unknown as { payload: JoinChatPayload })
        .payload;
      emitLeaveChat(chatId);
      break;
    }
  }

  return next(action);
};
