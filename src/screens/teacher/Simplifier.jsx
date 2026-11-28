import { useState } from 'react';
import { useStore, useT, actions } from '../../store.js';
import { simplify, iconFor, EXAMPLES, detectLang } from '../../simplifier.js';
import { StudentChips, Seg, IconPicker, Modal, fmtTime } from '../../components.jsx';

export default function Simplifier({ studentId, setStudentId }) {
  const { t, L, lang } = useT();
  const students = useStore((s) => s.students);
  const student = students.find((s) => s.id === studentId);
  const history = useStore((s) => s.instructions.filter((i) => i.studentId === studentId).slice(-5).reverse());
  const [text, setText] = useState('');
  const [level, setLevel] = useState(null);
  const [steps, setSteps] = useState(null);
  const [iconFor_, setIconFor] = useState(null);
  const [sent, setSent] = useState(false);
  const lvl = level ?? student?.level ?? 2;

  const run = () => {
    const names = student ? [student.name.ar, student.name.en] : [];
    setSteps(simplify(text, { level: lvl, names }).steps);
    setSent(false);
  };
  const upd = (i, patch) => setSteps(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= steps.length) return;
    const n = [...steps];
    [n[i], n[j]] = [n[j], n[i]];
    setSteps(n);
  };
  const dirFor = (s) => (detectLang(s) === 'ar' ? 'rtl' : 'ltr');

  return (
    <>
      <StudentChips students={students} value={studentId} onChange={(id) => { setStudentId(id); setLevel(null); }} />

      <div className="card">
        <label className="field"><span>{t('original')}</span>
          <textarea className="textarea" value={text} dir={text ? dirFor(text) : 'auto'} onChange={(e) => setText(e.target.value)}
            placeholder={lang === 'ar' ? 'اكتب التعليمات الطويلة هنا…' : 'Type the long instruction here…'} />
        </label>
        <div className="row wrap small" style={{ marginTop: -6, marginBottom: 12 }}>
          <span className="muted">{t('example')}:</span>
          <button className="pill primary" onClick={() => setText(EXAMPLES.ar)}>العربية</button>
          <button className="pill primary" onClick={() => setText(EXAMPLES.en)}>English</button>
        </div>
        <div className="field"><span>{t('languageLevel')} — {L(student?.name)}</span>
          <Seg value={lvl} onChange={setLevel} options={[1, 2, 3].map((v) => ({ value: v, label: t('level' + v) }))} />
        </div>
        <div className="small muted" style={{ marginBottom: 12 }}>
          {t('instructionStyle')}: <b>{t(student?.style === 'list' ? 'styleList' : 'styleOne')}</b> • {t('showPictures')}: <b>{student?.showPictures !== false ? '✓' : '✗'}</b>
        </div>
        <button className="btn primary block lg" onClick={run} disabled={!text.trim()}>✨ {t('simplify')}</button>
      </div>

      {steps && (
        <div className="card">
          <div className="section-title">{t('simplifiedSteps')}</div>
          {steps.map((s, i) => (
            <div key={i} className="sched-row">
              <b className="muted" style={{ width: 18 }}>{i + 1}</b>
              <button className="iconbtn" style={{ fontSize: 28 }} onClick={() => setIconFor(i)}>{s.emoji}</button>
              <input className="input grow" dir={dirFor(s.text)} value={s.text}
                onChange={(e) => upd(i, { text: e.target.value })}
                onBlur={(e) => s.emoji === '⭐' && upd(i, { emoji: iconFor(e.target.value) })} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <button className="iconbtn sm" onClick={() => move(i, -1)}>▲</button>
                <button className="iconbtn sm" onClick={() => move(i, 1)}>▼</button>
              </div>
              <button className="iconbtn sm" onClick={() => setSteps(steps.filter((_, j) => j !== i))}>🗑️</button>
            </div>
          ))}
          <button className="btn block" onClick={() => setSteps([...steps, { text: '', emoji: '⭐' }])}>＋ {t('addStep')}</button>
          <div style={{ height: 10 }} />
          <button className="btn ok block lg" disabled={sent || !steps.some((s) => s.text.trim())}
            onClick={() => { actions.sendInstruction(studentId, text, steps.filter((s) => s.text.trim())); setSent(true); }}>
            {sent ? t('sent') : `📤 ${t('sendToStudent')}`}
          </button>
        </div>
      )}

      {history.length > 0 && (
        <>
          <div className="section-title">{t('sentInstructions')}</div>
          {history.map((h) => {
            const done = h.steps.filter((s) => s.done).length;
            return (
              <div key={h.id} className="list-item">
                <div className="grow">
                  <div style={{ fontWeight: 700 }}>{h.steps.map((s) => s.emoji).join(' ')}</div>
                  <div className="small muted" dir={dirFor(h.steps[0]?.text || '')}>{h.steps.map((s) => s.text).join(' → ')}</div>
                </div>
                <span className={`pill ${done === h.steps.length ? 'ok' : 'warn'}`}>{done}/{h.steps.length}</span>
                <span className="small muted">{fmtTime(h.ts, lang)}</span>
              </div>
            );
          })}
        </>
      )}

      {iconFor_ != null && (
        <Modal onClose={() => setIconFor(null)}>
          <h2>{t('chooseIcon')}</h2>
          <IconPicker value={steps[iconFor_].emoji} onChange={(e) => { upd(iconFor_, { emoji: e }); setIconFor(null); }} />
        </Modal>
      )}
    </>
  );
}
