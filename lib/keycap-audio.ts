export type KeycapSound = {
  clickFreq: number;
  clickQ: number;
  clickVol: number;
  thumpStart: number;
  thumpEnd: number;
  thumpDecay: number;
  thumpVol: number;
};

export const pebbleKeycapSound: KeycapSound = {
  clickFreq: 2200,
  clickQ: 0.6,
  clickVol: 0.16,
  thumpStart: 160,
  thumpEnd: 50,
  thumpDecay: 0.07,
  thumpVol: 0.13,
};

export function playKeycapClick(context: AudioContext, sound: KeycapSound, pitch = 1) {
  const now = context.currentTime;
  const clickDuration = 0.004;
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * clickDuration), context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = (Math.random() * 2 - 1) * Math.exp(-i / (samples.length * 0.4));
  }

  const click = context.createBufferSource();
  click.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = sound.clickFreq * pitch;
  filter.Q.value = sound.clickQ;
  const clickGain = context.createGain();
  clickGain.gain.setValueAtTime(sound.clickVol, now);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + clickDuration);
  click.connect(filter);
  filter.connect(clickGain);
  clickGain.connect(context.destination);
  click.start(now);

  const thump = context.createOscillator();
  thump.type = "sine";
  thump.frequency.setValueAtTime(sound.thumpStart * pitch, now);
  thump.frequency.exponentialRampToValueAtTime(sound.thumpEnd * pitch, now + sound.thumpDecay);
  const thumpGain = context.createGain();
  thumpGain.gain.setValueAtTime(sound.thumpVol, now);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + sound.thumpDecay + 0.01);
  thump.connect(thumpGain);
  thumpGain.connect(context.destination);
  thump.start(now);
  thump.stop(now + sound.thumpDecay + 0.02);
}

let keypadAudio: AudioContext | undefined;

export async function playPebbleKeycap(): Promise<void> {
  try {
    const Context = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    const context = keypadAudio ??= new Context();
    if (context.state !== "running") await context.resume();
    playKeycapClick(context, pebbleKeycapSound);
  } catch {
    // PIN entry remains available when audio is unavailable.
  }
}

const typingInputTypes = new Set([
  "insertText",
  "insertCompositionText",
  "deleteContentBackward",
  "deleteContentForward",
  "deleteWordBackward",
  "deleteWordForward",
]);

export function playChatTypingSound(event: Event) {
  if (!typingInputTypes.has((event as InputEvent).inputType)) return;
  try {
    if (localStorage.getItem("soundEnabled") === "false") return;
  } catch {
    // The input can still accept text when storage is unavailable.
    return;
  }
  void playPebbleKeycap();
}
