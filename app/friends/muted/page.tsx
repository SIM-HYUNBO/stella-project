"use client";
import { Bell as UiBell, BellOff as UiBellOff } from "lucide-react";


import { ChevronLeft as BackIcon } from "lucide-react";
import { navigateBack } from "@/lib/back-navigation";
import { useEffect, useState } from "react";
import { collection, query, where, onSnapshot, deleteDoc, doc } from "firebase/firestore";
import { db } from "@/app/firebase";
import { useRouter } from "next/navigation";
import { watchAuthState } from "../../authService";

export default function MutedPage() {
  const router = useRouter();
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [list, setList] = useState<any[]>([]);

  useEffect(() => {
    const unsub = watchAuthState((user) => { if (user) setMyUserId(user.uid); });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!myUserId) return;
    const q = query(collection(db, "muted"), where("user_id", "==", myUserId));
    return onSnapshot(q, (snap) => {
      const arr: any[] = [];
      snap.forEach((d) => arr.push({ id: d.id, ...d.data() }));
      arr.sort((a, b) => (a.target_name ?? "").localeCompare(b.target_name ?? "", "ko"));
      setList(arr);
    });
  }, [myUserId]);

  const remove = async (id: string) => { await deleteDoc(doc(db, "muted", id)); };

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="fixed inset-0 bg-gray-50" />
      <div className="relative z-10">
        <div className="flex items-center min-h-14 px-4 bg-white sticky top-0 z-20" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <button aria-label="뒤로가기" onClick={() => navigateBack(router)} className="jelly-control w-9 h-9 flex items-center justify-center rounded-xl bg-sky-50 text-sky-600 font-bold text-lg mr-3"><BackIcon aria-hidden="true" size={20} strokeWidth={1.8} className="inline-block shrink-0 align-middle" /></button>
          <span className="font-black text-slate-800 text-base"><UiBellOff aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 알림 끈 친구</span>
        </div>
        <div className="px-5 pt-6 pb-16 space-y-3">
          {list.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-4xl mb-3"><UiBell aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></p>
              <p className="text-sky-600 font-semibold">알림을 끈 친구가 없어요</p>
            </div>
          ) : list.map((v) => (
            <div key={v.id} className="jelly-panel rounded-[20px] bg-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-sky-200 flex items-center justify-center text-xl"><UiBellOff aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></div>
                <p className="font-black text-slate-800 text-sm">{v.target_name}</p>
              </div>
              <button onClick={() => remove(v.id)} className="jelly-control px-4 py-2 bg-gray-50 text-sky-600 rounded-[12px] text-xs font-black">알림 켜기</button>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
