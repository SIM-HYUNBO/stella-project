import { spokenAIText, speechChunks } from "./ai-voice-text";
export { spokenAIText } from "./ai-voice-text";
type VoiceReply = { id: number; type: string; voiceId?: string; message?: string; samples?: Float32Array; sampleRate?: number };
type Pending = { resolve: (value: VoiceReply) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout>; progress?: (message: string) => void; voiceId: string };
export type AIVoiceGender = "female" | "male";

// No cloud speech API: the model runs in a dedicated worker on the user's device.
export class NaturalAIVoice {
  private worker: Worker | null = null;
  private context: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private pending = new Map<number, Pending>();
  private sequence = 0;
  private generation = 0;
  private ready: Promise<void> | null = null;
  private gender: AIVoiceGender = "female";
  setVoice(gender: AIVoiceGender) { this.gender = gender === "male" ? "male" : "female"; }
  unlock() {
    if (!this.context) {
      this.context = new AudioContext();
      // iOS needs a source started in the original tap, before model downloads.
      const primer = this.context.createBufferSource();
      primer.buffer = this.context.createBuffer(1, 1, this.context.sampleRate || 44100);
      primer.connect(this.context.destination);
      primer.onended = () => primer.disconnect();
      primer.start();
    }
    void this.context.resume().catch(() => {});
  }
  private workerFailed() {
    this.worker?.terminate(); this.worker = null; this.ready = null;
    // Do not invalidate speak's generation: its caller must receive this error.
    for (const pending of Array.from(this.pending.values())) {
      clearTimeout(pending.timer);
      pending.reject(new Error('목소리 엔진을 불러오지 못했어. 기기 목소리로 다시 읽어 줘.'));
    }
    this.pending.clear();
  }
  private request(type: string, text?: string, progress?: (message: string) => void, gender = this.gender): Promise<VoiceReply> {
    if (!this.worker) {
      this.worker = new Worker('/voice/supertonic-worker.js?v=voice-playback-4', { type: 'module' });
      this.worker.onmessage = ({ data }: MessageEvent<VoiceReply>) => {
        const pending = this.pending.get(data.id);
        if (!pending) return;
        if (data.type === 'progress') { pending.progress?.(data.message || '목소리를 준비하고 있어'); return; }
        clearTimeout(pending.timer); this.pending.delete(data.id);
        if (data.type === 'error') pending.reject(new Error(data.message));
        else if (data.voiceId !== pending.voiceId) pending.reject(new Error('선택한 목소리가 반영되지 않았어. 새로고침한 뒤 다시 연결해 줘.'));
        else pending.resolve(data);
      };
      const worker = this.worker;
      this.worker.onerror = () => { if (this.worker === worker) this.workerFailed(); };
      this.worker.onmessageerror = () => { if (this.worker === worker) this.workerFailed(); };
    }
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('목소리 준비가 오래 걸리고 있어. 연결 상태를 확인하고 다시 연결해 줘.'));
        this.workerFailed();
      }, type === 'init' ? 240000 : 90000);
      this.pending.set(id, { resolve, reject, timer, progress, voiceId: gender === "male" ? "M1" : "F1" });
      this.worker!.postMessage({ id, type, text, voiceId: gender === "male" ? "M1" : "F1" });
    });
  }
  prepare(progress: (message: string) => void) {
    if (!this.ready) {
      const ready = this.request('init', undefined, progress).then(() => {}).catch(error => { if (this.ready === ready) this.ready = null; throw error; });
      this.ready = ready;
    }
    return this.ready;
  }
  speak(text: string, started: () => void, ended: () => void, failed: (message?: string) => void) {
    const token = ++this.generation;
    const gender = this.gender;
    void (async () => {
      try {
        const spoken = spokenAIText(text);
        if (!spoken) throw Error('Empty speech');
        // Small chunks keep time to first audio and peak memory bounded.
        const chunks = speechChunks(spoken);
        const generate = (chunk: string) => this.request('speak', chunk.trim(), undefined, gender).then(audio => ({ audio }), error => ({ error }));
        let nextAudio = generate(chunks[0]);
        let didStart = false;
        for (let index = 0; index < chunks.length; index++) {
          if (token !== this.generation) return;
          const result = await nextAudio;
          if ('error' in result) throw result.error;
          const audio = result.audio;
          if (token !== this.generation) return;
          // Generate the next sentence while the current one is playing.
          if (index + 1 < chunks.length) nextAudio = generate(chunks[index + 1]);
          const ctx = this.context;
          if (!ctx || !audio.samples?.length || !audio.sampleRate) throw Error('No audio');
          await ctx.resume();
          if (token !== this.generation) return;
          if (ctx.state && ctx.state !== 'running') throw Error('기기에서 음성 재생이 중지됐어. 읽어주기를 다시 눌러 줘.');
          if (!audio.samples.some(sample => Number.isFinite(sample) && Math.abs(sample) > 0.00001)) throw Error('목소리에서 소리를 생성하지 못했어.');
          const buffer = ctx.createBuffer(1, audio.samples.length, audio.sampleRate);
          buffer.getChannelData(0).set(audio.samples);
          const source = ctx.createBufferSource(); this.source = source;
          source.buffer = buffer; source.connect(ctx.destination);
          await new Promise<void>(resolve => { source.onended = () => { source.disconnect(); resolve(); }; source.start(); if (!didStart) { didStart = true; started(); } });
        }
        if (token === this.generation) { this.source = null; ended(); }
      } catch (error) { if (token === this.generation) failed(error instanceof Error && /[가-힣]/.test(error.message) ? error.message : undefined); }
    })();
    return () => { this.generation++; try { this.source?.stop(); } catch {} this.source = null; };
  }
  dispose() {
    this.generation++;
    try { this.source?.stop(); } catch {} this.source = null;
    this.worker?.terminate(); this.worker = null; this.ready = null;
    for (const pending of Array.from(this.pending.values())) { clearTimeout(pending.timer); pending.reject(new Error('목소리 연결이 종료됐어. 다시 연결해 줘.')); }
    this.pending.clear();
    if (this.context) { void this.context.close().catch(() => {}); this.context = null; }
  }
}
