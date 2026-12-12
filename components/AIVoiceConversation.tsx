"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Headphones, Mic, MicOff, X, RotateCcw, AudioLines } from "lucide-react";
import { aiReadAloud } from "@/lib/ai-read-aloud";
import AIRateLimit from "./AIRateLimit";
import { AIVoiceSession, VoiceState } from "@/lib/ai-voice-session";
import { NaturalAIVoice, AIVoiceGender } from "@/lib/natural-ai-voice";
import { requireVoiceConsent } from "@/lib/ai-consent-client";
import { recordReviewAction } from "@/lib/review-activity-client";
import styles from "./ai-voice.module.css";

export default function AIVoiceConversation({ disabled, name, onSend, retryAt = null, renderTrigger }: {
  retryAt?: number | null; disabled: boolean; name: string; onSend: (text: string) => Promise<string | undefined>;
  renderTrigger?: (open: () => void, disabled: boolean) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<VoiceState>({ phase: "paused" });
  const session = useRef<AIVoiceSession | null>(null);
  const voice = useRef<NaturalAIVoice | null>(null);
  const [gender, setGender] = useState<AIVoiceGender>("female");
  useEffect(() => {
    try { const saved = localStorage.getItem("wagie.aiVoiceGender"); if (saved === "male" || saved === "female") { setGender(saved); voice.current?.setVoice(saved); } } catch {}
  }, []);
  const selectVoice = (next: AIVoiceGender) => {
    setGender(next); voice.current?.setVoice(next);
    try { localStorage.setItem("wagie.aiVoiceGender", next); } catch {}
  };
  const [voiceProgress, setVoiceProgress] = useState("목소리를 준비하고 있어");
  const latest = useRef({ disabled, onSend });
  latest.current = { disabled, onSend };
  const entry = useRef<HTMLButtonElement>(null);
  const connect = () => {
    aiReadAloud.stop();
    if (!(window as any).SpeechRecognition && !(window as any).webkitSpeechRecognition) {
      setState({ phase: "error", error: "이 브라우저는 음성 인식을 지원하지 않아. 다른 브라우저에서 열어 줘." }); return;
    }
    try { voice.current ||= new NaturalAIVoice(); voice.current.setVoice(gender); voice.current.unlock(); } catch { setState({ phase: "error", error: "이 기기에서는 자연스러운 음성 재생을 시작할 수 없어. 다른 브라우저에서 열어 줘." }); return; }
    if (!session.current) session.current = new AIVoiceSession({
      busy: () => latest.current.disabled,
      prepare: async () => { await requireVoiceConsent(); await voice.current!.prepare(setVoiceProgress); },
      send: text => latest.current.onSend(text),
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
  const close = () => { recordReviewAction("voiceClose", "completed"); session.current?.stop(); voice.current?.dispose(); setOpen(false); entry.current?.focus(); };
  useEffect(() => {
    if (!open) return;
    if (state.phase === "listening") recordReviewAction("voiceListening", "started");
    if (state.phase === "speaking") recordReviewAction("voicePlayback", "started");
    if (state.phase === "error") recordReviewAction("voiceError", "failed");
  }, [open, state.phase]);
  useEffect(() => () => { session.current?.stop(); voice.current?.dispose(); }, []);
  useEffect(() => {
    if (!open) return;
    const entryButton = entry.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const hide = () => { if (document.hidden) { session.current?.pause(); voice.current?.dispose(); } };
    document.addEventListener("visibilitychange", hide);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("visibilitychange", hide); entryButton?.focus(); };
  }, [open]);
  const paused = state.phase === "paused" || state.phase === "error";
  const status = state.phase === "loading" ? voiceProgress : state.phase === "listening" ? "편하게 이야기해 줘" : state.phase === "thinking" ? "네 말을 생각하고 있어" : state.phase === "speaking" ? "이야기하고 있어" : state.phase === "error" ? "잠깐, 연결을 확인해 줘" : "잠시 쉬어가는 중";
  const launch = () => { recordReviewAction("voiceOpen", "started"); setOpen(true); connect(); };
  return <>
    {renderTrigger ? renderTrigger(launch, disabled) : (
      <button ref={entry} type="button" title="음성 대화" aria-label="음성 대화" disabled={disabled} onClick={launch} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sky-600 hover:bg-sky-50 disabled:opacity-30"><Headphones size={19} strokeWidth={1.7} /></button>
    )}
    {open && createPortal(<div role="dialog" aria-modal="true" aria-label="AI 음성 대화" className={styles.screen} data-phase={state.phase} onKeyDown={event => {
      if (event.key === "Escape") close();
      if (event.key === "Tab") {
        const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    }}>
      <header className={styles.header}>
        <div className={styles.brand}><span className={styles.liveDot} /><span>WAGIE <span className={styles.voiceLabel}>VOICE</span></span></div>
        <button autoFocus type="button" aria-label="음성 대화 닫기" onClick={close} className={styles.close}><X size={21} strokeWidth={1.6} /></button>
      </header>
      <main className={styles.main}>
        <p className={styles.eyebrow}>JUST YOU &amp; {name}</p>
        <div className={styles.orbStage} aria-hidden="true">
          <div className={styles.halo} /><div className={styles.ring} />
          <div className={styles.orb}><div className={styles.orbShine} /><AudioLines size={58} strokeWidth={1} className={styles.orbIcon} /></div>
          <div className={styles.orbShadow} />
        </div>
        <h2 className={styles.heading} aria-live="polite">{status}</h2>
        <p className={styles.caption}>{state.phase === "loading" ? "처음에는 약 250MB를 내려받아 기기에 준비해 둘게" : paused ? "준비되면 다시 이어가자" : state.phase === "listening" ? "말이 끝나면 알아서 답할게" : state.phase === "speaking" ? "답변이 끝나면 다시 네 말을 들을게" : "조금만 기다려 줘"}</p>
        <div className={styles.wave} aria-hidden="true">{[0,1,2,3,4,5,6].map(i => <span key={i} style={{ animationDelay: `${i * 0.12}s` }} />)}</div>
      </main>
      <footer className={styles.footer}>
        <div className={styles.voiceOptions} role="group" aria-label="AI 목소리 선택">
          <span className={styles.voiceTitle}>목소리</span>
          <div className={styles.voiceSwitch}>
            <button type="button" aria-pressed={gender === "female"} onClick={() => selectVoice("female")}>여성</button>
            <button type="button" aria-pressed={gender === "male"} onClick={() => selectVoice("male")}>남성</button>
          </div>
          <span className={styles.voiceHint}>다음 답변부터 적용</span>
        </div>
        <AIRateLimit retryAt={retryAt} />
        {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
        <div className={styles.controls}>
          <button type="button" aria-label={paused ? "음성 대화 다시 연결" : "마이크 일시정지"} onClick={() => paused ? connect() : (() => { session.current?.pause(); voice.current?.dispose(); })()} className={styles.mute}>{paused ? <RotateCcw size={22} strokeWidth={1.6} /> : <MicOff size={22} strokeWidth={1.6} />}</button>
          <button type="button" aria-label="음성 대화 종료" onClick={close} className={styles.end}><X size={25} strokeWidth={1.8} /></button>
        </div>
        <p className={styles.privacy}><Mic size={12} />{state.phase === "listening" ? "마이크가 켜져 있어" : state.phase === "speaking" ? "AI가 말하는 동안 마이크는 쉬고 있어" : "마이크 대기 중"}</p>
      </footer>
    </div>, document.body)}
  </>;
}
