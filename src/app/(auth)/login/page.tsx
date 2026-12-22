import { LoginForm } from "@/components";
import { InsureTalkWordmark } from "@/components/InsureTalkWordmark";

const Page = (): React.ReactNode => {
  return (
    <div className="relative min-h-screen w-full bg-[#F4F8FB] dark:bg-gradient-to-br dark:from-[#0B1220] dark:via-[#111A2B] dark:to-[#133646]/50 flex items-center justify-center p-4 sm:p-6 lg:p-10 overflow-hidden">
      {/* Ambient Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 -left-24 w-[520px] h-[520px] rounded-full bg-[#19C3DC]/20 dark:bg-[#4FD1E6]/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 right-1/4 w-[420px] h-[420px] rounded-full bg-[#10B981]/10 dark:bg-[#34D399]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-24 w-[560px] h-[560px] rounded-full bg-[#1E3F73]/15 dark:bg-[#1E3F73]/35 blur-3xl"
      />

      {/* Orbital Rings, Dot Grids & Flowing Contours */}
      <svg
        aria-hidden="true"
        className="pointer-events-none select-none absolute -inset-4 w-[calc(100%+32px)] h-[calc(100%+32px)] opacity-[0.65] dark:opacity-[0.8]"
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern
            id="signin-dot-grid"
            x="0"
            y="0"
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <circle
              cx="2"
              cy="2"
              r="1.3"
              className="fill-[#1E3F73]/15 dark:fill-[#4FD1E6]/20"
            />
          </pattern>
        </defs>
        <rect x="40" y="40" width="320" height="260" fill="url(#signin-dot-grid)" />
        <rect x="1080" y="600" width="320" height="260" fill="url(#signin-dot-grid)" />
        <circle
          cx="980"
          cy="450"
          r="240"
          className="stroke-[#19C3DC]/25 dark:stroke-[#4FD1E6]/25"
          strokeWidth="1.25"
        />
        <circle
          cx="980"
          cy="450"
          r="360"
          className="stroke-[#D3DDE8] dark:stroke-[#23314A]"
          strokeWidth="1.25"
        />
        <circle
          cx="980"
          cy="450"
          r="490"
          className="stroke-[#1E3F73]/15 dark:stroke-[#4FD1E6]/15"
          strokeWidth="1"
          strokeDasharray="6 8"
        />
        <path
          d="M-80 670 C 260 540, 580 780, 940 620 C 1180 510, 1340 570, 1520 510"
          className="stroke-[#19C3DC]/30 dark:stroke-[#4FD1E6]/30"
          strokeWidth="2"
        />
        <path
          d="M-80 720 C 300 600, 620 820, 980 670 C 1220 570, 1360 620, 1520 560"
          className="stroke-[#1E3F73]/15 dark:stroke-[#34D399]/20"
          strokeWidth="1.5"
        />
        <path
          d="M-80 210 C 240 290, 560 120, 920 220 C 1160 285, 1340 190, 1520 230"
          className="stroke-[#1E3F73]/15 dark:stroke-[#4FD1E6]/20"
          strokeWidth="1.5"
        />
      </svg>

      {/* Faint Shield Watermark */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/insuretalk_logo.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-12 right-12 w-80 h-80 object-contain opacity-[0.06] dark:opacity-[0.07]"
      />

      {/* Split Hero + Card */}
      <main className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <section className="lg:col-span-6 flex flex-col items-start gap-5 text-left">
          <InsureTalkWordmark size="lg" />
          <h1
            style={{ fontFamily: "var(--font-poppins), sans-serif" }}
            className="text-[36px] sm:text-[46px] lg:text-[52px] font-extrabold leading-[1.1] tracking-tight text-[#0F1B2D] dark:text-[#E6EDF7] text-balance"
          >
            Protected conversations.
            <span className="block bg-gradient-to-r from-[#1E3F73] via-[#19C3DC] to-[#10B981] dark:from-[#4FD1E6] dark:via-[#19C3DC] dark:to-[#34D399] bg-clip-text text-transparent">
              Clear coverage.
            </span>
          </h1>
          <p className="text-base sm:text-lg text-[#0F1B2D]/80 dark:text-[#E6EDF7]/85 max-w-md leading-relaxed">
            Sign in to connect directly with your insurance advisor, review
            policy documents, and track premium payments in one place.
          </p>
        </section>

        <section className="lg:col-span-6 flex flex-col items-center lg:items-end">
          <LoginForm />
        </section>
      </main>
    </div>
  );
};

export default Page;
