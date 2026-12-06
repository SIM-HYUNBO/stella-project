import { NaturalAIVoice, spokenAIText } from "./natural-ai-voice";
import { systemAIReadAloud } from "./system-ai-voice";
type State = { id: string | null; phase: "idle" | "loading" | "speaking"; progress: string };
type Voice = Pick<NaturalAIVoice, "unlock" | "prepare" | "speak" | "dispose" | "setVoice">;
const IDLE: State = { id: null, phase: "idle", progress: "" };
/** One voice engine for all answer buttons, so answers never talk over each other. */
export class AIReadAloud {
  private state = IDLE;
  private listeners = new Set<() => void>();
  private voice: Voice | null = null;
  private generation = 0;
  private cancel: (() => void) | null = null;
  private unbind: (() => void) | null = null;
  private fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private preferSystem = false;
  constructor(private createVoice: () => Voice = () => new NaturalAIVoice()) {}
  snapshot = () => this.state;
  serverSnapshot = () => IDLE;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private publish(state: State) { this.state = state; this.listeners.forEach(listener => listener()); }
  stop = () => {
    if (this.fallbackTimer) clearTimeout(this.fallbackTimer); this.fallbackTimer = null;
    this.generation++; this.cancel?.(); this.cancel = null;
    this.voice?.dispose(); this.voice = null; this.unbind?.(); this.unbind = null;
    this.publish(IDLE);
  };
  stopOwner(id: string) { if (this.state.id === id) this.stop(); }
  async toggle(id: string, text: string, onError: (message: string) => void) {
    if (this.state.id === id) { this.stop(); return; }
    this.stop();
    if (!spokenAIText(text)) { onError("이 답변에는 읽어줄 문장이 없어."); return; }
    const token = this.generation;
    const current = () => token === this.generation;
    const fail = (message?: string) => { if (current()) { this.stop(); onError(message || "목소리를 재생하지 못했어. 다시 눌러 줘."); } };
    this.publish({ id, phase: "loading", progress: "목소리 준비 중 · 처음에는 음성 파일을 내려받아" });
    let gender: "male" | "female" = "female";
    try { gender = localStorage.getItem("wagie.aiVoiceGender") === "male" ? "male" : "female"; } catch {}
    let usingSystem = false;
    const fallback = () => {
      if (!current() || usingSystem) return;
      usingSystem = true; this.preferSystem = true;
      if (this.fallbackTimer) clearTimeout(this.fallbackTimer); this.fallbackTimer = null;
      this.cancel?.(); this.voice?.dispose(); this.voice = null;
      this.publish({ id, phase: "loading", progress: "기기의 한국어 목소리로 읽고 있어" });
      const cancel = systemAIReadAloud(text, gender,
        () => { if (current()) this.publish({id, phase:"speaking", progress:"읽어주는 중 · 기기 음성"}); },
        () => { if (current()) this.stop(); }, fail);
      if (current()) this.cancel = cancel; else cancel();
    };
    try {
      if (typeof document !== "undefined") {
        const hide = () => { if (document.hidden) this.stop(); };
        document.addEventListener("visibilitychange", hide);
        window.addEventListener("pagehide", this.stop);
        this.unbind = () => { document.removeEventListener("visibilitychange", hide); window.removeEventListener("pagehide", this.stop); };
      }
      // Once the device model fails, the next tap starts system speech directly.
      if (this.preferSystem) { fallback(); return; }
      const voice = this.createVoice(); this.voice = voice;
      voice.setVoice(gender);
      voice.unlock(); // Keep the browser's user-gesture audio permission.
      this.fallbackTimer = setTimeout(fallback, 15000);
      await voice.prepare(message => { if (current() && !usingSystem) this.publish({ id, phase: "loading", progress: message }); });
      if (!current() || usingSystem) return;
      this.cancel = voice.speak(text,
        () => { if (current() && !usingSystem) { if (this.fallbackTimer) clearTimeout(this.fallbackTimer); this.fallbackTimer = null; this.publish({ id, phase: "speaking", progress: "읽어주는 중" }); } },
        () => { if (current() && !usingSystem) this.stop(); }, () => fallback());
    } catch { fallback(); }
  }
}
export const aiReadAloud = new AIReadAloud();
