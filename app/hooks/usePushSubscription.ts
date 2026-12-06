"use client";
import { useEffect, useState } from "react";
import { auth, db, getFirebaseMessaging } from "@/app/firebase";
import { getToken } from "firebase/messaging";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { isNativeApp, nativePushPermission, nativePushToken, stopNativePush } from "@/lib/native-push";
import { deleteToken } from "firebase/messaging";
import { registerPushWorker } from "@/lib/push-worker";
const EVENT = "wagie:push-preference";

export async function saveFCMToken(nickname: string, request = false): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !nickname) return false;
  const profile = await getDoc(doc(db, "users", user.uid));
  if (profile.data()?.pushEnabled === false) return false;
  if (isNativeApp()) {
    const token = await nativePushToken(request);
    if (!token || auth.currentUser?.uid !== user.uid) return false;
    const response = await fetch("/api/push-device", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ token }) });
    if (!response.ok) throw Error("알림을 등록하지 못했어. 잠시 후 다시 켜 줘.");
    localStorage.setItem(`wagie-push:${user.uid}`, token);
    return true;
  }
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return false;
  const messaging = await getFirebaseMessaging();
  if (!messaging) return false;
  const registration = await registerPushWorker();
  const token = await getToken(messaging, { vapidKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, serviceWorkerRegistration: registration });
  if (!token || auth.currentUser?.uid !== user.uid) return false;
  const response = await fetch("/api/push-device", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ token, platform: "web" }) });
  if (!response.ok) throw Error("알림을 등록하지 못했어.");
  localStorage.setItem(`wagie-push:${user.uid}`, token);
  return true;
}

export async function disconnectPush() {
  const user = auth.currentUser;
  if (!user) return;
  const key = `wagie-push:${user.uid}`;
  const token = localStorage.getItem(key);
  const native = isNativeApp();
  const results = await Promise.allSettled([
    (async () => {
      if (!token) return false;
      const response = await fetch("/api/push-device", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ token }) });
      return response.ok;
    })(),
    (async () => {
      if (native) { await stopNativePush(); return !token; }
      const messaging = await getFirebaseMessaging();
      return messaging ? await deleteToken(messaging) : !token;
    })(),
  ]);
  if (!results.some(result => result.status === "fulfilled" && result.value)) throw Error("이 기기의 알림 연결을 끊지 못했어. 다시 로그아웃해 줘.");
  localStorage.removeItem(key);
}

export async function setPushPreference(enabled: boolean) {
  const user = auth.currentUser;
  if (!user) throw Error("다시 로그인해 줘.");
  if (enabled && isNativeApp()) {
    if (await nativePushPermission(true) !== "granted") throw Error("기기 설정에서 와기 알림을 허용해 줘.");
  } else if (enabled) {
    if (typeof Notification === "undefined" || !("serviceWorker" in navigator)) throw Error("이 브라우저는 푸시 알림을 지원하지 않아.");
    const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (permission !== "granted") throw Error("브라우저 주소 옆 권한 설정에서 알림을 허용해 줘.");
  }
  const ref = doc(db, "users", user.uid), profile = await getDoc(ref);
  const previous = profile.data()?.pushEnabled !== false;
  await updateDoc(ref, { pushEnabled: enabled });
  localStorage.setItem("notificationsEnabled", String(enabled));
  try {
    if (enabled && !await saveFCMToken(profile.data()?.nickname)) throw Error("알림을 등록하지 못했어. 다시 시도해 줘.");
  } catch (e) {
    await updateDoc(ref, { pushEnabled: previous }); localStorage.setItem("notificationsEnabled", String(previous));
    throw e;
  } finally { window.dispatchEvent(new Event(EVENT)); }
}

export function usePushSubscription(nickname: string | null) {
  const [isSubscribed, setIsSubscribed] = useState(false), [isBlocked, setIsBlocked] = useState(false);
  useEffect(() => {
    let active = true;
    const check = async () => {
      if (!nickname || !auth.currentUser) return;
      if (!isNativeApp() && typeof Notification === "undefined") return;
      try {
        const blocked = isNativeApp() ? await nativePushPermission() === "denied" : Notification.permission === "denied";
        if (active) setIsBlocked(blocked);
        const enabled = await saveFCMToken(nickname); if (active) setIsSubscribed(enabled);
      }
      catch { if (active) setIsSubscribed(false); }
    };
    void check(); window.addEventListener(EVENT, check);
    return () => { active = false; window.removeEventListener(EVENT, check); };
  }, [nickname]);
  const toggle = async () => { try { await setPushPreference(!isSubscribed); setIsSubscribed(!isSubscribed); } catch (e) { alert(e instanceof Error ? e.message : "알림 설정을 바꾸지 못했어."); } };
  return { isSubscribed, isBlocked, toggle };
}
