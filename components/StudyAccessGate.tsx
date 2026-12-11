"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/app/firebase";
import { canAccessStudyAI } from "@/lib/study-access";

export default function StudyAccessGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "signedOut" | "allowed" | "denied" | "error">("loading");
  useEffect(() => {
    let stopProfile = () => {};
    const stopAuth = onAuthStateChanged(auth, user => {
      stopProfile();
      if (!user) { setState("signedOut"); return; }
      setState("loading");
      stopProfile = onSnapshot(doc(db, "users", user.uid), profile => {
        if (auth.currentUser?.uid === user.uid) {
          setState(canAccessStudyAI(profile.data()?.birthdate) ? "allowed" : "denied");
        }
      }, () => setState("error"));
    });
    return () => { stopAuth(); stopProfile(); };
  }, []);

  if (state === "allowed") return <>{children}</>;
  return (
    <main className="grid min-h-dvh place-items-center bg-sky-50 p-6 text-center text-slate-800">
      <div className="max-w-sm space-y-4">
        <h1 className="text-xl font-bold">학습하기</h1>
        <p role="status" className="text-sm leading-6 text-slate-600">
          {state === "loading" ? "이용 가능 여부를 확인하고 있어요." : state === "signedOut" ? "로그인하고 학습을 시작해요." : state === "error" ? "확인하지 못했어요. 연결을 확인한 뒤 다시 열어 주세요." : "프로필에 등록된 생년월일로 만 25세 미만임이 확인되면 이용할 수 있어요."}
        </p>
        {state !== "loading" && (
          <Link href={state === "signedOut" ? "/login" : "/profile"} className="inline-block rounded-full bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white">
            {state === "signedOut" ? "로그인" : "내 프로필로"}
          </Link>
        )}
      </div>
    </main>
  );
}
