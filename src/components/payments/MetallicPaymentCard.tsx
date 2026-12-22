"use client";

import { cn } from "@/lib/utils";

interface MetallicPaymentCardProps {
  status: "PENDING" | "PAID" | "CANCELLED";
  amountLabel: string;
  headerSubtitle?: string;
  statusLabel: string;
  assignedDate: string;
  datePaid: string;
  infoText?: string;
  leading?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function MetallicPaymentCard({
  status,
  amountLabel,
  headerSubtitle,
  statusLabel,
  assignedDate,
  datePaid,
  infoText,
  leading,
  footer,
  className,
}: MetallicPaymentCardProps) {
  const isPaid = status === "PAID";
  const isCancelled = status === "CANCELLED";

  const gradientClass = isPaid
    ? "from-[#1E3F73] to-[#04865E]"
    : isCancelled
      ? "from-[#3D1812] to-[#1E293B]"
      : "from-[#78350F] via-[#992610] to-[#3D1812]";

  const mutedTextClass = isPaid
    ? "text-[#D1FAE5]"
    : isCancelled
      ? "text-[#FEECE8]"
      : "text-[#FEF3C7]";

  const badgeTextClass = isPaid ? "text-[#065F46]" : "text-[#992610]";

  const orbColor = isPaid
    ? "bg-[#34D399]/30"
    : isCancelled
      ? "bg-[#FF7A5C]/25"
      : "bg-[#F59E0B]/30";

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-3xl bg-gradient-to-br text-white shadow-md",
        gradientClass,
        className,
      )}
    >
      {/* Luminous depth orbs */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -top-12 -right-10 h-44 w-44 rounded-full blur-2xl",
          orbColor,
        )}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-14 -left-10 h-40 w-40 rounded-full bg-white/15 blur-2xl"
      />
      {/* Frosted glass sheen + crisp border highlight */}
      <div className="relative z-10 rounded-3xl bg-white/[0.08] border border-white/30 p-5 sm:p-6 flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {leading ?? (
              <div className="h-9 w-9 rounded-lg bg-white/95 p-1 flex items-center justify-center shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/insuretalk_logo.png"
                  alt="InsureTalk"
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span
                className={cn(
                  "text-[11px] font-semibold uppercase tracking-wider",
                  mutedTextClass,
                )}
              >
                Premium Statement
              </span>
              {headerSubtitle && (
                <span className="text-sm font-semibold text-white truncate tabular-nums">
                  {headerSubtitle}
                </span>
              )}
            </div>
          </div>
          <span
            className={cn(
              "px-3 py-1 rounded-full bg-white text-xs font-bold shrink-0",
              badgeTextClass,
            )}
          >
            {statusLabel}
          </span>
        </div>

        {/* Amount */}
        <div>
          <div className={cn("text-xs font-medium", mutedTextClass)}>
            {isPaid ? "Amount Paid" : "Amount Due"}
          </div>
          <div
            className="text-3xl font-bold tracking-tight text-white tabular-nums mt-0.5"
            data-testid="assigned-payment-amount"
          >
            {amountLabel}
          </div>
        </div>

        {/* Dates row */}
        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/25">
          <div>
            <div className={cn("text-[11px] font-medium", mutedTextClass)}>
              Assigned Date
            </div>
            <div className="text-sm font-semibold text-white tabular-nums mt-0.5">
              {assignedDate}
            </div>
          </div>
          <div>
            <div className={cn("text-[11px] font-medium", mutedTextClass)}>
              Date Paid
            </div>
            <div className="text-sm font-semibold text-white tabular-nums mt-0.5">
              {datePaid}
            </div>
          </div>
        </div>

        {infoText && (
          <p className="text-sm text-white/90 leading-relaxed">{infoText}</p>
        )}

        {footer && <div className="pt-1">{footer}</div>}
      </div>
    </section>
  );
}
