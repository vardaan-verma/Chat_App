"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import {
  AlertTriangle,
  CheckCircle2,
  Link2,
  LogOut,
  MessageCircle,
  QrCode,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  connectAdminWhatsapp,
  disconnectAdminWhatsapp,
  getAdminWhatsappGateway,
  updateAdminWhatsappBypassPolicy,
  type AdminWhatsappGatewayOverview,
} from "@/services/admin/whatsapp-operations";

export function AdminWhatsappPanel() {
  const [data, setData] = useState<AdminWhatsappGatewayOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const loadStatus = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await getAdminWhatsappGateway();
      setData(res);
    } catch {
      if (!silent) toast.error("Failed to load WhatsApp OTP status.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  // Poll every 2.5s while QR pairing / connecting is in progress
  useEffect(() => {
    if (data?.session.status !== "CONNECTING") return;
    const timer = setInterval(() => {
      void loadStatus(true);
    }, 2500);
    return () => clearInterval(timer);
  }, [data?.session.status, loadStatus]);

  const handleConnect = async () => {
    try {
      setConnecting(true);
      await connectAdminWhatsapp();
      await loadStatus(true);
      toast.success("WhatsApp pairing started. Scan the QR code with your phone.");
    } catch {
      toast.error("Failed to start WhatsApp pairing.");
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      setDisconnecting(true);
      await disconnectAdminWhatsapp();
      await loadStatus(true);
      toast.success("WhatsApp session disconnected.");
    } catch {
      toast.error("Failed to disconnect WhatsApp.");
    } finally {
      setDisconnecting(false);
    }
  };

  const handleToggleBypass = async () => {
    if (!data) return;
    try {
      setSavingPolicy(true);
      const res = await updateAdminWhatsappBypassPolicy(!data.allowOtpBypass);
      setData((prev) =>
        prev ? { ...prev, allowOtpBypass: res.allowOtpBypass } : prev,
      );
      toast.success(
        res.allowOtpBypass
          ? "Employees can mark paid without OTP if WhatsApp fails."
          : "Strict OTP mode enabled: employees cannot bypass WhatsApp OTP.",
      );
    } catch {
      toast.error("Failed to update OTP bypass policy.");
    } finally {
      setSavingPolicy(false);
    }
  };

  const session = data?.session;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-emerald-500" />
              Per-Admin WhatsApp OTP Gateway
            </CardTitle>
            <CardDescription>
              Link your own WhatsApp number once via Linked Devices. Offline payment
              OTPs with exact amount &amp; vehicle details are sent directly from your
              WhatsApp to the customer.
            </CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void loadStatus()}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </CardHeader>
        <CardContent className="space-y-5">
          {loading && !data ? (
            <p className="text-sm text-muted-foreground">Loading WhatsApp status...</p>
          ) : (
            <>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl border p-4 bg-muted/20">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">Connection Status</span>
                    <Badge
                      variant={
                        session?.connected
                          ? "default"
                          : session?.status === "CONNECTING"
                            ? "secondary"
                            : "outline"
                      }
                      className={
                        session?.connected
                          ? "bg-emerald-600 text-white"
                          : undefined
                      }
                    >
                      {session?.connected
                        ? "Connected"
                        : session?.status === "CONNECTING"
                          ? "Waiting for QR Scan"
                          : "Disconnected"}
                    </Badge>
                  </div>
                  {session?.connected ? (
                    <p className="text-xs text-muted-foreground">
                      Linked WhatsApp:{" "}
                      <span className="font-medium text-foreground">
                        {session.displayName ? `${session.displayName} ` : ""}
                        ({session.phoneNumber || "Active"})
                      </span>
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {session?.lastError ||
                        "Click Link WhatsApp to generate a QR code and scan it from WhatsApp → Linked Devices."}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {!session?.connected ? (
                    <Button
                      onClick={() => void handleConnect()}
                      disabled={connecting}
                      className="gap-1.5"
                    >
                      <Link2 className="h-4 w-4" />
                      {connecting
                        ? "Starting..."
                        : session?.status === "CONNECTING"
                          ? "Regenerate QR"
                          : "Link WhatsApp"}
                    </Button>
                  ) : (
                    <Button
                      variant="destructive"
                      onClick={() => void handleDisconnect()}
                      disabled={disconnecting}
                      className="gap-1.5"
                    >
                      <LogOut className="h-4 w-4" />
                      {disconnecting ? "Disconnecting..." : "Disconnect WhatsApp"}
                    </Button>
                  )}
                </div>
              </div>

              {session?.qrDataUrl && !session.connected && (
                <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-6 bg-background">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <QrCode className="h-4 w-4 text-primary" />
                    Scan with WhatsApp → Settings → Linked Devices → Link a Device
                  </div>
                  <img
                    src={session.qrDataUrl}
                    alt="WhatsApp Link QR Code"
                    className="h-64 w-64 rounded-lg border bg-white p-2 shadow-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    QR refreshes automatically while waiting. Once scanned, this page
                    updates to Connected.
                  </p>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    Offline OTP Bypass Policy
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Allow employees to mark offline payments as &quot;Paid (No OTP)&quot;
                    with a mandatory reason when WhatsApp or customer network is
                    unavailable. You receive an instant alert for every bypass.
                  </p>
                </div>
                <Button
                  variant={data?.allowOtpBypass ? "secondary" : "outline"}
                  size="sm"
                  disabled={savingPolicy}
                  onClick={() => void handleToggleBypass()}
                >
                  {data?.allowOtpBypass ? "Bypass Allowed" : "Strict OTP Only"}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent WhatsApp Payment OTPs</CardTitle>
          <CardDescription>
            Audit log of OTPs sent from your WhatsApp, including repeat-number
            anti-theft flags.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!data?.recentOtpJobs?.length ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No WhatsApp OTPs sent yet.
            </p>
          ) : (
            <div className="space-y-2">
              {data.recentOtpJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border p-3 text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{job.customerName}</span>
                      <span className="text-xs text-muted-foreground">{job.phone}</span>
                      <Badge
                        variant="outline"
                        className={
                          job.status === "VERIFIED"
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : undefined
                        }
                      >
                        {job.status === "VERIFIED" && (
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                        )}
                        {job.status}
                      </Badge>
                      {job.suspiciousRepeatPhone && (
                        <Badge
                          variant="outline"
                          className="border-rose-500/50 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                        >
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          Repeat Number Alert
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Total ₹{job.amountInr.toFixed(0)} (UPI ₹{job.upiAmountInr.toFixed(0)} ·
                      Cash ₹{job.cashAmountInr.toFixed(0)}) ·{" "}
                      {new Date(job.createdAt).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
