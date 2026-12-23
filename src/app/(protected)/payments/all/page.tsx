"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ExternalLink,
  IndianRupee,
  ReceiptText,
  RefreshCw,
} from "lucide-react";
import {
  buildUpiRedirectUrl,
  formatInr,
  getMyPaymentHistory,
} from "@/services/payment/payment-operations";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@/components/ui";
import { PangongPixelFooter } from "@/components/PangongPixelFooter";

export default function AllPaymentsPage() {
  const [page, setPage] = useState(1);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["payments", "all", page],
    queryFn: () => getMyPaymentHistory(page, 20),
  });

  const payments = data?.payments ?? [];
  const activeQr = data?.activeQr ?? null;
  const totalPendingAmount = data?.totalPendingAmount ?? "0.00";
  const hasPending = Number(totalPendingAmount) > 0;
  const totalUpiUrl = hasPending
    ? buildUpiRedirectUrl(activeQr?.upiLink, totalPendingAmount)
    : null;
  const pagination = data?.pagination;

  return (
    <div className="min-h-full flex flex-col justify-between">
      <div className="max-w-4xl w-full mx-auto p-4 md:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/payments">
              <Button variant="outline" size="sm" className="rounded-full">
                <ArrowLeft className="h-4 w-4 mr-1" />
                Back
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <ReceiptText className="h-6 w-6 text-primary" />
                All Payments
              </h1>
              <p className="text-xs text-muted-foreground">
                Complete record of all assigned, paid, and cancelled payments.
              </p>
            </div>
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
        </div>

        {/* Top Total Amount + Pay Total Amount Banner */}
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Total Unpaid Amount
              </p>
              <p className="text-3xl font-extrabold text-primary tabular-nums mt-0.5">
                {formatInr(totalPendingAmount)}
              </p>
            </div>
            {totalUpiUrl ? (
              <Button
                asChild
                size="lg"
                className="rounded-full font-semibold shadow-sm"
                data-testid="all-payments-pay-total-btn"
              >
                <a href={totalUpiUrl}>
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Pay Total Amount
                </a>
              </Button>
            ) : (
              <Button
                size="lg"
                disabled
                variant="secondary"
                className="rounded-full"
              >
                <IndianRupee className="h-4 w-4 mr-1.5" />
                {hasPending ? "Scan QR to Pay Total" : "All Caught Up"}
              </Button>
            )}
          </CardContent>
        </Card>

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : payments.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              No payment records found yet.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {payments.map((p) => {
              const isPaid = p.status === "PAID";
              const isPending = p.status === "PENDING";
              const payHref = isPending
                ? buildUpiRedirectUrl(activeQr?.upiLink, p.amountInr)
                : null;

              return (
                <Card key={p.id}>
                  <CardHeader className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <CardTitle className="text-xl font-bold tabular-nums">
                          {formatInr(p.amountInr)}
                        </CardTitle>
                        <Badge
                          className={
                            isPaid
                              ? "bg-emerald-600 text-white"
                              : isPending
                                ? "bg-amber-500 text-white"
                                : ""
                          }
                          variant={
                            isPaid || isPending ? "default" : "secondary"
                          }
                        >
                          {isPaid
                            ? "Paid"
                            : isPending
                              ? "Pending"
                              : "Cancelled"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Assigned: {new Date(p.createdAt).toLocaleString()}
                        {p.approvedAt
                          ? ` • Paid: ${new Date(p.approvedAt).toLocaleString()}`
                          : ""}
                      </p>
                      {p.remarks && (
                        <p className="text-xs text-foreground/80">
                          Remarks: {p.remarks}
                        </p>
                      )}
                    </div>

                    {payHref && (
                      <Button
                        asChild
                        size="sm"
                        className="rounded-full shrink-0"
                      >
                        <a href={payHref}>
                          <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                          Pay Now
                        </a>
                      </Button>
                    )}
                  </CardHeader>
                </Card>
              );
            })}

            {pagination && (pagination.hasMore || page > 1) && (
              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span className="text-xs text-muted-foreground">
                  Page {page}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!pagination.hasMore}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
      <PangongPixelFooter />
    </div>
  );
}
