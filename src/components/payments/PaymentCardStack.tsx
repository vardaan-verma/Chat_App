"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, ReceiptText } from "lucide-react";
import {
  buildUpiRedirectUrl,
  formatInr,
  PaymentQRCode,
  PaymentRecord,
} from "@/services/payment/payment-operations";

// Status-based metallic finishes matching FlutterApp PaymentCardStack.
function getFinishForStatus(status: PaymentRecord["status"]): string {
  switch (status) {
    case "PENDING":
      return "from-[#b91c1c] via-[#ea580c] to-[#9a3412]";
    case "PAID":
      return "from-[#0f5c4e] via-[#148570] to-[#0a3830]";
    case "CANCELLED":
    default:
      return "from-[#334155] via-[#475569] to-[#1e293b]";
  }
}

// Vertical depth slots with 22px separation so every stacked card peeks out clearly.
const VERTICAL_DEPTH_SLOTS = [
  { y: 0, scale: 1.0, opacity: 1.0, z: 50, bright: 1.0 },
  { y: 22, scale: 0.955, opacity: 0.97, z: 40, bright: 0.95 },
  { y: 44, scale: 0.91, opacity: 0.94, z: 30, bright: 0.9 },
  { y: 66, scale: 0.865, opacity: 0.9, z: 20, bright: 0.84 },
  { y: 88, scale: 0.82, opacity: 0.85, z: 10, bright: 0.78 },
];

interface PaymentCardStackProps {
  records: PaymentRecord[];
  activeQr: PaymentQRCode | null;
  onViewReceipt: (record: PaymentRecord) => void;
  onPayNowUnavailable?: () => void;
}

