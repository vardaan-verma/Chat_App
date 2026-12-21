"use client";
import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks";
import { useI18n } from "@/context/I18nProvider";

export function OnlineCheckWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const isOnline = useOnlineStatus();
  const { t } = useI18n();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  return (
    <div className="flex flex-col h-full w-full">
      {isMounted && !isOnline && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 bg-amber-500/15 text-amber-800 dark:text-amber-300 border-b border-amber-500/30 px-3 py-1.5 text-xs"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>{t.chats.offlineBanner}</span>
        </div>
      )}
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  );
}
