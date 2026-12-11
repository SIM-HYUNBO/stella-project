"use client";
import { Bell as UiBell, Gem as UiGem, Play as UiPlay, UserRound as UiUserRound, Volume1 as UiVolume1 } from "lucide-react";


import { ChevronLeft as BackIcon } from "lucide-react";
import { navigateBack } from "@/lib/back-navigation";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { db, auth } from "@/app/firebase";
import { onAuthStateChanged } from "firebase/auth";

const sounds = [
  { id: "1",  name: "와기 알림",    file: "/sounds/alert1.mp3" },
  { id: "2",  name: "딩동",         file: "/sounds/alert2.mp3" },
  { id: "3",  name: "짧은 딩동",    file: "/sounds/alert3.mp3" },
  { id: "4",  name: "부드러운 알림", file: "/sounds/alert4.mp3" },
  { id: "5",  name: "경고음",       file: "/sounds/alert5.mp3" },
  { id: "6",  name: "전자음",       file: "/sounds/alert6.mp3" },
  { id: "7",  name: "벨",           file: "/sounds/alert7.mp3" },
  { id: "8",  name: "물방울",       file: "/sounds/alert8.mp3" },
  { id: "9",  name: "팝업",         file: "/sounds/alert9.mp3" },
  { id: "10", name: "VIP 전용",     file: "/sounds/alert10.mp3" },
];

export default function AlarmSoundPage() {
  const [selected, setSelected] = useState("1");
  const [isVip, setIsVip] = useState(false);
  const [uid, setUid] = useState("");
  const router = useRouter();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => { if (user) setUid(user.uid); });
    return () => unsub();
  }, []);

  useEffect(() => {
    const load = async () => {
      if (!uid) return;
      const snap = await getDoc(doc(db, "users", uid));
      setIsVip(snap.data()?.vip === true);
    };
    load();
  }, [uid]);

  useEffect(() => {
    const saved = localStorage.getItem("alarmSound");
    if (saved) setSelected(saved);
  }, []);

  const playSound = (id: string, file: string) => {
    const finalFile = isVip && id === "10" ? "/sounds/alert10.mp3" : file;
    new Audio(finalFile).play();
  };

  const selectSound = (id: string) => {
    setSelected(id);
    localStorage.setItem("alarmSound", id);
  };

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="fixed inset-0 bg-gray-50" />
      <div className="relative z-10">
        <div className="flex items-center min-h-14 px-4 bg-white sticky top-0 z-20" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <button aria-label="뒤로가기" onClick={() => navigateBack(router)} className="jelly-control w-9 h-9 flex items-center justify-center rounded-xl bg-sky-50 text-sky-600 font-bold text-lg mr-3"><BackIcon aria-hidden="true" size={20} strokeWidth={1.8} className="inline-block shrink-0 align-middle" /></button>
          <span className="font-black text-slate-800 text-base"><UiBell aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 알림 소리 설정</span>
        </div>
        <div className="px-5 pt-6 pb-16 space-y-3">

          {/* VIP 상태 */}
          <div className={`rounded-[20px] px-5 py-3 flex items-center gap-3 border ${isVip ? "bg-yellow-200 border-transparent" : "bg-white/80 border-sky-200"}`}>
            <span className="text-2xl">{isVip ? <><UiGem aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></> : <><UiUserRound aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></>}</span>
            <p className={`font-black text-sm ${isVip ? "text-white" : "text-slate-800"}`}>{isVip ? "VIP 활성 상태" : "일반 사용자"}</p>
          </div>

          {sounds.map((s) => {
            const isVipOnly = s.id === "10";
            const isSelected = selected === s.id;
            const locked = isVipOnly && !isVip;
            return (
              <div key={s.id} onClick={() => { if (locked) { alert("VIP 전용입니다"); return; } selectSound(s.id); }}
                className={`rounded-[20px] px-5 py-4 flex items-center justify-between cursor-pointer border transition-all active:scale-[0.98]
                  ${isSelected ? "bg-sky-200 border-transparent" : "bg-white/80 border-sky-200"}
                  ${locked ? "opacity-50" : ""}`}>
                <div className="flex items-center gap-3">
                  {isSelected ? <span className="text-white text-lg">✓</span> : <span className="text-slate-400 text-lg"><UiVolume1 aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></span>}
                  <div>
                    <p className={`font-black text-sm ${isSelected ? "text-white" : "text-slate-800"}`}>{s.name}</p>
                    {isVipOnly && <p className={`text-[10px] font-bold ${isSelected ? "text-white/70" : "text-sky-600"}`}><UiGem aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> VIP 전용</p>}
                  </div>
                </div>
                <button aria-label="알림 소리 미리 듣기" onClick={(e) => { e.stopPropagation(); if (locked) return alert("VIP 전용"); playSound(s.id, s.file); }}
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-base shadow ${isSelected ? "bg-white/25 text-white" : "bg-sky-50 text-sky-600"}`}>
                  <UiPlay aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
