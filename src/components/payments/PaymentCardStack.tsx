"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, ReceiptText } from "lucide-react";
import {
  buildUpiRedirectUrl,
  formatInr,
  PaymentQRCode,
  PaymentRecord,
} from "@/services/payment/payment-operations";

const FINISHES = [
  "from-[#a65229] via-[#c06331] to-[#6e2f1b]", // 1. Warm Copper / Bronze
  "from-[#64748b] via-[#94a3b8] to-[#334155]", // 2. Brushed Titanium / Silver
  "from-[#0f5c4e] via-[#148570] to-[#0a3830]", // 3. Deep Emerald / Teal Metal
  "from-[#9a7b32] via-[#c29e4a] to-[#5c4616]", // 4. Burnished Gold / Champagne
  "from-[#334155] via-[#475569] to-[#18202c]", // 5. Gunmetal / Slate Steel
];

const DEPTH_SLOTS = [
  { x: 0, y: 0, scale: 1, rot: 0, opacity: 1, z: 50, bright: 1.0 },
  { x: 14, y: 16, scale: 0.955, rot: 1.2, opacity: 0.96, z: 40, bright: 0.95 },
  { x: 28, y: 32, scale: 0.91, rot: 2.4, opacity: 0.92, z: 30, bright: 0.9 },
  { x: 42, y: 48, scale: 0.865, rot: 3.6, opacity: 0.88, z: 20, bright: 0.84 },
  { x: 56, y: 64, scale: 0.82, rot: 4.8, opacity: 0.82, z: 10, bright: 0.78 },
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
  const [dragX, setDragX] = useState(0);
  const startX = useRef<number | null>(null);
  const total = records.length;

  useEffect(() => {
    if (activeIndex >= total && total > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, total]);

  const next = () => setActiveIndex((i) => (i + 1) % total);
  const prev = () => setActiveIndex((i) => (i - 1 + total) % total);

  useEffect(() => {
    if (total <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        setActiveIndex((i) => (i + 1) % total);
      } else if (e.key === "ArrowLeft") {
        setActiveIndex((i) => (i - 1 + total) % total);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [total]);

  if (!total) return null;

  return (
    <div className="flex flex-col items-center overflow-visible">
      <div
        className={
          total > 1
            ? "overflow-visible pb-20 pl-3 pr-[68px] pt-2"
            : "overflow-visible pb-4 px-2 pt-2"
        }
      >
        <div
          className="relative h-[412px] w-[340px] max-w-[78vw] touch-pan-y select-none overflow-visible sm:w-[390px]"
          onPointerDown={(e) => {
            if (total <= 1) return;
            startX.current = e.clientX;
          }}
          onPointerMove={(e) => {
            if (startX.current === null || total <= 1) return;
            setDragX(e.clientX - startX.current);
          }}
          onPointerUp={() => {
            if (total <= 1) return;
            if (dragX < -85) next();
            else if (dragX > 85) prev();
            setDragX(0);
            startX.current = null;
          }}
          onPointerCancel={() => {
            setDragX(0);
            startX.current = null;
          }}
        >
          {records.map((rec, i) => {
            const pos = (i - activeIndex + total) % total;
            const finish = FINISHES[i % FINISHES.length];
            const progress = Math.min(Math.abs(dragX) / 180, 1);

            const curr = DEPTH_SLOTS[Math.min(pos, DEPTH_SLOTS.length - 1)];
            const prevSlot = DEPTH_SLOTS[Math.max(0, pos - 1)];
            const lerp = (a: number, b: number) => a + (b - a) * progress;

            const style: React.CSSProperties =
              pos === 0
                ? {
                    zIndex: curr.z,
                    opacity: 1 - progress * 0.25,
                    filter: "brightness(1)",
                    transform: `translate3d(${dragX}px, ${progress * 6}px, 0) rotate(${dragX * 0.055}deg) scale(${1 - progress * 0.06})`,
                    transition:
                      dragX === 0
                        ? "transform 520ms cubic-bezier(0.22,1,0.36,1), opacity 420ms ease"
                        : "none",
                  }
                : {
                    zIndex: curr.z,
                    opacity: lerp(curr.opacity, prevSlot.opacity),
                    filter: `brightness(${lerp(curr.bright, prevSlot.bright)})`,
                    transform: `translate3d(${lerp(curr.x, prevSlot.x)}px, ${lerp(curr.y, prevSlot.y)}px, 0) rotate(${lerp(curr.rot, prevSlot.rot)}deg) scale(${lerp(curr.scale, prevSlot.scale)})`,
                    transition:
                      dragX === 0
                        ? "transform 520ms cubic-bezier(0.22,1,0.36,1), opacity 420ms ease, filter 420ms ease"
                        : "none",
                    cursor: "pointer",
                  };

            const isPaid = rec.status === "PAID";
            const isPending = rec.status === "PENDING";
            const upiHref = isPending
              ? buildUpiRedirectUrl(activeQr?.upiLink, rec.amountInr)
              : null;

            return (
              <article
                key={rec.id}
                style={style}
                onClick={() => pos !== 0 && setActiveIndex(i)}
                className={`absolute inset-0 flex flex-col rounded-3xl border border-white/25 bg-gradient-to-br ${finish} p-6 text-white shadow-2xl`}
              >
                <div className="flex items-start justify-between gap-2">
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

                <div className="mt-6">
                  <p className="text-xs text-white/75">
                    {isPaid ? "Amount Paid" : "Amount Due"}
                  </p>
                  <p className="mt-1 text-4xl font-extrabold tabular-nums">
                    {formatInr(rec.amountInr)}
                  </p>
                </div>

                <div className="my-5 h-px bg-white/20" />

                <div className="grid grid-cols-2 gap-3 text-xs">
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

                <p className="mt-4 truncate text-xs text-white/85">
                  Remarks: {rec.remarks || "—"}
                </p>

                {isPending && upiHref ? (
                  <a
                    href={upiHref}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    className="mt-auto flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-bold text-slate-900 shadow-lg hover:bg-slate-100"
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
                    className="mt-auto flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-bold text-slate-900 shadow-lg hover:bg-slate-100"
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
                    className="mt-auto flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-bold text-slate-900 shadow-lg hover:bg-slate-100"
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
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2" aria-label="Card pagination">
            {records.map((rec, i) => (
              <button
                key={rec.id}
                type="button"
                aria-label={`Go to card ${i + 1}`}
                onClick={() => setActiveIndex(i)}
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
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
