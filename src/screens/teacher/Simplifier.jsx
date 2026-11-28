import { useEffect, useRef, useState } from 'react';
import { useStore, useT, actions, getState } from '../../store.js';
import { iconFor, EXAMPLES, detectLang } from '../../simplifier.js';
import { aiSimplify } from '../../ai.js';
import { getRecognizer } from '../../speech.js';
import { Avatar, IconPicker, Modal, Toggle, fmtTime } from '../../components.jsx';

const LS_ICON = { pictures: '🖼️', video: '🎬', flashcards: '🃏' };

// Normalize Arabic/English words so spoken keywords match despite spelling variants.
const norm = (w) => (w || '').toLowerCase()
  .replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/[^\p{L}\p{N}]+/gu, '');
function findPhrase(words, phrase) {
  const kw = (phrase || '').split(/\s+/).map(norm).filter(Boolean);
  if (!kw.length) return -1;
  const nw = words.map(norm);
  for (let i = 0; i + kw.length <= nw.length; i++) if (kw.every((k, j) => nw[i + j] === k)) return i;
  return -1;
}
const kwLen = (phrase) => (phrase || '').split(/\s+/).filter(Boolean).length;

export default function Simplifier({ studentId }) {
  const { t, L, lang } = useT();
  const students = useStore((s) => s.students);
  const settings = useStore((s) => s.meta.settings);
  const history = useStore((s) => s.instructions.slice(-6).reverse());
  const [to, setTo] = useState(() => getState().students.map((s) => s.id)); // whole class by default
  const [text, setText] = useState('');
  const [groups, setGroups] = useState(null); // [{key, studentIds, lang, level, style, steps, by}]
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');
  const [iconFor_, setIconFor] = useState(null);
  const [autoSend, setAutoSend] = useState(true);

  const recipients = students.filter((s) => to.includes(s.id));
  const toggleTo = (id) => setTo(to.includes(id) ? to.filter((x) => x !== id) : [...to, id]);

  // One AI call per distinct (language, level, learning style) among the recipients.
  const simplifyFor = async (instruction, ids) => {
    const st = getState().students.filter((s) => ids.includes(s.id));
    const byKey = {};
    st.forEach((s) => {
      const k = `${s.lang || 'ar'}|${s.level || 2}|${s.learningStyle || 'pictures'}`;
      (byKey[k] = byKey[k] || []).push(s);
    });
    const names = st.flatMap((s) => [s.name.ar, s.name.en]);
    const out = [];
    for (const [key, list] of Object.entries(byKey)) {
      const [lg, lvl, style] = key.split('|');
      const r = await aiSimplify({ text: instruction, level: Number(lvl), lang: lg, style, names, useAi: settings.aiSimplify });
      out.push({ key, studentIds: list.map((s) => s.id), lang: lg, level: Number(lvl), style, steps: r.steps, by: r.by });
    }
    return out;
  };

  const sendGroups = (gs, instruction) => {
    let n = 0;
    gs.forEach((g) => g.studentIds.forEach((sid) => {
      const steps = g.steps.filter((s) => s.text.trim());
      if (steps.length) { actions.sendInstruction(sid, instruction, steps, g.lang, g.by === 'ai' ? 'ai' : 'teacher'); n++; }
    }));
    setSent(`${t('sent')} (${n})`);
  };

  const run = async (instruction = text, ids = to, send = false) => {
    if (!instruction.trim() || !ids.length) return;
    setBusy(true); setSent('');
    try {
      const gs = await simplifyFor(instruction, ids);
      setGroups(gs);
      if (send) sendGroups(gs, instruction);
    } finally { setBusy(false); }
  };

  const updStep = (gi, si, patch) => setGroups(groups.map((g, i) => (i !== gi ? g : { ...g, steps: g.steps.map((s, j) => (j === si ? { ...s, ...patch } : s)) })));
  const dirFor = (s) => (detectLang(s) === 'ar' ? 'rtl' : 'ltr');

  return (
    <>
      <VoiceCapture
        settings={settings}
        onCaptured={(instruction) => { setText(instruction); run(instruction, to, autoSend); }}
        disabled={!to.length}
        busy={busy}
      />

      <div className="card">
        <div className="section-title" style={{ marginTop: 0 }}>👥 {t('sendToStudents')}</div>
        <div className="stu-chips" style={{ flexWrap: 'wrap' }}>
          <button className={to.length === students.length ? 'on' : ''} onClick={() => setTo(to.length === students.length ? [] : students.map((s) => s.id))} style={{ padding: '6px 16px' }}>👥 {t('allStudents')}</button>
          {students.map((s) => (
            <button key={s.id} className={to.includes(s.id) ? 'on' : ''} onClick={() => toggleTo(s.id)}>
              <Avatar student={s} /> {L(s.name)} <span title={t('ls_' + (s.learningStyle || 'pictures'))}>{LS_ICON[s.learningStyle || 'pictures']}</span>
            </button>
          ))}
        </div>
        <div className="small muted">✨ {t('adaptedPerStudent')}</div>
        <Toggle label={lang === 'ar' ? 'إرسال تلقائي بعد التسجيل الصوتي' : 'Send automatically after voice capture'} on={autoSend} onChange={setAutoSend} />
      </div>

      <div className="card">
        <label className="field"><span>{t('original')}</span>
          <textarea id="instr-text" className="textarea" value={text} dir={text ? dirFor(text) : 'auto'} onChange={(e) => setText(e.target.value)}
            placeholder={lang === 'ar' ? 'اكتبي التعليمات الطويلة هنا، أو استخدمي التسجيل الصوتي…' : 'Type the long instruction, or use voice…'} />
        </label>
        <div className="row wrap small" style={{ marginTop: -6, marginBottom: 12 }}>
          <span className="muted">{t('example')}:</span>
          <button className="pill primary" onClick={() => setText(EXAMPLES.ar)}>العربية</button>
          <button className="pill primary" onClick={() => setText(EXAMPLES.en)}>English</button>
        </div>
        <button className="btn primary block lg" onClick={() => run()} disabled={busy || !text.trim() || !to.length}>
          {busy ? `✨ ${t('aiThinking')}` : `✨ ${t('simplify')}`}
        </button>
      </div>

      {groups && groups.map((g, gi) => (
        <div key={g.key} className="card">
          <div className="row wrap" style={{ marginBottom: 8 }}>
            {g.studentIds.map((id) => { const s = students.find((x) => x.id === id); return s ? <span key={id} className="pill"><Avatar student={s} className="tiny" /> {L(s.name)}</span> : null; })}
            <span className="pill primary">{LS_ICON[g.style]} {t('ls_' + g.style)}</span>
            <span className="pill">{t('languageLevel')} {g.level}</span>
            <span className="pill">{g.by === 'ai' ? '🤖 AI' : '⚙️'}</span>
          </div>
          {g.by !== 'ai' && settings.aiSimplify && <div className="small muted" style={{ marginBottom: 6 }}>{t('aiUnavailable')}</div>}
          {g.steps.map((s, i) => (
            <div key={i} className="sched-row">
              <b className="muted" style={{ width: 18 }}>{i + 1}</b>
              <button className="iconbtn" style={{ fontSize: 28 }} onClick={() => setIconFor([gi, i])}>{s.emoji}</button>
              <input className="input grow" dir={dirFor(s.text)} value={s.text}
                onChange={(e) => updStep(gi, i, { text: e.target.value })}
                onBlur={(e) => s.emoji === '⭐' && updStep(gi, i, { emoji: iconFor(e.target.value) })} />
              <button className="iconbtn sm" onClick={() => setGroups(groups.map((x, k) => (k !== gi ? x : { ...x, steps: x.steps.filter((_, j) => j !== i) })))}>🗑️</button>
            </div>
          ))}
          <button className="btn block" onClick={() => setGroups(groups.map((x, k) => (k !== gi ? x : { ...x, steps: [...x.steps, { text: '', emoji: '⭐' }] })))}>＋ {t('addStep')}</button>
        </div>
      ))}
      {groups && (
        <button className="btn ok block lg" disabled={!!sent} onClick={() => sendGroups(groups, text)}>
          {sent || `📤 ${t('sendToStudent')}`}
        </button>
      )}

      {history.length > 0 && (
        <>
          <div className="section-title">{t('sentInstructions')}</div>
          {history.map((h) => {
            const done = h.steps.filter((s) => s.done).length;
            const s = students.find((x) => x.id === h.studentId);
            return (
              <div key={h.id} className="list-item">
                <Avatar student={s} className="tiny" />
                <div className="grow">
                  <div style={{ fontWeight: 700 }}>{h.steps.map((x) => x.emoji).join(' ')} {h.by === 'ai' ? '🤖' : ''}</div>
                  <div className="small muted" dir={dirFor(h.steps[0]?.text || '')}>{h.steps.map((x) => x.text).join(' → ')}</div>
                </div>
                <span className={`pill ${done === h.steps.length ? 'ok' : 'warn'}`}>{done}/{h.steps.length}</span>
                <span className="small muted">{fmtTime(h.ts, lang)}</span>
              </div>
            );
          })}
        </>
      )}

      {iconFor_ && (
        <Modal onClose={() => setIconFor(null)}>
          <h2>{t('chooseIcon')}</h2>
          <IconPicker value={groups[iconFor_[0]].steps[iconFor_[1]].emoji} onChange={(e) => { updStep(iconFor_[0], iconFor_[1], { emoji: e }); setIconFor(null); }} />
        </Modal>
      )}
    </>
  );
}

