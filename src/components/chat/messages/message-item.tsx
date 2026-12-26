"use client";
import { MessageType, ParticipantsType, StatusEnum } from "@/types";
import { useCallback, useRef, useState } from "react";
import { Reply } from "lucide-react";
import {
  AttachmentPreviews,
  DateDivider,
  MessageActions,
  MessageContent,
  MessageContextMenu,
  MessageEditor,
  MessageTimestampStatus,
  ReactionsDisplay,
  ReplyPreview,
} from "@/components";
import { UserAvatar } from "@/components/ui";
import { cn } from "@/lib/utils";
import { messageVariants } from "@/animations/chat/messageVariants";
import { setReplyMessage } from "@/lib/redux/slices/current-chat-slice";

import {
  useTouchActions,
  useSwipeToReply,
  useEditMessageMutation,
  useSendMessageMutation,
  useAppDispatch,
  useAppSelector,
} from "@/hooks";
import { motion } from "framer-motion";

interface MessageItemProps {
  participants: ParticipantsType[];
  message: MessageType;
  isOwn: boolean;
  showAvatar: boolean;
  replyMessage?: MessageType | null;
  showDate?: boolean;
  date?: string;
  currentUserId?: string;
}

export function MessageItem({
  participants,
  message,
  isOwn,
  showAvatar,
  replyMessage,
  showDate,
  date,
}: MessageItemProps) {
  const [editMode, setEditMode] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const sender = participants.find(
    (user) => user.userId === message.sender.userId,
  );
  const { mutate: onEdit } = useEditMessageMutation();
  const { mutate: retrySend } = useSendMessageMutation();
  const handleRetryMessage = useCallback(() => {
    retrySend({
      chatId: message.chatId,
      content: message.content,
      clientMessageId: message.clientMessageId,
      attachments: message.pendingFiles,
      replyToId: message.replyToId,
    });
  }, [
    retrySend,
    message.chatId,
    message.content,
    message.clientMessageId,
    message.pendingFiles,
    message.replyToId,
  ]);
  const replySender = replyMessage
    ? participants.find((user) => user.userId === replyMessage.sender.userId)
    : null;
  const longPressTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isLongPressed, setIsLongPressed] = useState(false);

  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(message.content);
  };

  const { handleMouseDown, handleMouseUp, handleTouchStart, handleTouchEnd } =
    useTouchActions(
      handleCopyToClipboard,
      longPressTimeoutRef,
      setIsLongPressed,
    );
  const dispatch = useAppDispatch();
  const token = useAppSelector((state) => state.user.token);

  const canSwipeReply =
    !message._id.startsWith("temp-") &&
    message.status !== StatusEnum.SENDING &&
    message.status !== StatusEnum.FAILED;

  const triggerReply = useCallback(() => {
    dispatch(setReplyMessage(message));
  }, [dispatch, message]);

  const {
    swipeOffset,
    isSwiping,
    progress,
    thresholdReached,
    handleSwipeTouchStart,
    handleSwipeTouchMove,
    handleSwipeTouchEnd,
    handleSwipeTouchCancel,
  } = useSwipeToReply({
    enabled: canSwipeReply,
    onReplyTrigger: triggerReply,
    onHorizontalSwipeStart: handleTouchEnd,
  });

  const handleEdit = useCallback(() => {
    if (onEdit && editContent.trim() && editContent !== message.content) {
      onEdit({
        chatId: message.chatId,
        messageId: message._id,
        content: editContent,
        replyToId: message.replyToId,
        token: token!,
      });
      setEditMode(false);
    }
  }, [
    onEdit,
    editContent,
    message.content,
    message.chatId,
    message._id,
    message.replyToId,
    token,
  ]);

  const handleCancelEdit = () => {
    setEditMode(false);
    setEditContent(message.content);
  };

  return (
    <>
      {showDate && date && <DateDivider date={date} />}
      <MessageContextMenu
        message={message}
        isOwn={isOwn}
        onEdit={() => setEditMode(true)}
        onCopy={handleCopyToClipboard}
        onRetry={handleRetryMessage}
      >
        <motion.div
          data-message-id={message._id}
          className={cn(
            "relative mb-4 flex overflow-hidden touch-pan-y",
            isOwn ? "justify-end" : "justify-start",
          )}
          variants={messageVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          layout
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={(e) => {
            handleTouchStart();
            handleSwipeTouchStart(e);
          }}
          onTouchMove={handleSwipeTouchMove}
          onTouchEnd={() => {
            handleTouchEnd();
            handleSwipeTouchEnd();
          }}
          onTouchCancel={() => {
            handleTouchEnd();
            handleSwipeTouchCancel();
          }}
          style={{
            transform: isLongPressed ? "scale(0.98)" : "scale(1)",
            transition: "transform 0.2s",
          }}
        >
          {swipeOffset > 0 && (
            <div
              aria-hidden="true"
              data-testid="swipe-reply-indicator"
              className={cn(
                "pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full shadow-xs transition-colors",
                thresholdReached
                  ? "bg-emerald-600 text-white"
                  : "bg-muted text-muted-foreground",
              )}
              style={{
                opacity: progress,
                transform: `scale(${0.65 + progress * 0.45})`,
              }}
            >
              <Reply className="h-3.5 w-3.5" />
            </div>
          )}
          <div
            className={cn(
              "flex max-w-[80%] gap-2",
              isOwn ? "flex-row-reverse" : "flex-row",
            )}
            style={{
              transform: swipeOffset > 0 ? `translateX(${swipeOffset}px)` : undefined,
              transition: isSwiping
                ? "none"
                : "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            {showAvatar ? (
              <UserAvatar
                src={message.sender.avatarUrl || sender?.avatarUrl}
                name={message.sender.name || sender?.name || "User"}
                size="message"
              />
            ) : (
              <div className="w-[38px] shrink-0" />
            )}
            <div>
              {showAvatar && !isOwn && (
                <p className="mb-1 text-xs font-medium">
                  {sender?.name || message.sender.name}
                </p>
              )}
              <div
                className={cn("space-y-2", isOwn ? "items-end" : "items-start")}
              >
                {replyMessage && (
                  <ReplyPreview
                    replyMessage={replyMessage}
                    replySender={replySender}
                  />
                )}
                {message.content && (
                  <div
                    className={cn(
                      "relative px-3.5 py-2 group shadow-[0_2px_10px_rgba(15,27,45,0.16)] dark:shadow-[0_0_12px_rgba(79,209,230,0.24)]",
                      isOwn
                        ? "bg-[#0F2342] dark:bg-[#2B5EA8] text-white rounded-xl rounded-br-xs"
                        : "bg-[#E9F0F6] dark:bg-[#1A2538] text-[#0F1B2D] dark:text-[#E6EDF7] rounded-xl rounded-bl-xs",
                    )}
                  >
                    {editMode ? (
                      <MessageEditor
                        editContent={editContent}
                        setEditContent={setEditContent}
                        onSave={handleEdit}
                        onCancel={handleCancelEdit}
                      />
                    ) : (
                      <MessageContent message={message} isOwn={isOwn} />
                    )}

                    <MessageActions message={message} isOwn={isOwn} />
                  </div>
                )}

                {message.attachments && message.attachments.length > 0 && (
                  <div className={cn("max-w-sm", isOwn && "ml-auto")}>
                    <AttachmentPreviews
                      attachments={message.attachments}
                      isOwn={isOwn}
                    />
                  </div>
                )}

                {message.reactions && message.reactions.length > 0 && (
                  <ReactionsDisplay
                    reactions={message.reactions}
                    isOwn={isOwn}
                  />
                )}
              </div>
              <MessageTimestampStatus
                message={message}
                isOwn={isOwn}
                onRetry={handleRetryMessage}
              />
            </div>
          </div>
        </motion.div>
      </MessageContextMenu>
    </>
  );
}
