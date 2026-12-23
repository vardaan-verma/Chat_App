"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAppSelector } from "@/hooks";
import { queryKeys } from "@/lib/config";
import {
  buildUpiRedirectUrl,
  formatInr,
  getMyPaymentSummary,
  resolveQrImageUrl,
} from "@/services/payment/payment-operations";
import { PaymentCardStack } from "./PaymentCardStack";
import {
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
  ExternalLink,
  IndianRupee,
  QrCode,
  ReceiptText,
  RefreshCw,
} from "lucide-react";

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
}

export function ClientPaymentView() {
  const user = useAppSelector((state) => state.user.user);
  const router = useRouter();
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
  const recentPayments =
    data?.recentPayments && data.recentPayments.length > 0
      ? data.recentPayments
      : activeRequest
        ? [activeRequest]
        : data?.latestRequest
          ? [data.latestRequest]
          : [];
  const totalPendingAmount = data?.totalPendingAmount ?? "0.00";
  const hasTotalPending = Number(totalPendingAmount) > 0;

  const singleUpiUrl = buildUpiRedirectUrl(
    activeQr?.upiLink,
    activeRequest?.amountInr,
  );
  const totalUpiUrl = hasTotalPending
    ? buildUpiRedirectUrl(activeQr?.upiLink, totalPendingAmount)
    : null;

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-6">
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
          <Link href="/payments/all">
            <Button variant="outline" size="sm">
              <ReceiptText className="h-4 w-4 mr-1.5" />
              View All Payments
            </Button>
          </Link>
        </div>
      </div>

      {user?.role === "ADMIN" && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm">
              You are signed in as <strong>Administrator</strong>. Manage QR
              codes, assign client payment amounts, and approve payments in the
              Admin Dashboard.
            </p>
            <Link href="/admin?tab=payments">
              <Button size="sm">
                Open Payment Management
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 5-Card Cascading Metallic Stack */}
          <Card className="w-full lg:col-span-7 overflow-visible">
            <CardHeader>
              <CardTitle className="text-lg">Your Payment Status</CardTitle>
              <CardDescription>
                Your 5 most recent assigned payments. Swipe or tap any card to
                inspect.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 overflow-visible">
              {recentPayments.length > 0 ? (
                <>
                  <PaymentCardStack
                    records={recentPayments}
                    activeQr={activeQr}
                    onViewReceipt={() => router.push("/payments/all")}
                    onPayNowUnavailable={() =>
                      toast.info(
                        "Scan the QR code on the right using your UPI app to pay.",
                      )
                    }
                  />
                  <div className="pt-2 flex justify-center">
                    <Link href="/payments/all">
                      <Button variant="outline" className="rounded-full">
                        <ReceiptText className="h-4 w-4 mr-2" />
                        View All Payments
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
                  <Link href="/payments/all" className="inline-block">
                    <Button variant="outline" size="sm" className="rounded-full">
                      <ReceiptText className="h-4 w-4 mr-1.5" />
                      View All Payments
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Active QR code card */}
          <Card className="w-full lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <QrCode className="h-5 w-5 text-primary" />
                Active Payment QR Code
              </CardTitle>
              <CardDescription>
                Scan this official QR code or tap Pay to launch your UPI app.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {activeQr ? (
                <div className="flex flex-col items-center space-y-3">
                  <div className="w-full max-w-[260px] aspect-square rounded-xl border bg-white p-3 flex items-center justify-center overflow-hidden shadow-xs">
                    {!qrLoadError ? (
                      <img
                        src={resolveQrImageUrl(activeQr.id, activeQr.updatedAt)}
                        alt="Payment QR Code"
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

                  {singleUpiUrl && (
                    <Button
                      asChild
                      size="lg"
                      className="w-full max-w-[260px] rounded-full font-semibold shadow-sm"
                      data-testid="pay-now-upi-btn"
                    >
                      <a href={singleUpiUrl}>
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Pay Now
                      </a>
                    </Button>
                  )}

                  {totalUpiUrl && (
                    <Button
                      asChild
                      size="lg"
                      variant="secondary"
                      className="w-full max-w-[260px] rounded-full font-semibold shadow-sm"
                      data-testid="pay-total-upi-btn"
                    >
                      <a href={totalUpiUrl}>
                        <IndianRupee className="h-4 w-4 mr-1.5" />
                        Pay Total Amount ({formatInr(totalPendingAmount)})
                      </a>
                    </Button>
                  )}

                  <p className="text-xs text-muted-foreground text-center">
                    Updated {formatDateTime(activeQr.updatedAt)}
                  </p>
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
