"use client";

import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import {
  getMessaging,
  getToken,
  isSupported,
  onMessage,
  type Messaging,
} from "firebase/messaging";
import { api } from "@/services/api-client";

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || "",
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() || "",
};

const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY?.trim() || "";
const REGISTERED_TOKEN_KEY = "insuretalk_fcm_web_token";

export function isFcmWebConfigured(): boolean {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
      FIREBASE_CONFIG.projectId &&
      FIREBASE_CONFIG.messagingSenderId &&
      FIREBASE_CONFIG.appId &&
      VAPID_KEY,
  );
}

function getOrInitApp(): FirebaseApp {
  if (getApps().length > 0) return getApp();
  return initializeApp(FIREBASE_CONFIG);
}

async function getMessagingInstance(): Promise<Messaging | null> {
  if (typeof window === "undefined" || !isFcmWebConfigured()) return null;
  const supported = await isSupported().catch(() => false);
  if (!supported) return null;
  return getMessaging(getOrInitApp());
}

export async function registerWebFcmToken(): Promise<string | null> {
  if (typeof window === "undefined" || !("Notification" in window)) return null;
  if (Notification.permission !== "granted") return null;

  const messaging = await getMessagingInstance();
  if (!messaging || !("serviceWorker" in navigator)) return null;

  const params = new URLSearchParams({
    apiKey: FIREBASE_CONFIG.apiKey,
    authDomain: FIREBASE_CONFIG.authDomain,
    projectId: FIREBASE_CONFIG.projectId,
    storageBucket: FIREBASE_CONFIG.storageBucket,
    messagingSenderId: FIREBASE_CONFIG.messagingSenderId,
    appId: FIREBASE_CONFIG.appId,
  });

  const registration = await navigator.serviceWorker.register(
    `/firebase-messaging-sw.js?${params.toString()}`,
  );

  const token = await getToken(messaging, {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration,
  });

  if (!token) return null;

  const prev = localStorage.getItem(REGISTERED_TOKEN_KEY);
  if (prev !== token) {
    await api.post("/notifications/token", {
      token,
      platform: "WEB",
    });
    localStorage.setItem(REGISTERED_TOKEN_KEY, token);
  }

  return token;
}

export async function unregisterWebFcmToken(): Promise<void> {
  if (typeof window === "undefined") return;
  const token = localStorage.getItem(REGISTERED_TOKEN_KEY);
  if (!token) return;
  try {
    await api.delete("/notifications/token", {
      params: { token },
    });
  } catch {
    // ignore errors during logout
  } finally {
    localStorage.removeItem(REGISTERED_TOKEN_KEY);
  }
}

export async function subscribeForegroundFcm(
  onNotify: (payload: { title: string; body: string; chatId?: string }) => void,
): Promise<() => void> {
  const messaging = await getMessagingInstance();
  if (!messaging) return () => {};
  return onMessage(messaging, (payload) => {
    const title = payload.notification?.title || "InsureTalk";
    const body = payload.notification?.body || "New notification";
    const chatId = payload.data?.chatId;
    onNotify({ title, body, chatId });
  });
}
