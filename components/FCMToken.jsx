"use client";
import { useEffect, useState } from "react";
import { onMessage } from "firebase/messaging";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { auth, db, getFirebaseMessaging } from "@/app/firebase";
import { saveFCMToken } from "@/app/hooks/usePushSubscription";
import { isNativeApp, notificationPath } from "@/lib/native-push";

export default function FCMToken() {
  const [notice, setNotice] = useState(null);
  const router = useRouter();
  useEffect(() => {
    if (isNativeApp()) return;
    let active = true, generation = 0, unsubscribe = () => {}, repairing = false;
    let dismiss;
    const repair = async () => {
      if (!active || repairing || document.hidden || !auth.currentUser || typeof Notification === "undefined" || Notification.permission !== "granted") return;
      repairing = true;
      const user = auth.currentUser, stamp = ++generation;
      try {
        const profile = await getDoc(doc(db, "users", user.uid));
        if (!active || stamp !== generation || auth.currentUser?.uid !== user.uid) return;
        if (!profile.data()?.nickname || profile.data()?.pushEnabled === false) { unsubscribe(); unsubscribe = () => {}; return; }
        await saveFCMToken(profile.data().nickname);
        const messaging = await getFirebaseMessaging();
        if (!messaging || !active || stamp !== generation || auth.currentUser?.uid !== user.uid) return;
        unsubscribe();
        unsubscribe = onMessage(messaging, payload => {
          if (!active || auth.currentUser?.uid !== user.uid || localStorage.getItem("notificationsEnabled") === "false") return;
          const title = payload.data?.title || payload.notification?.title || "WAGIE";
          const body = payload.data?.body || payload.notification?.body || "새 메시지가 도착했어";
          const url = notificationPath(payload.data?.url) || "/home";
          if (localStorage.getItem("soundEnabled") !== "false") void new Audio("/sounds/alert1.mp3").play().catch(() => {});
          setNotice({ title, body, url });
          clearTimeout(dismiss); dismiss = setTimeout(() => setNotice(null), 6000);
          window.dispatchEvent(new CustomEvent("newChatMessage", { detail: { title, body, url } }));
        });
      } catch { /* Retry on foreground, reconnection and the next interval. */ }
      finally { repairing = false; if (active && stamp !== generation) trigger(); }
    };
    const trigger = () => { void repair(); };
    const stopAuth = onAuthStateChanged(auth, () => { generation++; unsubscribe(); unsubscribe = () => {}; setNotice(null); trigger(); });
    window.addEventListener("online", trigger);
    window.addEventListener("wagie:push-preference", trigger);
    navigator.serviceWorker?.addEventListener("controllerchange", trigger);
    document.addEventListener("visibilitychange", trigger);
    const timer = setInterval(trigger, 180000);
    trigger();
    return () => {
      active = false; generation++; stopAuth(); unsubscribe(); clearInterval(timer); clearTimeout(dismiss);
      window.removeEventListener("online", trigger); window.removeEventListener("wagie:push-preference", trigger);
      navigator.serviceWorker?.removeEventListener("controllerchange", trigger); document.removeEventListener("visibilitychange", trigger);
    };
  }, []);
  if (!notice) return null;
  return <aside role="status" aria-live="polite" className="fixed left-4 right-4 z-[2000] mx-auto flex max-w-sm items-start gap-2 rounded-2xl border border-sky-100 bg-white p-4 text-slate-800 shadow-xl" style={{ top: "calc(70px + env(safe-area-inset-top))" }}>
    <button className="min-w-0 flex-1 text-left" onClick={() => { router.push(notice.url); setNotice(null); }}><p className="text-sm font-bold">{notice.title}</p><p className="mt-1 line-clamp-2 break-words text-xs text-slate-500">{notice.body}</p></button>
    <button aria-label="알림 닫기" onClick={() => setNotice(null)} className="px-1 text-slate-400">×</button>
  </aside>;
}
