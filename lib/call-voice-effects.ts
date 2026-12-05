export type CallVoiceEffect = "bright" | "high" | "low" | "deep";
export const CALL_VOICE_EFFECTS: { id: CallVoiceEffect; name: string; semitones: number; warmth: number }[] = [
  { id: "bright", name: "밝은 목소리", semitones: 4, warmth: 2 },
  { id: "high", name: "높은 목소리", semitones: 7, warmth: 3 },
  { id: "low", name: "낮은 목소리", semitones: -4, warmth: -2 },
  { id: "deep", name: "깊은 목소리", semitones: -7, warmth: -3 },
];
/** Real-time pitch shifting, not an added robot/echo sound. No local speaker output. */
export class CallVoiceProcessor {
  readonly track: MediaStreamTrack;
  private context: AudioContext;
  private source: MediaStreamAudioSourceNode;
  private destination: MediaStreamAudioDestinationNode;
  private worklet: AudioWorkletNode | null = null;
  private tone: BiquadFilterNode | null = null;
  private disposed = false;
  private effect: CallVoiceEffect = "bright";
  constructor(microphone: MediaStreamTrack) {
    const Context = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) throw Error("이 브라우저는 목소리 변조를 지원하지 않아.");
    this.context = new Context();
    this.source = this.context.createMediaStreamSource(new MediaStream([microphone]));
    this.destination = this.context.createMediaStreamDestination();
    this.destination.channelCount = 1;
    this.track = this.destination.stream.getAudioTracks()[0];
  }
  async resume() {
    if (this.disposed) throw Error("통화가 종료됐어.");
    await this.context.resume();
    if (!this.context.audioWorklet) throw Error("목소리 변조는 최신 브라우저의 HTTPS 주소에서 사용해 줘.");
    if (!this.worklet) {
      try { await this.context.audioWorklet.addModule("/audio/call-pitch-worklet.js?v=1.5.17"); }
      catch { throw Error("목소리 변조를 불러오지 못했어. 잠시 후 다시 켜 줘."); }
      if (this.disposed) throw Error("통화가 종료됐어.");
      this.worklet = new AudioWorkletNode(this.context, "wagie-call-pitch-v1", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: "explicit" });
      this.tone = this.context.createBiquadFilter(); this.tone.type = "highshelf"; this.tone.frequency.value = 1600;
      this.source.connect(this.worklet); this.worklet.connect(this.tone); this.tone.connect(this.destination);
      this.setEffect(this.effect);
    }
    if (this.context.state !== "running") throw Error("변조를 다시 눌러 마이크를 연결해 줘.");
  }
  setEffect(effect: CallVoiceEffect) {
    if (this.disposed) return;
    this.effect = effect;
    const preset = CALL_VOICE_EFFECTS.find(p => p.id === effect) || CALL_VOICE_EFFECTS[0];
    this.worklet?.parameters.get("semitones")?.setTargetAtTime(preset.semitones, this.context.currentTime, 0.02);
    this.tone?.gain.setTargetAtTime(preset.warmth, this.context.currentTime, 0.02);
  }
  close() {
    if (this.disposed) return;
    this.disposed = true; this.source.disconnect(); this.worklet?.disconnect(); this.tone?.disconnect();
    this.destination.stream.getTracks().forEach(t => t.stop());
    void this.context.close().catch(() => {});
  }
}
