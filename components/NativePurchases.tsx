"use client";
import { useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/app/firebase";
import { configurePurchases, logOutPurchases } from "@/lib/purchases";
import { isNativeApp } from "@/lib/native-push";

/** 네이티브 앱에서 로그인/로그아웃에 맞춰 RevenueCat 유저를 연결/해제함. */
export default function NativePurchases() {
  useEffect(() => {
    if (!isNativeApp()) return;
    const unsubscribe = onAuthStateChanged(auth, user => {
      void (user ? configurePurchases(user.uid) : logOutPurchases()).catch(() => {});
    });
    return () => unsubscribe();
  }, []);
  return null;
}
