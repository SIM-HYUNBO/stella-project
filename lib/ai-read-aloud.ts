import { NaturalAIVoice, spokenAIText } from "./natural-ai-voice";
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
  constructor(private createVoice: () => Voice = () => new NaturalAIVoice()) {}
  snapshot = () => this.state;
  serverSnapshot = () => IDLE;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private publish(state: State) { this.state = state; this.listeners.forEach(listener => listener()); }
  stop = () => {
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
    try {
      const voice = this.createVoice(); this.voice = voice;
      try { voice.setVoice(localStorage.getItem("wagie.aiVoiceGender") === "male" ? "male" : "female"); } catch { voice.setVoice("female"); }
      voice.unlock(); // Keep the browser's user-gesture audio permission.
      if (typeof document !== "undefined") {
        const hide = () => { if (document.hidden) this.stop(); };
        document.addEventListener("visibilitychange", hide);
        window.addEventListener("pagehide", this.stop);
        this.unbind = () => { document.removeEventListener("visibilitychange", hide); window.removeEventListener("pagehide", this.stop); };
      }
      await voice.prepare(message => { if (current()) this.publish({ id, phase: "loading", progress: message }); });
      if (!current()) return;
      this.cancel = voice.speak(text,
        () => { if (current()) this.publish({ id, phase: "speaking", progress: "읽어주는 중" }); },
        () => { if (current()) this.stop(); }, fail);
    } catch (e) { fail(e instanceof Error ? e.message : undefined); }
  }
}
export const aiReadAloud = new AIReadAloud();
