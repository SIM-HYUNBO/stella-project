// Two overlapping, smoothly windowed delay heads shift pitch without changing speech speed.
export class VoicePitchShifter {
  constructor(rate) {
    this.window = Math.round(rate * 0.07);
    this.buffer = new Float32Array(this.window * 2 + 256);
    this.write = 0;
    this.phase = 0.25;
    this.ratio = 1;
  }
  read(delay) {
    const length = this.buffer.length;
    let position = (this.write - delay + length) % length;
    const index = Math.floor(position), mix = position - index;
    return this.buffer[index] * (1 - mix) + this.buffer[(index + 1) % length] * mix;
  }
  process(input, output, semitones) {
    const target = Math.pow(2, Math.max(-9, Math.min(9, Number.isFinite(semitones) ? semitones : 0)) / 12);
    for (let i = 0; i < output.length; i++) {
      const sample = input ? input[i] || 0 : 0;
      this.buffer[this.write] = sample;
      this.ratio += 0.001 * (target - this.ratio);
      const a = this.phase, b = (a + 0.5) % 1;
      const weight = Math.sin(Math.PI * a) ** 2;
      output[i] = this.read(32 + a * this.window) * weight + this.read(32 + b * this.window) * (1 - weight);
      this.phase = (this.phase + (1 - this.ratio) / this.window + 1) % 1;
      this.write = (this.write + 1) % this.buffer.length;
    }
  }
}
if (typeof registerProcessor === "function") {
  class CallPitchProcessor extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{ name: "semitones", defaultValue: 4, minValue: -9, maxValue: 9, automationRate: "k-rate" }]; }
    constructor() { super(); this.shifter = new VoicePitchShifter(sampleRate); }
    process(inputs, outputs, parameters) {
      const output = outputs[0]?.[0];
      if (output) this.shifter.process(inputs[0]?.[0], output, parameters.semitones[0]);
      return true;
    }
  }
  registerProcessor("wagie-call-pitch-v1", CallPitchProcessor);
}