/**
 * Hands-free capture: the teacher chooses a start word and a stop word (asked every time she
 * starts listening). Saying the start word begins recording the instruction; the stop word ends
 * it and hands the text to the AI. No audio is kept, only the words.
 */
function VoiceCapture({ settings, onCaptured, disabled, busy }) {
  const { t, lang } = useT();
  const [rec, setRec] = useState(undefined);
  const [state, setState_] = useState('idle'); // idle | waiting | recording
  const [partial, setPartial] = useState('');
  const [captured, setCaptured] = useState('');
  const [asking, setAsking] = useState(false);
  const [words, setWords] = useState({ start: '', stop: '' });
  const [err, setErr] = useState('');
  const mode = useRef('idle');
  const buf = useRef('');
  const startKw = settings.startKeyword?.[lang] || '';
  const stopKw = settings.stopKeyword?.[lang] || '';
  const kwRef = useRef({ startKw, stopKw });
  kwRef.current = { startKw, stopKw };
  const capRef = useRef(onCaptured);
  capRef.current = onCaptured;
  const setMode = (m) => { mode.current = m; setState_(m); };

  const finish = (instruction) => {
    const txt = instruction.trim();
    setCaptured(txt);
    setMode('waiting'); // keep listening for the next instruction
    buf.current = '';
    if (txt) capRef.current(txt);
  };

  useEffect(() => {
    let offs = [];
    getRecognizer().then((r) => {
      setRec(r);
      if (!r) return;
      offs = [
        r.onPartial((text) => setPartial(text)),
        r.onFinal((text) => {
          setPartial('');
          const ws = text.split(/\s+/).filter(Boolean);
          const { startKw: sk, stopKw: ek } = kwRef.current;
          if (mode.current === 'waiting') {
            const i = findPhrase(ws, sk);
            if (i < 0) return;
            setMode('recording');
            const rest = ws.slice(i + kwLen(sk));
            const j = findPhrase(rest, ek);
            if (j >= 0) { finish(rest.slice(0, j).join(' ')); return; }
            buf.current = rest.join(' ');
            setCaptured(buf.current);
          } else if (mode.current === 'recording') {
            const j = findPhrase(ws, ek);
            if (j >= 0) { finish(`${buf.current} ${ws.slice(0, j).join(' ')}`); return; }
            buf.current = `${buf.current} ${text}`.trim();
            setCaptured(buf.current);
          }
        }),
        r.onState((st) => { if (st === 'idle' && mode.current !== 'idle') setMode('idle'); }),
      ];
    });
    return () => offs.forEach((f) => f && f());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ask = () => { setWords({ start: startKw, stop: stopKw }); setErr(''); setAsking(true); };
  const saveAndListen = () => {
    const a = words.start.trim(), b = words.stop.trim();
    if (!a || !b) return;
    if (norm(a) === norm(b)) { setErr(t('wordsDiffer')); return; }
    actions.updateSettings({ startKeyword: { ...settings.startKeyword, [lang]: a }, stopKeyword: { ...settings.stopKeyword, [lang]: b } });
    kwRef.current = { startKw: a, stopKw: b };
    setAsking(false);
    setMode('waiting');
    setCaptured('');
    // Start right inside this click: the microphone permission needs the teacher's gesture.
    Promise.resolve(rec.start(lang)).catch(() => setMode('idle'));
  };
  const stop = () => { setMode('idle'); Promise.resolve(rec?.stop()).catch(() => {}); };

  return (
    <div className="card voice-card">
      <div className="section-title" style={{ marginTop: 0 }}>🎙️ {t('voiceCapture')}</div>
      <div className="small muted" style={{ marginBottom: 10 }}>{t('wordsHint')}</div>
      {startKw && stopKw && (
        <div className="row wrap small" style={{ marginBottom: 10, gap: 8 }}>
          <span className="pill ok">▶ {t('startKeyword')}: «{startKw}»</span>
          <span className="pill warn">⏹ {t('stopKeyword')}: «{stopKw}»</span>
        </div>
      )}
      {rec === null && <div className="warn-box">{t('micUnavailable')}</div>}
      {rec && (
        <>
          {state === 'idle' ? (
            <button className="btn primary block lg" onClick={ask} disabled={disabled}>🎙️ {t('listen')}</button>
          ) : (
            <button className="btn block lg" onClick={stop}>⏹ {t('stopListening')}</button>
          )}
          {state !== 'idle' && (
            <div className={`voice-status ${state}`}>
              {state === 'waiting' ? `👂 ${t('waitingKeyword')} «${startKw}»` : `${t('recording')} «${stopKw}»`}
              {partial && <div className="small muted" style={{ marginTop: 4 }}>… {partial}</div>}
            </div>
          )}
          {captured && <div className="voice-captured">“{captured}”</div>}
          {busy && <div className="voice-status">✨ {t('processing')}</div>}
          {state === 'recording' && (
            <button className="btn block" style={{ marginTop: 8 }} onClick={() => finish(buf.current)}>✅ {lang === 'ar' ? 'إنهاء التعليمة الآن' : 'End instruction now'}</button>
          )}
        </>
      )}

      {asking && (
        <Modal onClose={() => setAsking(false)}>
          <h2>🎙️ {t('wordsTitle')}</h2>
          <div className="info-box small">{t('wordsHint')}</div>
          <label className="field"><span>▶ {t('startKeyword')}</span>
            <input id="w-start" className="input words-big" autoFocus value={words.start} onChange={(e) => setWords({ ...words, start: e.target.value })} placeholder={lang === 'ar' ? 'مثال: ابدأ يا خطواتي' : 'e.g. steps start'} /></label>
          <label className="field"><span>⏹ {t('stopKeyword')}</span>
            <input id="w-stop" className="input words-big" value={words.stop} onChange={(e) => setWords({ ...words, stop: e.target.value })} placeholder={lang === 'ar' ? 'مثال: انتهت التعليمات' : 'e.g. steps done'} /></label>
          {err && <div className="warn-box">{err}</div>}
          <button className="btn primary block lg" disabled={!words.start.trim() || !words.stop.trim()} onClick={saveAndListen}>🎙️ {t('saveAndListen')}</button>
          <button className="btn block" style={{ marginTop: 8 }} onClick={() => setAsking(false)}>{t('cancel')}</button>
        </Modal>
      )}
    </div>
  );
}
