"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/config";
import {
  formatInr,
  getMyPaymentHistory,
  PaymentRecord,
  PaymentStatus,
} from "@/services/payment/payment-operations";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@/components/ui";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ReceiptText,
  RefreshCw,
} from "lucide-react";

function statusBadge(status: PaymentStatus) {
  if (status === "PAID") {
    return (
      <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">
        Paid
      </Badge>
    );
  }
  if (status === "PENDING") {
    return (
      <Badge className="bg-amber-500 hover:bg-amber-500 text-white">
        Pending
      </Badge>
    );
  }
  return <Badge variant="secondary">Cancelled</Badge>;
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function paymentNotes(item: PaymentRecord): string {
  if (item.replacedById) {
    return "Replaced by newer request";
  }
  if (item.status === "CANCELLED" && item.approvedAt) {
    return "Corrected after approval";
  }
  if (item.status === "PAID" && item.approvedByName) {
    return `Approved by ${item.approvedByName}`;
  }
  return "—";
}

export function ClientPaymentHistory() {
  const [page, setPage] = useState(1);
  const limit = 10;

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: queryKeys.payments.myHistory(page),
    queryFn: () => getMyPaymentHistory(page, limit),
  });

  const payments = data?.payments ?? [];
  const pagination = data?.pagination;
  const totalPages = pagination
    ? Math.max(1, Math.ceil(pagination.total / pagination.limit))
    : 1;

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ReceiptText className="h-5 w-5 text-primary" />
            Payment History
          </CardTitle>
          <CardDescription>
            Complete record of payment requests assigned to your account.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          <RefreshCw
            className={`h-4 w-4 mr-1.5 ${isFetching ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : isError ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Failed to load your payment history.
            </div>
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        ) : payments.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center space-y-1">
            <p className="font-medium text-sm">No payment history yet</p>
            <p className="text-xs text-muted-foreground">
              Any payments assigned or approved for your account will appear
              here.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Amount</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Created</th>
                    <th className="px-4 py-3 font-medium">Approved</th>
                    <th className="px-4 py-3 font-medium">Cancelled</th>
                    <th className="px-4 py-3 font-medium">QR / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {payments.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 font-semibold tabular-nums">
                        {formatInr(item.amountInr)}
                      </td>
                      <td className="px-4 py-3">{statusBadge(item.status)}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {formatDateTime(item.approvedAt)}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {formatDateTime(item.cancelledAt)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium">
                          {item.qrLabel ?? "—"}
                        </div>
                        <div className="text-muted-foreground">
                          {paymentNotes(item)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden space-y-3">
              {payments.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border p-3.5 space-y-2 bg-card"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-semibold tabular-nums">
                      {formatInr(item.amountInr)}
                    </span>
                    {statusBadge(item.status)}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-xs text-muted-foreground">
                    <div>
                      <span className="block font-medium text-foreground/80">
                        Created
                      </span>
                      {formatDateTime(item.createdAt)}
                    </div>
                    {item.approvedAt && (
                      <div>
                        <span className="block font-medium text-foreground/80">
                          Approved
                        </span>
                        {formatDateTime(item.approvedAt)}
                      </div>
                    )}
                    {item.cancelledAt && (
                      <div>
                        <span className="block font-medium text-foreground/80">
                          Cancelled
                        </span>
                        {formatDateTime(item.cancelledAt)}
                      </div>
                    )}
                    <div>
                      <span className="block font-medium text-foreground/80">
                        QR Label
                      </span>
                      {item.qrLabel ?? "—"}
                    </div>
                  </div>
                  {paymentNotes(item) !== "—" && (
                    <p className="text-xs text-muted-foreground border-t pt-2">
                      {paymentNotes(item)}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {pagination && pagination.total > limit && (
              <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
                <span>
                  Page {pagination.page} of {totalPages} ({pagination.total}{" "}
                  total)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Prev
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!pagination.hasMore}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
