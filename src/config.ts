const DEFAULT_BACKEND_PORT = "8000";

function isLocalhostHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

/**
 * Resolves the backend base URL dynamically for both localhost and LAN testing
 * without hardcoding any developer IP address.
 */
export function getChatApiUrl(): string {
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
