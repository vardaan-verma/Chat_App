/* eslint-disable no-undef */
importScripts(
  "https://www.gstatic.com/firebasejs/11.6.1/firebase-app-compat.js",
);
importScripts(
  "https://www.gstatic.com/firebasejs/11.6.1/firebase-messaging-compat.js",
);

(function initFirebaseMessagingSw() {
  const params = new URL(self.location.href).searchParams;
  const apiKey = params.get("apiKey");
  const authDomain = params.get("authDomain");
  const projectId = params.get("projectId");
  const storageBucket = params.get("storageBucket");
  const messagingSenderId = params.get("messagingSenderId");
  const appId = params.get("appId");

  if (!apiKey || !projectId || !messagingSenderId || !appId) {
    return;
  }

  firebase.initializeApp({
    apiKey,
    authDomain: authDomain || undefined,
    projectId,
    storageBucket: storageBucket || undefined,
    messagingSenderId,
    appId,
  });

  const messaging = firebase.messaging();
  messaging.onBackgroundMessage((payload) => {
    const title = payload?.notification?.title || "InsureTalk";
    const body = payload?.notification?.body || "You have a new notification.";
    const icon = payload?.notification?.icon || "/icons/icon-192.png";
    const targetUrl = payload?.data?.type === "payment" ? "/payments" : "/chats";

    self.registration.showNotification(title, {
      body,
      icon,
      badge: "/icons/icon-192.png",
      data: { url: targetUrl, ...(payload?.data || {}) },
    });
  });

  self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const targetUrl = event.notification?.data?.url || "/chats";
    event.waitUntil(
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((clientList) => {
          for (const client of clientList) {
            if ("focus" in client) {
              client.focus();
              if ("navigate" in client) {
                return client.navigate(targetUrl);
              }
              return client;
            }
          }
          if (self.clients.openWindow) {
            return self.clients.openWindow(targetUrl);
          }
          return undefined;
        }),
    );
  });
})();
