"use client";
import { useEffect } from "react";
import { isNativeApp } from "@/lib/native-push";

export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (isNativeApp() || process.env.NODE_ENV !== "production") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
  }, []);
  return null;
}
