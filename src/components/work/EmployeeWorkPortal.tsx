"use client";

import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  getOfflinePaymentPolicy,
  listMyWorks,
  listWorkClients,
  markWorkDone,
  OfflinePaymentPolicy,
  registerWork,
  sendOfflinePaymentOtp,
  SendOfflineOtpResponse,
  WORK_SERVICES,
  WorkClientOption,
  WorkLogRecord,
  WorkMode,
} from "@/services/work/work-operations";
import {
  formatInr,
  getActiveQrCode,
  PaymentQRCode,
  resolveQrImageUrl,
} from "@/services/payment/payment-operations";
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
  UserAvatar,
} from "@/components/ui";
import {
  BriefcaseBusiness,
  Car,
  CheckCircle2,
  Clock,
  CopyCheck,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  User,
} from "lucide-react";

interface ServiceDraftRow {
  service: string;
  otherServiceNote: string;
  customerName: string;
  vehicleNumber: string;
  customerContact: string;
  amountInr: string;
  upiAmountInr: string;
  cashAmountInr: string;
}

function emptyServiceRow(service: string): ServiceDraftRow {
  return {
    service,
    otherServiceNote: "",
    customerName: "",
    vehicleNumber: "",
    customerContact: "",
    amountInr: "",
    upiAmountInr: "",
    cashAmountInr: "",
  };
}

