"use client";

import { cn } from "@/lib/utils";

interface InsureTalkWordmarkProps {
  size?: "sm" | "lg";
  showLogo?: boolean;
  className?: string;
}

export function InsureTalkWordmark({
  size = "sm",
  showLogo = true,
  className,
}: InsureTalkWordmarkProps) {
  const isLg = size === "lg";

  return (
    <span className={cn("inline-flex items-center gap-2 select-none", className)}>
      {showLogo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/images/insuretalk_logo.png"
          alt="InsureTalk"
          className={cn("object-contain shrink-0", isLg ? "h-12 w-12" : "h-8 w-8")}
        />
      )}
      <span
        style={{ fontFamily: "var(--font-poppins), sans-serif" }}
        className={cn(
          "font-extrabold tracking-tight leading-none",
          isLg ? "text-[30px]" : "text-[21px]",
        )}
      >
        <span className="text-[#1E3F73] dark:text-[#E6EDF7]">Insure</span>
        <span className="bg-gradient-to-r from-[#19C3DC] to-[#10B981] bg-clip-text text-transparent">
          Talk
        </span>
      </span>
    </span>
  );
}
