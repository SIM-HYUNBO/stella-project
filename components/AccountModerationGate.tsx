"use client";
import { useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/app/firebase";
export default function AccountModerationGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ terminated?: boolean; until: number; warning?: string } | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    let stop = () => {}, active = true, generation = 0;
    const unsub = onAuthStateChanged(auth, user => {
      stop(); setState(null);
      const request = ++generation;
      if (!user) return;
      void fetch("/api/moderation-status", { cache: "no-store" }).then(async response => {
      if (!response.ok || !(await response.json()).enabled || !active || request !== generation) return;
      stop = onSnapshot(doc(db, "accountModeration", user.uid), snap => {
        const data = snap.data();
        setState(data ? { terminated: data.terminated === true, until: data.suspendedUntil?.toMillis?.() || 0, warning: data.warning } : null);
      }, () => { /* Enforcement also runs in security rules and APIs. */ });
      }).catch(() => {});
    });
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { active = false; generation++; unsub(); stop(); window.clearInterval(timer); };
  }, []);
  const blocked = state?.terminated || (state?.until || 0) > now;
  if (blocked) return <main className="fixed inset-0 z-[2147483647] flex flex-col items-center justify-center gap-5 bg-sky-50 p-8 text-center text-slate-800"><h1 className="text-2xl font-bold">{state?.terminated ? "이용이 종료된 계정이에요" : "일시적으로 이용이 정지됐어요"}</h1>{!state?.terminated && <p>이용 가능 시각: {new Date(state!.until).toLocaleString("ko-KR")}<br/>기간이 끝나면 자동으로 이용할 수 있어요.</p>}<a href="mailto:hbsim0605@gmail.com" className="text-sm text-sky-700 underline">관리자에게 문의하기</a><button className="rounded-full bg-sky-500 px-6 py-3 text-white" onClick={() => void signOut(auth)}>로그아웃</button></main>;
  return <>{state?.warning && <aside role="alert" className="fixed inset-x-4 top-24 z-[99999] mx-auto max-w-md rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 shadow-lg"><p>{state.warning}</p><button className="mt-2 underline" onClick={() => setState(value => value ? { ...value, warning: "" } : null)}>확인</button></aside>}{children}</>;
}
