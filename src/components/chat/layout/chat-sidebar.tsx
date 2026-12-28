"use client";
import { motion } from "framer-motion";
import { MessageSquarePlus, PhoneOff, Search, Users } from "lucide-react";
import { ChatItem } from "@/components";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  ResizablePanel,
  ScrollArea,
  UserAvatar,
} from "@/components/ui";
import { ChatType } from "@/types";
import { cn } from "@/lib/utils";
import {
  useAppDispatch,
  useAppSelector,
  useFetchChatsInfiniteQuery,
} from "@/hooks";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AdminClientUser,
  listClients,
} from "@/services/admin/admin-operations";
import {
  createAdminGroupChat,
  createDirectChat,
} from "@/services/chat/chat-operations";
import { setCurrentChat } from "@/lib/redux/slices/current-chat-slice";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/config";

export function ChatSidebar() {
  const [searchChatQuery, setSearchChatQuery] = useState<string>("");
  const { currentChat } = useAppSelector((state) => state.currentChat);
  const currentUser = useAppSelector((state) => state.user.user);
  const dispatch = useAppDispatch();
  const qc = useQueryClient();

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useFetchChatsInfiniteQuery();

  const allChats = useMemo(
    () => data?.pages.flatMap((page) => page.chats) ?? [],
    [data],
  );

  const [filteredChats, setFilteredChats] = useState<ChatType[]>(allChats);
  const [dialogMode, setDialogMode] = useState<"direct" | "group" | null>(null);
  const [clients, setClients] = useState<AdminClientUser[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [groupTitle, setGroupTitle] = useState("");
  const [busy, setBusy] = useState(false);

  const bottomTriggerRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFilteredChats(allChats);
  }, [allChats]);

  useEffect(() => {
    const trigger = bottomTriggerRef.current;
    const scrollArea = scrollAreaRef.current;
    if (!trigger || !scrollArea) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { root: scrollArea, threshold: 0.1, rootMargin: "100px" },
    );

    observer.observe(trigger);
    return () => observer.disconnect();
  }, [
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    data?.pages.length,
    allChats.length,
  ]);

  const handleChatSearch = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value.toLowerCase();
      setSearchChatQuery(value);
      if (!value.trim()) {
        setFilteredChats(allChats);
      } else {
        setFilteredChats(
          allChats.filter(
            (chat) =>
              chat.name.toLowerCase().includes(value) ||
              (chat.lastMessage?.content &&
                chat.lastMessage.content.toLowerCase().includes(value)),
          ),
        );
      }
    },
    [allChats],
  );

  const openAdminDialog = async (mode: "direct" | "group") => {
    setDialogMode(mode);
    setSelectedIds([]);
    setGroupTitle("");
    try {
      const res = await listClients(undefined, "ALL");
      setClients(res.users.filter((u) => u.status === "ACTIVE"));
    } catch {
      toast.error("Failed to load active clients.");
    }
  };

  const handleStartDirectWithAdmin = async () => {
    try {
      setBusy(true);
      const chat = await createDirectChat();
      await qc.invalidateQueries({ queryKey: queryKeys.chats.infinite(20) });
      dispatch(setCurrentChat(chat));
    } catch {
      toast.error("Could not open conversation with administrator.");
    } finally {
      setBusy(false);
    }
  };

  const handleAdminSubmit = async () => {
    if (selectedIds.length === 0) {
      toast.error("Select at least one client.");
      return;
    }
    try {
      setBusy(true);
      if (dialogMode === "direct") {
        const chat = await createDirectChat(selectedIds[0]);
        await qc.invalidateQueries({ queryKey: queryKeys.chats.infinite(20) });
        dispatch(setCurrentChat(chat));
      } else if (dialogMode === "group") {
        if (!groupTitle.trim()) {
          toast.error("Group name is required.");
          return;
        }
        const chat = await createAdminGroupChat({
          title: groupTitle.trim(),
          memberIds: selectedIds,
        });
        await qc.invalidateQueries({ queryKey: queryKeys.chats.infinite(20) });
        dispatch(setCurrentChat(chat));
      }
      setDialogMode(null);
    } catch {
      toast.error("Failed to create conversation.");
    } finally {
      setBusy(false);
    }
  };

  const toggleClientSelection = (id: string) => {
    if (dialogMode === "direct") {
      setSelectedIds([id]);
      return;
    }
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const isAdmin = currentUser?.role === "ADMIN";
  const hasDirectChat = allChats.some((c) => c.type === "direct");

  return (
    <ResizablePanel
      className={cn(
        "flex flex-col h-full w-full border-r",
        currentChat && "hidden md:flex",
      )}
      minSize={30}
      defaultSize={30}
      maxSize={70}
    >
      <motion.div className="flex flex-col h-full">
        <div className="p-4 space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search chats..."
                className="pl-8"
                value={searchChatQuery}
                onChange={handleChatSearch}
              />
            </div>
            <Button
              type="button"
              size="icon"
              variant="outline"
              title="Stop incoming ring"
              aria-label="Stop incoming ring"
              className="shrink-0"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("insuretalk:stop-ring"));
                toast.success("Stopped incoming ring.");
              }}
            >
              <PhoneOff className="h-4 w-4 text-destructive" />
            </Button>
          </div>
          {isAdmin ? (
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="flex-1"
                onClick={() => openAdminDialog("direct")}
              >
                <MessageSquarePlus className="h-4 w-4 mr-1" /> Direct Chat
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="flex-1"
                onClick={() => openAdminDialog("group")}
              >
                <Users className="h-4 w-4 mr-1" /> New Group
              </Button>
            </div>
          ) : (
            !hasDirectChat && (
              <Button
                size="sm"
                variant="outline"
                className="w-full"
                onClick={handleStartDirectWithAdmin}
                disabled={busy}
              >
                <MessageSquarePlus className="h-4 w-4 mr-1" /> Message
                Administrator
              </Button>
            )
          )}
        </div>

        <ScrollArea className="flex-1" ref={scrollAreaRef}>
          <div className="px-2">
            <div className="space-y-1">
              {filteredChats.length > 0 ? (
                <>
                  {filteredChats.map((chat) => (
                    <ChatItem key={chat._id} chat={chat} />
                  ))}
                  <div ref={bottomTriggerRef} className="h-1" />
                  {isFetchingNextPage && (
                    <div className="py-2 text-center text-sm text-muted-foreground">
                      Loading more chats...
                    </div>
                  )}
                </>
              ) : (
                <div className="py-4 text-center text-sm text-muted-foreground">
                  No chats found
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
      </motion.div>

      <Dialog
        open={dialogMode !== null}
        onOpenChange={(open) => !open && setDialogMode(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialogMode === "group"
                ? "Create Group (Admin Only)"
                : "Start Direct Chat with Client"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {dialogMode === "group" && (
              <div className="space-y-1">
                <Label htmlFor="group-title">Group Name</Label>
                <Input
                  id="group-title"
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.target.value)}
                  placeholder="Enter group name"
                />
              </div>
            )}
            <div className="space-y-2 max-h-60 overflow-y-auto border rounded-md p-2">
              {clients.length === 0 ? (
                <p className="text-sm text-muted-foreground p-2">
                  No active clients available.
                </p>
              ) : (
                clients.map((client) => (
                  <label
                    key={client.id}
                    className="flex items-center gap-2 p-2 rounded hover:bg-accent cursor-pointer"
                  >
                    <Checkbox
                      checked={selectedIds.includes(client.id)}
                      onCheckedChange={() => toggleClientSelection(client.id)}
                    />
                    <UserAvatar
                      avatarId={client.avatarId}
                      src={client.avatarUrl}
                      name={client.displayName || client.userId}
                      size="sm"
                    />
                    <span className="text-sm font-medium">{client.userId}</span>
                    {client.displayName && (
                      <span className="text-xs text-muted-foreground">
                        ({client.displayName})
                      </span>
                    )}
                    {client.role === "EMPLOYEE" && (
                      <span className="ml-auto rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        Employee
                      </span>
                    )}
                  </label>
                ))
              )}
            </div>
            <Button
              className="w-full"
              onClick={handleAdminSubmit}
              disabled={busy}
            >
              {busy
                ? "Creating..."
                : dialogMode === "group"
                  ? "Create Group"
                  : "Open Chat"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </ResizablePanel>
  );
}
