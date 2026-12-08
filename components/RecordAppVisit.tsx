"use client";

import { useEffect, useRef } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { usePathname } from "next/navigation";
import { auth } from "@/app/firebase";
import { screenForPath } from "@/lib/admin-activity";

export default function RecordAppVisit() {
  const pathname = usePathname();
  const screen = screenForPath(pathname ?? "");
  const currentScreen = useRef(screen);
  currentScreen.current = screen;
  const recordVisit = useRef<() => void>(() => {});

  useEffect(() => {
    let mounted = true;
    let pending = false;
    let recordedUid: string | undefined;
    let recordedScreen: typeof screen = null;
    let recordedAt = 0;

    const record = async () => {
      const user = auth.currentUser;
      const viewing = currentScreen.current;
      if (!mounted || !user || pending || document.visibilityState !== "visible") return;
      if (recordedUid === user.uid && recordedScreen === viewing && Date.now() - recordedAt < 60_000) return;

      pending = true;
      try {
        const token = await user.getIdToken();
        if (auth.currentUser !== user) return;
        const response = await fetch("/api/activity", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ screen: viewing }),
          keepalive: true,
        });
        if (response.ok) {
          recordedUid = user.uid;
          recordedScreen = viewing;
          recordedAt = Date.now();
        }
      } catch {
        // Try again on the next foreground visit.
      } finally {
        pending = false;
        if (auth.currentUser && (auth.currentUser !== user || currentScreen.current !== viewing)) void record();
      }
    };

    recordVisit.current = record;
    const unsubscribe = onAuthStateChanged(auth, user => {
      if (!user) { recordedUid = undefined; return; }
      void record();
    });
    document.addEventListener("visibilitychange", record);
    return () => {
      mounted = false;
      recordVisit.current = () => {};
      unsubscribe();
      document.removeEventListener("visibilitychange", record);
    };
  }, []);
  useEffect(() => { recordVisit.current(); }, [screen]);
  return null;
}
