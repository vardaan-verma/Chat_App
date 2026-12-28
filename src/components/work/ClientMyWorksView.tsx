"use client";

import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  listClientWorks,
  WorkLogRecord,
  WorkStatus,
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
} from "@/components/ui";
import {
  BriefcaseBusiness,
  Car,
  CheckCircle2,
  Clock,
  Phone,
  RefreshCw,
  User,
} from "lucide-react";

export function ClientMyWorksView() {
  const [works, setWorks] = useState<WorkLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"ALL" | WorkStatus>("ALL");

  const loadWorks = useCallback(async () => {
    try {
      setLoading(true);
      const list = await listClientWorks({
        status: statusFilter === "ALL" ? undefined : statusFilter,
        date: "ALL",
      });
      setWorks(list);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to load your works.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadWorks();
  }, [loadWorks]);

  const doneCount = works.filter((w) => w.status === "DONE").length;
  const totalAmount = works.reduce((s, w) => s + w.amountInr, 0);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <BriefcaseBusiness className="h-5 w-5 text-primary" />
              My Works ({works.length})
            </CardTitle>
            <CardDescription>
              All vehicle &amp; insurance jobs registered for your account, with their status and amounts.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["ALL", "DONE", "PENDING"] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? "default" : "outline"}
                onClick={() => setStatusFilter(st)}
              >
                {st === "ALL" ? "All" : st === "DONE" ? "Completed" : "Pending"}
              </Button>
            ))}
            <Button
              size="icon"
              variant="outline"
              onClick={() => void loadWorks()}
              aria-label="Refresh works"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">Completed Works</p>
              <p className="mt-1 text-xl font-extrabold tabular-nums">
                {doneCount} / {works.length}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">Total Amount</p>
              <p className="mt-1 text-xl font-extrabold tabular-nums">
                {formatInr(totalAmount)}
              </p>
            </div>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading your works...
            </p>
          ) : works.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No works issued for your account yet.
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
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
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
                          {w.status === "DONE" ? "Completed" : "Pending"}
                        </Badge>
                        {w.paymentRequestId && (
                          <Badge variant="secondary">
                            {w.paymentStatus === "PAID"
                              ? "Paid"
                              : "Payment Requested"}
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {new Date(w.createdAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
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

                      <div className="flex flex-wrap items-center gap-1.5">
                        {serviceLabels.map((label) => (
                          <span
                            key={label}
                            className="rounded-md bg-muted px-2.5 py-0.5 text-xs font-medium"
                          >
                            {label}
                          </span>
                        ))}
                        <span className="text-xs text-muted-foreground ml-1">
                          Handled by {w.employeeName}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs text-muted-foreground">Amount</div>
                      <div className="text-lg font-extrabold tabular-nums">
                        {formatInr(w.amountInr)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
