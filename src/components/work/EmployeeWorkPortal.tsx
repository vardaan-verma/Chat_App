"use client";

import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  listMyWorks,
  listWorkClients,
  markOfflineWorkPaid,
  markWorkDone,
  registerWork,
  WORK_SERVICES,
  WorkClientOption,
  WorkLogRecord,
  WorkMode,
} from "@/services/work/work-operations";
import { formatInr } from "@/services/payment/payment-operations";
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
  IndianRupee,
  Phone,
  Plus,
  RefreshCw,
  User,
} from "lucide-react";

export function EmployeeWorkPortal() {
  const [works, setWorks] = useState<WorkLogRecord[]>([]);
  const [clients, setClients] = useState<WorkClientOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [dateScope, setDateScope] = useState<"TODAY" | "ALL">("TODAY");
  const [modeFilter, setModeFilter] = useState<"ALL" | WorkMode>("ALL");

  // Form state
  const [mode, setMode] = useState<WorkMode>("ONLINE");
  const [clientId, setClientId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [customerContact, setCustomerContact] = useState("");
  const [selectedServices, setSelectedServices] = useState<string[]>([
    "Insurance",
  ]);
  const [otherServiceNote, setOtherServiceNote] = useState("");
  const [amountInr, setAmountInr] = useState("");
  const [markDoneNow, setMarkDoneNow] = useState(true);
  const [markPaidNow, setMarkPaidNow] = useState(false);

  // Offline Mark-as-Paid modal
  const [payingWork, setPayingWork] = useState<WorkLogRecord | null>(null);
  const [payAmountInput, setPayAmountInput] = useState("");
  const [savingPay, setSavingPay] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [workList, clientList] = await Promise.all([
        listMyWorks({
          date: dateScope === "ALL" ? "ALL" : undefined,
          mode: modeFilter === "ALL" ? undefined : modeFilter,
        }),
        listWorkClients(),
      ]);
      setWorks(workList);
      setClients(clientList);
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
    setSelectedServices((prev) =>
      prev.includes(service)
        ? prev.filter((s) => s !== service)
        : [...prev, service],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "ONLINE" && !clientId) {
      toast.error("Please select the Client who requested this work.");
      return;
    }
    if (!customerName.trim() || !vehicleNumber.trim() || !customerContact.trim()) {
      toast.error("Please enter customer name, vehicle number, and contact.");
      return;
    }
    if (selectedServices.length === 0) {
      toast.error("Please select at least one service.");
      return;
    }
    if (selectedServices.includes("Others") && !otherServiceNote.trim()) {
      toast.error("Please write down the service under Others.");
      return;
    }
    const amt = Number(amountInr);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("Please enter a valid positive amount.");
      return;
    }

    try {
      setSubmitting(true);
      await registerWork({
        mode,
        clientId: mode === "ONLINE" ? clientId : undefined,
        customerName: customerName.trim(),
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
        customerContact: customerContact.trim(),
        services: selectedServices,
        otherServiceNote: selectedServices.includes("Others")
          ? otherServiceNote.trim()
          : undefined,
        amountInr: amt,
        markDone: markDoneNow,
        isPaid: mode === "OFFLINE" ? markPaidNow : false,
      });

      toast.success(
        markDoneNow
          ? "Work registered & marked Done!"
          : "Work registered as Pending.",
      );
      setCustomerName("");
      setVehicleNumber("");
      setCustomerContact("");
      setAmountInr("");
      setOtherServiceNote("");
      setMarkPaidNow(false);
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
      toast.success(`Marked "${work.vehicleNumber}" as Done. Admin notified.`);
      await loadData();
    } catch {
      toast.error("Failed to mark work as done.");
    }
  };

  const openOfflinePayDialog = (work: WorkLogRecord) => {
    setPayingWork(work);
    setPayAmountInput(String(work.amountInr));
  };

  const handleConfirmOfflinePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingWork) return;
    const amt = Number(payAmountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("Enter a valid positive amount.");
      return;
    }
    try {
      setSavingPay(true);
      await markOfflineWorkPaid(payingWork.id, amt);
      toast.success(`Offline work marked Paid (${formatInr(amt)}).`);
      setPayingWork(null);
      await loadData();
    } catch {
      toast.error("Failed to update offline payment.");
    } finally {
      setSavingPay(false);
    }
  };

  const hasOthers = selectedServices.includes("Others");

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Plus className="h-5 w-5 text-primary" />
            Register New Work
          </CardTitle>
          <CardDescription>
            Choose Online (for a registered Client) or Offline (walk-in customer),
            select one or more services, enter vehicle details and amount.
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
              <Label>Services (Select one or more)</Label>
              <div className="flex flex-wrap gap-2">
                {WORK_SERVICES.map((svc) => {
                  const selected = selectedServices.includes(svc);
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

              {hasOthers && (
                <div className="pt-2 space-y-1.5">
                  <Label htmlFor="other-service-note">
                    Specify Other Service
                  </Label>
                  <Input
                    id="other-service-note"
                    value={otherServiceNote}
                    onChange={(e) => setOtherServiceNote(e.target.value)}
                    placeholder="e.g. RC Transfer / Permit / Tax"
                    disabled={submitting}
                    required
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="customer-name">Customer Name</Label>
                <Input
                  id="customer-name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Vehicle owner name"
                  disabled={submitting}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vehicle-number">Vehicle Number</Label>
                <Input
                  id="vehicle-number"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. UP16AB1234"
                  disabled={submitting}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="customer-contact">Customer Contact</Label>
                <Input
                  id="customer-contact"
                  value={customerContact}
                  onChange={(e) => setCustomerContact(e.target.value)}
                  placeholder="Phone number"
                  disabled={submitting}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="work-amount">Amount (₹)</Label>
                <Input
                  id="work-amount"
                  type="number"
                  min="1"
                  step="0.01"
                  value={amountInr}
                  onChange={(e) => setAmountInr(e.target.value)}
                  placeholder="e.g. 300"
                  disabled={submitting}
                  required
                />
              </div>
            </div>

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
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={markPaidNow}
                      onChange={(e) => setMarkPaidNow(e.target.checked)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <span>Mark Offline Payment as Paid</span>
                  </label>
                )}
              </div>

              <Button type="submit" disabled={submitting} className="rounded-full px-6">
                <BriefcaseBusiness className="mr-2 h-4 w-4" />
                {submitting ? "Saving..." : "Register Work"}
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
              Track today&apos;s entries, mark pending works done, or mark offline payments paid.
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
                          <Badge
                            variant="outline"
                            className={
                              w.isPaid
                                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                            }
                          >
                            {w.isPaid ? "Paid (Offline)" : "Unpaid"}
                          </Badge>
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
                        <div className="text-xs text-muted-foreground">Amount</div>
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
                          onClick={() => openOfflinePayDialog(w)}
                          className="rounded-full"
                        >
                          <IndianRupee className="mr-1 h-4 w-4" />
                          Mark as Paid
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

      <Dialog
        open={Boolean(payingWork)}
        onOpenChange={(open) => !open && setPayingWork(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Offline Payment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleConfirmOfflinePay} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Enter the final collected amount for{" "}
              <strong>{payingWork?.customerName}</strong> (
              {payingWork?.vehicleNumber}) and mark this offline work as Paid.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="offline-pay-amount">Amount (₹)</Label>
              <Input
                id="offline-pay-amount"
                type="number"
                min="1"
                step="0.01"
                value={payAmountInput}
                onChange={(e) => setPayAmountInput(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPayingWork(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingPay}>
                {savingPay ? "Saving..." : "Confirm Paid"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
