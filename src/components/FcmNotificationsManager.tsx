"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellRing, PhoneOff, X } from "lucide-react";
import { toast } from "sonner";
import {
  isFcmWebConfigured,
  registerWebFcmToken,
  subscribeForegroundFcm,
} from "@/lib/fcm";
import { Button } from "@/components/ui";

const DISMISSED_KEY = "insuretalk_fcm_prompt_dismissed";

export function FcmNotificationsManager() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [enabling, setEnabling] = useState(false);
  const [ringAlert, setRingAlert] = useState<{
    title: string;
    body: string;
  } | null>(null);

  const ringIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const stopRingSound = useCallback(() => {
    if (ringIntervalRef.current) {
      clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  const startRingSound = useCallback(() => {
    stopRingSound();
    const playBurst = () => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = audioCtxRef.current ?? new AudioCtx();
        audioCtxRef.current = ctx;
        const now = ctx.currentTime;
        // Dual-tone caller ring pattern
        [0, 0.28].forEach((offset) => {
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const gain = ctx.createGain();
          osc1.frequency.value = 440;
          osc2.frequency.value = 480;
          gain.gain.setValueAtTime(0.001, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
          osc1.connect(gain);
          osc2.connect(gain);
          gain.connect(ctx.destination);
          osc1.start(now + offset);
          osc2.start(now + offset);
          osc1.stop(now + offset + 0.25);
          osc2.stop(now + offset + 0.25);
        });
      } catch {
        // Autoplay may be blocked until user interaction
      }
    };
    playBurst();
    ringIntervalRef.current = setInterval(playBurst, 1500);
  }, [stopRingSound]);

  const triggerRingModal = useCallback(
    (title: string, body: string) => {
      setRingAlert({ title, body });
      startRingSound();
    },
    [startRingSound],
  );

  useEffect(() => {
    const onSocketRing = (e: Event) => {
      const detail = (e as CustomEvent<{ title?: string; body?: string }>)
        .detail;
      triggerRingModal(
        detail?.title || "InsureTalk Ring",
        detail?.body || "Administrator is ringing you.",
      );
    };
    const onStopRing = () => {
      stopRingSound();
      setRingAlert(null);
    };
    window.addEventListener("insuretalk:ring", onSocketRing);
    window.addEventListener("insuretalk:stop-ring", onStopRing);
    return () => {
      window.removeEventListener("insuretalk:ring", onSocketRing);
      window.removeEventListener("insuretalk:stop-ring", onStopRing);
      stopRingSound();
    };
  }, [triggerRingModal, stopRingSound]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isFcmWebConfigured()) return;
    if (!("Notification" in window)) return;

    let unsubscribe = () => {};

    if (Notification.permission === "granted") {
      registerWebFcmToken().catch(() => {});
      subscribeForegroundFcm(({ title, body, chatId }) => {
        if (title.toLowerCase().includes("ring")) {
          triggerRingModal(title, body);
          return;
        }
        if (document.hidden) {
          try {
            new Notification(title, {
              body,
              icon: "/icons/icon-192.png",
              tag: chatId || "insuretalk-msg",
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
  }, [triggerRingModal]);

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

  return (
    <>
      {showPrompt && (
        <div className="relative z-40 bg-primary/10 border-b border-border px-4 py-2 flex items-center justify-between gap-3 text-sm">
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
      )}

      {ringAlert && (
        <div
          className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-3xl bg-card border border-border p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto h-16 w-16 rounded-full bg-amber-500/20 text-amber-500 flex items-center justify-center animate-bounce">
              <BellRing className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-xl font-bold">{ringAlert.title}</h3>
              <p className="text-sm text-muted-foreground mt-1">
                {ringAlert.body}
              </p>
            </div>
            <Button
              type="button"
              variant="destructive"
              className="w-full h-12 rounded-full font-semibold"
              onClick={() => {
                stopRingSound();
                setRingAlert(null);
              }}
            >
              <PhoneOff className="h-4 w-4 mr-2" />
              Stop Ring
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
