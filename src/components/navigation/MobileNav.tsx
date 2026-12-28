"use client";

import { BriefcaseBusiness, ClipboardCheck, Download, Languages, LogOut, Settings, Shield } from "lucide-react";
import { ANDROID_APK_DOWNLOAD_URL } from "@/config";
import { SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { InsureTalkWordmark } from "@/components/InsureTalkWordmark";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { menuItems } from "@/lib/navigation/menuItem";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { clearAuth } from "@/lib/redux/slices/user-slice";
import { TERMINATE_SOCKET } from "@/lib/redux/chatSocketActions";
import { logoutSession } from "@/services/auth/auth-operations";
import { useI18n } from "@/context/I18nProvider";

interface MobileNavProps {
  pathname: string;
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

function MobileNav({ pathname, setIsOpen }: MobileNavProps) {
  const user = useAppSelector((state) => state.user.user);
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { lang, setLang, t } = useI18n();

  const labelMap: Record<string, string> = {
    "/chats": t.nav.chats,
    "/payments": t.nav.payments,
    "/profile": t.nav.profile,
    "/settings": t.nav.settings,
  };

  const handleLogout = async () => {
    try {
      await logoutSession();
    } catch {
      // Ignore network error on logout
    } finally {
      dispatch({ type: TERMINATE_SOCKET });
      dispatch(clearAuth());
      setIsOpen(false);
      router.replace("/login");
    }
  };

  return (
    <SheetContent side="left" className="h-full w-64 p-4">
      <SheetHeader>
        <div className="flex items-center justify-between mb-4">
          <Link
            href="/chats"
            className="flex items-center space-x-2"
            onClick={() => setIsOpen(false)}
          >
            <SheetTitle className="sr-only">InsureTalk</SheetTitle>
            <InsureTalkWordmark size="sm" />
          </Link>
        </div>
      </SheetHeader>
      <nav className="flex flex-col pt-4">
        <div className="flex flex-col space-y-3">
          {menuItems
            .filter((item) => {
              if (user?.role === "SUPER_ADMIN") {
                return item.href === "/profile" || item.href === "/settings";
              }
              return user?.role === "EMPLOYEE" ? item.href !== "/payments" : true;
            })
            .map((item) => (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent",
                  pathname === item.href
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground",
                )}
              >
                <item.icon className="mr-2 h-4 w-4" />
                <span>{labelMap[item.href] || item.name}</span>
              </Link>
            ))}
          {user?.role === "SUPER_ADMIN" && (
            <Link
              href="/super-admin"
              onClick={() => setIsOpen(false)}
              className={cn(
                "flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent",
                pathname === "/super-admin"
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground",
              )}
            >
              <Shield className="mr-2 h-4 w-4" />
              <span>Super Admin</span>
            </Link>
          )}
          {user?.role === "EMPLOYEE" && (
            <Link
              href="/work"
              onClick={() => setIsOpen(false)}
              className={cn(
                "flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent",
                pathname === "/work"
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground",
              )}
            >
              <BriefcaseBusiness className="mr-2 h-4 w-4" />
              <span>Work Portal</span>
            </Link>
          )}
          {user?.role === "CLIENT" && (
            <Link
              href="/my-works"
              onClick={() => setIsOpen(false)}
              className={cn(
                "flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent",
                pathname === "/my-works"
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground",
              )}
            >
              <BriefcaseBusiness className="mr-2 h-4 w-4" />
              <span>My Works</span>
            </Link>
          )}
          {user?.role === "ADMIN" && (
            <>
              <Link
                href="/admin?tab=today-work"
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent",
                  pathname === "/admin"
                    ? "text-muted-foreground"
                    : "text-muted-foreground",
                )}
              >
                <ClipboardCheck className="mr-2 h-4 w-4" />
                <span>Today&apos;s Work</span>
              </Link>
              <Link
                href="/admin"
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent",
                  pathname === "/admin"
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground",
                )}
              >
                <Shield className="mr-2 h-4 w-4" />
                <span>{t.nav.admin}</span>
              </Link>
            </>
          )}
          <a
            href={ANDROID_APK_DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setIsOpen(false)}
            className="flex items-center rounded-md px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-accent"
          >
            <Download className="mr-2 h-4 w-4" />
            <span>Download Android App (APK)</span>
          </a>
          <Button
            variant="outline"
            size="sm"
            className="justify-start"
            onClick={() => setLang(lang === "en" ? "hi" : "en")}
          >
            <Languages className="mr-2 h-4 w-4" />
            {lang === "en" ? "हिन्दी (Hindi)" : "English"}
          </Button>
        </div>
        <div className="flex items-center justify-between border-t pt-4 mt-4">
          <div className="flex items-center">
            <Link href="/settings" onClick={() => setIsOpen(false)}>
              <Button
                variant="ghost"
                size="icon"
                className="mr-2"
                aria-label={t.nav.settings}
              >
                <Settings className="h-4 w-4" />
              </Button>
            </Link>
            <UserAvatar
              avatarId={user?.avatarId}
              src={user?.avatarUrl}
              role={user?.role}
              name={user?.name || user?.username || "Account"}
              size="sm"
            />
            <span className="ml-2 text-sm font-medium truncate max-w-[90px]">
              {user?.name || user?.username || "Account"}
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            aria-label={t.nav.logout}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </nav>
    </SheetContent>
  );
}

export { MobileNav };
