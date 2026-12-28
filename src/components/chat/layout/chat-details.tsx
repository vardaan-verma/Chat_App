"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { UserMinus, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Input,
  Label,
  ScrollArea,
  Separator,
  UserAvatar,
} from "@/components/ui";
import { ChatType, ParticipantsType } from "@/types";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { setCurrentChat } from "@/lib/redux/slices/current-chat-slice";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/config";
import {
  addAdminGroupMembers,
  removeAdminGroupMember,
  updateAdminGroupChat,
} from "@/services/chat/chat-operations";
import {
  AdminClientUser,
  listClients,
} from "@/services/admin/admin-operations";
import { useI18n } from "@/context/I18nProvider";

interface ChatDetailsProps {
  onClose: () => void;
  isAdmin: boolean;
  chat: ChatType;
  currentUserId?: string;
}

export function ChatDetails({ onClose, chat }: ChatDetailsProps) {
  const dispatch = useAppDispatch();
  const qc = useQueryClient();
  const user = useAppSelector((state) => state.user.user);
  const { t } = useI18n();

  const isGlobalAdmin = user?.role === "ADMIN";
  const isGroupChat = chat?.type === "group";

  const [title, setTitle] = useState(chat?.name || "");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [availableClients, setAvailableClients] = useState<AdminClientUser[]>(
    [],
  );

  if (!chat) return null;

  const refreshChatState = async (updated?: ChatType) => {
    await qc.invalidateQueries({ queryKey: queryKeys.chats.infinite(20) });
    if (updated) {
      dispatch(setCurrentChat(updated));
    }
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Group name is required.");
      return;
    }
    try {
      setSaving(true);
      const updated = await updateAdminGroupChat(chat._id, {
        title: title.trim(),
        description: description.trim() || undefined,
      });
      await refreshChatState(updated);
      toast.success("Group updated.");
    } catch {
      toast.error("Failed to update group.");
    } finally {
      setSaving(false);
    }
  };

  const openAddMembers = async () => {
    setShowAdd((prev) => !prev);
    try {
      const res = await listClients(undefined, "ALL");
      const existingIds = new Set(chat.participants.map((p) => p.userId));
      setAvailableClients(
        res.users.filter((u) => u.status === "ACTIVE" && !existingIds.has(u.id)),
      );
    } catch {
      toast.error("Failed to load clients.");
    }
  };

  const handleAddMember = async (clientId: string) => {
    try {
      const updated = await addAdminGroupMembers(chat._id, [clientId]);
      setAvailableClients((prev) => prev.filter((c) => c.id !== clientId));
      await refreshChatState(updated);
      toast.success("Member added to group.");
    } catch {
      toast.error("Failed to add member.");
    }
  };

  const handleRemoveMember = async (memberId: string, label: string) => {
    const confirmed = window.confirm(
      `Remove "${label}" from this group? They will immediately lose access to group history and attachments.`,
    );
    if (!confirmed) return;
    try {
      await removeAdminGroupMember(chat._id, memberId);
      const nextParticipants = chat.participants.filter(
        (p) => p.userId !== memberId,
      );
      await refreshChatState({ ...chat, participants: nextParticipants });
      toast.success("Member removed.");
    } catch {
      toast.error("Failed to remove member.");
    }
  };

  return (
    <motion.div
      className="w-full md:w-80 border-l bg-background shrink-0"
      initial={{ x: 80, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 80, opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="flex h-16 items-center justify-between border-b px-4">
        <h3 className="font-semibold">{t.chats.chatDetails}</h3>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close details"
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      <ScrollArea className="h-[calc(100dvh-8rem)]">
        <div className="px-4 py-6 space-y-6">
          <div className="flex flex-col items-center">
            {(() => {
              const directOther = !isGroupChat
                ? chat.participants.find((p) => p.userId !== user?.id) ||
                  chat.participants[0]
                : undefined;
              return (
                <UserAvatar
                  src={directOther?.avatarUrl || chat.avatarUrl}
                  name={chat.name}
                  size="xl"
                  group={isGroupChat}
                  className="mb-3"
                />
              );
            })()}
            <h2 className="text-lg font-bold text-center">{chat.name}</h2>
            <p className="text-sm text-muted-foreground">
              {isGroupChat
                ? `${chat.participants.length} ${t.chats.membersCount}`
                : t.chats.directMessage}
            </p>
          </div>

          {isGroupChat && isGlobalAdmin && (
            <>
              <Separator />
              <form onSubmit={handleSaveGroup} className="space-y-3">
                <h4 className="text-sm font-medium">{t.chats.renameGroup}</h4>
                <div className="space-y-1">
                  <Label htmlFor="edit-group-name">{t.chats.groupName}</Label>
                  <Input
                    id="edit-group-name"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="edit-group-desc">{t.chats.groupDesc}</Label>
                  <Input
                    id="edit-group-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={saving}
                  />
                </div>
                <Button size="sm" type="submit" disabled={saving}>
                  {t.chats.saveGroup}
                </Button>
              </form>
            </>
          )}

          <Separator />

          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="flex items-center text-sm font-medium">
                <Users className="h-4 w-4 mr-2" />
                {t.chats.participants}
              </h3>
              {isGroupChat && isGlobalAdmin && (
                <Button size="sm" variant="outline" onClick={openAddMembers}>
                  <UserPlus className="h-3.5 w-3.5 mr-1" />
                  {t.chats.addMembers}
                </Button>
              )}
            </div>

            {showAdd && isGroupChat && isGlobalAdmin && (
              <div className="mb-4 rounded-md border p-2 space-y-1 max-h-40 overflow-y-auto">
                {availableClients.length === 0 ? (
                  <p className="text-xs text-muted-foreground p-1">
                    {t.chats.noActiveClients}
                  </p>
                ) : (
                  availableClients.map((client) => (
                    <div
                      key={client.id}
                      className="flex items-center justify-between text-xs py-1 px-1 hover:bg-muted rounded"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <UserAvatar
                          avatarId={client.avatarId}
                          src={client.avatarUrl}
                          name={client.displayName || client.userId}
                          size="sm"
                        />
                        <span className="truncate">
                          {client.displayName || client.userId}
                          {client.role === "EMPLOYEE" ? " (Employee)" : ""}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2"
                        onClick={() => handleAddMember(client.id)}
                      >
                        +
                      </Button>
                    </div>
                  ))
                )}
              </div>
            )}

            <div className="space-y-3">
              {chat.participants.map((participant: ParticipantsType) => {
                const isSelf = participant.userId === user?.id;
                const isMemberAdmin = participant.role === "admin";
                return (
                  <div
                    key={participant.userId}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center min-w-0">
                      <UserAvatar
                        src={participant.avatarUrl}
                        name={participant.name || "User"}
                        role={participant.role === "admin" ? "ADMIN" : "CLIENT"}
                        size="member"
                        className="mr-2.5"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {participant.name || "User"}
                        </p>
                        {isMemberAdmin && (
                          <Badge variant="outline" className="text-[10px]">
                            Admin
                          </Badge>
                        )}
                      </div>
                    </div>
                    {isGroupChat &&
                      isGlobalAdmin &&
                      !isSelf &&
                      !isMemberAdmin && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive h-7 px-2"
                          onClick={() =>
                            handleRemoveMember(
                              participant.userId,
                              participant.name || "Member",
                            )
                          }
                          aria-label={t.chats.removeMember}
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                        </Button>
                      )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </ScrollArea>
    </motion.div>
  );
}
