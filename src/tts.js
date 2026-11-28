// Speak text aloud. Uses the native Android TTS (Capacitor plugin) when available,
// falls back to the browser's speechSynthesis.
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

export async function speak(text, lang = 'ar') {
  const locale = lang === 'ar' ? 'ar-SA' : 'en-US';
  try {
    if (Capacitor.isNativePlatform()) {
      await TextToSpeech.stop().catch(() => {});
      await TextToSpeech.speak({ text, lang: locale, rate: 0.85, pitch: 1.0, volume: 1.0 });
      return;
    }
  } catch (e) { /* fall through */ }
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale;
    u.rate = 0.85;
    const v = synth.getVoices().find((x) => x.lang?.toLowerCase().startsWith(lang));
    if (v) u.voice = v;
    synth.speak(u);
  } catch (e) { /* ignore */ }
}

export function vibrate(ms = 40) {
  try { navigator.vibrate?.(ms); } catch (e) { /* ignore */ }
}

// Gentle two-tone chime for teacher notifications (no audio files needed).
export function chime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.type = 'sine';
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.18);
      o.stop(ctx.currentTime + i * 0.18 + 0.32);
    });
  } catch (e) { /* ignore */ }
}
