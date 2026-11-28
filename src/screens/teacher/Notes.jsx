import { useState } from 'react';
import { useStore, useT, actions, todayStr, stratKey } from '../../store.js';
import { CALM_STRATEGIES } from '../../data/seed.js';
import { StudentChips, Seg, PhotoButton, fmtTime } from '../../components.jsx';
import { findNegative } from '../../report.js';

const TYPES = { note: '📝', stress: '🌧️', calm: '🌬️', achievement: '🌟' };

export default function Notes({ studentId, setStudentId }) {
  const { t, L, lang } = useT();
  const students = useStore((s) => s.students);
  const today = todayStr();
  const obs = useStore((s) => s.observations.filter((o) => o.studentId === studentId && todayStr(new Date(o.ts)) === today));
  const strategies = useStore((s) => s.strategies[stratKey(studentId, today)] || []);
  const photos = useStore((s) => s.photos.filter((p) => p.studentId === studentId && p.date === today));
  const photosAllowed = useStore((s) => s.meta.settings.photosAllowed);
  const [type, setType] = useState('note');
  const [text, setText] = useState('');
  const [caption, setCaption] = useState('');
  const neg = findNegative(text);

  return (
    <>
      <StudentChips students={students} value={studentId} onChange={setStudentId} />

      <div className="card">
        <div className="section-title">➕ {t('addObservation')}</div>
        <Seg value={type} onChange={setType} options={[
          { value: 'note', label: `📝 ${t('obsNote')}` }, { value: 'achievement', label: `🌟 ${t('obsAchievement')}` },
          { value: 'stress', label: `🌧️ ${t('obsStress')}` }, { value: 'calm', label: `🌬️ ${t('obsCalm')}` },
        ]} />
        <div style={{ height: 10 }} />
        <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('observation') + '…'} />
        {neg.length > 0 && <div className="warn-box">⚠️ {t('negativeWarning')} <b>{neg.join('، ')}</b></div>}
        <div style={{ height: 10 }} />
        <button className="btn primary block" disabled={!text.trim()} onClick={() => { actions.addObservation(studentId, type, text.trim()); setText(''); }}>{t('save')}</button>
      </div>

      {obs.length > 0 && (
        <>
          <div className="section-title">📋 {t('today')}</div>
          {obs.map((o) => (
            <div key={o.id} className="list-item">
              <span style={{ fontSize: 24 }}>{TYPES[o.type]}</span>
              <div className="grow">{L(o.text)}<div className="small muted">{fmtTime(o.ts, lang)}</div></div>
              <button className="iconbtn sm" onClick={() => actions.deleteObservation(o.id)}>🗑️</button>
            </div>
          ))}
        </>
      )}

      <div className="section-title">🌬️ {t('strategiesUsed')}</div>
      <div className="quick">
        {CALM_STRATEGIES.map((s) => (
          <button key={s.id} className={strategies.includes(s.id) ? 'on' : ''} onClick={() => actions.toggleStrategy(studentId, s.id)}>
            <span className="e">{s.emoji}</span>{s[lang]}
          </button>
        ))}
      </div>

      <div className="section-title">📷 {t('photos')}</div>
      {!photosAllowed ? <div className="warn-box">{t('photosDisabled')}</div> : (
        <>
          <div className="row" style={{ marginBottom: 10 }}>
            <input className="input grow" placeholder={t('caption')} value={caption} onChange={(e) => setCaption(e.target.value)} />
            <PhotoButton className="btn primary" label={t('add')} max={720} onPick={(d) => { actions.addPhoto(studentId, d, caption); setCaption(''); }} />
          </div>
          <div className="photo-grid">
            {photos.map((p) => (
              <figure key={p.id}>
                <img src={p.dataUrl} alt="" />
                <button className="iconbtn sm del" onClick={() => actions.deletePhoto(p.id)}>🗑️</button>
                {p.caption && <figcaption>{p.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </>
      )}
    </>
  );
}
