"use client";
import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/app/firebase";
import { watchAuthState } from "@/app/authService";
import { CHARACTER_IMAGES } from "@/lib/point-shop";
import { useRobotVoice } from "@/lib/use-robot-voice";
import AIVoiceConversation from "@/components/AIVoiceConversation";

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
  const { robotName, retryAt, send } = useRobotVoice();
  if (!image) return null;
  return (
    <div
      className="fixed z-[70]"
      style={{
        right: "max(14px, env(safe-area-inset-right))",
        bottom: "calc(18px + env(safe-area-inset-bottom))",
      }}
    >
      <AIVoiceConversation
        disabled={false}
        name={robotName || "AI"}
        retryAt={retryAt}
        onSend={send}
        renderTrigger={(open, disabled) => (
          <button
            type="button"
            aria-label="내 AI 캐릭터와 음성 대화"
            disabled={disabled}
            onClick={open}
            className="flex items-center justify-center transition active:scale-90 disabled:opacity-60"
            style={{ width: 130, height: 130, animation: "wagie-companion-float 3s ease-in-out infinite" }}
          >
            <img src={image} alt="내 AI 캐릭터" className="pointer-events-none h-full w-full object-contain drop-shadow-[0_6px_14px_rgba(56,189,248,0.35)]" />
          </button>
        )}
      />
      <style>{`
        @keyframes wagie-companion-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
      `}</style>
    </div>
  );
}
