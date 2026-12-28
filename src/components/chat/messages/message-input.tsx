"use client";
import { ConnectionState, ParticipantsType } from "@/types";
import { motion, AnimatePresence } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { Paperclip, RotateCcw, Send, WifiOff, X } from "lucide-react";
import { toast } from "sonner";
import {
  FileUploader,
  EmojiPicker,
  CameraCapture,
  SimpleAttachmentPreview,
} from "@/components";
import {
  useSendMessageMutation,
  useAppDispatch,
  useAppSelector,
  useTypingIndicator,
} from "@/hooks";
import { setReplyMessage } from "@/lib/redux/slices/current-chat-slice";
import { ImageCropDownloadDialog } from "../attachments/ImageCropDownloadDialog";
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Textarea,
} from "@/components/ui";
import { EmojiClickData } from "emoji-picker-react";
import { useI18n } from "@/context/I18nProvider";

export interface MessageInputProps {
  participants: ParticipantsType[];
}

const MAX_FILE_SIZE_BYTES = 26_214_400; // 25 MiB
const BLOCKED_EXTENSIONS = new Set([
  ".exe",
  ".dll",
  ".bat",
  ".cmd",
  ".msi",
  ".ps1",
  ".js",
  ".vbs",
  ".jar",
  ".sh",
  ".dat",
  ".html",
  ".htm",
  ".svg",
]);

function isCroppableImageFile(file: File): boolean {
  const mime = (file.type || "").toLowerCase();
  if (mime === "image/jpeg" || mime === "image/jpg" || mime === "image/png") {
    return true;
  }
  return /\.(jpe?g|png)$/i.test(file.name || "");
}

function generateClientMessageId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

interface PendingDraftPayload {
  chatId: string;
  content: string;
  attachments: File[];
  replyToId?: string;
  clientMessageId: string;
}

// Module-level draft store so drafts survive chat-switch unmounts (ChatMain key={chat._id})
const draftsByChat = new Map<string, { text: string; files: File[] }>();