export function EmployeeWorkPortal() {
  const [works, setWorks] = useState<WorkLogRecord[]>([]);
  const [clients, setClients] = useState<WorkClientOption[]>([]);
  const [activeQr, setActiveQr] = useState<PaymentQRCode | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [dateScope, setDateScope] = useState<"TODAY" | "ALL">("TODAY");
  const [modeFilter, setModeFilter] = useState<"ALL" | WorkMode>("ALL");

  // Form state: multi-service rows, each with independent customer/vehicle/contact & payment
  const [mode, setMode] = useState<WorkMode>("ONLINE");
  const [clientId, setClientId] = useState("");
  const [serviceRows, setServiceRows] = useState<ServiceDraftRow[]>([
    emptyServiceRow("Insurance"),
  ]);

  // Inline Offline OTP state inside Register Work box
  const [offlineOtpPhone, setOfflineOtpPhone] = useState("");
  const [otpPolicy, setOtpPolicy] = useState<OfflinePaymentPolicy | null>(null);
  const [otpAttempted, setOtpAttempted] = useState(false);
  const [otpSession, setOtpSession] = useState<SendOfflineOtpResponse | null>(
    null,
  );
  const [otpInput, setOtpInput] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [showBypassForm, setShowBypassForm] = useState(false);
  const [bypassReason, setBypassReason] = useState("No network coverage");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [workList, clientList, qr] = await Promise.all([
        listMyWorks({
          date: dateScope === "ALL" ? "ALL" : undefined,
          mode: modeFilter === "ALL" ? undefined : modeFilter,
        }),
        listWorkClients(),
        getActiveQrCode().catch(() => null),
      ]);
      setWorks(workList);
      setClients(clientList);
      setActiveQr(qr);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to load works.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [dateScope, modeFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (mode !== "OFFLINE") return;
    getOfflinePaymentPolicy()
      .then((p) => {
        setOtpPolicy(p);
        if (!p.whatsappConnected && p.allowOtpBypass) {
          setBypassReason("Admin WhatsApp offline");
        }
      })
      .catch(() => setOtpPolicy(null));
  }, [mode]);

  const resetInlineOtp = () => {
    setOtpAttempted(false);
    setOtpSession(null);
    setOtpInput("");
    setShowBypassForm(false);
  };

  const toggleService = (service: string) => {
    setServiceRows((prev) => {
      const exists = prev.some((r) => r.service === service);
      if (exists) {
        return prev.filter((r) => r.service !== service);
      }
      return [...prev, emptyServiceRow(service)];
    });
  };

  const updateRow = (
    idx: number,
    patch: Partial<ServiceDraftRow>,
  ) => {
    setServiceRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    );
    if (
      idx === 0 &&
      patch.customerContact !== undefined &&
      !otpAttempted &&
      !offlineOtpPhone.trim()
    ) {
      setOfflineOtpPhone(patch.customerContact);
    }
    if (
      otpSession &&
      (patch.upiAmountInr !== undefined || patch.cashAmountInr !== undefined)
    ) {
      resetInlineOtp();
    }
  };

  const copyDetailsFromAbove = (idx: number) => {
    if (idx <= 0) return;
    setServiceRows((prev) => {
      const above = prev[idx - 1];
      return prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              customerName: above.customerName,
              vehicleNumber: above.vehicleNumber,
              customerContact: above.customerContact,
            }
          : row,
      );
    });
  };

  const computeRowTotal = (row: ServiceDraftRow): number => {
    if (mode === "ONLINE") {
      const v = Number(row.amountInr);
      return Number.isFinite(v) && v > 0 ? v : 0;
    }
    const u = Number(row.upiAmountInr);
    const c = Number(row.cashAmountInr);
    const uVal = Number.isFinite(u) && u > 0 ? u : 0;
    const cVal = Number.isFinite(c) && c > 0 ? c : 0;
    return Math.round((uVal + cVal) * 100) / 100;
  };

  const totalUpi = serviceRows.reduce((s, r) => {
    const v = Number(r.upiAmountInr);
    return s + (Number.isFinite(v) && v > 0 ? v : 0);
  }, 0);

  const totalCash = serviceRows.reduce((s, r) => {
    const v = Number(r.cashAmountInr);
    return s + (Number.isFinite(v) && v > 0 ? v : 0);
  }, 0);

  const grandTotal = serviceRows.reduce(
    (s, r) => s + computeRowTotal(r),
    0,
  );

  const validateDraftRows = (): boolean => {
    if (mode === "ONLINE" && !clientId) {
      toast.error("Please select the Client who requested this work.");
      return false;
    }
    if (serviceRows.length === 0) {
      toast.error("Please select at least one service.");
      return false;
    }

    for (let i = 0; i < serviceRows.length; i++) {
      const row = serviceRows[i];
      if (row.service === "Others" && !row.otherServiceNote.trim()) {
        toast.error(`Please specify the service details for Others (#${i + 1}).`);
        return false;
      }
      if (
        !row.customerName.trim() ||
        !row.vehicleNumber.trim() ||
        !row.customerContact.trim()
      ) {
        toast.error(
          `Fill Customer Name, Vehicle No., and Contact for ${row.service}.`,
        );
        return false;
      }
      if (mode === "ONLINE") {
        const amt = Number(row.amountInr);
        if (!Number.isFinite(amt) || amt <= 0) {
          toast.error(`Enter a valid positive amount for ${row.service}.`);
          return false;
        }
      } else {
        const u = Number(row.upiAmountInr || 0);
        const c = Number(row.cashAmountInr || 0);
        if (!Number.isFinite(u) || u < 0 || !Number.isFinite(c) || c < 0) {
          toast.error(`Enter valid UPI / Cash amounts for ${row.service}.`);
          return false;
        }
        if (u + c <= 0) {
          toast.error(
            `Enter at least a UPI or Cash amount for ${row.service}.`,
          );
          return false;
        }
      }
    }
    return true;
  };

  const buildItemsPayload = () =>
    serviceRows.map((row) => ({
      service: row.service,
      otherServiceNote:
        row.service === "Others" ? row.otherServiceNote.trim() : undefined,
      customerName: row.customerName.trim(),
      vehicleNumber: row.vehicleNumber.trim().toUpperCase(),
      customerContact: row.customerContact.trim(),
      ...(mode === "ONLINE"
        ? { amountInr: Number(row.amountInr) }
        : {
            upiAmountInr: Number(row.upiAmountInr || 0),
            cashAmountInr: Number(row.cashAmountInr || 0),
          }),
    }));

  const handleAskForOtp = async () => {
    if (!validateDraftRows()) return;
    const targetPhone =
      offlineOtpPhone.trim() || serviceRows[0]?.customerContact.trim() || "";
    if (!targetPhone) {
      toast.error("Enter the customer's WhatsApp number to send OTP.");
      return;
    }
    if (!offlineOtpPhone.trim()) {
      setOfflineOtpPhone(targetPhone);
    }

    try {
      setSendingOtp(true);
      const res = await sendOfflinePaymentOtp({
        alternatePhone: targetPhone,
        upiAmountInr: totalUpi,
        cashAmountInr: totalCash,
        customerName: serviceRows[0]?.customerName.trim() || "Customer",
        vehicleNumbers: serviceRows
          .map((r) => r.vehicleNumber.trim().toUpperCase())
          .filter(Boolean),
        servicesSummary: serviceRows
          .map((r) =>
            r.service === "Others" && r.otherServiceNote.trim()
              ? r.otherServiceNote.trim()
              : r.service,
          )
          .join(", "),
      });
      setOtpAttempted(true);
      setOtpSession(res);
      setOtpInput("");
      toast.success(`WhatsApp OTP sent to ${res.maskedPhone}`);
    } catch (err: unknown) {
      setOtpAttempted(true);
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to send WhatsApp OTP.";
      toast.error(msg);
      if (otpPolicy?.allowOtpBypass ?? true) {
        setShowBypassForm(true);
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateDraftRows()) return;

    if (mode === "OFFLINE") {
      if (!otpSession) {
        toast.error("Please click Ask for OTP first.");
        return;
      }
      if (otpInput.trim().length < 4) {
        toast.error("Enter the OTP received by the customer.");
        return;
      }
    }

    try {
      setSubmitting(true);
      await registerWork({
        mode,
        clientId: mode === "ONLINE" ? clientId : undefined,
        markDone: mode === "ONLINE" ? false : true,
        otpJobId: mode === "OFFLINE" ? otpSession?.jobId : undefined,
        otp: mode === "OFFLINE" ? otpInput.trim() : undefined,
        items: buildItemsPayload(),
      });

      toast.success(
        mode === "OFFLINE"
          ? `${serviceRows.length} offline service(s) verified & marked Done!`
          : `${serviceRows.length} online service(s) registered!`,
      );
      setServiceRows([emptyServiceRow("Insurance")]);
      setOfflineOtpPhone("");
      resetInlineOtp();
      await loadData();
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to register work.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBypassAndRegister = async () => {
    if (!validateDraftRows()) return;
    if (!otpAttempted) {
      toast.error("Please click Ask for OTP before using bypass.");
      return;
    }
    if (bypassReason.trim().length < 3) {
      toast.error("Enter a short reason (min 3 characters) for marking done without OTP.");
      return;
    }
    try {
      setSubmitting(true);
      await registerWork({
        mode: "OFFLINE",
        markDone: true,
        otpBypassReason: bypassReason.trim(),
        alternatePhone:
          offlineOtpPhone.trim() ||
          serviceRows[0]?.customerContact.trim() ||
          undefined,
        items: buildItemsPayload(),
      });
      toast.success("Offline work marked Done (Without OTP). Admin notified.");
      setServiceRows([emptyServiceRow("Insurance")]);
      setOfflineOtpPhone("");
      resetInlineOtp();
      await loadData();
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to mark done without OTP.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkDone = async (work: WorkLogRecord) => {
    try {
      await markWorkDone(work.id);
      toast.success(`Marked "${work.vehicleNumber}" as Done. Admin & Client notified.`);
      await loadData();
    } catch {
      toast.error("Failed to mark work as done.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Active QR Code Card for Offline UPI Collection */}
      {activeQr && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex flex-col sm:flex-row items-center justify-between gap-4 py-4">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-border bg-white p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolveQrImageUrl(activeQr.id)}
                  alt="Active UPI QR"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-sm font-bold flex items-center gap-1.5">
                  <QrCode className="h-4 w-4 text-primary" />
                  Active UPI Payment QR
                </p>
                <p className="text-xs text-muted-foreground">
                  Show this QR code to walk-in offline customers to receive UPI payments.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full shrink-0"
              onClick={() => setShowQrModal(true)}
            >
              <QrCode className="mr-1.5 h-4 w-4" />
              Show Full QR
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Plus className="h-5 w-5 text-primary" />
            Register New Work
          </CardTitle>
          <CardDescription>
            Select Online or Offline, pick one or more services, enter details per
            service (or tap Same as above), and review the Billing Summary.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Online vs Offline Toggle */}
            <div className="space-y-1.5">
              <Label>Work Type</Label>
              <div className="inline-flex rounded-full border border-border bg-muted/40 p-1">
                {(["ONLINE", "OFFLINE"] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setMode(opt)}
                    className={`rounded-full px-5 py-1.5 text-sm font-semibold transition ${
                      mode === opt
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {opt === "ONLINE"
                      ? "Online (Registered Client)"
                      : "Offline (Direct Customer)"}
                  </button>
                ))}
              </div>
            </div>

            {mode === "ONLINE" && (
              <div className="space-y-1.5">
                <Label htmlFor="work-client">Select Client (Agent)</Label>
                <select
                  id="work-client"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  disabled={submitting}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  required
                >
                  <option value="">-- Choose a client --</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.displayName ? `${c.displayName} (${c.userId})` : c.userId}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Multi-select Services */}
            <div className="space-y-2">
              <Label>Services (Multi-select — each gets its own details card)</Label>
              <div className="flex flex-wrap gap-2">
                {WORK_SERVICES.map((svc) => {
                  const selected = serviceRows.some((r) => r.service === svc);
                  return (
                    <button
                      key={svc}
                      type="button"
                      onClick={() => toggleService(svc)}
                      className={`rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                        selected
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-border bg-card text-foreground hover:border-primary/50"
                      }`}
                    >
                      {svc}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Per-Service Cards */}
            <div className="space-y-4">
              {serviceRows.map((row, idx) => {
                const rowTotal = computeRowTotal(row);
                return (
                  <div
                    key={row.service}
                    className="rounded-xl border border-border bg-muted/20 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge>{idx + 1}</Badge>
                        <span className="font-bold text-sm">{row.service}</span>
                      </div>
                      {idx > 0 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => copyDetailsFromAbove(idx)}
                          className="h-8 rounded-full text-xs"
                        >
                          <CopyCheck className="mr-1.5 h-3.5 w-3.5" />
                          Same as above
                        </Button>
                      )}
                    </div>

                    {row.service === "Others" && (
                      <div className="space-y-1">
                        <Label htmlFor={`other-note-${idx}`}>
                          Specify Other Service
                        </Label>
                        <Input
                          id={`other-note-${idx}`}
                          value={row.otherServiceNote}
                          onChange={(e) =>
                            updateRow(idx, { otherServiceNote: e.target.value })
                          }
                          placeholder="e.g. RC Transfer / Permit / Tax"
                          disabled={submitting}
                          required
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor={`cust-${idx}`}>Customer Name</Label>
                        <Input
                          id={`cust-${idx}`}
                          value={row.customerName}
                          onChange={(e) =>
                            updateRow(idx, { customerName: e.target.value })
                          }
                          placeholder="Vehicle owner name"
                          disabled={submitting}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`veh-${idx}`}>Vehicle Number</Label>
                        <Input
                          id={`veh-${idx}`}
                          value={row.vehicleNumber}
                          onChange={(e) =>
                            updateRow(idx, {
                              vehicleNumber: e.target.value.toUpperCase(),
                            })
                          }
                          placeholder="e.g. UP16AB1234"
                          disabled={submitting}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`phone-${idx}`}>Customer Contact</Label>
                        <Input
                          id={`phone-${idx}`}
                          value={row.customerContact}
                          onChange={(e) =>
                            updateRow(idx, { customerContact: e.target.value })
                          }
                          placeholder="Phone number"
                          disabled={submitting}
                          required
                        />
                      </div>
                    </div>

                    {mode === "ONLINE" ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label htmlFor={`amt-${idx}`}>Amount (₹)</Label>
                          <Input
                            id={`amt-${idx}`}
                            type="number"
                            min="1"
                            step="0.01"
                            value={row.amountInr}
                            onChange={(e) =>
                              updateRow(idx, { amountInr: e.target.value })
                            }
                            placeholder="e.g. 300"
                            disabled={submitting}
                            required
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <div className="space-y-1">
                          <Label htmlFor={`upi-${idx}`}>Amount in UPI (₹)</Label>
                          <Input
                            id={`upi-${idx}`}
                            type="number"
                            min="0"
                            step="0.01"
                            value={row.upiAmountInr}
                            onChange={(e) =>
                              updateRow(idx, { upiAmountInr: e.target.value })
                            }
                            placeholder="0"
                            disabled={submitting}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`cash-${idx}`}>
                            Amount in Cash (₹)
                          </Label>
                          <Input
                            id={`cash-${idx}`}
                            type="number"
                            min="0"
                            step="0.01"
                            value={row.cashAmountInr}
                            onChange={(e) =>
                              updateRow(idx, { cashAmountInr: e.target.value })
                            }
                            placeholder="0"
                            disabled={submitting}
                          />
                        </div>
                        <div className="rounded-lg border border-border bg-background px-3 py-2 text-sm flex items-center justify-between">
                          <span className="text-muted-foreground">Subtotal</span>
                          <span className="font-bold tabular-nums">
                            {formatInr(rowTotal)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Billing Summary Box */}
            {serviceRows.length > 0 && (
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold uppercase tracking-wide text-primary">
                    Billing Summary ({serviceRows.length} service
                    {serviceRows.length > 1 ? "s" : ""})
                  </h4>
                  <span className="text-xl font-extrabold tabular-nums">
                    {formatInr(grandTotal)}
                  </span>
                </div>
                <div className="divide-y divide-border/60 text-xs">
                  {serviceRows.map((row) => (
                    <div
                      key={row.service}
                      className="flex items-center justify-between py-1.5"
                    >
                      <span>
                        <strong>
                          {row.service === "Others" && row.otherServiceNote
                            ? row.otherServiceNote
                            : row.service}
                        </strong>
                        {row.vehicleNumber ? ` · ${row.vehicleNumber}` : ""}
                        {row.customerName ? ` (${row.customerName})` : ""}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {mode === "OFFLINE"
                          ? `UPI ${formatInr(Number(row.upiAmountInr || 0))} + Cash ${formatInr(Number(row.cashAmountInr || 0))} = ${formatInr(computeRowTotal(row))}`
                          : formatInr(computeRowTotal(row))}
                      </span>
                    </div>
                  ))}
                </div>
                {mode === "OFFLINE" && (
                  <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold">
                    <span className="text-cyan-600 dark:text-cyan-400">
                      Total UPI: {formatInr(totalUpi)}
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Total Cash: {formatInr(totalCash)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {mode === "ONLINE" ? (
              <div className="flex justify-end pt-1">
                <Button type="submit" disabled={submitting} className="rounded-full px-6">
                  <BriefcaseBusiness className="mr-2 h-4 w-4" />
                  {submitting
                    ? "Saving..."
                    : `Register Work (${formatInr(grandTotal)})`}
                </Button>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">
                    Customer WhatsApp OTP Verification
                  </span>
                  {otpPolicy && (
                    <Badge
                      variant={otpPolicy.whatsappConnected ? "default" : "secondary"}
                    >
                      {otpPolicy.whatsappConnected
                        ? `WhatsApp Connected (${otpPolicy.whatsappPhone || "Active"})`
                        : "Admin WhatsApp Offline"}
                    </Badge>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
                  <div className="flex-1 space-y-1">
                    <Label htmlFor="inline-otp-phone">
                      Customer WhatsApp Number
                    </Label>
                    <Input
                      id="inline-otp-phone"
                      type="tel"
                      placeholder="10-digit WhatsApp number"
                      value={offlineOtpPhone}
                      onChange={(e) => setOfflineOtpPhone(e.target.value)}
                      disabled={sendingOtp || submitting}
                    />
                  </div>
                  {!otpSession && (
                    <Button
                      type="button"
                      onClick={() => void handleAskForOtp()}
                      disabled={sendingOtp || submitting}
                      className="rounded-full px-6"
                    >
                      {sendingOtp ? "Sending OTP..." : "Ask for OTP"}
                    </Button>
                  )}
                </div>

                {otpSession && (
                  <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span>
                        OTP sent via WhatsApp to <strong>{otpSession.maskedPhone}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleAskForOtp()}
                        disabled={sendingOtp || submitting}
                        className="text-primary underline font-medium"
                      >
                        {sendingOtp ? "Resending..." : "Resend OTP"}
                      </button>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
                      <div className="flex-1 space-y-1">
                        <Label htmlFor="inline-otp-code">Enter Customer OTP</Label>
                        <Input
                          id="inline-otp-code"
                          type="text"
                          inputMode="numeric"
                          maxLength={8}
                          placeholder="Enter 6-digit OTP"
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value)}
                          disabled={submitting}
                          autoFocus
                        />
                      </div>
                      <Button
                        type="submit"
                        disabled={submitting || otpInput.trim().length < 4}
                        className="rounded-full px-6"
                      >
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        {submitting
                          ? "Verifying..."
                          : `Verify OTP & Mark Done (${formatInr(grandTotal)})`}
                      </Button>
                    </div>
                  </div>
                )}

                {otpAttempted && (otpPolicy?.allowOtpBypass ?? true) && (
                  <div className="border-t pt-2 space-y-2">
                    {!showBypassForm ? (
                      <button
                        type="button"
                        onClick={() => setShowBypassForm(true)}
                        className="text-xs text-amber-600 dark:text-amber-400 underline"
                      >
                        OTP unavailable? Mark as Done without OTP
                      </button>
                    ) : (
                      <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                        <Label htmlFor="inline-bypass-reason" className="text-xs font-semibold">
                          Reason for OTP Unavailable (Logged &amp; Sent to Admin)
                        </Label>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            "No network coverage",
                            "Admin WhatsApp offline",
                            "Customer WhatsApp unavailable",
                          ].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setBypassReason(preset)}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] border ${
                                bypassReason === preset
                                  ? "bg-amber-600 text-white border-amber-600"
                                  : "bg-background border-border"
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                        <Input
                          id="inline-bypass-reason"
                          value={bypassReason}
                          onChange={(e) => setBypassReason(e.target.value)}
                          placeholder="Enter reason"
                          disabled={submitting}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full border-amber-500 text-amber-700 dark:text-amber-300"
                          disabled={submitting}
                          onClick={() => void handleBypassAndRegister()}
                        >
                          {submitting
                            ? "Saving..."
                            : `OTP Unavailable — Mark Done (${formatInr(grandTotal)})`}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Registered Works List */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg">My Registered Works</CardTitle>
            <CardDescription>
              Track today&apos;s entries, mark pending works done, or update UPI/Cash split payments.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["TODAY", "ALL"] as const).map((scope) => (
              <Button
                key={scope}
                size="sm"
                variant={dateScope === scope ? "default" : "outline"}
                onClick={() => setDateScope(scope)}
              >
                {scope === "TODAY" ? "Today" : "All Dates"}
              </Button>
            ))}
            {(["ALL", "ONLINE", "OFFLINE"] as const).map((mf) => (
              <Button
                key={mf}
                size="sm"
                variant={modeFilter === mf ? "secondary" : "ghost"}
                onClick={() => setModeFilter(mf)}
              >
                {mf === "ALL" ? "All Modes" : mf}
              </Button>
            ))}
            <Button
              size="icon"
              variant="outline"
              onClick={() => void loadData()}
              aria-label="Refresh works"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Loading works...
            </p>
          ) : works.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No works found for the selected filter.
            </p>
          ) : (
            <div className="space-y-3">
              {works.map((w) => {
                const serviceLabels = w.services.map((s) =>
                  s === "Others" && w.otherServiceNote
                    ? `Others: ${w.otherServiceNote}`
                    : s,
                );
                return (
                  <div
                    key={w.id}
                    className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl border border-border bg-card/70 p-4"
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            w.mode === "ONLINE" ? "default" : "secondary"
                          }
                        >
                          {w.mode}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={
                            w.status === "DONE"
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                          }
                        >
                          {w.status === "DONE" ? (
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                          ) : (
                            <Clock className="mr-1 h-3 w-3" />
                          )}
                          {w.status}
                        </Badge>
                        {w.mode === "OFFLINE" && (
                          <>
                            <Badge
                              variant="outline"
                              className={
                                w.isPaid
                                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                  : "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                              }
                            >
                              {w.isPaid
                                ? `UPI ${formatInr(w.upiAmountInr)} · Cash ${formatInr(w.cashAmountInr)}`
                                : "Unpaid"}
                            </Badge>
                            {w.isPaid && (
                              <Badge
                                variant="outline"
                                className={
                                  w.otpVerified
                                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                    : "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                }
                              >
                                {w.otpVerified ? "OTP Verified" : "Paid (No OTP)"}
                              </Badge>
                            )}
                          </>
                        )}
                        {w.paymentRequestId && (
                          <Badge variant="outline">
                            {w.paymentStatus === "PAID"
                              ? "Client Paid"
                              : "Payment Requested"}
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {new Date(w.createdAt).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Car className="h-4 w-4 text-primary" />
                          {w.vehicleNumber}
                        </span>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <User className="h-3.5 w-3.5" />
                          {w.customerName}
                        </span>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Phone className="h-3.5 w-3.5" />
                          {w.customerContact}
                        </span>
                      </div>

                      {w.mode === "ONLINE" && w.clientUserId && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <UserAvatar
                            avatarId={w.clientAvatarId}
                            src={w.clientAvatarUrl}
                            name={w.clientName || w.clientUserId}
                            size="sm"
                          />
                          <span>
                            Client: <strong>{w.clientName || w.clientUserId}</strong> ({w.clientUserId})
                          </span>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5">
                        {serviceLabels.map((label) => (
                          <span
                            key={label}
                            className="rounded-md bg-muted px-2.5 py-0.5 text-xs font-medium"
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-xs text-muted-foreground">Total</div>
                        <div className="text-lg font-extrabold tabular-nums">
                          {formatInr(w.amountInr)}
                        </div>
                      </div>

                      {w.status === "PENDING" && (
                        <Button
                          size="sm"
                          onClick={() => void handleMarkDone(w)}
                          className="rounded-full"
                        >
                          <CheckCircle2 className="mr-1.5 h-4 w-4" />
                          Mark Done
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Active QR Full Modal */}
      <Dialog open={showQrModal} onOpenChange={setShowQrModal}>
        <DialogContent className="max-w-sm text-center">
          <DialogHeader>
            <DialogTitle>Scan UPI QR Code</DialogTitle>
          </DialogHeader>
          {activeQr && (
            <div className="flex flex-col items-center gap-3 py-2">
              <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolveQrImageUrl(activeQr.id)}
                  alt="Active UPI QR"
                  className="h-64 w-64 object-contain"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Ask the offline customer to scan and pay via any UPI app.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
