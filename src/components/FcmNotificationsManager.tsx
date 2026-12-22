"use client";

import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { toast } from "sonner";
import {
  isFcmWebConfigured,
  registerWebFcmToken,
  subscribeForegroundFcm,
} from "@/lib/fcm";

const DISMISSED_KEY = "insuretalk_fcm_prompt_dismissed";

export function FcmNotificationsManager() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [enabling, setEnabling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isFcmWebConfigured()) return;
    if (!("Notification" in window)) return;

    let unsubscribe = () => {};

    if (Notification.permission === "granted") {
      registerWebFcmToken().catch(() => {});
      subscribeForegroundFcm(({ title, body }) => {
        if (document.hidden) {
          try {
            new Notification(title, {
              body,
              icon: "/icons/icon-192.png",
            });
          } catch {
            // fallback to toast
          }
        } else {
          toast.info(title, { description: body });
        }
      }).then((unsub) => {
        unsubscribe = unsub;
      });
    } else if (
      Notification.permission === "default" &&
      sessionStorage.getItem(DISMISSED_KEY) !== "1"
    ) {
      setShowPrompt(true);
    }

    return () => {
      unsubscribe();
    };
  }, []);

  const handleEnable = async () => {
    if (!("Notification" in window)) return;
    setEnabling(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        await registerWebFcmToken();
        toast.success("Browser notifications enabled for InsureTalk.");
        setShowPrompt(false);
      } else {
        setShowPrompt(false);
      }
    } catch {
      toast.error("Could not enable browser notifications.");
    } finally {
      setEnabling(false);
    }
  };

  if (!showPrompt) return null;

  return (
    <div className="bg-primary/10 border-b border-border px-4 py-2 flex items-center justify-between gap-3 text-sm">
      <div className="flex items-center gap-2 min-w-0">
        <Bell className="h-4 w-4 text-primary shrink-0" />
        <span className="truncate">
          Enable browser notifications to get instant InsureTalk message alerts.
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleEnable}
          disabled={enabling}
          className="px-3 py-1 rounded-full bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-50"
        >
          {enabling ? "Enabling..." : "Enable"}
        </button>
        <button
          type="button"
          aria-label="Dismiss notification prompt"
          onClick={() => {
            sessionStorage.setItem(DISMISSED_KEY, "1");
            setShowPrompt(false);
          }}
          className="p-1 rounded-full hover:bg-muted"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
