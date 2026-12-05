export type CallVoiceEffect = "robot" | "radio" | "echo";
export const CALL_VOICE_EFFECTS: { id: CallVoiceEffect; name: string }[] = [
  { id: "robot", name: "로봇" }, { id: "radio", name: "무전기" }, { id: "echo", name: "메아리" },
];
/** Only processes the outgoing microphone. Never connects to the local speakers. */
export class CallVoiceProcessor {
  readonly track: MediaStreamTrack;
  private context: AudioContext;
  private source: MediaStreamAudioSourceNode;
  private destination: MediaStreamAudioDestinationNode;
  private nodes: AudioNode[] = [];
  private oscillator: OscillatorNode | null = null;
  private disposed = false;
  constructor(microphone: MediaStreamTrack) {
    const Context = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) throw Error("이 브라우저는 목소리 변조를 지원하지 않아.");
    this.context = new Context();
    this.source = this.context.createMediaStreamSource(new MediaStream([microphone]));
    this.destination = this.context.createMediaStreamDestination();
    this.destination.channelCount = 1;
    this.track = this.destination.stream.getAudioTracks()[0];
    this.setEffect("robot");
  }
  async resume() {
    if (this.disposed) throw Error("통화가 종료됐어.");
    await this.context.resume();
    if (this.context.state !== "running") throw Error("변조를 다시 눌러 마이크를 연결해 줘.");
  }
  setEffect(effect: CallVoiceEffect) {
    if (this.disposed) return;
    this.source.disconnect(); this.nodes.forEach(n => n.disconnect()); this.nodes = [];
    if (this.oscillator) { this.oscillator.stop(); this.oscillator = null; }
    const filter = this.context.createBiquadFilter();
    this.nodes.push(filter);
    if (effect === "robot") {
      filter.type = "lowpass"; filter.frequency.value = 3500;
      const modulated = this.context.createGain(); modulated.gain.value = 0.6;
      const depth = this.context.createGain(); depth.gain.value = 0.4;
      const oscillator = this.context.createOscillator(); oscillator.frequency.value = 42;
      oscillator.connect(depth); depth.connect(modulated.gain); oscillator.start(); this.oscillator = oscillator;
      this.source.connect(filter); filter.connect(modulated); modulated.connect(this.destination);
      this.nodes.push(modulated, depth, oscillator);
    } else if (effect === "radio") {
      filter.type = "bandpass"; filter.frequency.value = 1300; filter.Q.value = 0.7;
      const distortion = this.context.createWaveShaper();
      const curve = new Float32Array(2048);
      for (let i = 0; i < curve.length; i++) { const x = i * 2 / (curve.length - 1) - 1; curve[i] = Math.tanh(3 * x) / 1.5; }
      distortion.curve = curve;
      this.source.connect(filter); filter.connect(distortion); distortion.connect(this.destination); this.nodes.push(distortion);
    } else {
      filter.type = "lowpass"; filter.frequency.value = 4000;
      const dry = this.context.createGain(); dry.gain.value = 0.7;
      const delay = this.context.createDelay(1); delay.delayTime.value = 0.18;
      const wet = this.context.createGain(); wet.gain.value = 0.25;
      const feedback = this.context.createGain(); feedback.gain.value = 0.22;
      this.source.connect(dry); dry.connect(this.destination);
      this.source.connect(delay); delay.connect(filter); filter.connect(wet); wet.connect(this.destination);
      filter.connect(feedback); feedback.connect(delay); this.nodes.push(dry,delay,wet,feedback);
    }
  }
  close() {
    if (this.disposed) return;
    this.disposed = true; this.source.disconnect(); this.nodes.forEach(n => n.disconnect());
    this.oscillator?.stop(); this.destination.stream.getTracks().forEach(t => t.stop());
    void this.context.close().catch(() => {});
  }
}
