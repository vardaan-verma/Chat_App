"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAppSelector } from "@/hooks";
import { PangongPixelFooter } from "@/components/PangongPixelFooter";
import { CreateAccountCard } from "@/components/admin/CreateAccountCard";
import { WorkExcelExportBar } from "@/components/work/WorkExcelExportBar";
import {
  AdminCredentials,
  createAdmin,
  factoryResetPlatform,
  listAdmins,
  resetAdminPassword,
  SuperAdminManagedAdmin,
  suspendAdmin,
  unsuspendAdmin,
} from "@/services/super-admin/super-admin-operations";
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
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  UserAvatar,
} from "@/components/ui";
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";

export default function SuperAdminPage() {
  const user = useAppSelector((state) => state.user.user);
  const router = useRouter();

  const [admins, setAdmins] = useState<SuperAdminManagedAdmin[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Credentials banner shown after create / unsuspend / reset
  const [bannerCreds, setBannerCreds] = useState<
    (AdminCredentials & { title: string }) | null
  >(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Unsuspend modal state
  const [unsuspendTarget, setUnsuspendTarget] =
    useState<SuperAdminManagedAdmin | null>(null);
  const [unsuspendPassword, setUnsuspendPassword] = useState("");
  const [unsuspending, setUnsuspending] = useState(false);

  // Factory reset modal state
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetPhrase, setResetPhrase] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [wipingData, setWipingData] = useState(false);

  const handleFactoryReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetPhrase.trim() !== "WIPE ALL TEST DATA") {
      toast.error('Please type "WIPE ALL TEST DATA" exactly.');
      return;
    }
    if (!resetPassword) {
      toast.error("Please enter your Super Admin password.");
      return;
    }
    try {
      setWipingData(true);
      const summary = await factoryResetPlatform({
        password: resetPassword,
        confirmation: resetPhrase.trim(),
      });
      toast.success(
        `Wiped ${summary.deletedUsers} user(s), ${summary.deletedMessages} message(s), ${summary.deletedR2Objects} R2 file(s). Super Admin (${summary.preservedSuperAdminUserId}) preserved.`,
      );
      setResetModalOpen(false);
      setResetPhrase("");
      setResetPassword("");
      setBannerCreds(null);
      await fetchAdmins("");
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to wipe test data.";
      toast.error(msg);
    } finally {
      setWipingData(false);
    }
  };

  useEffect(() => {
    if (user && user.role !== "SUPER_ADMIN") {
      router.replace(user.role === "ADMIN" ? "/admin" : "/chats");
    }
  }, [user, router]);

  const fetchAdmins = useCallback(async (search = "") => {
    try {
      setLoading(true);
      const data = await listAdmins(search);
      setAdmins(data.admins);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to load admins.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "SUPER_ADMIN") {
      fetchAdmins(searchQuery);
    }
  }, [user?.role, searchQuery, fetchAdmins]);

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      toast.success(`${label} copied`);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      toast.error("Copy failed");
    }
  };

  const handleCreateAdmin = async (payload: {
    userId?: string;
    displayName?: string;
    avatarId?: string;
  }): Promise<boolean> => {
    try {
      setSubmitting(true);
      const res = await createAdmin({
        userId: payload.userId,
        displayName: payload.displayName,
        avatarId: payload.avatarId,
      });
      setBannerCreds({
        title: "New Admin Allocated (Share Manually)",
        userId: res.credentials.userId,
        password: res.credentials.password,
      });
      toast.success(`Admin "${res.credentials.userId}" allocated.`);
      await fetchAdmins(searchQuery);
      return true;
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to allocate admin.";
      toast.error(msg);
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSuspend = async (admin: SuperAdminManagedAdmin) => {
    try {
      await suspendAdmin(admin.id);
      toast.success(
        `Admin "${admin.userId}" and all their employees/clients suspended.`,
      );
      await fetchAdmins(searchQuery);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to suspend admin.";
      toast.error(msg);
    }
  };

  const handleUnsuspendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unsuspendTarget) return;
    if (unsuspendPassword.trim().length < 8) {
      toast.error("New password must be at least 8 characters long.");
      return;
    }
    try {
      setUnsuspending(true);
      const res = await unsuspendAdmin(
        unsuspendTarget.id,
        unsuspendPassword.trim(),
      );
      setBannerCreds({
        title: `Admin "${res.credentials.userId}" Unsuspended — Give New Password`,
        userId: res.credentials.userId,
        password: res.credentials.password,
      });
      toast.success(`Admin "${res.credentials.userId}" unsuspended.`);
      setUnsuspendTarget(null);
      setUnsuspendPassword("");
      await fetchAdmins(searchQuery);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to unsuspend admin.";
      toast.error(msg);
    } finally {
      setUnsuspending(false);
    }
  };

  const handleResetPassword = async (admin: SuperAdminManagedAdmin) => {
    try {
      const res = await resetAdminPassword(admin.id);
      setBannerCreds({
        title: `Password Reset for "${res.credentials.userId}"`,
        userId: res.credentials.userId,
        password: res.credentials.password,
      });
      toast.success(`Password reset for "${res.credentials.userId}".`);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to reset admin password.";
      toast.error(msg);
    }
  };

  if (!user || user.role !== "SUPER_ADMIN") {
    return null;
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col justify-between">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary mb-2">
              <ShieldCheck className="h-3.5 w-3.5" />
              Super Admin Console
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              Admin Licensing &amp; Tenant Management
            </h1>
            <p className="text-sm text-muted-foreground">
              Allocate new admins for buyers, suspend access (blocks admin +
              their employees &amp; clients), or unsuspend with a new password.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="outline" className="px-3 py-1">
              Total Admins: {admins.length}
            </Badge>
            <Badge variant="outline" className="px-3 py-1 text-emerald-500">
              Active: {admins.filter((a) => a.status === "ACTIVE").length}
            </Badge>
          </div>
        </div>

        {/* One-time Credentials Banner */}
        {bannerCreds && (
          <Card className="border-primary/40 bg-primary/5">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base text-primary">
                  {bannerCreds.title}
                </CardTitle>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setBannerCreds(null)}
                >
                  Dismiss
                </Button>
              </div>
              <CardDescription>
                Share these credentials manually with the admin.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-lg border bg-background/70 px-3 py-2">
                <div>
                  <div className="text-[11px] text-muted-foreground">
                    Admin User ID
                  </div>
                  <div className="font-mono text-sm font-semibold">
                    {bannerCreds.userId}
                  </div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => handleCopy("User ID", bannerCreds.userId)}
                >
                  {copiedField === "User ID" ? (
                    <Check className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <div className="flex items-center justify-between rounded-lg border bg-background/70 px-3 py-2">
                <div>
                  <div className="text-[11px] text-muted-foreground">
                    Password
                  </div>
                  <div className="font-mono text-sm font-semibold">
                    {bannerCreds.password}
                  </div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => handleCopy("Password", bannerCreds.password)}
                >
                  {copiedField === "Password" ? (
                    <Check className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Excel Export Across All Admins & Employees */}
        <WorkExcelExportBar
          endpoint="/super-admin/works/export"
          title="Download All Customers & Jobs Report (Excel)"
          description="Select a timeline to download an Excel workbook with Customer Summary (contacts, services, total amounts) and All Jobs across all admins and employees."
          adminOptions={admins.map((a) => ({
            id: a.id,
            label: `${a.displayName || a.userId} (@${a.userId})`,
          }))}
        />

        {/* Allocate New Admin (reuses CreateAccountCard flow) */}
        <CreateAccountCard
          title="Allocate New Admin"
          description="Assign a unique human-readable User ID. A strong initial password is automatically generated."
          submitLabel="Allocate Admin Account"
          submitting={submitting}
          onCreate={handleCreateAdmin}
        />

        {/* Admins Directory */}
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Users className="h-5 w-5 text-primary" />
                Allocated Admins
              </CardTitle>
              <CardDescription>
                Suspending an admin rotates their password and blocks login for
                them and all employees &amp; clients under them.
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search admins..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                Loading admins...
              </p>
            ) : admins.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                No admin accounts found.
              </p>
            ) : (
              admins.map((adm) => {
                const isSuspended = adm.status === "SUSPENDED";
                return (
                  <div
                    key={adm.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border p-4 bg-card/60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        name={adm.displayName || adm.userId}
                        avatarId={adm.avatarId}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold truncate">
                            {adm.displayName || adm.userId}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">
                            @{adm.userId}
                          </span>
                          <Badge
                            variant={isSuspended ? "destructive" : "default"}
                          >
                            {adm.status}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {adm.clientCount} client
                          {adm.clientCount === 1 ? "" : "s"} &bull;{" "}
                          {adm.employeeCount} employee
                          {adm.employeeCount === 1 ? "" : "s"}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isSuspended ? (
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => {
                            setUnsuspendTarget(adm);
                            setUnsuspendPassword("");
                          }}
                        >
                          <CheckCircle2 className="h-4 w-4 mr-1.5" />
                          Unsuspend
                        </Button>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleResetPassword(adm)}
                          >
                            <KeyRound className="h-4 w-4 mr-1.5" />
                            Reset Password
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleSuspend(adm)}
                          >
                            <Ban className="h-4 w-4 mr-1.5" />
                            Suspend
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Danger Zone: Wipe All Test Data for Launch */}
        <Card className="border-destructive/40 bg-destructive/5">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-5 w-5" />
                Launch Reset — Wipe All Test Data
              </CardTitle>
              <CardDescription>
                Permanently deletes all Admins, Employees, Clients, Chats, Images /
                Cloudflare R2 files, Payments, UPI QR Codes, Work Logs, and
                WhatsApp sessions. Keeps ONLY your Super Admin account.
              </CardDescription>
            </div>
            <Button
              variant="destructive"
              onClick={() => {
                setResetPhrase("");
                setResetPassword("");
                setResetModalOpen(true);
              }}
              className="shrink-0"
            >
              <Trash2 className="h-4 w-4 mr-1.5" />
              Wipe All Test Data
            </Button>
          </CardHeader>
        </Card>
      </div>

      {/* Factory Reset Confirmation Dialog */}
      <Dialog
        open={resetModalOpen}
        onOpenChange={(open) => {
          if (!open && !wipingData) {
            setResetModalOpen(false);
            setResetPhrase("");
            setResetPassword("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Confirm Full Test Data Wipe
            </DialogTitle>
            <DialogDescription>
              This permanently clears your PostgreSQL database and Cloudflare R2
              bucket (all chats, images, payments, QR codes, work logs, admins,
              employees, and clients). Only your Super Admin login stays intact.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleFactoryReset} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wipe-phrase">
                Type <span className="font-mono font-bold">WIPE ALL TEST DATA</span>
              </Label>
              <Input
                id="wipe-phrase"
                value={resetPhrase}
                onChange={(e) => setResetPhrase(e.target.value)}
                placeholder="WIPE ALL TEST DATA"
                required
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wipe-password">Super Admin Password</Label>
              <Input
                id="wipe-password"
                type="password"
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                placeholder="Enter your Super Admin password"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={wipingData}
                onClick={() => setResetModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={wipingData || resetPhrase.trim() !== "WIPE ALL TEST DATA"}
              >
                {wipingData ? "Wiping..." : "Permanently Wipe Data"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Unsuspend Modal (asks for new password) */}
      <Dialog
        open={Boolean(unsuspendTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setUnsuspendTarget(null);
            setUnsuspendPassword("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Unsuspend Admin &ldquo;
              {unsuspendTarget?.displayName || unsuspendTarget?.userId}&rdquo;
            </DialogTitle>
            <DialogDescription>
              Enter a new password for this admin. You will share this password
              with them manually so they can log back in.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUnsuspendSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="unsuspend-password">
                New Password (minimum 8 characters)
              </Label>
              <Input
                id="unsuspend-password"
                type="text"
                placeholder="Enter new password for this admin"
                value={unsuspendPassword}
                onChange={(e) => setUnsuspendPassword(e.target.value)}
                required
                minLength={8}
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setUnsuspendTarget(null);
                  setUnsuspendPassword("");
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={unsuspending}>
                {unsuspending
                  ? "Unsuspending..."
                  : "Unsuspend & Set Password"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <PangongPixelFooter />
    </div>
  );
}
