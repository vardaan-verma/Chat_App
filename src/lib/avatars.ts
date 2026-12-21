import { getChatApiUrl } from "@/config";

export const ADMIN_AVATAR_ID = "avatar-20";

export const CLIENT_AVATAR_IDS = Array.from(
  { length: 19 },
  (_, idx) => `avatar-${String(idx + 1).padStart(2, "0")}`,
);

export const ALL_AVATAR_IDS = [...CLIENT_AVATAR_IDS, ADMIN_AVATAR_ID];

const AVATAR_ID_SET = new Set(ALL_AVATAR_IDS);

export function isValidAvatarId(avatarId?: string | null): avatarId is string {
  return Boolean(avatarId && AVATAR_ID_SET.has(avatarId));
}

export function avatarPathFromId(avatarId?: string | null): string {
  if (isValidAvatarId(avatarId)) {
    return `/avatars/${avatarId}.svg`;
  }
  return "";
}

/**
 * Resolves a custom backend-proxied avatar path (e.g. /api/v1/users/:id/avatar?v=2)
 * into a full backend URL, falling back to the illustrated SVG avatar path.
 */
export function resolveBackendAvatarUrl(
  customAvatarUrl?: string | null,
  avatarId?: string | null,
): string {
  if (customAvatarUrl) {
    if (customAvatarUrl.startsWith("/api/v1/")) {
      return `${getChatApiUrl()}${customAvatarUrl}`;
    }
    if (
      customAvatarUrl.startsWith("http://") ||
      customAvatarUrl.startsWith("https://")
    ) {
      return customAvatarUrl;
    }
  }
  return avatarPathFromId(avatarId);
}

export function resolveAvatarSrc(options: {
  avatarId?: string | null;
  src?: string | null;
  role?: string | null;
}): string | null {
  const { avatarId, src, role } = options;

  if (src) {
    if (src.startsWith("/api/v1/")) {
      return `${getChatApiUrl()}${src}`;
    }
    if (
      src.startsWith("/avatars/") ||
      src.startsWith("http://") ||
      src.startsWith("https://") ||
      src.startsWith("data:image/")
    ) {
      return src;
    }
  }

  if (isValidAvatarId(avatarId)) {
    return `/avatars/${avatarId}.svg`;
  }

  if (role === "ADMIN") {
    return `/avatars/${ADMIN_AVATAR_ID}.svg`;
  }

  return null;
}
