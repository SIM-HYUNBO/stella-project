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

export function playKeycapClick(context: AudioContext, sound: KeycapSound, pitch = 1, delay = 0) {
  const now = context.currentTime + delay;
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

const keyboardDown: KeycapSound = {
  clickFreq: 2900, clickQ: 1.1, clickVol: 0.36,
  thumpStart: 445, thumpEnd: 215, thumpDecay: 0.029, thumpVol: 0.28,
};
const keyboardUp: KeycapSound = {
  clickFreq: 4100, clickQ: 1.45, clickVol: 0.23,
  thumpStart: 680, thumpEnd: 345, thumpDecay: 0.018, thumpVol: 0.10,
};

export type KeycapMaterial = "pebble" | "wood" | "glass" | "jelly";

const materials: Record<KeycapMaterial, { down: KeycapSound; up: KeycapSound }> = {
  pebble: { down: keyboardDown, up: keyboardUp },
  wood: {
    down: { clickFreq: 1550, clickQ: 1.2, clickVol: .25, thumpStart: 325, thumpEnd: 220, thumpDecay: .046, thumpVol: .29 },
    up: { clickFreq: 2100, clickQ: 1.3, clickVol: .18, thumpStart: 425, thumpEnd: 290, thumpDecay: .028, thumpVol: .14 },
  },
  glass: {
    down: { clickFreq: 5300, clickQ: 2.3, clickVol: .34, thumpStart: 1560, thumpEnd: 1460, thumpDecay: .046, thumpVol: .13 },
    up: { clickFreq: 6100, clickQ: 2.6, clickVol: .22, thumpStart: 1920, thumpEnd: 1800, thumpDecay: .026, thumpVol: .08 },
  },
  jelly: {
    down: { clickFreq: 970, clickQ: .7, clickVol: .13, thumpStart: 470, thumpEnd: 115, thumpDecay: .075, thumpVol: .29 },
    up: { clickFreq: 1800, clickQ: .9, clickVol: .15, thumpStart: 245, thumpEnd: 520, thumpDecay: .046, thumpVol: .17 },
  },
};

export async function playPebbleKeycap(pitch = 1, stroke?: "down" | "up" | "tap", material: KeycapMaterial = "pebble"): Promise<void> {
  try {
    const Context = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    const context = keypadAudio ??= new Context();
    if (context.state !== "running") await context.resume();
    const { down, up } = materials[material];
    if (stroke === "tap") {
      playKeycapClick(context, down, pitch);
      playKeycapClick(context, up, pitch, 0.09);
    } else {
      playKeycapClick(context, stroke === "down" ? down : stroke === "up" ? up : pebbleKeycapSound, pitch);
    }
  } catch {
    // Pressing a key still works when audio is unavailable.
  }
}
