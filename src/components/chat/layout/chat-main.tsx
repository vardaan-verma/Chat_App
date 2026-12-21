"use client";
import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ConnectionState } from "@/types";
import {
  useIsMobile,
  useAppDispatch,
  useAppSelector,
  useFetchChatsInfiniteQuery,
  useTypingIndicator,
} from "@/hooks";
import { RefreshCw, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { setCurrentChat } from "@/lib/redux/slices/current-chat-slice";
import {
  INITIALIZE_SOCKET,
  JOIN_CHAT_ROOM,
  LEAVE_CHAT_ROOM,
} from "@/lib/redux/chatSocketActions";
import {
  ChatDetails,
  ChatHeader,
  MessageInput,
  MessageList,
  TypingIndicator,
} from "@/components";
import { Button, ResizablePanel } from "@/components/ui";
import { useI18n } from "@/context/I18nProvider";
import { getSocket } from "@/features/socket/connection";

export function ChatMain() {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();
  const [showDetails, setShowDetails] = useState(false);
  const currentChat = useAppSelector((state) => state.currentChat.currentChat);
  const connectionState = useAppSelector(
    (state) => state.connection.connectionState,
  );
  const token = useAppSelector((state) => state.user.token);
  const { data } = useFetchChatsInfiniteQuery();
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector((state) => state.user.user?.id);

  useEffect(() => {
    if (currentChat?._id) {
      dispatch({
        type: JOIN_CHAT_ROOM,
        payload: { chatId: currentChat._id },
      });
      router.push(`/chats?chat=${currentChat._id}`);
    }
    return () => {
      if (currentChat?._id) {
        dispatch({
          type: LEAVE_CHAT_ROOM,
          payload: { chatId: currentChat._id },
        });
      }
    };
  }, [currentChat?._id, dispatch, router]);

  const allChats = useMemo(
    () => data?.pages.flatMap((page) => page.chats) ?? [],
    [data],
  );
  const chatIdFromUrl = searchParams.get("chat");
  const isClosingRef = useRef(false);

  useEffect(() => {
    if (!chatIdFromUrl) {
      isClosingRef.current = false;
      return;
    }
    if (
      !isClosingRef.current &&
      !currentChat &&
      chatIdFromUrl &&
      allChats.length > 0
    ) {
      const found = allChats.find((c) => c._id === chatIdFromUrl);
      if (found) {
        dispatch(setCurrentChat(found));
      }
    }
  }, [currentChat, chatIdFromUrl, allChats, dispatch]);

  const chat =
    allChats.find((c) => c._id === currentChat?._id) || currentChat || null;

  const { typingUserIds } = useTypingIndicator({
    chatId: currentChat?._id || null,
    currentUserId: currentUserId || "",
  });

  const toggleDetails = useCallback(() => {
    setShowDetails((prev) => !prev);
  }, []);

  const handleBack = useCallback(() => {
    isClosingRef.current = true;
    setShowDetails(false);
    dispatch(setCurrentChat(null));
    router.replace("/chats");
  }, [router, dispatch]);

  const handleManualReconnect = useCallback(() => {
    const socket = getSocket();
    if (socket) {
      socket.connect();
    } else if (token) {
      dispatch({ type: INITIALIZE_SOCKET, payload: { token } });
    }
  }, [dispatch, token]);

  if (!chat) {
    return (
      <ResizablePanel
        className={cn(
          "h-full flex items-center justify-center",
          !currentChat && "hidden md:flex",
        )}
        minSize={30}
        defaultSize={70}
        maxSize={70}
      >
        <div className="hidden md:flex flex-1 items-center justify-center">
          <p className="text-muted-foreground">{t.chats.noChatSelected}</p>
        </div>
      </ResizablePanel>
    );
  }

  return (
    <ResizablePanel minSize={50} defaultSize={70}>
      <motion.div
        className="flex flex-1 flex-col h-full bg-background"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        key={chat._id}
      >
        <ChatHeader
          chat={chat}
          userId={currentUserId!}
          onToggleDetails={toggleDetails}
          onBack={isMobile ? handleBack : undefined}
        />

        {connectionState === ConnectionState.CONNECTING && (
          <div className="mx-4 mt-2 px-3 py-1.5 text-xs bg-muted text-muted-foreground rounded-md flex self-center items-center gap-2">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            <span>{t.chats.connectingBanner}</span>
          </div>
        )}

        {(connectionState === ConnectionState.RECONNECTING ||
          connectionState === ConnectionState.DISCONNECTED) && (
          <div className="mx-4 mt-2 px-3 py-1.5 text-xs bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 rounded-md flex self-center items-center gap-2">
            <RefreshCw className="h-3.5 w-3.5 animate-spin shrink-0" />
            <span>{t.chats.reconnectingBanner}</span>
          </div>
        )}

        {connectionState === ConnectionState.FAILED && (
          <div className="mx-4 mt-2 px-3 py-2 text-xs bg-destructive/15 text-destructive rounded-md flex self-center items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{t.chats.connectionLost}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-6 px-2 text-xs"
              onClick={handleManualReconnect}
            >
              {t.chats.retryConnection}
            </Button>
          </div>
        )}

        <div className="flex flex-1 overflow-hidden">
          <div className="flex flex-1 flex-col h-full">
            <div className="flex-1 pl-4 overflow-hidden">
              <MessageList participants={chat.participants} />
            </div>

            <AnimatePresence>
              {typingUserIds.length > 0 && (
                <TypingIndicator
                  isTyping={typingUserIds.length > 0}
                  typingUserIds={typingUserIds}
                  participants={chat.participants}
                />
              )}
            </AnimatePresence>

            <MessageInput participants={chat.participants} />
          </div>
          {showDetails && (
            <ChatDetails
              isAdmin={chat.admin === currentUserId}
              chat={chat}
              onClose={toggleDetails}
            />
          )}
        </div>
      </motion.div>
    </ResizablePanel>
  );
}
