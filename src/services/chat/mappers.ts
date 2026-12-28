import { ChatType, MessageType, StatusEnum } from "@/types";
import { getChatApiUrl } from "@/config";
import { resolveBackendAvatarUrl } from "@/lib/avatars";

export interface BackendAttachment {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider?: string;
  createdAt?: string;
}

export interface BackendMember {
  id: string;
  userId: string;
  displayName: string | null;
  avatarId?: string | null;
  avatarUrl?: string | null;
  userRole: "SUPER_ADMIN" | "ADMIN" | "EMPLOYEE" | "CLIENT";
  status: "ACTIVE" | "SUSPENDED";
  memberRole: "ADMIN" | "MEMBER";
  joinedAt: string;
}

export interface BackendMessage {
  id: string;
  chatId: string;
  content: string;
  clientMessageId?: string | null;
  delivered?: boolean;
  replyToId?: string | null;
  isEdited?: boolean;
  editedAt?: string | null;
  createdAt: string;
  sender: {
    id: string | null;
    userId: string;
    displayName: string;
    avatarId?: string | null;
    avatarUrl?: string | null;
    role: "ADMIN" | "EMPLOYEE" | "CLIENT";
  };
  readBy?: Array<{ userId: string; readAt: string }>;
  attachments?: BackendAttachment[];
}

export interface BackendConversation {
  id: string;
  type: "DIRECT" | "GROUP";
  title?: string | null;
  description?: string | null;
  avatarUrl?: string | null;
  directClientId?: string | null;
  unreadCount?: number;
  createdAt: string;
  updatedAt: string;
  lastMessage?: {
    id: string;
    content: string;
    senderId: string | null;
    senderDisplayName?: string | null;
    createdAt: string;
  } | null;
  members: BackendMember[];
}

export function mapMessage(m: BackendMessage): MessageType {
  const apiUrl = getChatApiUrl();
  const hasReads = Boolean(m.readBy && m.readBy.length > 0);
  const status = hasReads
    ? StatusEnum.READ
    : m.delivered
      ? StatusEnum.DELIVERED
      : StatusEnum.SENT;

  return {
    _id: m.id,
    clientMessageId: m.clientMessageId || undefined,
    chatId: m.chatId,
    content: m.content,
    sender: {
      userId: m.sender?.id || "deleted",
      name: m.sender?.displayName || m.sender?.userId || "User",
      avatarUrl: resolveBackendAvatarUrl(m.sender?.avatarUrl, m.sender?.avatarId),
    },
    receivers: [],
    attachments: (m.attachments || []).map((att) => {
      const isImage = att.mimeType.startsWith("image/");
      const isVideo = att.mimeType.startsWith("video/");
      return {
        name: att.originalName,
        url: `${apiUrl}/api/v1/attachments/${att.id}/download${isImage ? "?preview=1" : ""}`,
        size: String(att.sizeBytes),
        type: isImage ? "image" : isVideo ? "video" : "raw",
        public_id: att.id,
      };
    }),
    reactions: [],
    isPinned: false,
    edited: {
      isEdited: Boolean(m.isEdited),
      editedAt: (m.editedAt || m.createdAt) as unknown as Date,
    },
    edits: [],
    readBy: (m.readBy || []).map((r) => ({
      userId: r.userId,
      readAt: r.readAt as unknown as Date,
    })),
    deletedFor: [],
    replyToId: m.replyToId || undefined,
    status,
    createdAt: m.createdAt as unknown as Date,
    updatedAt: m.createdAt as unknown as Date,
  };
}

export function mapConversation(
  c: BackendConversation,
  currentUserId?: string,
): ChatType {
  const otherMember =
    c.type === "DIRECT"
      ? c.members.find((m) => m.id !== currentUserId) || c.members[0]
      : undefined;

  const displayName =
    c.type === "GROUP"
      ? c.title || "Group Chat"
      : otherMember?.displayName || otherMember?.userId || "Direct Chat";

  const directAvatarUrl =
    c.type === "DIRECT"
      ? resolveBackendAvatarUrl(otherMember?.avatarUrl, otherMember?.avatarId)
      : "";

  return {
    _id: c.id,
    name: displayName,
    type: c.type === "GROUP" ? "group" : "direct",
    avatarUrl: c.avatarUrl || directAvatarUrl,
    unreadCount: Number(c.unreadCount || 0),
    participants: c.members.map((m) => ({
      userId: m.id,
      name: m.displayName || m.userId,
      avatarUrl: resolveBackendAvatarUrl(m.avatarUrl, m.avatarId),
      role: m.memberRole === "ADMIN" ? "admin" : "member",
      joinedAt: m.joinedAt as unknown as Date,
    })),
    admin:
      c.members.find((m) => m.memberRole === "ADMIN")?.id || "",
    createdBy: "",
    lastMessage: c.lastMessage
      ? ({
          _id: c.lastMessage.id,
          chatId: c.id,
          content: c.lastMessage.content,
          sender: {
            userId: c.lastMessage.senderId || "deleted",
            name: c.lastMessage.senderDisplayName || "User",
            avatarUrl: "",
          },
          createdAt: c.lastMessage.createdAt as unknown as Date,
        } as unknown as MessageType)
      : undefined,
    createdAt: c.createdAt as unknown as Date,
    updatedAt: c.updatedAt as unknown as Date,
  } as ChatType;
}
