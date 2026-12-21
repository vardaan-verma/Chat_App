"use client";

import { menuItems } from "@/lib/navigation/menuItem";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { NavigationMenuList } from "@/components/ui/navigation-menu";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Languages, LogOut, Shield } from "lucide-react";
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
      router.replace("/login");
    }
  };

  return (
    <NavigationMenuList className="w-screen justify-evenly items-center" role="navigation">
      <div className="font-bold text-base tracking-tight px-2">{t.appName}</div>
      {menuItems.map((item, index) => (
        <motion.div
          key={item.href}
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.1 + index * 0.1 }}
          className="py-4"
        >
          <Link
            href={item.href}
            className={cn(
              "flex items-center text-sm font-medium transition-colors hover:text-primary",
              pathname === item.href
                ? "text-foreground"
                : "text-muted-foreground",
            )}
          >
            <item.icon className="mr-2 h-4 w-4" />
            {labelMap[item.href] || item.name}
          </Link>
        </motion.div>
      ))}
      {user?.role === "ADMIN" && (
        <div className="py-4">
          <Link
            href="/admin"
            className={cn(
              "flex items-center text-sm font-medium transition-colors hover:text-primary",
              pathname === "/admin"
                ? "text-foreground"
                : "text-muted-foreground",
            )}
          >
            <Shield className="mr-2 h-4 w-4" />
            {t.nav.admin}
          </Link>
        </div>
      )}
      <div className="flex items-center gap-2 py-2">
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
          variant="outline"
          size="sm"
          onClick={() => setLang(lang === "en" ? "hi" : "en")}
          aria-label="Switch language"
        >
          <Languages className="mr-1 h-4 w-4" />
          {lang === "en" ? "हिन्दी" : "EN"}
        </Button>
        <Button variant="ghost" size="sm" onClick={handleLogout}>
          <LogOut className="mr-2 h-4 w-4" />
          {t.nav.logout}
        </Button>
      </div>
    </NavigationMenuList>
  );
}

export { DesktopNav };
