"use client";
import { MessageType, StatusEnum } from "@/types";
import { ReactNode } from "react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui";
import { Copy, Reply, Trash2, RefreshCw } from "lucide-react";
import {
  useDeleteMessageMutation,
  useAppDispatch,
  useAppSelector,
} from "@/hooks";
import { setReplyMessage } from "@/lib/redux/slices/current-chat-slice";

interface MessageContextMenuProps {
  message: MessageType;
  isOwn: boolean;
  children: ReactNode;
  onCopy: () => void;
  onEdit?: () => void;
  onRetry?: (messageId: string) => void;
  onPin?: (messageId: string) => void;
  onUnpin?: (messageId: string) => void;
  isPinned?: boolean;
}

export function MessageContextMenu({
  message,
  isOwn,
  children,
  onCopy,
  onRetry,
}: MessageContextMenuProps) {
  const { mutate: onDelete } = useDeleteMessageMutation();
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((state) => state.user.user);
  const token = useAppSelector((state) => state.user.token);

  const canDeleteForEveryone = isOwn || currentUser?.role === "ADMIN";

  const onReply = (msg: MessageType) => {
    dispatch(setReplyMessage(msg));
  };

  const handleDeleteForEveryone = () => {
    const confirmed = window.confirm(
      "Delete this message for everyone? All participants and attachments for this message will lose access permanently.",
    );
    if (!confirmed) return;
    onDelete({
      message,
      forEveryone: true,
      token: token!,
    });
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        {message.status === StatusEnum.FAILED && onRetry ? (
          <ContextMenuItem onClick={() => onRetry(message._id)}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry sending
          </ContextMenuItem>
        ) : (
          <>
            <ContextMenuItem onClick={() => onReply(message)}>
              <Reply className="mr-2 h-4 w-4" />
              Reply
            </ContextMenuItem>
            <ContextMenuItem onClick={onCopy}>
              <Copy className="mr-2 h-4 w-4" />
              Copy
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem
              onClick={() =>
                onDelete({
                  message,
                  forEveryone: false,
                  token: token!,
                })
              }
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete for me
            </ContextMenuItem>
            {canDeleteForEveryone && (
              <ContextMenuItem
                onClick={handleDeleteForEveryone}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete for Everyone
              </ContextMenuItem>
            )}
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
