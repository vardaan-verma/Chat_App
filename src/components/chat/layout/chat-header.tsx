"use client";
import { ArrowLeft } from "lucide-react";
import { ChatType } from "@/types";
import { useAppSelector } from "@/hooks";
import { useMemo } from "react";
import {
  AnimatedTooltip,
  Button,
  UserAvatar,
} from "@/components/ui";
import { HeaderActions } from "@/components";

interface ChatHeaderProps {
  chat: ChatType;
  userId: string;
  onToggleDetails: () => void;
  onBack?: () => void;
}

export function ChatHeader({
  chat,
  userId,
  onToggleDetails,
  onBack,
}: ChatHeaderProps) {
  const user = useAppSelector((state) => state.user.user);
  const isAdmin = chat.admin === user?.id || user?.role === "ADMIN";
  const rawOnlineUserIds = useAppSelector(
    (state) => state.onlineUsers?.onlineUserIds,
  );
  const onlineUserIds = useMemo(
    () => rawOnlineUserIds ?? [],
    [rawOnlineUserIds],
  );
  const isOnline = useMemo(
    () =>
      onlineUserIds.some(
        (p) => p !== userId && chat.participants.some((m) => m.userId === p),
      ),
    [onlineUserIds, userId, chat.participants],
  );

  let title: string;
  let avatar: string | undefined;
  if (chat.type === "direct") {
    const other =
      chat.participants.find((p) => p.userId !== userId) ||
      chat.participants[0];
    title = other?.name || "Direct Chat";
    avatar = other?.avatarUrl;
  } else {
    title = chat.name;
    avatar = chat.avatarUrl;
  }

  return (
    <div className="flex h-16 items-center border-b px-4">
      {onBack && (
        <Button
          variant="ghost"
          size="icon"
          onClick={onBack}
          className="mr-2 md:hidden"
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
      )}

      <div className="flex flex-1 items-center">
        <UserAvatar
          src={avatar}
          name={title}
          size="conversation"
          group={chat.type === "group"}
          className="mr-3"
        />

        <div className="flex flex-col">
          <div className="flex items-center">
            <h2 className="text-base font-semibold">{title}</h2>
            {chat.type === "group" && (
              <div className="flex ml-4 flex-row items-center justify-center w-full">
                <AnimatedTooltip items={chat.participants} />
              </div>
            )}
          </div>

          {chat.type === "direct" && (
            <p className="text-xs text-muted-foreground">
              {isOnline ? "Online" : "Offline"}
            </p>
          )}
        </div>
      </div>

      <HeaderActions isAdmin={isAdmin} onToggleDetails={onToggleDetails} />
    </div>
  );
}
