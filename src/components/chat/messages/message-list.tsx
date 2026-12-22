"use client";

import { groupMessagesByDate } from "@/lib/utils/groupMessageByDate";
import { ParticipantsType } from "@/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { DateDivider, MessageItem } from "@/components";
import {
  useAppSelector,
  useFetchChatsInfiniteQuery,
  useMarkAsReadMutation,
  useMessagesInfiniteQuery,
} from "@/hooks";
import { Button, ScrollArea } from "@/components/ui";
import { useI18n } from "@/context/I18nProvider";

interface MessageListProps {
  participants: ParticipantsType[];
}

const BOTTOM_THRESHOLD_PX = 80;

export function MessageList({ participants }: MessageListProps) {
  const { t } = useI18n();
  const currentUserId = useAppSelector((state) => state.user.user?.id);
  const chatId = useAppSelector((state) => state.currentChat.currentChat?._id);
  const token = useAppSelector((state) => state.user.token);
  const { data: chatsData } = useFetchChatsInfiniteQuery();
  const currentChatUnreadCount = useMemo(() => {
    if (!chatId || !chatsData?.pages) return 0;
    for (const page of chatsData.pages) {
      const found = page.chats.find((c) => c._id === chatId);
      if (found) return found.unreadCount || 0;
    }
    return 0;
  }, [chatId, chatsData]);
  const { mutate: markAsReadMutation } = useMarkAsReadMutation();
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useMessagesInfiniteQuery(chatId || "", 20);

  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const topTrigger = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const isAtBottomRef = useRef<boolean>(true);
  const [isAtBottom, setIsAtBottom] = useState<boolean>(true);
  const [unseenBelowCount, setUnseenBelowCount] = useState<number>(0);

  const prevScrollHeightRef = useRef<number>(0);
  const prevNewestIdRef = useRef<string | undefined>(undefined);
  const prevChatIdRef = useRef<string | undefined>(undefined);
  const lastMarkedKeyRef = useRef<string>("");

  const getViewport = useCallback((): HTMLDivElement | null => {
    return (
      (scrollAreaRef.current?.querySelector(
        "[data-radix-scroll-area-viewport]",
      ) as HTMLDivElement | null) || null
    );
  }, []);

  const checkIsAtBottom = useCallback((vp: HTMLDivElement | null): boolean => {
    if (!vp) return true;
    return vp.scrollHeight - vp.scrollTop - vp.clientHeight <= BOTTOM_THRESHOLD_PX;
  }, []);

  const allPages = useMemo(() => data?.pages ?? [], [data]);
  const messages = useMemo(
    () => allPages.flatMap((page) => page.messages) ?? [],
    [allPages],
  );
  const groupedMessages = useMemo(
    () => groupMessagesByDate(messages),
    [messages],
  );

  const unreadIncomingIds = useMemo(() => {
    if (!currentUserId) return [];
    return messages
      .filter(
        (msg) =>
          !msg._id.startsWith("temp-") &&
          msg.sender.userId !== currentUserId &&
          !msg.readBy.some((r) => r.userId === currentUserId),
      )
      .map((msg) => msg._id);
  }, [messages, currentUserId]);

  const markVisibleUnreadAsRead = useCallback(() => {
    if (
      !chatId ||
      !currentUserId ||
      !isAtBottomRef.current ||
      messages.length === 0 ||
      (typeof document !== "undefined" && document.hidden)
    ) {
      return;
    }

    if (unreadIncomingIds.length === 0 && currentChatUnreadCount === 0) {
      setUnseenBelowCount(0);
      return;
    }

    const newestId = messages[0]?._id || "";
    const key = `${chatId}:${newestId}:${unreadIncomingIds.length}:${currentChatUnreadCount}`;
    if (lastMarkedKeyRef.current === key) return;
    lastMarkedKeyRef.current = key;

    markAsReadMutation({
      chatId,
      token: token || undefined,
    });
    setUnseenBelowCount(0);
  }, [
    chatId,
    currentUserId,
    messages,
    unreadIncomingIds,
    currentChatUnreadCount,
    markAsReadMutation,
    token,
  ]);

  // Reset scroll state cleanly when switching conversations
  useEffect(() => {
    if (prevChatIdRef.current !== chatId) {
      prevChatIdRef.current = chatId;
      isAtBottomRef.current = true;
      setIsAtBottom(true);
      setUnseenBelowCount(0);
      prevNewestIdRef.current = undefined;
      lastMarkedKeyRef.current = "";

      requestAnimationFrame(() => {
        const vp = getViewport();
        if (vp) {
          vp.scrollTop = vp.scrollHeight;
        }
      });
    }
  }, [chatId, getViewport]);

  // Track viewport scrolling & trigger read receipts when user reaches bottom
  useEffect(() => {
    const vp = getViewport();
    if (!vp) return;

    const handleScroll = () => {
      const atBottom = checkIsAtBottom(vp);
      isAtBottomRef.current = atBottom;
      setIsAtBottom(atBottom);
      if (atBottom) {
        markVisibleUnreadAsRead();
      }
    };

    const handleVisibility = () => {
      if (!document.hidden && isAtBottomRef.current) {
        markVisibleUnreadAsRead();
      }
    };

    vp.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      vp.removeEventListener("scroll", handleScroll);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [getViewport, checkIsAtBottom, markVisibleUnreadAsRead]);

  // Observe top trigger for loading older messages
  useEffect(() => {
    const vp = getViewport();
    const trigger = topTrigger.current;
    if (!vp || !trigger) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) {
          prevScrollHeightRef.current = vp.scrollHeight;
          void fetchNextPage();
        }
      },
      { root: vp, threshold: 0 },
    );
    observer.observe(trigger);
    return () => observer.disconnect();
  }, [getViewport, fetchNextPage, isFetchingNextPage, hasNextPage]);

  // Preserve scroll offset after loading an older page
  useEffect(() => {
    const vp = getViewport();
    if (!isFetchingNextPage && vp && prevScrollHeightRef.current > 0) {
      const diff = vp.scrollHeight - prevScrollHeightRef.current;
      vp.scrollTop += diff;
      prevScrollHeightRef.current = 0;
    }
  }, [allPages.length, isFetchingNextPage, getViewport]);

  // React to newly arriving or initial messages based on scroll position
  useEffect(() => {
    const newest = messages[0];
    const newestId = newest?._id;
    const isInitialLoad = prevNewestIdRef.current === undefined && Boolean(newestId);
    const hasNewIncomingWhileMounted =
      Boolean(prevNewestIdRef.current) &&
      Boolean(newestId) &&
      newestId !== prevNewestIdRef.current &&
      newest?.sender.userId !== currentUserId;

    prevNewestIdRef.current = newestId;

    if (isInitialLoad || isAtBottomRef.current) {
      requestAnimationFrame(() => {
        const vp = getViewport();
        if (vp) {
          vp.scrollTop = vp.scrollHeight;
        }
        isAtBottomRef.current = true;
        setIsAtBottom(true);
        markVisibleUnreadAsRead();
      });
    } else if (hasNewIncomingWhileMounted) {
      setUnseenBelowCount((prev) => prev + 1);
    }
  }, [messages, currentUserId, getViewport, markVisibleUnreadAsRead]);

  // Also ensure unread messages are marked read once visible at bottom
  useEffect(() => {
    if (isAtBottom && unreadIncomingIds.length > 0) {
      markVisibleUnreadAsRead();
    }
  }, [isAtBottom, unreadIncomingIds, markVisibleUnreadAsRead]);

  const scrollToLatest = useCallback(() => {
    const vp = getViewport();
    if (vp) {
      vp.scrollTo({ top: vp.scrollHeight, behavior: "smooth" });
    } else {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    isAtBottomRef.current = true;
    setIsAtBottom(true);
    setUnseenBelowCount(0);
    markVisibleUnreadAsRead();
  }, [getViewport, markVisibleUnreadAsRead]);

  const showNewMessagesPill =
    !isAtBottom && (unseenBelowCount > 0 || unreadIncomingIds.length > 0);
  const pillCount = unseenBelowCount || unreadIncomingIds.length;

  return (
    <div className="relative flex-1 h-full overflow-hidden insuretalk-chat-bg">
      <ScrollArea
        className="h-full w-full flex flex-col"
        ref={scrollAreaRef}
        data-testid="message-list-scroll"
      >
        <div ref={topTrigger} className="h-1" />
        <div className="flex flex-col-reverse gap-2 p-2">
          {Object.entries(groupedMessages).map(([date, dateMessages]) => {
            const orderedMessages = dateMessages.slice().reverse();
            return (
              <div key={date}>
                <DateDivider date={date} />
                {orderedMessages.map((message, index) => {
                  const replyMessage = message.replyToId
                    ? messages.find((m) => m._id === message.replyToId) || null
                    : null;

                  const previous = orderedMessages[index - 1];
                  const showAvatar =
                    !previous || previous.sender.userId !== message.sender.userId;

                  return (
                    <MessageItem
                      participants={participants}
                      key={message._id}
                      message={message}
                      isOwn={message.sender.userId === currentUserId}
                      showAvatar={showAvatar}
                      replyMessage={replyMessage}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
        <div ref={bottomRef} className="h-1" />
      </ScrollArea>

      {showNewMessagesPill && (
        <div className="absolute bottom-3 right-4 z-10">
          <Button
            type="button"
            size="sm"
            onClick={scrollToLatest}
            data-testid="new-messages-pill"
            className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-md gap-1.5 px-3 h-8 text-xs font-medium"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            <span>
              {t.chats.newMessages}
              {pillCount > 0 ? ` (${pillCount > 99 ? "99+" : pillCount})` : ""}
            </span>
          </Button>
        </div>
      )}
    </div>
  );
}
