import { useState } from 'react';
import { useStore, useT, actions } from '../../store.js';
import { Toggle } from '../../components.jsx';
import { requestPermissions } from '../../cap.js';
import SecurityCard from '../SecurityCard.jsx';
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

      <div className="card">
        <div className="section-title" style={{ marginTop: 0 }}>🎙️ {t('voiceCapture')}</div>
        <label className="field"><span>{t('startKeyword')}</span>
          <input id="kw-start" className="input" value={s.startKeyword?.[lang] || ''} onChange={(e) => setKw('startKeyword', e.target.value)} /></label>
        <label className="field"><span>{t('stopKeyword')}</span>
          <input id="kw-stop" className="input" value={s.stopKeyword?.[lang] || ''} onChange={(e) => setKw('stopKeyword', e.target.value)} /></label>
      </div>

      <div className="card">
        <Toggle label={`📷 ${t('movementCheck')}`} hint={t('movementCheckHint')} on={!!s.movementCheck} onChange={(v) => actions.updateSettings({ movementCheck: v })} />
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
