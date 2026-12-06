"use client";
import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/app/firebase";
import { watchAuthState } from "@/app/authService";
import { CHARACTER_IMAGES } from "@/lib/point-shop";

const COMPANION_LINES = [
  "오늘도 나랑 있어줘서 고마워!",
  "심심하면 나한테 말 걸어도 돼~",
  "오늘 하루는 어땠어?",
  "잠깐 쉬었다 가자, 응?",
  "너 생각보다 더 잘하고 있어!",
  "물 좀 마셨어? 챙겨 마셔!",
  "나 지금 되게 신나 ㅎㅎ",
  "조금만 더 힘내보자!",
  "네가 옆에 있으니까 좋다.",
  "오늘따라 네가 멋있어 보여!",
];

export function useEquippedCharacter(): string | null {
  const [image, setImage] = useState<string | null>(null);
  useEffect(() => watchAuthState(user => {
    if (!user) { setImage(null); return; }
    return onSnapshot(doc(db, "users", user.uid), snap => {
      const id = snap.data()?.cosmetics?.character;
      setImage(id ? CHARACTER_IMAGES[id] || null : null);
    }, () => setImage(null));
  }), []);
  return image;
}

export default function FloatingCharacter() {
  const image = useEquippedCharacter();
  const [line, setLine] = useState<string | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (hideTimer.current) clearTimeout(hideTimer.current); }, []);
  if (!image) return null;
  const speak = () => {
    setLine(COMPANION_LINES[Math.floor(Math.random() * COMPANION_LINES.length)]);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setLine(null), 2600);
  };
  return (
    <div
      className="fixed z-[70] flex flex-col items-end"
      style={{
        right: "max(14px, env(safe-area-inset-right))",
        bottom: "calc(18px + env(safe-area-inset-bottom))",
      }}
    >
      {line && (
        <div role="status" className="mb-2 max-w-[180px] rounded-2xl border border-sky-100 bg-white/95 px-3.5 py-2.5 text-[12.5px] font-medium leading-snug text-slate-700 shadow-[0_8px_24px_rgba(56,189,248,0.18)]" style={{ animation: "wagie-bubble-in 0.18s ease-out" }}>
          {line}
        </div>
      )}
      <button
        type="button"
        aria-label="내 AI 캐릭터"
        onClick={speak}
        className="flex items-center justify-center transition active:scale-90"
        style={{ width: 130, height: 130, animation: "wagie-companion-float 3s ease-in-out infinite" }}
      >
        <img src={image} alt="내 AI 캐릭터" className="pointer-events-none h-full w-full object-contain drop-shadow-[0_6px_14px_rgba(56,189,248,0.35)]" />
      </button>
      <style>{`
        @keyframes wagie-companion-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        @keyframes wagie-bubble-in { from { opacity: 0; transform: translateY(4px) scale(0.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
      `}</style>
    </div>
  );
}
