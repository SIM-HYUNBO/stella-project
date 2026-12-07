"use client";

import { useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/app/firebase";

export default function RecordAppVisit() {
  useEffect(() => {
    let pending = false;
    let recordedUid: string | undefined;
    let recordedAt = 0;

    const record = async () => {
      const user = auth.currentUser;
      if (!user || pending || document.visibilityState !== "visible") return;
      if (recordedUid === user.uid && Date.now() - recordedAt < 60_000) return;

      pending = true;
      try {
        const token = await user.getIdToken();
        if (auth.currentUser !== user) return;
        const response = await fetch("/api/activity", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          keepalive: true,
        });
        if (response.ok) {
          recordedUid = user.uid;
          recordedAt = Date.now();
        }
      } catch {
        // Try again on the next foreground visit.
      } finally {
        pending = false;
        if (auth.currentUser && auth.currentUser !== user) void record();
      }
    };

    const unsubscribe = onAuthStateChanged(auth, record);
    document.addEventListener("visibilitychange", record);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", record);
    };
  }, []);
  return null;
}
