"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/context/I18nProvider";

export function PwaRegister() {
  const [isOffline, setIsOffline] = useState(false);
  const { t } = useI18n();

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // ignore SW registration failure in unsupported contexts
      });
    }

    const updateOnline = () => setIsOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div className="bg-amber-500 text-black text-xs text-center py-1 px-2 font-medium">
      {t.chats.offlineBanner}
    </div>
  );
}
