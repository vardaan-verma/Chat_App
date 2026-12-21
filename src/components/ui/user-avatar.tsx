"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { avatarPathFromId, ADMIN_AVATAR_ID, resolveAvatarSrc } from "@/lib/avatars";

export type UserAvatarSize =
  | "sm"
  | "message"
  | "member"
  | "admin"
  | "conversation"
  | "xl"
  | "profile";

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  sm: "h-8 w-8",
  message: "h-[38px] w-[38px]",
  member: "h-[42px] w-[42px]",
  admin: "h-[42px] w-[42px]",
  conversation: "h-[46px] w-[46px]",
  xl: "h-16 w-16",
  profile: "h-28 w-28",
};

interface UserAvatarProps {
  avatarId?: string | null;
  src?: string | null;
  role?: string | null;
  name?: string | null;
  size?: UserAvatarSize;
  group?: boolean;
  className?: string;
}

function IllustratedPersonFallback() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 200"
      className="h-full w-full block"
      aria-hidden="true"
    >
      <circle cx="100" cy="100" r="100" fill="#DCEBFF" />
      <path
        d="M42,200 C46,158 68,143 100,143 C132,143 154,158 158,200 Z"
        fill="#4A7BB7"
      />
      <rect x="88" y="122" width="24" height="24" rx="10" fill="#E3A57E" />
      <path
        d="M62,84 C62,56 79,44 100,44 C121,44 138,56 138,84 C138,113 122,131 100,131 C78,131 62,113 62,84 Z"
        fill="#F6BE98"
      />
      <circle cx="59" cy="94" r="8" fill="#F6BE98" />
      <circle cx="141" cy="94" r="8" fill="#F6BE98" />
      <path
        d="M60,84 C58,56 72,39 101,39 C129,39 142,57 140,84 C136,69 127,59 114,57 C102,62 90,61 80,57 C69,61 63,71 60,84 Z"
        fill="#2E2422"
      />
      <circle cx="82" cy="87" r="4.4" fill="#241917" />
      <circle cx="118" cy="87" r="4.4" fill="#241917" />
      <path
        d="M89,110 Q100,118 111,110"
        stroke="#9B4D3E"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

function IllustratedGroupFallback() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 200"
      className="h-full w-full block"
      aria-hidden="true"
    >
      <circle cx="100" cy="100" r="100" fill="#D5F1E5" />
      {/* Back-left person */}
      <circle cx="62" cy="82" r="22" fill="#F6BE98" />
      <path
        d="M40,81 C40,61 52,55 62,55 C74,55 84,62 84,81 C78,70 69,67 60,67 C51,67 45,71 40,81 Z"
        fill="#3A2823"
      />
      <path
        d="M24,174 C27,138 43,124 62,124 C79,124 94,136 98,174 Z"
        fill="#4D8566"
      />
      {/* Back-right person */}
      <circle cx="138" cy="82" r="22" fill="#FAD0B2" />
      <path
        d="M116,81 C116,61 126,55 138,55 C149,55 160,62 160,81 C154,70 146,67 137,67 C128,67 122,71 116,81 Z"
        fill="#4A2F26"
      />
      <path
        d="M102,174 C106,136 121,124 138,124 C157,124 173,138 176,174 Z"
        fill="#5EB085"
      />
      {/* Center person */}
      <path
        d="M52,190 C56,144 74,130 100,130 C126,130 144,144 148,190 Z"
        fill="#2268B5"
      />
      <circle cx="100" cy="92" r="26" fill="#F8C7A5" />
      <path
        d="M74,90 C74,66 86,58 100,58 C114,58 126,66 126,90 C120,76 111,72 100,72 C89,72 80,76 74,90 Z"
        fill="#2D2322"
      />
      <circle cx="91" cy="94" r="3" fill="#241917" />
      <circle cx="109" cy="94" r="3" fill="#241917" />
      <path
        d="M92,107 Q100,114 108,107"
        stroke="#9B4D3E"
        strokeWidth="2.8"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function UserAvatar({
  avatarId,
  src,
  role,
  name,
  size = "member",
  group = false,
  className,
}: UserAvatarProps) {
  const primarySrc = resolveAvatarSrc({ avatarId, src, role });
  const illustratedFallback =
    avatarPathFromId(avatarId) ||
    (role === "ADMIN" ? `/avatars/${ADMIN_AVATAR_ID}.svg` : "");

  const [useFallbackSvg, setUseFallbackSvg] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setUseFallbackSvg(false);
    setHasError(false);
  }, [primarySrc, illustratedFallback]);

  const effectiveSrc =
    useFallbackSvg && illustratedFallback && illustratedFallback !== primarySrc
      ? illustratedFallback
      : primarySrc;

  const altText = name?.trim() || (group ? "Group chat" : "User avatar");

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted select-none",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {effectiveSrc && !hasError ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={effectiveSrc}
          alt={altText}
          loading="eager"
          decoding="async"
          onError={() => {
            if (
              !useFallbackSvg &&
              illustratedFallback &&
              illustratedFallback !== primarySrc
            ) {
              setUseFallbackSvg(true);
            } else {
              setHasError(true);
            }
          }}
          className="h-full w-full object-cover object-center"
        />
      ) : group ? (
        <IllustratedGroupFallback />
      ) : (
        <IllustratedPersonFallback />
      )}
    </div>
  );
}
