"use client";
import { motion } from "framer-motion";
import type { ChatType } from "@/types";
import { cn } from "@/lib/utils";
import { MoreVertical, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Button,
  UserAvatar,
} from "@/components/ui";
import { formatDistanceToNow } from "date-fns";
import {
  useAppDispatch,
  useAppSelector,
  useDeleteGroupChatMutation,
  useDeleteDirectChatMutation,
} from "@/hooks";
import { setCurrentChat } from "@/lib/redux/slices/current-chat-slice";
import { useRouter } from "next/navigation";

interface ChatItemProps {
  chat: ChatType;
}

export function ChatItem({ chat }: ChatItemProps) {
  const { name, avatarUrl, lastMessage, unreadCount = 0 } = chat;
  const hasUnread = unreadCount > 0;
  const unreadLabel = unreadCount > 99 ? "99+" : String(unreadCount);
  const dispatch = useAppDispatch();
  const { mutate: handleDeleteDirectChat } = useDeleteDirectChatMutation();
  const { mutate: handleDeleteGroupChat } = useDeleteGroupChatMutation();
  const currentUser = useAppSelector((state) => state.user.user);
  const currentChat = useAppSelector((state) => state.currentChat.currentChat);
  const isSelected = currentChat?._id === chat._id;
  const router = useRouter();

  const onClick = () => {
    dispatch(setCurrentChat(chat));
  };

  const isAdmin = currentUser?.role === "ADMIN";

  const onDelete = (forEveryone: boolean) => {
    if (forEveryone && !isAdmin) return;
    if (forEveryone) {
      const confirmed = window.confirm(
        chat.type === "group"
          ? `Permanently delete group "${chat.name}" and all its messages and attachments for everyone?`
          : `Permanently delete this private conversation and all its messages and attachments for everyone?`,
      );
      if (!confirmed) return;
    }

    if (chat.type === "direct") {
      handleDeleteDirectChat({ chatId: chat._id, forEveryone });
    } else if (chat.type === "group") {
      handleDeleteGroupChat({ chatId: chat._id, forEveryone });
    }
    if (chat._id === currentChat?._id) {
      dispatch(setCurrentChat(null));
      router.replace(`/chats`);
    }
  };

  let title: string;
  let avatar: string | undefined;
  if (chat.type === "direct") {
    const other =
      chat.participants.find((p) => p.userId !== currentUser?.id) ||
      chat.participants[0];
    title = other?.name || name || "Direct Chat";
    avatar = other?.avatarUrl;
  } else {
    title = name;
    avatar = avatarUrl;
  }

  return (
    <motion.div
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-md p-2",
        isSelected ? "bg-accent" : "hover:bg-muted",
      )}
      onClick={onClick}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      layout
    >
      <UserAvatar
        src={avatar}
        name={title}
        size="conversation"
        group={chat.type === "group"}
      />
      <div className="flex-1 min-w-0 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <p className={cn("truncate", hasUnread ? "font-bold text-foreground" : "font-medium")}>
            {title}
          </p>
          {lastMessage && (
            <p
              className={cn(
                "shrink-0 text-xs",
                hasUnread
                  ? "font-medium text-emerald-600 dark:text-emerald-400"
                  : "text-muted-foreground",
              )}
            >
              {lastMessage.createdAt
                ? formatDistanceToNow(new Date(lastMessage.createdAt), {
                    addSuffix: true,
                  })
                : "Unknown time"}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 min-h-[20px] mt-0.5">
          <p
            className={cn(
              "truncate text-xs",
              hasUnread
                ? "font-semibold text-foreground"
                : "text-muted-foreground",
            )}
          >
            {lastMessage ? lastMessage.content : "\u00A0"}
          </p>
          {hasUnread && (
            <span
              data-testid="unread-badge"
              aria-label={`${unreadLabel} unread messages`}
              className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-semibold text-white tabular-nums"
            >
              {unreadLabel}
            </span>
          )}
        </div>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="h-8 w-8 p-0"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(false);
            }}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete for me
          </DropdownMenuItem>
          {isAdmin && (
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(true);
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete for everyone
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </motion.div>
  );
}
