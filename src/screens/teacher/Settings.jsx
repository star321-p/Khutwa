import { useEffect, useState } from 'react';
import { useStore, useT, actions } from '../../store.js';
import { Toggle } from '../../components.jsx';
import { requestPermissions } from '../../cap.js';
import SecurityCard from '../SecurityCard.jsx';
import { getApiKey, setApiKey } from '../../apiSampler.js';
import { cap, sampler } from '../../cap.js';
import { loadSample, removeSample } from '../../sample.js';

export default function Settings() {
  const { t, lang } = useT();
  const s = useStore((x) => x.meta.settings);
  const schoolCode = useStore((x) => x.meta.schoolCode);
  const me = useStore((x) => x.accounts[x.session.accountId]);
  const hasSample = useStore((x) => x.students.some((st) => st.sample));
  const [perm, setPerm] = useState(null);
  const setKw = (k, v) => actions.updateSettings({ [k]: { ...s[k], [lang]: v } });

  return (
    <>

      <div className="card">
        <div className="section-title" style={{ marginTop: 0 }}>🤖 {t('aiAssistant')}</div>
        <Toggle label={t('aiReplies')} hint={t('aiRepliesHint')} on={s.aiReplies} onChange={(v) => actions.updateSettings({ aiReplies: v })} />
        <Toggle label={t('aiSimplify')} on={s.aiSimplify} onChange={(v) => actions.updateSettings({ aiSimplify: v })} />
        <button className="btn block" style={{ marginTop: 10 }}
          onClick={async () => setPerm(await requestPermissions(['sample', 'dictation', 'tts']))}>
          🔓 {t('enableAi')}
        </button>
        {perm && <div className="small muted" style={{ marginTop: 6 }}>{Object.entries(perm).map(([k, v]) => `${k}: ${v}`).join(' • ')}</div>}
      </div>
      <ApiKeyCard />

      <div className="card">
        <div className="section-title" style={{ marginTop: 0 }}>🎙️ {t('voiceCapture')}</div>
        <label className="field"><span>{t('startKeyword')}</span>
          <input id="kw-start" className="input" value={s.startKeyword?.[lang] || ''} onChange={(e) => setKw('startKeyword', e.target.value)} /></label>
        <label className="field"><span>{t('stopKeyword')}</span>
          <input id="kw-stop" className="input" value={s.stopKeyword?.[lang] || ''} onChange={(e) => setKw('stopKeyword', e.target.value)} /></label>
      </div>

      <div className="card">
        <Toggle label={t('photosAllowed')} on={s.photosAllowed} onChange={(v) => actions.updateSettings({ photosAllowed: v })} />
        <Toggle label={t('speakAloud')} on={s.tts} onChange={(v) => actions.updateSettings({ tts: v })} />
      </div>

      {me?.admin && schoolCode && (
        <div className="card">
          <div className="section-title" style={{ marginTop: 0 }}>🏫 {t('schoolCode')}</div>
          <div className="code-badge" style={{ fontSize: 24 }}>{schoolCode}</div>
          <div className="small muted" style={{ marginTop: 6 }}>{lang === 'ar' ? 'شاركيه فقط مع المعلمات اللواتي تريدين إضافتهن.' : 'Share it only with teachers you want to add.'}</div>
        </div>
      )}

      <div className="card">
        <div className="section-title" style={{ marginTop: 0 }}>🧪 {t('loadSample')}</div>
        <div className="small muted" style={{ marginBottom: 10 }}>{t('sampleNote')}</div>
        {hasSample
          ? <button className="btn block danger" onClick={removeSample}>🗑️ {t('removeSample')}</button>
          : <button className="btn primary block" onClick={loadSample}>🧪 {t('loadSample')}</button>}
      </div>

      <SecurityCard />
      <p className="small muted center">{t('appName')} • v2.0</p>
    </>
  );
}

/** Anthropic API key for AI outside claude.ai (GitHub Pages, Android). Saved on this device only. */
function ApiKeyCard() {
  const { lang } = useT();
  const ar = lang === 'ar';
  const [onClaude, setOnClaude] = useState(null);
  const [key, setKey] = useState('');
  const [saved, setSaved] = useState(!!getApiKey());
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { cap('sample').then((s) => setOnClaude(!!s)); }, []);
  const test = async () => {
    setBusy(true); setMsg('');
    try {
      const s = await sampler();
      const r = await s.json('Reply with only this JSON: {"ok": true}', { modelTier: 'quick' });
      setMsg(r?.ok ? (ar ? '✅ الذكاء الاصطناعي يعمل على هذا الجهاز.' : '✅ AI works on this device.') : (ar ? '⚠️ رد غير متوقع.' : '⚠️ Unexpected reply.'));
    } catch (e) {
      const st = e?.status;
      setMsg(st === 401 ? (ar ? '⛔ المفتاح غير صحيح.' : '⛔ The key is not valid.') : st === 429 ? (ar ? '⏳ تم تجاوز الحد، حاولي بعد قليل.' : '⏳ Rate limited, try again shortly.') : `⚠️ ${e?.message || e?.code || 'error'}`);
    }
    setBusy(false);
  };
  if (onClaude) return null; // on claude.ai the AI is built in
  return (
    <div className="card">
      <div className="section-title" style={{ marginTop: 0 }}>🔑 {ar ? 'تشغيل الذكاء الاصطناعي هنا (مفتاح Anthropic API)' : 'Turn on AI here (Anthropic API key)'}</div>
      <div className="small muted" style={{ marginBottom: 10 }}>
        {ar ? 'هذه النسخة (GitHub أو تطبيق الأندرويد) لا تحتوي ذكاءً اصطناعيًا مدمجًا. ضعي مفتاح API من console.anthropic.com ليعمل الرد على الطالب وتبسيط التعليمات ورسائل التشجيع. يُحفظ المفتاح على هذا الجهاز فقط ولا يُرفع إلى أي مكان آخر. استخدمي مفتاحًا بحدّ إنفاق، ولا تستخدميه على جهاز مشترك.' : 'This version (GitHub or Android) has no built-in AI. Add an API key from console.anthropic.com to turn on student replies, instruction simplifying and encouragement. The key is saved on this device only and sent only to Anthropic. Use a key with a spending limit, and not on a shared device.'}
      </div>
      {saved ? (
        <div className="row">
          <span className="pill ok grow">🔑 {ar ? 'مفتاح محفوظ على هذا الجهاز' : 'Key saved on this device'}</span>
          <button className="btn" disabled={busy} onClick={test}>{busy ? '…' : (ar ? '🧪 اختبار' : '🧪 Test')}</button>
          <button className="btn danger" onClick={() => { setApiKey(''); setSaved(false); setMsg(''); }}>{ar ? 'حذف' : 'Remove'}</button>
        </div>
      ) : (
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (key.trim().startsWith('sk-ant-')) { setApiKey(key); setKey(''); setSaved(true); setMsg(''); } else setMsg(ar ? '⚠️ المفتاح يبدأ بـ sk-ant-' : '⚠️ Keys start with sk-ant-'); }}>
          <input id="api-key" className="input grow" type="password" dir="ltr" autoComplete="off" placeholder="sk-ant-…" value={key} onChange={(e) => setKey(e.target.value)} />
          <button className="btn primary" type="submit" disabled={!key.trim()}>{ar ? 'حفظ' : 'Save'}</button>
        </form>
      )}
      {msg && <div className="small" style={{ marginTop: 8, fontWeight: 700 }}>{msg}</div>}
    </div>
  );
}
