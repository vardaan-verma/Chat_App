"use client";

import { useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { menuItems } from "@/lib/navigation/menuItem";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { InsureTalkWordmark } from "@/components/InsureTalkWordmark";
import { BriefcaseBusiness, ClipboardCheck, Download, Languages, LogOut, Shield } from "lucide-react";
import { ANDROID_APK_DOWNLOAD_URL } from "@/config";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { clearAuth } from "@/lib/redux/slices/user-slice";
import { TERMINATE_SOCKET } from "@/lib/redux/chatSocketActions";
import { logoutSession } from "@/services/auth/auth-operations";
import { useI18n } from "@/context/I18nProvider";

function DesktopNav({ pathname }: { pathname: string }) {
  const user = useAppSelector((state) => state.user.user);
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { lang, setLang, t } = useI18n();

  const navRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);

  const labelMap: Record<string, string> = {
    "/chats": t.nav.chats,
    "/payments": t.nav.payments,
    "/profile": t.nav.profile,
    "/settings": t.nav.settings,
  };

  const baseItems = menuItems.filter((item) => {
    if (user?.role === "SUPER_ADMIN") {
      return item.href === "/profile" || item.href === "/settings";
    }
    return user?.role === "EMPLOYEE" ? item.href !== "/payments" : true;
  });

  const navLinks = [
    ...baseItems.map((item) => ({
      href: item.href,
      label: labelMap[item.href] || item.name,
      icon: item.icon,
    })),
    ...(user?.role === "SUPER_ADMIN"
      ? [{ href: "/super-admin", label: "Super Admin", icon: Shield }]
      : []),
    ...(user?.role === "EMPLOYEE"
      ? [{ href: "/work", label: "Work Portal", icon: BriefcaseBusiness }]
      : []),
    ...(user?.role === "CLIENT"
      ? [{ href: "/my-works", label: "My Works", icon: BriefcaseBusiness }]
      : []),
    ...(user?.role === "ADMIN"
      ? [
          {
            href: "/admin?tab=today-work",
            label: "Today's Work",
            icon: ClipboardCheck,
          },
          { href: "/admin", label: t.nav.admin, icon: Shield },
        ]
      : []),
  ];

  const syncIndicator = useCallback(() => {
    const navEl = navRef.current;
    const indEl = indicatorRef.current;
    if (!navEl || !indEl) return;
    const activeEl = navEl.querySelector<HTMLElement>('[data-active="true"]');
    if (!activeEl) {
      indEl.style.opacity = "0";
      return;
    }
    const nr = navEl.getBoundingClientRect();
    const br = activeEl.getBoundingClientRect();
    indEl.style.opacity = "1";
    indEl.style.width = `${br.width}px`;
    indEl.style.transform = `translateX(${br.left - nr.left - 6}px)`;
  }, []);

  useEffect(() => {
    syncIndicator();
    window.addEventListener("resize", syncIndicator);
    return () => window.removeEventListener("resize", syncIndicator);
  }, [pathname, user?.role, lang, syncIndicator]);

  const handleLogout = async () => {
    try {
      await logoutSession();
    } catch {
      // Ignore network error on logout
    } finally {
      dispatch({ type: TERMINATE_SOCKET });
      dispatch(clearAuth());
      router.replace("/login");
    }
  };

  return (
    <>
      <Link href="/chats" className="shrink-0">
        <InsureTalkWordmark size="sm" />
      </Link>

      {/* Liquid Glass Pill Navigation */}
      <nav ref={navRef} className="liquid-nav" aria-label="Primary navigation">
        <div ref={indicatorRef} className="liquid-indicator" aria-hidden="true" />
        {navLinks.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              data-active={isActive ? "true" : "false"}
              className={cn(
                "liquid-nav-btn",
                isActive
                  ? "text-primary font-semibold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-2 shrink-0">
        {user && (
          <Link href="/profile" title={user.name || user.username}>
            <UserAvatar
              avatarId={user.avatarId}
              src={user.avatarUrl}
              role={user.role}
              name={user.name || user.username}
              size="sm"
            />
          </Link>
        )}
        <Button
          asChild
          variant="outline"
          size="sm"
          className="rounded-full"
        >
          <a
            href={ANDROID_APK_DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Download Android App (APK)"
          >
            <Download className="mr-1 h-4 w-4" />
            Get App
          </a>
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="rounded-full"
          onClick={() => setLang(lang === "en" ? "hi" : "en")}
          aria-label="Switch language"
        >
          <Languages className="mr-1 h-4 w-4" />
          {lang === "en" ? "हिन्दी" : "EN"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="rounded-full text-destructive hover:text-destructive"
          onClick={handleLogout}
        >
          <LogOut className="mr-1.5 h-4 w-4" />
          {t.nav.logout}
        </Button>
      </div>
    </>
  );
}

export { DesktopNav };
