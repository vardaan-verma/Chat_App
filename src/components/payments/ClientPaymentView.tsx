"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAppSelector } from "@/hooks";
import { queryKeys } from "@/lib/config";
import {
  formatInr,
  getMyPaymentSummary,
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
  Skeleton,
} from "@/components/ui";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  IndianRupee,
  MessageSquare,
  QrCode,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function ClientPaymentView() {
  const user = useAppSelector((state) => state.user.user);
  const [qrLoadError, setQrLoadError] = useState(false);

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: queryKeys.payments.my,
    queryFn: async () => {
      setQrLoadError(false);
      return getMyPaymentSummary();
    },
  });

  const activeQr = data?.activeQr ?? null;
  const activeRequest = data?.activeRequest ?? null;
  const latestRequest = data?.latestRequest ?? null;

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <IndianRupee className="h-6 w-6 text-primary" />
            Payments
          </h1>
          <p className="text-sm text-muted-foreground">
            View the active payment QR code and your assigned payment status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
          <Link href="/profile?tab=payments">
            <Button variant="outline" size="sm">
              <ReceiptText className="h-4 w-4 mr-1.5" />
              Payment History
            </Button>
          </Link>
        </div>
      </div>

      {user?.role === "ADMIN" && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm">
              <ShieldCheck className="h-5 w-5 text-primary shrink-0" />
              <span>
                You are signed in as Administrator. Manage QR codes, assign
                client amounts, and approve payments from the Admin Dashboard.
              </span>
            </div>
            <Link href="/admin?tab=payments">
              <Button size="sm">
                Open Admin Payments
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : isError ? (
        <Card className="border-destructive/40 bg-destructive/10">
          <CardContent className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-5 w-5 shrink-0" />
              Unable to load payment details. Please try again.
            </div>
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Assigned payment card */}
          <Card className="w-full">
            <CardHeader>
              <CardTitle className="text-lg">Your Payment Status</CardTitle>
              <CardDescription>
                Amounts are assigned and verified manually by the administrator.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {activeRequest ? (
                <>
                  <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs uppercase tracking-wide text-muted-foreground">
                        Assigned Amount Due
                      </span>
                      <Badge className="bg-amber-500 hover:bg-amber-500 text-white">
                        <Clock className="h-3 w-3 mr-1" />
                        Pending
                      </Badge>
                    </div>
                    <div
                      className="text-3xl font-bold tracking-tight tabular-nums"
                      data-testid="assigned-payment-amount"
                    >
                      {formatInr(activeRequest.amountInr)}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Assigned on {formatDateTime(activeRequest.createdAt)}
                    </p>
                  </div>

                  <div className="rounded-lg border border-dashed p-3.5 text-sm text-muted-foreground space-y-3">
                    <p>
                      After paying via the QR code, let the administrator know
                      directly in InsureTalk messaging so your payment can be
                      approved.
                    </p>
                    <Link href="/chats" className="inline-block w-full sm:w-auto">
                      <Button className="w-full sm:w-auto" size="sm">
                        <MessageSquare className="h-4 w-4 mr-1.5" />
                        Message Administrator
                      </Button>
                    </Link>
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div
                    className="rounded-xl border border-dashed p-6 text-center space-y-2"
                    data-testid="no-active-payment"
                  >
                    <CheckCircle2 className="h-8 w-8 text-muted-foreground/60 mx-auto" />
                    <p className="text-sm font-medium">
                      No payment has currently been assigned to your account.
                    </p>
                  </div>

                  {latestRequest && (
                    <div className="rounded-lg border bg-muted/20 p-3.5 text-xs space-y-1">
                      <div className="font-medium text-foreground">
                        Latest Recorded Payment
                      </div>
                      <div className="flex items-center justify-between gap-2 text-muted-foreground">
                        <span>
                          {formatInr(latestRequest.amountInr)} —{" "}
                          {latestRequest.status === "PAID"
                            ? `Paid (${formatDateTime(latestRequest.approvedAt)})`
                            : `Cancelled (${formatDateTime(latestRequest.cancelledAt)})`}
                        </span>
                        <Badge
                          variant={
                            latestRequest.status === "PAID"
                              ? "default"
                              : "secondary"
                          }
                          className={
                            latestRequest.status === "PAID"
                              ? "bg-emerald-600 hover:bg-emerald-600 text-white"
                              : ""
                          }
                        >
                          {latestRequest.status === "PAID" ? "Paid" : "Cancelled"}
                        </Badge>
                      </div>
                    </div>
                  )}

                  <Link href="/profile?tab=payments" className="inline-block">
                    <Button variant="outline" size="sm">
                      <ReceiptText className="h-4 w-4 mr-1.5" />
                      View Payment History
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Active QR code card */}
          <Card className="w-full">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <QrCode className="h-5 w-5 text-primary" />
                Active Payment QR Code
              </CardTitle>
              <CardDescription>
                Scan this official QR code to make your payment.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {activeQr ? (
                <div className="flex flex-col items-center space-y-3">
                  <div className="w-full max-w-[280px] aspect-square rounded-xl border bg-white p-3 flex items-center justify-center overflow-hidden shadow-xs">
                    {!qrLoadError ? (
                      <img
                        src={resolveQrImageUrl(activeQr.id, activeQr.updatedAt)}
                        alt={activeQr.label}
                        className="w-full h-full object-contain"
                        data-testid="active-qr-image"
                        onError={() => setQrLoadError(true)}
                      />
                    ) : (
                      <div className="text-center text-xs text-muted-foreground space-y-2 p-4">
                        <AlertCircle className="h-6 w-6 mx-auto text-destructive" />
                        <p>Failed to load QR image.</p>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setQrLoadError(false);
                            void refetch();
                          }}
                        >
                          Reload
                        </Button>
                      </div>
                    )}
                  </div>
                  <div className="text-center space-y-1">
                    <p
                      className="font-semibold text-sm"
                      data-testid="active-qr-label"
                    >
                      {activeQr.label}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Updated {formatDateTime(activeQr.updatedAt)}
                    </p>
                  </div>
                </div>
              ) : (
                <div
                  className="rounded-xl border border-dashed p-8 text-center space-y-2"
                  data-testid="no-active-qr"
                >
                  <QrCode className="h-8 w-8 text-muted-foreground/50 mx-auto" />
                  <p className="text-sm font-medium">
                    No active payment QR code is currently available.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Please contact the administrator if you need payment
                    instructions.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
