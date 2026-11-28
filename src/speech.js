// One speech-to-text interface over three engines:
//  1. claude.ai `dictation` capability (the published website),
//  2. the phone's own recognizer in the Android app (Capacitor plugin),
//  3. the browser's Web Speech API (Chrome, when opened directly).
// Only words are produced; no audio is stored.
import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { cap } from './cap.js';

function emitter() {
  const subs = { partial: new Set(), final: new Set(), state: new Set(), audio: new Set() };
  return {
    subs,
    on: (k) => (fn) => { subs[k].add(fn); return () => subs[k].delete(fn); },
    emit: (k, v, r) => subs[k].forEach((fn) => fn(v, r)),
  };
}

let cached;
export function getRecognizer() {
  if (!cached) cached = pick();
  return cached;
}

async function pick() {
  // 1. claude.ai dictation
  const d = await cap('dictation');
  if (d) {
    return {
      kind: 'claude',
      start: (lang) => d.start({ language: lang }), // call straight from the click
      stop: () => d.stop(),
      onPartial: (fn) => d.onPartial(({ text }) => fn(text)),
      onFinal: (fn) => d.onFinal(({ text }) => fn(text)),
      onState: (fn) => d.onState(({ state, reason }) => fn(state === 'idle' ? 'idle' : 'listening', reason)),
    };
  }

  // 2. Android app: native recognizer, restarted after each pause so listening stays on
  if (Capacitor.isNativePlatform()) {
    try {
      const { available } = await SpeechRecognition.available();
      if (available) {
        const e = emitter();
        let active = false;
        let last = '';
        let locale = 'ar-SA';
        const run = async () => {
          try { await SpeechRecognition.start({ language: locale, partialResults: true, popup: false, maxResults: 1 }); } catch (err) { /* restarted below */ }
        };
        SpeechRecognition.addListener('partialResults', ({ matches }) => { last = matches?.[0] || ''; if (last) e.emit('partial', last); });
        SpeechRecognition.addListener('listeningState', ({ status }) => {
          if (status === 'stopped') {
            if (last) { e.emit('final', last); last = ''; }
            if (active) setTimeout(run, 250); else e.emit('state', 'idle');
          }
        });
        return {
          kind: 'native',
          start: async (lang) => {
            locale = lang === 'en' ? 'en-US' : 'ar-SA';
            const p = await SpeechRecognition.requestPermissions().catch(() => null);
            if (p && p.speechRecognition && p.speechRecognition !== 'granted') throw { code: 'not_granted' };
            active = true;
            e.emit('state', 'listening');
            run();
          },
          stop: async () => { active = false; try { await SpeechRecognition.stop(); } catch (err) { /* ignore */ } e.emit('state', 'idle'); },
          onPartial: e.on('partial'),
          onFinal: e.on('final'),
          onState: e.on('state'),
        };
      }
    } catch (err) { /* fall through */ }
    return null;
  }

  // 3. Browser Web Speech API (not inside the claude.ai frame, where the microphone is blocked)
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  if (SR && !window.claude) {
    const e = emitter();
    let rec = null;
    let active = false;
    return {
      kind: 'browser',
      start: (lang) => {
        active = true;
        rec = new SR();
        rec.lang = lang === 'en' ? 'en-US' : 'ar-SA';
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (ev) => {
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const txt = ev.results[i][0].transcript;
            if (ev.results[i].isFinal) e.emit('final', txt); else e.emit('partial', txt);
          }
        };
        let lastErr = null;
        rec.onaudiostart = () => e.emit('audio', true);
        rec.onspeechstart = () => e.emit('audio', 'speech');
        rec.onend = () => {
          if (active) { try { rec.start(); } catch (err) { /* ignore */ } }
          else e.emit('state', 'idle', lastErr);
        };
        // Chrome error codes: not-allowed, service-not-allowed, network, audio-capture,
        // language-not-supported, no-speech, aborted, bad-grammar. The first five stop listening.
        rec.onerror = (ev) => {
          const map = { 'not-allowed': 'not_granted', 'service-not-allowed': 'service_blocked', network: 'network', 'audio-capture': 'no_mic', 'language-not-supported': 'lang_unsupported' };
          if (map[ev.error]) { lastErr = map[ev.error]; active = false; }
        };
        rec.start();
        e.emit('state', 'listening');
        return Promise.resolve();
      },
      stop: () => { active = false; try { rec?.stop(); } catch (err) { /* ignore */ } return Promise.resolve(); },
      onPartial: e.on('partial'),
      onFinal: e.on('final'),
      onState: e.on('state'),
      onAudio: e.on('audio'),
    };
  }
  return null;
}
