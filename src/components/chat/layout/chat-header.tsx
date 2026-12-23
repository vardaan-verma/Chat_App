"use client";
import { ArrowLeft, BellRing } from "lucide-react";
import { ChatType } from "@/types";
import { useAppSelector } from "@/hooks";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ringConversation } from "@/services/chat/chat-operations";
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
  const [ringing, setRinging] = useState(false);
  const isAdmin = chat.admin === user?.id || user?.role === "ADMIN";
  const isPlatformAdmin = user?.role === "ADMIN";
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

  const handleRing = async () => {
    if (ringing) return;
    setRinging(true);
    try {
      await ringConversation(chat._id);
      toast.success(`Ringing ${title}...`);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to send ring.";
      toast.error(msg);
    } finally {
      setRinging(false);
    }
  };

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

      <div className="flex items-center gap-1">
        {isPlatformAdmin && (
          <Button
            variant="outline"
            size="sm"
            disabled={ringing}
            onClick={handleRing}
            title={
              chat.type === "group"
                ? "Ring all clients in this group"
                : "Ring client phone"
            }
            className="rounded-full border-amber-500/50 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 h-8 px-3"
          >
            <BellRing className="h-3.5 w-3.5 mr-1" />
            {chat.type === "group" ? "Ring Group" : "Ring"}
          </Button>
        )}
        <HeaderActions isAdmin={isAdmin} onToggleDetails={onToggleDetails} />
      </div>
    </div>
  );
}
