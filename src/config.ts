const DEFAULT_BACKEND_PORT = "8000";

export const ANDROID_APK_DOWNLOAD_URL =
  "https://drive.google.com/uc?export=download&id=1NX_qqYRex6fIIto8JwJtH8Y7n5VqvsJ2";

function isLocalhostHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function isPrivateLanHost(hostname: string): boolean {
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname);
}

/**
 * Resolves the direct backend origin (used for Socket.IO connections).
 */
export function getSocketApiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_CHAT_API_URL?.trim();

  if (typeof window !== "undefined") {
    const currentHost = window.location.hostname;
    if (!configured) {
      return `${window.location.protocol}//${currentHost}:${DEFAULT_BACKEND_PORT}`;
    }

    try {
      const parsed = new URL(configured);
      if (isLocalhostHost(parsed.hostname) && !isLocalhostHost(currentHost)) {
        const port = parsed.port || DEFAULT_BACKEND_PORT;
        return `${window.location.protocol}//${currentHost}:${port}`;
      }
    } catch {
      // Fall through to configured string
    }
  }

  return configured || `http://localhost:${DEFAULT_BACKEND_PORT}`;
}

/**
 * Resolves the HTTP API base URL. On deployed HTTPS origins, returns "" so
 * browser requests use same-origin `/api/v1/*` (proxied via Next.js rewrites),
 * keeping session cookies first-party for iOS Safari / Chrome shortcuts.
 */
export function getChatApiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_CHAT_API_URL?.trim();

  if (typeof window !== "undefined") {
    const currentHost = window.location.hostname;
    if (
      configured &&
      !isLocalhostHost(currentHost) &&
      !isPrivateLanHost(currentHost)
    ) {
      return "";
    }
  }

  return getSocketApiUrl();
}

export const config = {
  baseUrl: process.env.NEXT_PUBLIC_APP_BASE_URL || "http://localhost:3000",
  get chatApiUrl(): string {
    return getChatApiUrl();
  },
  resendApiKey: process.env.RESEND_API_KEY,
  resendFromEmail: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
  emailTokenExpirationTime:
    Number(process.env.EMAIL_TOKEN_EXPIRATION_TIME) || 1,
  appName: process.env.NEXT_PUBLIC_APP_NAME || "InsureTalk",
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL,
};
