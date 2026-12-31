"use client";

import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  getOfflineOtpStatus,
  getOfflinePaymentPolicy,
  listMyWorks,
  listWorkClients,
  markOfflinePaidBypass,
  markWorkDone,
  OfflinePaymentPolicy,
  registerWork,
  sendOfflinePaymentOtp,
  SendOfflineOtpResponse,
  verifyOfflinePaymentOtp,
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
  IndianRupee,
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
  const [markDoneNow, setMarkDoneNow] = useState(true);

  // Offline Collect Payment (OTP + Controlled Bypass) modal
  const [payingWork, setPayingWork] = useState<WorkLogRecord | null>(null);
  const [payUpiInput, setPayUpiInput] = useState("");
  const [payCashInput, setPayCashInput] = useState("");
  const [payAltPhone, setPayAltPhone] = useState("");
  const [otpPolicy, setOtpPolicy] = useState<OfflinePaymentPolicy | null>(null);
  const [otpSession, setOtpSession] = useState<SendOfflineOtpResponse | null>(
    null,
  );
  const [otpInput, setOtpInput] = useState("");
  const [otpSmsStatus, setOtpSmsStatus] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [showBypassForm, setShowBypassForm] = useState(false);
  const [bypassReason, setBypassReason] = useState("No network coverage");
  const [savingPay, setSavingPay] = useState(false);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "ONLINE" && !clientId) {
      toast.error("Please select the Client who requested this work.");
      return;
    }
    if (serviceRows.length === 0) {
      toast.error("Please select at least one service.");
      return;
    }

    for (let i = 0; i < serviceRows.length; i++) {
      const row = serviceRows[i];
      if (row.service === "Others" && !row.otherServiceNote.trim()) {
        toast.error(`Please specify the service details for Others (#${i + 1}).`);
        return;
      }
      if (
        !row.customerName.trim() ||
        !row.vehicleNumber.trim() ||
        !row.customerContact.trim()
      ) {
        toast.error(
          `Fill Customer Name, Vehicle No., and Contact for ${row.service}.`,
        );
        return;
      }
      if (mode === "ONLINE") {
        const amt = Number(row.amountInr);
        if (!Number.isFinite(amt) || amt <= 0) {
          toast.error(`Enter a valid positive amount for ${row.service}.`);
          return;
        }
      } else {
        const u = Number(row.upiAmountInr || 0);
        const c = Number(row.cashAmountInr || 0);
        if (!Number.isFinite(u) || u < 0 || !Number.isFinite(c) || c < 0) {
          toast.error(`Enter valid UPI / Cash amounts for ${row.service}.`);
          return;
        }
        if (u + c <= 0) {
          toast.error(
            `Enter at least a UPI or Cash amount for ${row.service}.`,
          );
          return;
        }
      }
    }

    try {
      setSubmitting(true);
      await registerWork({
        mode,
        clientId: mode === "ONLINE" ? clientId : undefined,
        markDone: markDoneNow,
        isPaid: false,
        items: serviceRows.map((row) => ({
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
        })),
      });

      toast.success(
        markDoneNow
          ? `${serviceRows.length} service(s) registered & marked Done!`
          : `${serviceRows.length} service(s) registered as Pending.`,
      );
      setServiceRows([emptyServiceRow("Insurance")]);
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

  const handleMarkDone = async (work: WorkLogRecord) => {
    try {
      await markWorkDone(work.id);
      toast.success(`Marked "${work.vehicleNumber}" as Done. Admin & Client notified.`);
      await loadData();
    } catch {
      toast.error("Failed to mark work as done.");
    }
  };

  useEffect(() => {
    if (!otpSession || !payingWork) return;
    if (
      otpSmsStatus === "SENT" ||
      otpSmsStatus === "FAILED" ||
      otpSmsStatus === "EXPIRED" ||
      otpSmsStatus === "VERIFIED"
    ) {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const st = await getOfflineOtpStatus(otpSession.jobId);
        setOtpSmsStatus(st.status);
      } catch {
        // Ignore transient poll error
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [otpSession, payingWork, otpSmsStatus]);

  const openOfflinePayDialog = async (work: WorkLogRecord) => {
    setPayingWork(work);
    setPayUpiInput(String(work.upiAmountInr || 0));
    setPayCashInput(String(work.cashAmountInr || work.amountInr || 0));
    setPayAltPhone(work.otpPhone || work.customerContact || "");
    setOtpSession(null);
    setOtpInput("");
    setOtpSmsStatus(null);
    setShowBypassForm(false);
    setBypassReason("No network coverage");
    try {
      const policy = await getOfflinePaymentPolicy();
      setOtpPolicy(policy);
      if (!policy.whatsappConnected && policy.allowOtpBypass) {
        setBypassReason("Admin WhatsApp offline");
      }
    } catch {
      setOtpPolicy(null);
    }
  };

  const handleSendOtp = async () => {
    if (!payingWork) return;
    const upi = Number(payUpiInput || 0);
    const cash = Number(payCashInput || 0);
    if (!Number.isFinite(upi) || upi < 0 || !Number.isFinite(cash) || cash < 0) {
      toast.error("Enter valid UPI and Cash amounts.");
      return;
    }
    if (upi + cash <= 0) {
      toast.error("Total (UPI + Cash) must be greater than 0.");
      return;
    }
    if (!payAltPhone.trim()) {
      toast.error("Enter the alternate phone number to receive OTP.");
      return;
    }
    try {
      setSendingOtp(true);
      const res = await sendOfflinePaymentOtp({
        workIds: [payingWork.id],
        alternatePhone: payAltPhone.trim(),
        upiAmountInr: upi,
        cashAmountInr: cash,
      });
      setOtpSession(res);
      setOtpSmsStatus("SENT");
      setOtpInput("");
      toast.success(`WhatsApp OTP sent to ${res.maskedPhone}`);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to send OTP.";
      toast.error(msg);
      if (otpPolicy?.allowOtpBypass) {
        setShowBypassForm(true);
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingWork || !otpSession) return;
    const upi = Number(payUpiInput || 0);
    const cash = Number(payCashInput || 0);
    try {
      setVerifyingOtp(true);
      await verifyOfflinePaymentOtp({
        jobId: otpSession.jobId,
        otp: otpInput.trim(),
        upiAmountInr: upi,
        cashAmountInr: cash,
      });
      toast.success("OTP verified! Offline payment marked Paid.");
      setPayingWork(null);
      await loadData();
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Invalid OTP.";
      toast.error(msg);
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleBypassPay = async () => {
    if (!payingWork) return;
    const upi = Number(payUpiInput || 0);
    const cash = Number(payCashInput || 0);
    if (!Number.isFinite(upi) || upi < 0 || !Number.isFinite(cash) || cash < 0 || upi + cash <= 0) {
      toast.error("Enter positive UPI or Cash amounts.");
      return;
    }
    if (bypassReason.trim().length < 3) {
      toast.error("Enter a reason for marking paid without OTP.");
      return;
    }
    try {
      setSavingPay(true);
      await markOfflinePaidBypass({
        workIds: [payingWork.id],
        upiAmountInr: upi,
        cashAmountInr: cash,
        bypassReason: bypassReason.trim(),
        alternatePhone: payAltPhone.trim() || undefined,
      });
      toast.success("Offline payment marked Paid (Without OTP). Admin notified.");
      setPayingWork(null);
      await loadData();
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to mark paid without OTP.";
      toast.error(msg);
    } finally {
      setSavingPay(false);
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

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-5">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markDoneNow}
                    onChange={(e) => setMarkDoneNow(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>Mark as Done immediately</span>
                </label>

                {mode === "OFFLINE" && (
                  <span className="text-xs text-muted-foreground">
                    Payment will be collected via Customer OTP (or bypass reason) after registering.
                  </span>
                )}
              </div>

              <Button type="submit" disabled={submitting} className="rounded-full px-6">
                <BriefcaseBusiness className="mr-2 h-4 w-4" />
                {submitting
                  ? "Saving..."
                  : `Register Work (${formatInr(grandTotal)})`}
              </Button>
            </div>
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

                      {w.mode === "OFFLINE" && !w.isPaid && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void openOfflinePayDialog(w)}
                          className="rounded-full"
                        >
                          <IndianRupee className="mr-1 h-4 w-4" />
                          Collect Payment (OTP)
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

      {/* Offline Payment Verification Modal (OTP + Controlled Bypass) */}
      <Dialog
        open={Boolean(payingWork)}
        onOpenChange={(open) => !open && setPayingWork(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Collect Offline Payment (OTP)</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Customer: <strong>{payingWork?.customerName}</strong> (
              {payingWork?.vehicleNumber})
            </p>

            {otpPolicy && (
              <div className="rounded-lg border px-3 py-2 text-xs flex items-center justify-between bg-muted/30">
                <span>Admin WhatsApp OTP</span>
                <Badge
                  variant={otpPolicy.whatsappConnected ? "default" : "secondary"}
                >
                  {otpPolicy.whatsappConnected
                    ? `Connected (${otpPolicy.whatsappPhone || "Active"})`
                    : "Offline"}
                </Badge>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="offline-pay-upi">Amount in UPI (₹)</Label>
                <Input
                  id="offline-pay-upi"
                  type="number"
                  min="0"
                  step="0.01"
                  value={payUpiInput}
                  onChange={(e) => setPayUpiInput(e.target.value)}
                  disabled={Boolean(otpSession)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="offline-pay-cash">Amount in Cash (₹)</Label>
                <Input
                  id="offline-pay-cash"
                  type="number"
                  min="0"
                  step="0.01"
                  value={payCashInput}
                  onChange={(e) => setPayCashInput(e.target.value)}
                  disabled={Boolean(otpSession)}
                />
              </div>
            </div>

            <div className="text-sm font-bold text-right">
              Total:{" "}
              {formatInr(
                (Number(payUpiInput || 0) || 0) +
                  (Number(payCashInput || 0) || 0),
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="offline-alt-phone">
                Customer WhatsApp Number for OTP
              </Label>
              <div className="flex gap-2">
                <Input
                  id="offline-alt-phone"
                  type="tel"
                  placeholder="10-digit mobile number"
                  value={payAltPhone}
                  onChange={(e) => setPayAltPhone(e.target.value)}
                  disabled={sendingOtp}
                />
                <Button
                  type="button"
                  onClick={() => void handleSendOtp()}
                  disabled={sendingOtp}
                >
                  {sendingOtp
                    ? "Sending..."
                    : otpSession
                      ? "Resend OTP"
                      : "Send OTP"}
                </Button>
              </div>
            </div>

            {otpSession && (
              <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span>Sent via WhatsApp to {otpSession.maskedPhone}</span>
                  <Badge variant="outline">WhatsApp: {otpSmsStatus || "SENT"}</Badge>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="offline-otp-code">Enter 6-digit OTP</Label>
                  <Input
                    id="offline-otp-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    placeholder="Enter OTP from customer"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    autoFocus
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={verifyingOtp || otpInput.trim().length < 4}
                >
                  {verifyingOtp ? "Verifying..." : "Verify OTP & Mark Paid"}
                </Button>
              </div>
            )}

            {(otpPolicy?.allowOtpBypass ?? true) && (
              <div className="border-t pt-3 space-y-2">
                {!showBypassForm ? (
                  <button
                    type="button"
                    onClick={() => setShowBypassForm(true)}
                    className="text-xs text-amber-600 dark:text-amber-400 underline"
                  >
                    Network issue or WhatsApp OTP not received? Mark paid without OTP
                  </button>
                ) : (
                  <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                    <Label htmlFor="bypass-reason" className="text-xs font-semibold">
                      Bypass Reason (Logged &amp; Sent to Admin)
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
                      id="bypass-reason"
                      value={bypassReason}
                      onChange={(e) => setBypassReason(e.target.value)}
                      placeholder="Enter reason"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full border-amber-500 text-amber-700 dark:text-amber-300"
                      disabled={savingPay}
                      onClick={() => void handleBypassPay()}
                    >
                      {savingPay
                        ? "Saving..."
                        : "Confirm Paid Without OTP"}
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setPayingWork(null)}
              >
                Close
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
