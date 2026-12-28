"use client";

import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AdminTodayWorksResponse,
  askPaymentForClientWorks,
  ClientTodayWorkGroup,
  getAdminTodayWorks,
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
  Input,
  UserAvatar,
} from "@/components/ui";
import {
  BriefcaseBusiness,
  Calendar,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  IndianRupee,
  Phone,
  RefreshCw,
  Send,
  User,
} from "lucide-react";

function getTodayIstYmd(): string {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

export function AdminTodayWorkManager() {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIstYmd());
  const [viewAllDates, setViewAllDates] = useState(false);
  const [data, setData] = useState<AdminTodayWorksResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedClients, setExpandedClients] = useState<
    Record<string, boolean>
  >({});
  const [requestingClientId, setRequestingClientId] = useState<string | null>(
    null,
  );
  const [subTab, setSubTab] = useState<"clients" | "offline" | "employees">(
    "clients",
  );

  const loadSummary = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getAdminTodayWorks({
        date: viewAllDates ? "ALL" : selectedDate,
      });
      setData(res);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to load Today's Work.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, viewAllDates]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const toggleExpand = (clientId: string) => {
    setExpandedClients((prev) => ({ ...prev, [clientId]: !prev[clientId] }));
  };

  const handleAskPayment = async (group: ClientTodayWorkGroup) => {
    if (group.unbilledDoneCount === 0) return;
    const unbilledIds = group.works
      .filter((w) => w.status === "DONE" && !w.paymentRequestId)
      .map((w) => w.id);

    try {
      setRequestingClientId(group.clientId);
      const res = await askPaymentForClientWorks({
        clientId: group.clientId,
        workIds: unbilledIds,
      });
      toast.success(
        `Requested ${formatInr(res.payment.amountInr)} from ${group.clientName} (${res.billedWorksCount} work${res.billedWorksCount > 1 ? "s" : ""}).`,
      );
      await loadSummary();
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to send payment request.";
      toast.error(msg);
    } finally {
      setRequestingClientId(null);
    }
  };

  const onlineGroups = data?.onlineByClient ?? [];
  const offlineWorks = data?.offlineWorks ?? [];
  const employeeSummary = data?.employeeSummary ?? [];

  const totalUnbilledInr = onlineGroups.reduce(
    (s, g) => s + g.unbilledTotalAmountInr,
    0,
  );
  const totalOnlineInr = onlineGroups.reduce((s, g) => s + g.totalAmountInr, 0);
  const totalOfflinePaidInr = offlineWorks
    .filter((w) => w.isPaid)
    .reduce((s, w) => s + w.amountInr, 0);

  return (
    <div className="space-y-6">
      {/* Header Controls & KPI Strip */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <BriefcaseBusiness className="h-5 w-5 text-primary" />
              Today&apos;s Work &amp; Billing Summary
            </CardTitle>
            <CardDescription>
              View completed works grouped per Client and request the stacked total payment with one click.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={!viewAllDates ? "default" : "outline"}
              onClick={() => {
                setViewAllDates(false);
                setSelectedDate(getTodayIstYmd());
              }}
            >
              Today
            </Button>
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setViewAllDates(false);
                  setSelectedDate(e.target.value);
                }}
                className="h-9 pl-8 w-40"
              />
            </div>
            <Button
              size="sm"
              variant={viewAllDates ? "default" : "outline"}
              onClick={() => setViewAllDates(true)}
            >
              All Dates
            </Button>
            <Button
              size="icon"
              variant="outline"
              onClick={() => void loadSummary()}
              aria-label="Refresh summary"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-xl border border-border bg-muted/30 p-3.5">
              <p className="text-xs text-muted-foreground">Clients Served</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">
                {onlineGroups.length}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3.5">
              <p className="text-xs text-muted-foreground">Unbilled Online Due</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                {formatInr(totalUnbilledInr)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3.5">
              <p className="text-xs text-muted-foreground">Total Online Work</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">
                {formatInr(totalOnlineInr)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3.5">
              <p className="text-xs text-muted-foreground">Offline Collected</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatInr(totalOfflinePaidInr)}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={subTab === "clients" ? "default" : "outline"}
              onClick={() => setSubTab("clients")}
            >
              Online Clients ({onlineGroups.length})
            </Button>
            <Button
              size="sm"
              variant={subTab === "offline" ? "default" : "outline"}
              onClick={() => setSubTab("offline")}
            >
              Offline Works ({offlineWorks.length})
            </Button>
            <Button
              size="sm"
              variant={subTab === "employees" ? "default" : "outline"}
              onClick={() => setSubTab("employees")}
            >
              Employee Totals ({employeeSummary.length})
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Loading work records...
          </CardContent>
        </Card>
      ) : subTab === "clients" ? (
        onlineGroups.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No online client works logged for this date.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {onlineGroups.map((group) => {
              const isExpanded = expandedClients[group.clientId] ?? true;
              const isSending = requestingClientId === group.clientId;
              return (
                <Card key={group.clientId} className="overflow-hidden">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 md:p-5 bg-muted/20">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        avatarId={group.clientAvatarId}
                        src={group.clientAvatarUrl}
                        name={group.clientName}
                        size="admin"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold truncate">
                            {group.clientName}
                          </h3>
                          <Badge variant="outline" className="font-mono text-xs">
                            {group.clientUserId}
                          </Badge>
                          <Badge variant="secondary">
                            {group.totalWorksCount} work
                            {group.totalWorksCount > 1 ? "s" : ""}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Done: {group.doneCount} • Pending: {group.pendingCount} •
                          Already Requested: {formatInr(group.billedTotalAmountInr)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">
                          Unbilled Total
                        </p>
                        <p className="text-xl font-extrabold tabular-nums">
                          {formatInr(group.unbilledTotalAmountInr)}
                        </p>
                      </div>

                      {group.unbilledDoneCount > 0 ? (
                        <Button
                          onClick={() => void handleAskPayment(group)}
                          disabled={isSending}
                          className="rounded-full"
                        >
                          <Send className="mr-1.5 h-4 w-4" />
                          {isSending
                            ? "Sending..."
                            : `Ask Payment (${formatInr(group.unbilledTotalAmountInr)})`}
                        </Button>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-3 py-1.5"
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          All Done Works Requested
                        </Badge>
                      )}

                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => toggleExpand(group.clientId)}
                        aria-label="Toggle work breakdown"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="divide-y divide-border border-t border-border">
                      {group.works.map((w) => {
                        const svcLabels = w.services.map((s) =>
                          s === "Others" && w.otherServiceNote
                            ? `Others: ${w.otherServiceNote}`
                            : s,
                        );
                        return (
                          <div
                            key={w.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 md:px-5 text-sm"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 font-semibold">
                                  <Car className="h-3.5 w-3.5 text-primary" />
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
                              <div className="flex flex-wrap items-center gap-1.5">
                                {svcLabels.map((lbl) => (
                                  <span
                                    key={lbl}
                                    className="rounded bg-muted px-2 py-0.5 text-xs font-medium"
                                  >
                                    {lbl}
                                  </span>
                                ))}
                                <span className="text-xs text-muted-foreground ml-1">
                                  by {w.employeeName} at{" "}
                                  {new Date(w.createdAt).toLocaleTimeString(
                                    "en-IN",
                                    { hour: "2-digit", minute: "2-digit" },
                                  )}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              <Badge
                                variant="outline"
                                className={
                                  w.status === "DONE"
                                    ? "border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                                    : "border-amber-500/40 text-amber-600 dark:text-amber-400"
                                }
                              >
                                {w.status === "DONE" ? (
                                  <CheckCircle2 className="mr-1 h-3 w-3" />
                                ) : (
                                  <Clock className="mr-1 h-3 w-3" />
                                )}
                                {w.status}
                              </Badge>
                              {w.paymentRequestId && (
                                <Badge variant="secondary">
                                  {w.paymentStatus === "PAID"
                                    ? "Paid"
                                    : "Requested"}
                                </Badge>
                              )}
                              <span className="font-bold tabular-nums">
                                {formatInr(w.amountInr)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )
      ) : subTab === "offline" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Offline Walk-In Works</CardTitle>
            <CardDescription>
              Direct customer works logged by Employees, with payment status.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {offlineWorks.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No offline works logged for this date.
              </p>
            ) : (
              <div className="space-y-3">
                {offlineWorks.map((w) => (
                  <div
                    key={w.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border p-3.5 text-sm"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold">{w.vehicleNumber}</span>
                        <span className="text-muted-foreground">
                          {w.customerName} • {w.customerContact}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {w.services.map((s) => (
                          <span
                            key={s}
                            className="rounded bg-muted px-2 py-0.5 text-xs font-medium"
                          >
                            {s === "Others" && w.otherServiceNote
                              ? `Others: ${w.otherServiceNote}`
                              : s}
                          </span>
                        ))}
                        <span className="text-xs text-muted-foreground">
                          • By {w.employeeName}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <Badge variant="outline">{w.status}</Badge>
                      <Badge
                        variant="outline"
                        className={
                          w.isPaid
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                        }
                      >
                        <IndianRupee className="mr-0.5 h-3 w-3" />
                        {w.isPaid
                          ? `Paid (UPI ${formatInr(w.upiAmountInr)} · Cash ${formatInr(w.cashAmountInr)})`
                          : "Unpaid"}
                      </Badge>
                      <span className="font-extrabold tabular-nums">
                        {formatInr(w.amountInr)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {employeeSummary.length === 0 ? (
            <Card className="md:col-span-2">
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                No employee activity recorded for this date.
              </CardContent>
            </Card>
          ) : (
            employeeSummary.map((emp) => (
              <Card key={emp.employeeId}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{emp.employeeName}</CardTitle>
                  <CardDescription className="font-mono text-xs">
                    {emp.employeeUserId}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Clients Served</p>
                    <p className="font-bold tabular-nums">{emp.clientsServedCount}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Online Done / Pending</p>
                    <p className="font-bold tabular-nums">
                      {emp.onlineDoneCount} / {emp.onlinePendingCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Online Work Value</p>
                    <p className="font-bold tabular-nums">
                      {formatInr(emp.onlineTotalInr)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      UPI Received ({emp.offlineUpiCount})
                    </p>
                    <p className="font-bold tabular-nums text-cyan-600 dark:text-cyan-400">
                      {formatInr(emp.offlineUpiTotalInr)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Cash In Hand (Possessed)
                    </p>
                    <p className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatInr(emp.offlineCashTotalInr)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
