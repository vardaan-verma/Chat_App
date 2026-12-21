import {
  DEFAULT_LOGIN_REDIRECT,
  authRoutes,
  blockedAuthRoutes,
  publicRoutes,
} from "@/routes";
import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE_NAME = "weechat_session";

function isCrossOriginBackend(frontendHostname: string): boolean {
  const apiUrl = process.env.NEXT_PUBLIC_CHAT_API_URL?.trim();
  if (!apiUrl) return false;
  try {
    const apiHost = new URL(apiUrl).hostname;
    const isLocal = (h: string) =>
      h === "localhost" || h === "127.0.0.1" || h === "::1";
    if (isLocal(frontendHostname) && isLocal(apiHost)) {
      return false;
    }
    return apiHost !== frontendHostname;
  } catch {
    return false;
  }
}

export function middleware(req: NextRequest) {
  const { nextUrl } = req;
  const hasSessionCookie = req.cookies.has(SESSION_COOKIE_NAME);
  const crossOrigin = isCrossOriginBackend(nextUrl.hostname);

  if (
    blockedAuthRoutes.some((route) => nextUrl.pathname.startsWith(route)) ||
    nextUrl.pathname.startsWith("/auth/verify-email/")
  ) {
    return NextResponse.redirect(new URL("/login", nextUrl));
  }

  if (publicRoutes.includes(nextUrl.pathname)) {
    return NextResponse.next();
  }

  if (authRoutes.some((route) => nextUrl.pathname.startsWith(route))) {
    if (!crossOrigin && hasSessionCookie) {
      return NextResponse.redirect(new URL(DEFAULT_LOGIN_REDIRECT, nextUrl));
    }
    return NextResponse.next();
  }

  // When frontend (e.g. *.vercel.app) and backend (e.g. *.onrender.com) are on
  // separate public-suffix domains, weechat_session lives on the backend host.
  // AuthProvider verifies the session via GET /api/v1/auth/me with credentials.
  if (!crossOrigin && !hasSessionCookie) {
    return NextResponse.redirect(new URL("/login", nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
