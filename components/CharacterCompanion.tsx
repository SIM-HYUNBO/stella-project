"use client";
import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/app/firebase";
import { watchAuthState } from "@/app/authService";
import { CHARACTER_IMAGES } from "@/lib/point-shop";
import { useRobotVoice } from "@/lib/use-robot-voice";
import { aiReadAloud } from "@/lib/ai-read-aloud";
import { AIVoiceSession, VoiceState } from "@/lib/ai-voice-session";
import { NaturalAIVoice } from "@/lib/natural-ai-voice";
import { Mic, MicOff, X } from "lucide-react";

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

const STATUS_TEXT: Record<VoiceState["phase"], string> = {
  loading: "목소리를 준비하고 있어",
  listening: "편하게 이야기해 줘",
  thinking: "생각하고 있어",
  speaking: "이야기하고 있어",
  paused: "잠시 쉬는 중",
  error: "연결을 확인해 줘",
};

export default function FloatingCharacter() {
  const image = useEquippedCharacter();
  const { robotName, send } = useRobotVoice();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<VoiceState>({ phase: "paused" });
  const session = useRef<AIVoiceSession | null>(null);
  const voice = useRef<NaturalAIVoice | null>(null);
  const latestSend = useRef(send);
  latestSend.current = send;

  useEffect(() => () => { session.current?.stop(); voice.current?.dispose(); }, []);

  if (!image) return null;

  const connect = () => {
    aiReadAloud.stop();
    if (!(window as any).SpeechRecognition && !(window as any).webkitSpeechRecognition) {
      setState({ phase: "error", error: "이 브라우저는 음성 인식을 지원하지 않아." }); return;
    }
    try { voice.current ||= new NaturalAIVoice(); voice.current.setVoice("female"); voice.current.unlock(); }
    catch { setState({ phase: "error", error: "이 기기에서는 음성 재생을 시작할 수 없어." }); return; }
    if (!session.current) session.current = new AIVoiceSession({
      busy: () => false,
      prepare: () => voice.current!.prepare(() => {}),
      send: text => latestSend.current(text),
      state: setState,
      createRecognition: () => {
        const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (!SR) throw new Error("unsupported");
        return new SR();
      },
      speak: (text, started, ended, failed) => voice.current!.speak(text, started, ended, failed),
    });
    session.current.start();
  };

  const toggle = () => {
    if (open) { session.current?.stop(); voice.current?.dispose(); setOpen(false); setState({ phase: "paused" }); return; }
    setOpen(true); connect();
  };
  const paused = state.phase === "paused" || state.phase === "error";

  return (
    <div
      className="fixed z-[70] flex flex-col items-end"
      style={{
        right: "max(14px, env(safe-area-inset-right))",
        bottom: "calc(18px + env(safe-area-inset-bottom))",
      }}
    >
      {open && (
        <div role="status" className="mb-2 w-[210px] rounded-2xl border border-sky-100 bg-white/95 p-3.5 shadow-[0_8px_28px_rgba(56,189,248,0.22)]" style={{ animation: "wagie-bubble-in 0.18s ease-out" }}>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-sky-600">{robotName || "AI"}</span>
            <button type="button" aria-label="대화 종료" onClick={toggle} className="text-slate-300 hover:text-slate-500"><X size={16} /></button>
          </div>
          <p className="text-[13px] font-medium leading-snug text-slate-700">{state.phase === "error" && state.error ? state.error : STATUS_TEXT[state.phase]}</p>
          {state.phase !== "error" && (
            <div className="mt-2 flex items-end gap-[3px]" aria-hidden="true">
              {[0,1,2,3,4].map(i => (
                <span key={i} className="w-[3px] rounded-full bg-sky-300" style={{
                  height: 6,
                  animation: state.phase === "paused" ? undefined : `wagie-wave 0.9s ease-in-out infinite`,
                  animationDelay: `${i * 0.1}s`,
                }} />
              ))}
            </div>
          )}
          <button type="button" aria-label={paused ? "다시 연결" : "마이크 일시정지"} onClick={() => paused ? connect() : (() => { session.current?.pause(); voice.current?.dispose(); })()} className="mt-2.5 flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-1.5 text-[11px] font-medium text-sky-600">
            {paused ? <Mic size={13} /> : <MicOff size={13} />}{paused ? "다시 말하기" : "잠깐 멈추기"}
          </button>
        </div>
      )}
      <button
        type="button"
        aria-label={open ? "음성 대화 종료" : "내 AI 캐릭터와 대화하기"}
        onClick={toggle}
        className="flex items-center justify-center transition active:scale-90"
        style={{ width: 130, height: 130, animation: "wagie-companion-float 3s ease-in-out infinite" }}
      >
        <img src={image} alt="내 AI 캐릭터" className="pointer-events-none h-full w-full object-contain drop-shadow-[0_6px_14px_rgba(56,189,248,0.35)]" />
      </button>
      <style>{`
        @keyframes wagie-companion-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        @keyframes wagie-bubble-in { from { opacity: 0; transform: translateY(4px) scale(0.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes wagie-wave { 0%,100% { height: 6px; } 50% { height: 16px; } }
      `}</style>
    </div>
  );
}
