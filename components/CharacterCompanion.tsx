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
import { requireVoiceConsent } from "@/lib/ai-consent-client";
import { recordReviewAction } from "@/lib/review-activity-client";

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

const GLOW: Record<VoiceState["phase"], string> = {
  loading: "rgba(56,189,248,0.38)",
  listening: "rgba(56,189,248,0.5)",
  thinking: "rgba(167,139,250,0.5)",
  speaking: "rgba(74,222,128,0.5)",
  paused: "transparent",
  error: "rgba(248,113,113,0.5)",
};

export default function FloatingCharacter() {
  const image = useEquippedCharacter();
  const { send } = useRobotVoice();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<VoiceState>({ phase: "paused" });
  const session = useRef<AIVoiceSession | null>(null);
  const voice = useRef<NaturalAIVoice | null>(null);
  const latestSend = useRef(send);
  latestSend.current = send;
  const errorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    session.current?.stop(); voice.current?.dispose();
    if (errorTimer.current) clearTimeout(errorTimer.current);
  }, []);

  useEffect(() => {
    if (state.phase === "listening") recordReviewAction("voiceListening", "started");
    if (state.phase === "speaking") recordReviewAction("voicePlayback", "started");
    if (state.phase === "error") recordReviewAction("voiceError", "failed");
  }, [state.phase]);
  if (!image) return null;

  const connect = () => {
    aiReadAloud.stop();
    if (!(window as any).SpeechRecognition && !(window as any).webkitSpeechRecognition) { setState({ phase: "error" }); return; }
    try { voice.current ||= new NaturalAIVoice(); voice.current.setVoice("female"); voice.current.unlock(); }
    catch { setState({ phase: "error" }); return; }
    if (!session.current) session.current = new AIVoiceSession({
      busy: () => false,
      prepare: async () => { await requireVoiceConsent(); await voice.current!.prepare(() => {}); },
      streamSpeech: true,
      send: (text, onChunk, signal) => latestSend.current(text, onChunk, signal),
      state: next => {
        setState(next);
        if (errorTimer.current) { clearTimeout(errorTimer.current); errorTimer.current = null; }
        if (next.phase === "error") errorTimer.current = setTimeout(() => { setOpen(false); setState({ phase: "paused" }); }, 2200);
      },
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
    if (open) { recordReviewAction("voiceClose", "completed"); session.current?.stop(); voice.current?.dispose(); setOpen(false); setState({ phase: "paused" }); return; }
    recordReviewAction("voiceOpen", "started");
    setOpen(true); connect();
  };
  const active = open && state.phase !== "paused" && state.phase !== "error";

  return (
    <div
      className="fixed z-[70] pointer-events-none"
      style={{
        right: "max(14px, env(safe-area-inset-right))",
        bottom: "calc(18px + env(safe-area-inset-bottom))",
        width: 130,
        height: 130,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
        style={{ animation: "wagie-companion-float 3s ease-in-out infinite" }}
      >
        <span
          aria-hidden="true"
          className="absolute inset-[6%] rounded-full"
          style={{
            background: GLOW[state.phase],
            filter: "blur(18px)",
            animation: active || state.phase === "loading" ? "wagie-glow-pulse 1.4s ease-in-out infinite" : undefined,
            transition: "background 0.3s ease",
          }}
        />
        <img src={image} alt="내 AI 캐릭터" className="relative h-full w-full object-contain drop-shadow-[0_6px_14px_rgba(56,189,248,0.35)]" />
      </div>
      <button
        type="button"
        aria-label={open ? "음성 대화 종료" : "내 AI 캐릭터와 대화하기"}
        onClick={toggle}
        className="pointer-events-auto absolute rounded-full transition active:scale-90"
        style={{ width: 92, height: 92, left: "50%", top: "50%", transform: "translate(-50%, -50%)" }}
      />
      <style>{`
        @keyframes wagie-companion-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        @keyframes wagie-glow-pulse { 0%,100% { opacity: 0.55; transform: scale(0.94); } 50% { opacity: 1; transform: scale(1.08); } }
      `}</style>
    </div>
  );
}
