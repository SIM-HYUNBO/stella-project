import { spokenAIText, speechChunks } from './ai-voice-text';
import type { AIVoiceGender } from './natural-ai-voice';

/** Device speech is a no-download fallback, not an additional cloud TTS service. */
export function systemAIReadAloud(text: string, gender: AIVoiceGender, started: () => void, ended: () => void, failed: (message: string) => void) {
  if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
    failed('이 기기에서 목소리를 재생하지 못했어. 브라우저나 앱을 다시 열고 시도해 줘.');
    return () => {};
  }
  const synth = window.speechSynthesis;
  const chunks = speechChunks(spokenAIText(text), 160);
  let cancelled = false, index = 0, timer: ReturnType<typeof setTimeout> | null = null;
  let utterance: SpeechSynthesisUtterance | null = null;
  const clear = () => { if (timer) clearTimeout(timer); timer = null; };
  const error = () => { if (cancelled) return; cancelled = true; clear(); synth.cancel(); failed('기기 음성이 시작되지 않았어. 소리 설정을 확인하고 읽어주기를 다시 눌러 줘.'); };
  const next = () => {
    if (cancelled) return;
    if (index >= chunks.length) { clear(); ended(); return; }
    const current = new SpeechSynthesisUtterance(chunks[index++]);
    utterance = current;
    current.lang = 'ko-KR'; current.rate = 0.95; current.volume = 1;
    const voices = synth.getVoices().filter(v => /^ko(?:-|_)/i.test(v.lang));
    // Device APIs do not expose gender reliably; only select it when named.
    const preferred = gender === 'male' ? /InJoon|인준|Hyunsu|현수|HyunWoo|현우/i : /SunHi|선희|Heami|혜미|Yuna|유나|Sora|소라/i;
    current.voice = voices.find(v => preferred.test(v.name)) || voices.find(v => /natural|enhanced|premium|Google|Microsoft/i.test(v.name)) || voices[0] || null;
    current.onstart = () => { if (cancelled || utterance !== current) return; clear(); started(); };
    current.onend = () => { if (cancelled || utterance !== current) return; clear(); next(); };
    current.onerror = () => { if (utterance === current) error(); };
    clear(); timer = setTimeout(error, 12000);
    try { synth.speak(current); synth.resume(); } catch { error(); }
  };
  synth.cancel(); next();
  return () => { cancelled = true; clear(); utterance = null; synth.cancel(); };
}