export function MessageInput({ participants }: MessageInputProps) {
  const { t } = useI18n();
  const { currentChat: chat } = useAppSelector((state) => state.currentChat);
  const initialDraft = chat?._id ? draftsByChat.get(chat._id) : undefined;
  const [message, setMessage] = useState<string>(() => initialDraft?.text ?? "");
  const [attachments, setAttachments] = useState<File[]>(
    () => initialDraft?.files ?? [],
  );
  const [isAttaching, setIsAttaching] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [failedPayload, setFailedPayload] =
    useState<PendingDraftPayload | null>(null);
  const [pasteCropTarget, setPasteCropTarget] = useState<{
    url: string;
    fileName: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (pasteCropTarget?.url) {
        URL.revokeObjectURL(pasteCropTarget.url);
      }
    };
  }, [pasteCropTarget]);

  const activeClientMsgIdRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const connectionState = useAppSelector(
    (state) => state.connection.connectionState,
  );
  const isSocketConnected = connectionState === ConnectionState.CONNECTED;
  const { mutateAsync: sendMessageAsync } = useSendMessageMutation();
  const currentUserId = useAppSelector((state) => state.user.user?.id);
  const { replyMessage } = useAppSelector((state) => state.currentChat);
  const dispatch = useAppDispatch();

  const { handleLocalUserTyping } = useTypingIndicator({
    chatId: chat?._id || "",
    currentUserId: currentUserId || "",
  });

  const token = useAppSelector((state) => state.user.token);
  const prevChatIdRef = useRef<string | undefined>(chat?._id);

  // Sync draft when chat switches without unmount
  useEffect(() => {
    const nextChatId = chat?._id;
    const prevChatId = prevChatIdRef.current;

    if (prevChatId && prevChatId !== nextChatId) {
      draftsByChat.set(prevChatId, {
        text: message,
        files: attachments,
      });
    }

    if (nextChatId && prevChatId !== nextChatId) {
      const saved = draftsByChat.get(nextChatId);
      setMessage(saved?.text ?? "");
      setAttachments(saved?.files ?? []);
      setFailedPayload(null);
      activeClientMsgIdRef.current = null;
    }

    prevChatIdRef.current = nextChatId;
  }, [chat?._id, message, attachments]);

  useEffect(() => {
    if (replyMessage && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [replyMessage]);

  const dispatchSend = useCallback(
    async (payload: PendingDraftPayload, fromComposer: boolean) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setIsSending(true);
      setFailedPayload(null);
      if (payload.attachments.length > 0) {
        setUploadProgress(0);
      }

      try {
        await sendMessageAsync({
          chatId: payload.chatId,
          content: payload.content,
          clientMessageId: payload.clientMessageId,
          attachments: payload.attachments,
          replyToId: payload.replyToId,
          token: token || undefined,
          signal: controller.signal,
          onUploadProgress: (pct) => setUploadProgress(pct),
        });

        // Clear draft ONLY after server acknowledges persistence
        if (fromComposer) {
          setMessage("");
          setAttachments([]);
          draftsByChat.delete(payload.chatId);
          dispatch(setReplyMessage(null));
        }
        activeClientMsgIdRef.current = null;
      } catch (err: unknown) {
        const msg =
          err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : t.chats.uploadFailed;
        toast.error(msg);
        setFailedPayload(payload);
      } finally {
        abortRef.current = null;
        setUploadProgress(null);
        setIsSending(false);
      }
    },
    [sendMessageAsync, token, dispatch, t.chats.uploadFailed],
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!chat || isSending) return;
      if (!message.trim() && attachments.length === 0) return;

      if (!isSocketConnected) {
        toast.info(t.chats.reconnectingBanner);
        return;
      }

      for (const file of attachments) {
        if (file.size > MAX_FILE_SIZE_BYTES) {
          toast.error(`"${file.name}" exceeds the 25 MiB maximum file size.`);
          return;
        }
        const dotIdx = file.name.lastIndexOf(".");
        const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : "";
        if (BLOCKED_EXTENSIONS.has(ext)) {
          toast.error(`File type "${ext}" is not permitted.`);
          return;
        }
      }

      const clientMessageId =
        activeClientMsgIdRef.current || generateClientMessageId();
      activeClientMsgIdRef.current = clientMessageId;

      const payload: PendingDraftPayload = {
        chatId: chat._id,
        content: message,
        attachments: [...attachments],
        replyToId: replyMessage?._id,
        clientMessageId,
      };
      void dispatchSend(payload, true);
    },
    [
      chat,
      isSending,
      isSocketConnected,
      message,
      attachments,
      replyMessage?._id,
      dispatchSend,
      t.chats.reconnectingBanner,
    ],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSubmit(e);
      } else if (e.key === "Escape" && replyMessage) {
        dispatch(setReplyMessage(null));
      }
    },
    [handleSubmit, replyMessage, dispatch],
  );

  const handleEmojiSelect = useCallback(
    (emoji: EmojiClickData) => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newMessage =
        message.slice(0, start) + emoji.emoji + message.slice(end);
      setMessage(newMessage);
      if (chat?._id) {
        draftsByChat.set(chat._id, {
          text: newMessage,
          files: attachments,
        });
      }
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd =
          start + emoji.emoji.length;
        textarea.focus();
      }, 0);
    },
    [message, attachments, chat?._id],
  );

  const handleFileSelect = useCallback(
    (files: File[]) => {
      if (files.length === 0) return;
      setAttachments((prev) => {
        const nextFiles = [...prev, ...files];
        if (chat?._id) {
          draftsByChat.set(chat._id, {
            text: message,
            files: nextFiles,
          });
        }
        return nextFiles;
      });
      setIsAttaching(false);
    },
    [message, chat?._id],
  );

  const processClipboardFiles = useCallback(
    (files: File[]) => {
      if (files.length === 0) return;
      const croppableImages = files.filter(isCroppableImageFile);
      const otherFiles = files.filter((f) => !isCroppableImageFile(f));

      if (otherFiles.length > 0) {
        handleFileSelect(otherFiles);
        toast.success(
          otherFiles.length === 1
            ? `Attached "${otherFiles[0].name || "pasted file"}"`
            : `Attached ${otherFiles.length} pasted files`,
        );
      }

      if (croppableImages.length > 0) {
        const firstImg = croppableImages[0];
        const previewUrl = URL.createObjectURL(firstImg);
        setPasteCropTarget({
          url: previewUrl,
          fileName: firstImg.name || "pasted-image.png",
        });
        if (croppableImages.length > 1) {
          handleFileSelect(croppableImages.slice(1));
        }
      }
    },
    [handleFileSelect],
  );

  // Allow pasting images/files directly inside the focused chat textarea
  const handleTextareaPaste = useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      if (isSending) return;
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length > 0) {
        e.preventDefault();
        processClipboardFiles(files);
      }
    },
    [isSending, processClipboardFiles],
  );

  // Capture Ctrl+V / Cmd+V anywhere on the chat page when no input/dialog is focused
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      if (!chat?._id || isSending) return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          target === textareaRef.current ||
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable ||
          target.closest('[role="dialog"]')
        ) {
          return;
        }
      }

      const files = Array.from(e.clipboardData?.files ?? []);
      const pastedText = e.clipboardData?.getData("text/plain") ?? "";
      if (files.length === 0 && !pastedText) return;

      e.preventDefault();

      if (files.length > 0) {
        processClipboardFiles(files);
      }

      if (pastedText) {
        setMessage((prev) => {
          const next = prev ? `${prev}${pastedText}` : pastedText;
          draftsByChat.set(chat._id, {
            text: next,
            files: attachments,
          });
          return next;
        });
        if (isSocketConnected) {
          handleLocalUserTyping();
        }
      }

      if (!files.some(isCroppableImageFile)) {
        requestAnimationFrame(() => {
          const ta = textareaRef.current;
          if (ta) {
            ta.focus();
            const len = ta.value.length;
            ta.setSelectionRange(len, len);
          }
        });
      }
    };

    window.addEventListener("paste", handleGlobalPaste);
    return () => window.removeEventListener("paste", handleGlobalPaste);
  }, [
    chat?._id,
    isSending,
    attachments,
    processClipboardFiles,
    isSocketConnected,
    handleLocalUserTyping,
  ]);

  const handleCameraCapture = useCallback(
    (file: File) => {
      const nextFiles = [...attachments, file];
      setAttachments(nextFiles);
      if (chat?._id) {
        draftsByChat.set(chat._id, {
          text: message,
          files: nextFiles,
        });
      }
    },
    [attachments, message, chat?._id],
  );

  const removeAttachment = useCallback(
    (index: number) => {
      const nextFiles = attachments.filter((_, i) => i !== index);
      setAttachments(nextFiles);
      if (chat?._id) {
        draftsByChat.set(chat._id, {
          text: message,
          files: nextFiles,
        });
      }
    },
    [attachments, message, chat?._id],
  );

  const handleMessageChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const val = e.target.value;
      setMessage(val);
      if (chat?._id) {
        draftsByChat.set(chat._id, {
          text: val,
          files: attachments,
        });
      }
      if (isSocketConnected) {
        handleLocalUserTyping();
      }
    },
    [handleLocalUserTyping, isSocketConnected, chat?._id, attachments],
  );

  const replyToUser = replyMessage
    ? participants.find((user) => user.userId === replyMessage.sender.userId)
    : null;

  const attachmentPreview =
    attachments.length > 0 ? (
      <div className="mb-4 grid gap-2">
        {attachments.map((file, index) => (
          <SimpleAttachmentPreview
            key={`${file.name}-${index}`}
            file={file}
            onRemove={() => removeAttachment(index)}
          />
        ))}
      </div>
    ) : null;

  const hasContent = Boolean(message.trim() || attachments.length > 0);

  return (
    <div className="bottom-0 border-t p-4">
      <AnimatePresence>
        {replyMessage && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-2 flex items-center justify-between bg-muted p-2 rounded"
          >
            <div>
              <p className="text-xs font-medium">
                Replying to {replyToUser?.name}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {replyMessage.content}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => dispatch(setReplyMessage(null))}
            >
              <X className="h-4 w-4" />
            </Button>
          </motion.div>
        )}
        {attachmentPreview}
      </AnimatePresence>
      {uploadProgress !== null && (
        <div className="mb-2 flex items-center justify-between gap-3 rounded border bg-muted/40 px-3 py-2 text-xs">
          <div className="flex-1 space-y-1">
            <div className="flex justify-between">
              <span>{t.chats.uploading}</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-1.5 w-full rounded bg-muted overflow-hidden">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => abortRef.current?.abort()}
          >
            {t.chats.cancel}
          </Button>
        </div>
      )}
      {failedPayload && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <span>{t.chats.uploadFailed}</span>
          <div className="flex gap-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!isSocketConnected || isSending}
              onClick={() => void dispatchSend(failedPayload, true)}
            >
              <RotateCcw className="h-3 w-3 mr-1" /> {t.chats.retry}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setFailedPayload(null);
                activeClientMsgIdRef.current = null;
              }}
            >
              {t.chats.dismiss}
            </Button>
          </div>
        </div>
      )}
      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <Popover open={isAttaching} onOpenChange={setIsAttaching}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              disabled={isSending}
              aria-label="Attach file"
            >
              <Paperclip className="h-5 w-5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent side="top" align="start" className="w-96">
            <FileUploader onFileSelect={handleFileSelect} />
          </PopoverContent>
        </Popover>
        <div className="flex-1">
          <Textarea
            ref={textareaRef}
            value={message}
            name="message"
            onChange={handleMessageChange}
            onKeyDown={handleKeyDown}
            onPaste={handleTextareaPaste}
            placeholder={
              !isSocketConnected
                ? t.chats.typeMessageOffline
                : replyMessage
                  ? "Type your reply..."
                  : t.chats.typeMessage
            }
            className="min-h-10 resize-none"
            rows={1}
          />
        </div>
        <div className="flex items-center gap-1">
          <EmojiPicker onEmojiSelect={handleEmojiSelect} disabled={isSending} />
          <CameraCapture onCapture={handleCameraCapture} disabled={isSending} />
          <Button
            type="submit"
            size="icon"
            className="h-9 w-9"
            variant={!isSocketConnected ? "outline" : "default"}
            disabled={!isSocketConnected || isSending || !hasContent}
            title={
              !isSocketConnected
                ? t.chats.reconnectingBanner
                : "Send"
            }
            aria-label="Send message"
          >
            {!isSocketConnected ? (
              <WifiOff className="h-4 w-4 text-amber-500" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        </div>
      </form>
      {pasteCropTarget && (
        <ImageCropDownloadDialog
          open={Boolean(pasteCropTarget)}
          onOpenChange={(open) => {
            if (!open) setPasteCropTarget(null);
          }}
          imageUrl={pasteCropTarget.url}
          fileName={pasteCropTarget.fileName}
          mode="attach"
          onCropComplete={(croppedFile) => handleFileSelect([croppedFile])}
        />
      )}
    </div>
  );
}
