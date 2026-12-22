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
import { MetallicPaymentCard } from "./MetallicPaymentCard";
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
                <MetallicPaymentCard
                  status="PENDING"
                  amountLabel={formatInr(activeRequest.amountInr)}
                  headerSubtitle="Assigned Premium"
                  statusLabel="Pending"
                  assignedDate={formatDateTime(activeRequest.createdAt)}
                  datePaid="Not yet paid"
                  infoText={
                    activeRequest.remarks
                      ? `Remarks: ${activeRequest.remarks}`
                      : "Scan the QR code or tap Pay Now, then message your administrator to confirm."
                  }
                  footer={
                    <Link href="/chats" className="block w-full">
                      <Button
                        className="w-full h-11 rounded-full bg-white text-[#0F1B2D] hover:bg-white/90 font-semibold"
                        size="sm"
                      >
                        <MessageSquare className="h-4 w-4 mr-1.5" />
                        Message Administrator
                      </Button>
                    </Link>
                  }
                />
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
                    <MetallicPaymentCard
                      status={latestRequest.status}
                      amountLabel={formatInr(latestRequest.amountInr)}
                      headerSubtitle={
                        latestRequest.qrLabel || "Latest Payment"
                      }
                      statusLabel={
                        latestRequest.status === "PAID" ? "Paid" : "Cancelled"
                      }
                      assignedDate={formatDateTime(latestRequest.createdAt)}
                      datePaid={
                        latestRequest.status === "PAID"
                          ? formatDateTime(latestRequest.approvedAt)
                          : "Cancelled"
                      }
                      infoText={
                        latestRequest.status === "PAID"
                          ? `Verified by your administrator on ${formatDateTime(latestRequest.approvedAt)}.`
                          : `Cancelled on ${formatDateTime(latestRequest.cancelledAt)}.`
                      }
                    />
                  )}

                  <Link href="/profile?tab=payments" className="inline-block">
                    <Button variant="outline" size="sm" className="rounded-full">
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
                  {activeQr.upiLink ? (
                    <Button
                      asChild
                      size="lg"
                      className="w-full max-w-[280px] rounded-full font-semibold shadow-sm"
                      data-testid="pay-now-upi-btn"
                    >
                      <a
                        href={(() => {
                          let raw = activeQr.upiLink!.trim();
                          if (
                            /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z0-9.\-]{2,64}$/.test(
                              raw,
                            )
                          ) {
                            raw = `upi://pay?pa=${raw}&pn=InsureTalk&cu=INR`;
                          }
                          if (
                            /^upi:\/\/pay/i.test(raw) &&
                            !/[?&]am=/i.test(raw) &&
                            activeRequest?.status === "PENDING" &&
                            Number(activeRequest.amountInr) > 0
                          ) {
                            const sep = raw.includes("?") ? "&" : "?";
                            const cu = /[?&]cu=/i.test(raw) ? "" : "&cu=INR";
                            return `${raw}${sep}am=${encodeURIComponent(activeRequest.amountInr)}${cu}`;
                          }
                          return raw;
                        })()}
                      >
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Pay Now
                      </a>
                    </Button>
                  ) : null}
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
