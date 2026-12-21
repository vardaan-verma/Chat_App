"use client";
import { MessageType, StatusEnum } from "@/types";
import { formatDistanceToNow } from "date-fns";
import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  RefreshCw,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui";
import { cn } from "@/lib/utils";

interface MessageTimestampStatusProps {
  message: MessageType;
  isOwn: boolean;
  onRetry?: (messageId: string) => void;
}

export function MessageTimestampStatus({
  message,
  isOwn,
  onRetry,
}: MessageTimestampStatusProps) {
  const hasReadReceipts = message.readBy && message.readBy.length > 0;
  const timestamp = message.updatedAt || message.createdAt;
  const isRead = hasReadReceipts || message.status === StatusEnum.READ;
  const isDelivered = !isRead && message.status === StatusEnum.DELIVERED;
  const isSent =
    !isRead &&
    !isDelivered &&
    message.status !== StatusEnum.SENDING &&
    message.status !== StatusEnum.FAILED;

  return (
    <div className="flex items-center gap-1 mt-1">
      <span
        className={cn(
          "text-xs text-muted-foreground",
          isOwn ? "text-right" : "",
        )}
      >
        {timestamp
          ? formatDistanceToNow(new Date(timestamp), { addSuffix: true })
          : "Just now"}
      </span>

      {message.status === StatusEnum.SENDING && (
        <span className="text-xs text-muted-foreground ml-1 flex items-center gap-1">
          <Clock size={11} />
          Pending...
        </span>
      )}

      {message.status === StatusEnum.FAILED && (
        <span className="text-xs text-destructive ml-1 flex items-center gap-1">
          <AlertCircle size={12} />
          Failed
          {onRetry && (
            <button
              type="button"
              className="ml-1 flex items-center gap-1 text-xs underline hover:text-destructive/80"
              onClick={() => onRetry(message._id)}
            >
              <RefreshCw size={10} />
              Retry
            </button>
          )}
        </span>
      )}

      {isOwn && isSent && (
        <span title="Sent" className="flex items-center ml-1 text-muted-foreground">
          <Check size={12} />
        </span>
      )}

      {isOwn && isDelivered && (
        <span title="Delivered" className="flex items-center ml-1 text-muted-foreground">
          <CheckCheck size={13} />
        </span>
      )}

      {isOwn && isRead && (
        <div className="flex items-center ml-1">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center">
                  <CheckCheck size={13} className="text-emerald-500" />
                  {message.readBy && message.readBy.length > 1 && (
                    <span className="text-[10px] text-muted-foreground ml-0.5">
                      {message.readBy.length}
                    </span>
                  )}
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>Read by {message.readBy?.length} user(s)</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      )}
    </div>
  );
}