function formatShortDate(value: string | null | undefined): string {
  if (!value) return "Not yet paid";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function PaymentCardStack({
  records,
  activeQr,
  onViewReceipt,
  onPayNowUnavailable,
}: PaymentCardStackProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [outgoingIndex, setOutgoingIndex] = useState<number | null>(null);
  const [transitionPhase, setTransitionPhase] = useState<"idle" | "out" | "tuck">("idle");
  const [transitionDir, setTransitionDir] = useState<-1 | 1>(-1);
  const startY = useRef<number | null>(null);
  const timerA = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerB = useRef<ReturnType<typeof setTimeout> | null>(null);
  const total = records.length;

  useEffect(() => {
    if (activeIndex >= total && total > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, total]);

  useEffect(() => {
    return () => {
      if (timerA.current) clearTimeout(timerA.current);
      if (timerB.current) clearTimeout(timerB.current);
    };
  }, []);

  // Two-phase tuck-underneath transition: slide outgoing card out on top, then drop z-index and tuck below.
  const goTo = useCallback(
    (nextIndex: number, dir: -1 | 1) => {
      if (total <= 1 || nextIndex === activeIndex) return;
      if (timerA.current) clearTimeout(timerA.current);
      if (timerB.current) clearTimeout(timerB.current);

      setOutgoingIndex(activeIndex);
      setTransitionDir(dir);
      setTransitionPhase("out");
      setActiveIndex(nextIndex);
      setDragY(0);

      timerA.current = setTimeout(() => {
        setTransitionPhase("tuck");
      }, 190);

      timerB.current = setTimeout(() => {
        setOutgoingIndex(null);
        setTransitionPhase("idle");
      }, 490);
    },
    [activeIndex, total],
  );

  const next = useCallback(() => {
    const dir: -1 | 1 = dragY > 10 ? 1 : -1;
    goTo((activeIndex + 1) % total, dir);
  }, [activeIndex, dragY, goTo, total]);

  const prev = useCallback(() => {
    const dir: -1 | 1 = dragY < -10 ? -1 : 1;
    goTo((activeIndex - 1 + total) % total, dir);
  }, [activeIndex, dragY, goTo, total]);

  useEffect(() => {
    if (total <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        prev();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [next, prev, total]);

  if (!total) return null;

  const bottomPaddingPx =
    total > 1 ? Math.min(total - 1, 4) * 22 + 20 : 16;

  return (
    <div className="flex flex-col items-center overflow-visible">
      <div
        className="overflow-visible px-2 pt-2"
        style={{ paddingBottom: `${bottomPaddingPx}px` }}
      >
        <div
          className="relative h-[412px] w-[340px] max-w-[84vw] touch-none select-none overflow-visible sm:w-[390px]"
          onPointerDown={(e) => {
            if (total <= 1) return;
            startY.current = e.clientY;
          }}
          onPointerMove={(e) => {
            if (startY.current === null || total <= 1) return;
            setDragY(e.clientY - startY.current);
          }}
          onPointerUp={() => {
            if (total <= 1) return;
            if (dragY < -60) next();
            else if (dragY > 60) prev();
            else setDragY(0);
            startY.current = null;
          }}
          onPointerCancel={() => {
            setDragY(0);
            startY.current = null;
          }}
        >
          {records.map((rec, i) => {
            const pos = (i - activeIndex + total) % total;
            const finish = getFinishForStatus(rec.status);
            const progress = Math.min(Math.abs(dragY) / 160, 1);

            const curr =
              VERTICAL_DEPTH_SLOTS[
                Math.min(pos, VERTICAL_DEPTH_SLOTS.length - 1)
              ];
            const prevSlot = VERTICAL_DEPTH_SLOTS[Math.max(0, pos - 1)];
            const lerp = (a: number, b: number) => a + (b - a) * progress;

            const isOutgoing =
              outgoingIndex === i && transitionPhase !== "idle";

            let style: React.CSSProperties;
            if (isOutgoing && transitionPhase === "out") {
              style = {
                zIndex: 60,
                opacity: 0.94,
                filter: "brightness(1)",
                transform: `translate3d(0px, ${transitionDir * 125}px, 0) scale(0.91)`,
                transition:
                  "transform 190ms cubic-bezier(0.22,1,0.36,1), opacity 190ms ease",
                boxShadow:
                  "0 18px 34px -6px rgba(0,0,0,0.52), 0 -2px 10px rgba(0,0,0,0.24)",
              };
            } else if (isOutgoing && transitionPhase === "tuck") {
              style = {
                zIndex: 5,
                opacity: curr.opacity,
                filter: `brightness(${curr.bright})`,
                transform: `translate3d(0px, ${curr.y}px, 0) scale(${curr.scale})`,
                transition:
                  "transform 300ms cubic-bezier(0.22,1,0.36,1), opacity 300ms ease, filter 300ms ease",
                boxShadow:
                  "0 14px 28px -6px rgba(0,0,0,0.45), 0 -2px 10px rgba(0,0,0,0.22)",
                cursor: "pointer",
              };
            } else if (pos === 0) {
              style = {
                zIndex: curr.z,
                opacity: 1 - progress * 0.15,
                filter: "brightness(1)",
                transform: `translate3d(0px, ${dragY}px, 0) scale(${1 - progress * 0.05})`,
                transition:
                  dragY === 0
                    ? "transform 420ms cubic-bezier(0.22,1,0.36,1), opacity 320ms ease"
                    : "none",
                boxShadow:
                  "0 18px 34px -6px rgba(0,0,0,0.5), 0 -2px 10px rgba(0,0,0,0.22)",
              };
            } else {
              style = {
                zIndex: curr.z,
                opacity: lerp(curr.opacity, prevSlot.opacity),
                filter: `brightness(${lerp(curr.bright, prevSlot.bright)})`,
                transform: `translate3d(0px, ${lerp(curr.y, prevSlot.y)}px, 0) scale(${lerp(curr.scale, prevSlot.scale)})`,
                transition:
                  dragY === 0
                    ? "transform 420ms cubic-bezier(0.22,1,0.36,1), opacity 320ms ease, filter 320ms ease"
                    : "none",
                boxShadow:
                  "0 14px 28px -6px rgba(0,0,0,0.45), 0 -2px 10px rgba(0,0,0,0.22)",
                cursor: "pointer",
              };
            }

            const isPaid = rec.status === "PAID";
            const isPending = rec.status === "PENDING";
            const upiHref = isPending
              ? buildUpiRedirectUrl(activeQr?.upiLink, rec.amountInr)
              : null;

            return (
              <article
                key={rec.id}
                style={style}
                onClick={() => pos !== 0 && goTo(i, -1)}
                className={`absolute inset-0 flex flex-col overflow-hidden rounded-3xl border border-white/30 bg-gradient-to-br ${finish} p-6 text-white`}
              >
                {isPending && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                    style={{ animation: "payment-shimmer 2.6s linear infinite" }}
                  />
                )}

                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-md">
                      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M12 2.5L4.5 5.5V11.2C4.5 16 7.7 20.1 12 21.5C16.3 20.1 19.5 16 19.5 11.2V5.5L12 2.5Z"
                          fill="#132c4c"
                        />
                        <path
                          d="M12 4.3L6.2 6.6V11.1C6.2 14.9 8.7 18.2 12 19.5V4.3Z"
                          fill="#35d5e6"
                        />
                        <path
                          d="M12 4.3L17.8 6.6V11.1C17.8 14.9 15.3 18.2 12 19.5V4.3Z"
                          fill="#0cb496"
                        />
                        <path
                          d="M9 12.2L11 14.2L15.2 10"
                          stroke="#ffffff"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-white/75">
                        Premium Statement
                      </p>
                      <h3 className="truncate text-sm font-bold">
                        Assigned Premium
                      </h3>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-slate-900">
                    {isPaid ? "Paid" : isPending ? "Pending" : "Cancelled"}
                  </span>
                </div>

                <div className="relative z-10 mt-6">
                  <p className="text-xs text-white/75">
                    {isPaid ? "Amount Paid" : "Amount Due"}
                  </p>
                  <p className="mt-1 text-4xl font-extrabold tabular-nums">
                    {formatInr(rec.amountInr)}
                  </p>
                </div>

                <div className="relative z-10 my-5 h-px bg-white/20" />

                <div className="relative z-10 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-white/70">Assigned Date</p>
                    <p className="mt-1 font-semibold">
                      {formatShortDate(rec.createdAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-white/70">Date Paid</p>
                    <p className="mt-1 font-semibold">
                      {rec.approvedAt
                        ? formatShortDate(rec.approvedAt)
                        : "Not yet paid"}
                    </p>
                  </div>
                </div>

                <p className="relative z-10 mt-4 truncate text-xs text-white/85">
                  Remarks: {rec.remarks || "—"}
                </p>

                {isPending && upiHref ? (
                  <a
                    href={upiHref}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    className="relative z-10 mt-auto flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-bold text-slate-900 shadow-lg hover:bg-slate-100"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Pay Now
                  </a>
                ) : isPending ? (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPayNowUnavailable?.();
                    }}
                    className="relative z-10 mt-auto flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-bold text-slate-900 shadow-lg hover:bg-slate-100"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Pay Now
                  </button>
                ) : (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewReceipt(rec);
                    }}
                    className="relative z-10 mt-auto flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-bold text-slate-900 shadow-lg hover:bg-slate-100"
                  >
                    <ReceiptText className="h-4 w-4" />
                    {isPaid ? "View Receipt" : "View Details"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </div>

      {total > 1 && (
        <div className="mt-1 flex items-center gap-5">
          <button
            type="button"
            onClick={prev}
            aria-label="Previous card"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:border-primary/50 hover:text-primary active:scale-90"
          >
            <ChevronUp className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2" aria-label="Card pagination">
            {records.map((rec, i) => (
              <button
                key={rec.id}
                type="button"
                aria-label={`Go to card ${i + 1}`}
                onClick={() => goTo(i, -1)}
                className={
                  i === activeIndex
                    ? "h-2 w-7 rounded-full bg-primary transition-all duration-300"
                    : "h-2 w-2 rounded-full bg-muted-foreground/40 hover:bg-muted-foreground/70 transition-all duration-300"
                }
              />
            ))}
          </div>

          <button
            type="button"
            onClick={next}
            aria-label="Next card"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:border-primary/50 hover:text-primary active:scale-90"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
