// Speak text aloud: Claude voice on claude.ai (tts capability), native Android TTS in the app,
// otherwise the browser's speechSynthesis. Resolves roughly when speaking ends.
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { cap } from './cap.js';

let claudeTts = null;
cap('tts').then((t) => { claudeTts = t; });

const estimate = (text) => Math.max(1800, (text || '').length * 85);

export async function speak(text, lang = 'ar') {
  if (!text) return;
  const locale = lang === 'ar' ? 'ar-SA' : 'en-US';
  if (claudeTts) {
    try { await claudeTts.speak(text, { language: lang === 'ar' ? 'ar' : 'en', rate: 0.9 }); return; } catch (e) { /* fall through */ }
  }
  try {
    if (Capacitor.isNativePlatform()) {
      await TextToSpeech.stop().catch(() => {});
      await TextToSpeech.speak({ text, lang: locale, rate: 0.85, pitch: 1.0, volume: 1.0 });
      return;
    }
  } catch (e) { /* fall through */ }
  try {
    const synth = window.speechSynthesis;
    if (!synth) return new Promise((r) => setTimeout(r, estimate(text)));
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale;
    u.rate = 0.85;
    const v = synth.getVoices().find((x) => x.lang?.toLowerCase().startsWith(lang));
    if (v) u.voice = v;
    await new Promise((resolve) => {
      u.onend = resolve;
      u.onerror = resolve;
      setTimeout(resolve, estimate(text) + 2000);
      synth.speak(u);
    });
  } catch (e) { /* ignore */ }
}

export function stopSpeaking() {
  try { claudeTts?.stop(); } catch (e) { /* ignore */ }
  try { window.speechSynthesis?.cancel(); } catch (e) { /* ignore */ }
}

export function vibrate(ms = 40) {
  try { navigator.vibrate?.(ms); } catch (e) { /* ignore */ }
}

// Gentle two-tone chime (no audio files needed). `urgent` plays a repeated, clearer tone.
export function chime(urgent = false) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const notes = urgent ? [880, 660, 880, 660, 880, 660] : [660, 880];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.type = 'sine';
      const t0 = ctx.currentTime + i * 0.22;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(urgent ? 0.25 : 0.15, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.32);
    });
  } catch (e) { /* ignore */ }
}
