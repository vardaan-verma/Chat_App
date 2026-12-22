"use client";

const DOODLES = [
  "/doodles/car.svg",
  "/doodles/bike.svg",
  "/doodles/spanner.svg",
  "/doodles/gear.svg",
  "/doodles/policy_paper.svg",
  "/doodles/shield.svg",
  "/doodles/rupee_coin.svg",
  "/doodles/hammer.svg",
  "/doodles/key.svg",
  "/doodles/tire.svg",
];

// Deterministic 4x4 scattered layout matching FlutterApp's FloatingInsuranceBackground
const ITEMS = Array.from({ length: 16 }, (_, idx) => {
  const row = Math.floor(idx / 4);
  const col = idx % 4;
  const xPct = (col + 0.25 + ((idx * 37) % 50) / 100) * 25;
  const yPct = (row + 0.20 + ((idx * 53) % 55) / 100) * 25;
  const size = 26 + ((idx * 17) % 16);
  const duration = 11 + (idx % 5) * 2;
  const delay = -(idx * 1.1);
  return {
    src: DOODLES[idx % DOODLES.length],
    xPct,
    yPct,
    size,
    duration,
    delay,
    altAnim: idx % 2 === 1,
  };
});

export function FloatingInsuranceBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {ITEMS.map((item, idx) => (
        <div
          key={idx}
          style={{
            left: `${item.xPct}%`,
            top: `${item.yPct}%`,
            width: `${item.size}px`,
            height: `${item.size}px`,
            animation: `${item.altAnim ? "insure-float-b" : "insure-float-a"} ${item.duration}s ease-in-out ${item.delay}s infinite`,
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 opacity-[0.09] dark:opacity-[0.12] dark:invert"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.src}
            alt=""
            className="h-full w-full object-contain"
          />
        </div>
      ))}
    </div>
  );
}
