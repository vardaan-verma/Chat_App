"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PangongPixelFooter } from "@/components/PangongPixelFooter";
import { toast } from "sonner";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/config";
import {
  AdminClientUser,
  createClient,
  deleteClient,
  listClients,
  reactivateClient,
  resetClientPassword,
  ringClient,
  suspendClient,
  updateClientAvatar,
} from "@/services/admin/admin-operations";
import { createDirectChat } from "@/services/chat/chat-operations";
import { setCurrentChat } from "@/lib/redux/slices/current-chat-slice";
import { ALL_AVATAR_IDS } from "@/lib/avatars";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  UserAvatar,
} from "@/components/ui";
import { AdminPaymentManager } from "@/components/payments/AdminPaymentManager";
import { AdminTodayWorkManager } from "@/components/work/AdminTodayWorkManager";
import {
  BellRing,
  Check,
  ClipboardCheck,
  Copy,
  IndianRupee,
  KeyRound,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";

export default function AdminUsersPage() {
  const [activeTab, setActiveTab] = useState<"users" | "today-work" | "payments">(
    "users",
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    if (tab === "payments") {
      setActiveTab("payments");
    } else if (tab === "today-work") {
      setActiveTab("today-work");
    }
  }, []);
  const user = useAppSelector((state) => state.user.user);
  const dispatch = useAppDispatch();
  const qc = useQueryClient();
  const router = useRouter();

  const [clients, setClients] = useState<AdminClientUser[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "CLIENT" | "EMPLOYEE">(
    "ALL",
  );
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [newRole, setNewRole] = useState<"CLIENT" | "EMPLOYEE">("CLIENT");
  const [newUserId, setNewUserId] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newAvatarId, setNewAvatarId] = useState<string>("");
  const [avatarTarget, setAvatarTarget] = useState<AdminClientUser | null>(
    null,
  );
  const [savingAvatar, setSavingAvatar] = useState(false);

  const [revealedSecret, setRevealedSecret] = useState<{
    userId: string;
    password: string;
    label: string;
  } | null>(null);

  const loadClients = useCallback(
    async (query?: string) => {
      try {
        setLoading(true);
        const data = await listClients(query, roleFilter);
        setClients(data.users);
      } catch (err: unknown) {
        const msg =
          err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : "Failed to load user accounts.";
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    [roleFilter],
  );

  useEffect(() => {
    if (user && user.role !== "ADMIN") {
      router.replace("/chats");
      return;
    }
    if (user?.role === "ADMIN") {
      void loadClients(searchQuery);
    }
  }, [user, router, loadClients, searchQuery]);

  const handleRing = async (client: AdminClientUser) => {
    try {
      await ringClient(client.id);
      toast.success(`Ringing ${client.displayName || client.userId}...`);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to ring client.";
      toast.error(msg);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await createClient({
        userId: newUserId.trim() || undefined,
        displayName: newDisplayName.trim() || undefined,
        role: newRole,
        avatarId: newAvatarId || undefined,
      });
      setRevealedSecret({
        userId: res.user.userId,
        password: res.initialPassword,
        label: `New ${newRole === "EMPLOYEE" ? "Employee" : "Client"} Credentials (shown once)`,
      });
      setNewUserId("");
      setNewDisplayName("");
      setNewAvatarId("");
      toast.success(
        `${newRole === "EMPLOYEE" ? "Employee" : "Client"} "${res.user.userId}" created.`,
      );
      await loadClients();
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to create client.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSuspend = async (client: AdminClientUser) => {
    try {
      await suspendClient(client.id);
      toast.success(`Suspended "${client.userId}" and revoked all sessions.`);
      await loadClients();
    } catch {
      toast.error("Failed to suspend client.");
    }
  };

  const handleReactivate = async (client: AdminClientUser) => {
    try {
      await reactivateClient(client.id);
      toast.success(`Reactivated "${client.userId}".`);
      await loadClients();
    } catch {
      toast.error("Failed to reactivate client.");
    }
  };

  const handleResetPassword = async (client: AdminClientUser) => {
    try {
      const res = await resetClientPassword(client.id);
      setRevealedSecret({
        userId: res.userId,
        password: res.newPassword,
        label: "Reset Client Password (shown once)",
      });
      toast.success(`Password reset for "${res.userId}" and sessions revoked.`);
    } catch {
      toast.error("Failed to reset password.");
    }
  };

  const handleDelete = async (client: AdminClientUser) => {
    const confirmed = window.confirm(
      `Permanently delete client "${client.userId}"? This action cannot be undone.`,
    );
    if (!confirmed) return;
    try {
      await deleteClient(client.id);
      toast.success(`Deleted "${client.userId}".`);
      await loadClients();
    } catch {
      toast.error("Failed to delete client.");
    }
  };

  const handleAssignAvatar = async (avatarId: string) => {
    if (!avatarTarget) return;
    try {
      setSavingAvatar(true);
      await updateClientAvatar(avatarTarget.id, avatarId);
      toast.success(`Updated avatar for "${avatarTarget.userId}".`);
      setAvatarTarget(null);
      await Promise.all([
        loadClients(searchQuery),
        qc.invalidateQueries({ queryKey: queryKeys.chats.all }),
      ]);
    } catch {
      toast.error("Failed to update avatar.");
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleOpenChat = async (client: AdminClientUser) => {
    try {
      const chat = await createDirectChat(client.id);
      await qc.invalidateQueries({ queryKey: queryKeys.chats.infinite(20) });
      dispatch(setCurrentChat(chat));
      router.push("/chats");
    } catch {
      toast.error("Failed to open conversation with client.");
    }
  };

  const copyCredentials = async () => {
    if (!revealedSecret) return;
    await navigator.clipboard.writeText(
      `User ID: ${revealedSecret.userId}\nPassword: ${revealedSecret.password}`,
    );
    toast.success("Credentials copied to clipboard.");
  };

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="p-6 text-center text-muted-foreground">
        Checking administrator access...
      </div>
    );
  }

  return (
    <div className="min-h-full flex flex-col justify-between">
      <div className="max-w-5xl w-full mx-auto p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <UserAvatar
            avatarId={user.avatarId}
            src={user.avatarUrl}
            role={user.role}
            name={user.name || user.username}
            size="admin"
          />
          <div>
            <h1 className="text-2xl font-bold">Administrator Dashboard</h1>
            <p className="text-sm text-muted-foreground">
              Manage client accounts, payment QR codes, and manual payment
              approvals.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline">
            Active Clients: {clients.filter((c) => c.status === "ACTIVE").length}
          </Badge>
          <Link href="/chats">
            <Button size="sm">
              <MessageSquare className="h-4 w-4 mr-1" /> Open Chats
            </Button>
          </Link>
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) =>
          setActiveTab(
            v === "payments"
              ? "payments"
              : v === "today-work"
                ? "today-work"
                : "users",
          )
        }
        className="w-full space-y-6"
      >
        <TabsList className="grid w-full sm:w-auto sm:inline-grid grid-cols-3">
          <TabsTrigger value="users" className="gap-1.5">
            <Users className="h-4 w-4" />
            Accounts
          </TabsTrigger>
          <TabsTrigger value="today-work" className="gap-1.5">
            <ClipboardCheck className="h-4 w-4" />
            Today&apos;s Work
          </TabsTrigger>
          <TabsTrigger value="payments" className="gap-1.5">
            <IndianRupee className="h-4 w-4" />
            Payments
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-6">
          {revealedSecret && (
        <Card className="border-amber-500/60 bg-amber-500/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{revealedSecret.label}</CardTitle>
            <CardDescription>
              Share these credentials securely outside the app. The password
              cannot be retrieved again after closing this notice.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="font-mono text-sm space-y-1">
              <div>
                <span className="text-muted-foreground">User ID: </span>
                <span className="font-semibold">{revealedSecret.userId}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Password: </span>
                <span className="font-semibold">{revealedSecret.password}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={copyCredentials}>
                <Copy className="h-4 w-4 mr-1" /> Copy
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setRevealedSecret(null)}
              >
                Dismiss
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <UserPlus className="h-5 w-5" /> Create User
          </CardTitle>
          <CardDescription>
            Assign a unique human-readable User ID. A strong initial password is
            automatically generated.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCreate}
            className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
          >
            <div className="space-y-1">
              <Label>Account Role</Label>
              <div className="inline-flex h-10 w-full rounded-md border border-input bg-muted/30 p-1">
                {(["CLIENT", "EMPLOYEE"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    disabled={submitting}
                    onClick={() => setNewRole(r)}
                    className={`flex-1 rounded text-xs font-semibold transition ${
                      newRole === r
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {r === "CLIENT" ? "Client (Agent)" : "Employee"}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="new-user-id">User ID (optional)</Label>
              <Input
                id="new-user-id"
                value={newUserId}
                onChange={(e) => setNewUserId(e.target.value)}
                placeholder="Auto-generate if blank"
                disabled={submitting}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="new-display-name">Display Name (optional)</Label>
              <Input
                id="new-display-name"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                placeholder="e.g. Alex"
                disabled={submitting}
              />
            </div>
            <div className="md:col-span-3 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <Label className="text-sm font-semibold">
                    Choose Profile Avatar
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Select any of the 20 illustrated avatars, or leave on Auto to assign the next unused avatar.
                  </p>
                </div>
                <div className="flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1.5 self-start sm:self-auto">
                  <UserAvatar
                    avatarId={newAvatarId || "avatar-01"}
                    name={newAvatarId || "Auto"}
                    size="sm"
                    className={!newAvatarId ? "opacity-60" : ""}
                  />
                  <span className="text-xs font-medium">
                    {newAvatarId ? `Selected: ${newAvatarId}` : "Auto-assign"}
                  </span>
                  {newAvatarId && (
                    <button
                      type="button"
                      className="text-xs text-primary underline ml-1"
                      onClick={() => setNewAvatarId("")}
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 max-h-56 overflow-y-auto rounded-md border bg-muted/20 p-3 justify-items-center">
                {ALL_AVATAR_IDS.map((aid) => {
                  const isSelected = newAvatarId === aid;
                  return (
                    <button
                      key={aid}
                      type="button"
                      disabled={submitting}
                      aria-label={`Select ${aid}`}
                      aria-pressed={isSelected}
                      onClick={() =>
                        setNewAvatarId((prev) => (prev === aid ? "" : aid))
                      }
                      className={`relative flex flex-col items-center gap-1 rounded-xl p-1.5 transition ${
                        isSelected
                          ? "ring-2 ring-primary ring-offset-2 bg-primary/10"
                          : "hover:bg-accent/60"
                      }`}
                      title={aid}
                    >
                      <UserAvatar avatarId={aid} name={aid} size="admin" />
                      {isSelected && (
                        <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        {aid.replace("avatar-", "#")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="md:col-span-3">
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Creating..."
                  : newRole === "EMPLOYEE"
                    ? "Create Employee Account"
                    : "Create Client Account"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <CardTitle className="text-lg">
              Accounts ({clients.length})
            </CardTitle>
            <div className="inline-flex rounded-full border border-border p-0.5">
              {(["ALL", "CLIENT", "EMPLOYEE"] as const).map((rf) => (
                <button
                  key={rf}
                  type="button"
                  onClick={() => setRoleFilter(rf)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    roleFilter === rf
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {rf === "ALL" ? "All" : rf === "CLIENT" ? "Clients" : "Employees"}
                </button>
              ))}
            </div>
          </div>
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by User ID or name..."
            className="sm:w-64"
          />
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading clients...</p>
          ) : clients.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No client accounts created yet.
            </p>
          ) : (
            <div className="divide-y">
              {clients.map((client) => (
                <div
                  key={client.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      avatarId={client.avatarId}
                      src={client.avatarUrl}
                      name={client.displayName || client.userId}
                      size="admin"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{client.userId}</span>
                        {client.displayName && (
                          <span className="text-sm text-muted-foreground">
                            ({client.displayName})
                          </span>
                        )}
                        <Badge variant="outline">
                          {client.role === "EMPLOYEE" ? "Employee" : "Client"}
                        </Badge>
                        <Badge
                          variant={
                            client.status === "ACTIVE" ? "default" : "destructive"
                          }
                        >
                          {client.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Created: {new Date(client.createdAt).toLocaleString()}
                        {client.lastLoginAt
                          ? ` · Last login: ${new Date(client.lastLoginAt).toLocaleString()}`
                          : " · Never logged in"}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {client.status === "ACTIVE" && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => handleOpenChat(client)}
                        >
                          <MessageSquare className="h-4 w-4 mr-1" /> Chat
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-amber-500/50 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
                          onClick={() => handleRing(client)}
                        >
                          <BellRing className="h-4 w-4 mr-1" /> Ring
                        </Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAvatarTarget(client)}
                    >
                      <Sparkles className="h-4 w-4 mr-1" /> Avatar
                    </Button>
                    {client.status === "ACTIVE" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleSuspend(client)}
                      >
                        <ShieldAlert className="h-4 w-4 mr-1" /> Suspend
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleReactivate(client)}
                      >
                        Reactivate
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleResetPassword(client)}
                    >
                      <KeyRound className="h-4 w-4 mr-1" /> Reset Password
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDelete(client)}
                    >
                      <Trash2 className="h-4 w-4 mr-1" /> Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="today-work" className="space-y-6">
          <AdminTodayWorkManager />
        </TabsContent>

        <TabsContent value="payments" className="space-y-6">
          <AdminPaymentManager />
        </TabsContent>
      </Tabs>
      <Dialog
        open={avatarTarget !== null}
        onOpenChange={(open) => !open && setAvatarTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Choose Avatar for {avatarTarget?.userId}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-5 gap-3 py-2 justify-items-center">
            {ALL_AVATAR_IDS.map((aid) => {
              const selected = avatarTarget?.avatarId === aid;
              return (
                <button
                  key={aid}
                  type="button"
                  disabled={savingAvatar}
                  onClick={() => void handleAssignAvatar(aid)}
                  className={`rounded-full p-0.5 transition ${
                    selected
                      ? "ring-2 ring-primary ring-offset-2"
                      : "hover:scale-105"
                  }`}
                  title={aid}
                >
                  <UserAvatar avatarId={aid} name={aid} size="admin" />
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
      </div>
      <PangongPixelFooter />
    </div>
  );
}
