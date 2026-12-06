// Register before Firebase to avoid duplicate notification navigation.
self.addEventListener("notificationclick", event => {
  event.stopImmediatePropagation();
  event.notification.close();
  const stored = event.notification.data || {};
  const candidate = stored.url || stored.FCM_MSG?.data?.url || stored.FCM_MSG?.fcmOptions?.link || "/home";
  let target = new URL("/home", self.location.origin);
  try { const parsed = new URL(candidate, self.location.origin); if (parsed.origin === self.location.origin) target = parsed; } catch {}
  event.waitUntil((async () => {
    await self.registration.clearAppBadge?.().catch(() => {});
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find(client => new URL(client.url).origin === self.location.origin);
    if (existing) { await existing.navigate(target.href); return existing.focus(); }
    return clients.openWindow(target.href);
  })());
});
importScripts("https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.7.0/firebase-messaging-compat.js");
firebase.initializeApp({
  apiKey: "AIzaSyBBSM0axgA9iVrTpqpF31dmBSARajf6Xic",
  projectId: "wagchat-e17ae",
  messagingSenderId: "321656715514",
  appId: "1:321656715514:web:4eda4a7375b846a939b143",
});
firebase.messaging().onBackgroundMessage(payload => {
  const work = [self.registration.setAppBadge?.().catch(() => {})];
  // Firebase displays notification payloads; display data-only messages ourselves.
  if (!payload.notification) {
    const data = payload.data || {};
    work.push(self.registration.showNotification(data.title || "WAGIE", {
      body: data.body || "새 메시지가 도착했어", icon: "/wag.png", badge: "/wag.png",
      tag: payload.messageId || data.tag || undefined, data: { url: data.url || "/home" },
    }));
  }
  return Promise.all(work);
});
