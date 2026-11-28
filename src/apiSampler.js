// AI outside claude.ai (GitHub Pages, Android app): calls the Claude API directly with an Anthropic API
// key that the teacher saves on THIS device only (browser storage). The key is never synced, never put
// in the code or the repository, and is sent only to Anthropic's API.
import Anthropic from '@anthropic-ai/sdk';

const STORE = 'khutwa-anthropic-key';
export const getApiKey = () => { try { return localStorage.getItem(STORE) || ''; } catch (e) { return ''; } };
export const setApiKey = (k) => { try { k ? localStorage.setItem(STORE, k.trim()) : localStorage.removeItem(STORE); } catch (e) { /* ignore */ } };

function parseJson(text) {
  const clean = text.replace(/```(?:json)?/g, '').trim();
  const a = clean.indexOf('{'), b = clean.lastIndexOf('}');
  if (a < 0 || b < a) throw { code: 'invalid_json', text };
  return JSON.parse(clean.slice(a, b + 1));
}

let cached = null;
/** Same shape as claude.ai's `sample` capability: { json(prompt, {modelTier}) }. */
export function apiSampler(apiKey) {
  if (cached?.key === apiKey) return cached.api;
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const api = {
    async json(prompt, opts = {}) {
      const res = await client.beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 4000,
        output_config: { effort: opts.modelTier === 'quick' ? 'low' : 'medium' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        messages: [{ role: 'user', content: prompt }],
      });
      if (res.stop_reason === 'refusal') throw { code: 'refusal' };
      const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
      return parseJson(text);
    },
  };
  cached = { key: apiKey, api };
  return api;
}
