// Thin wrappers around the claude.ai page capabilities (db, user, sample, dictation, tts, assets).
// Every one resolves null when the page runs elsewhere (Android app, local dev), so callers
// always keep a fallback.
const cache = {};
export function cap(name) {
  if (!cache[name]) {
    cache[name] = (async () => {
      try {
        if (typeof window === 'undefined' || !window.claude?.use) return null;
        return (await window.claude.use(name)) || null;
      } catch (e) {
        return null;
      }
    })();
  }
  return cache[name];
}

/** Ask once (from a click) for the AI, voice and microphone permissions. */
export async function requestPermissions(names) {
  try {
    const p = await cap('permissions');
    if (p?.request) return await p.request(names);
  } catch (e) { /* ignore */ }
  return null;
}
