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
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
// Speech recognizers spell words a little differently (ابدا/ابدأ, خطواتى/خطواتي, "و" in front): be forgiving.
const sameWord = (a, b) => {
  if (a === b) return true;
  const a2 = a.replace(/^و/, ''), b2 = b.replace(/^و/, '');
  if (a2 === b2) return true;
  return Math.min(a2.length, b2.length) >= 4 && lev(a2, b2) <= 1;
};
/** Index of the first word of `phrase` inside `words`, searching from `from`; -1 if absent. */
function findPhrase(words, phrase, from = 0) {
  const kw = (phrase || '').split(/\s+/).map(norm).filter(Boolean);
  if (!kw.length) return -1;
  const nw = words.map(norm);
  for (let i = Math.max(0, from); i + kw.length <= nw.length; i++) if (kw.every((k, j) => sameWord(nw[i + j], k))) return i;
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
      const r = await aiSimplify({ text: instruction, level: Number(lvl), lang: lg, style, names, useAi: settings.aiSimplify, studentIds: list.map((s) => s.id) });
      out.push({ key, studentIds: list.map((s) => s.id), lang: lg, level: Number(lvl), style, steps: r.steps, by: r.by, original: r.steps.map((x) => x.text), learnedFrom: r.learnedFrom });
    }
    return out;
  };

  const sendGroups = (gs, instruction) => {
    let n = 0;
    // Learn from the teacher: keep what the AI wrote and what she changed it to.
    gs.forEach((g) => {
      const after = g.steps.map((x) => x.text.trim()).filter(Boolean);
      if (g.by === 'ai' && g.original && after.join('|') !== g.original.join('|')) {
        actions.addExample({ lang: g.lang, level: g.level, style: g.style, input: instruction.slice(0, 300), before: g.original, after });
      }
    });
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
            {g.learnedFrom && (g.learnedFrom.examples > 0 || g.learnedFrom.stuck > 0) && (
              <span className="pill ok" title={t('learnedHint')}>🧠 {t('learnedFromYou')}: {g.learnedFrom.examples} • {t('hardSteps')}: {g.learnedFrom.stuck}</span>
            )}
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
 * Hands-free capture. The teacher chooses a start word and a stop word (asked every time she
 * starts listening). Everything heard is kept as one running transcript (settled pieces + the live
 * guess), and the words are searched across it, so a keyword split between two pieces still
 * counts. No audio is kept, only the words.
 */
function VoiceCapture({ settings, onCaptured, disabled, busy }) {
  const { t, lang } = useT();
  const [rec, setRec] = useState(undefined);
  const [state, setState_] = useState('idle'); // idle | waiting | recording
  const [heard, setHeard] = useState('');
  const [captured, setCaptured] = useState('');
  const [asking, setAsking] = useState(false);
  const [words, setWords] = useState({ start: '', stop: '' });
  const [speechLang, setSpeechLang] = useState(lang);
  const [err, setErr] = useState('');
  const [micErr, setMicErr] = useState('');
  const [audioOk, setAudioOk] = useState(false);
  const [micTest, setMicTest] = useState(false);
  const mode = useRef('idle');
  const finals = useRef('');
  const partial = useRef('');
  const cursor = useRef(0); // words before this index are already used
  const recStart = useRef(0);
  const noLang = useRef(false);
  const kw = useRef({ start: '', stop: '' });
  const capRef = useRef(onCaptured);
  capRef.current = onCaptured;
  const kwFor = (l) => ({ start: settings.startKeyword?.[l] || '', stop: settings.stopKeyword?.[l] || '' });
  const setMode = (m) => { mode.current = m; setState_(m); };

  const process = () => {
    const all = `${finals.current} ${partial.current}`.split(/\s+/).filter(Boolean);
    setHeard(all.slice(-24).join(' '));
    if (mode.current === 'waiting') {
      const i = findPhrase(all, kw.current.start, cursor.current);
      if (i < 0) return;
      recStart.current = i + kwLen(kw.current.start);
      setMode('recording');
    }
    if (mode.current === 'recording') {
      const j = findPhrase(all, kw.current.stop, recStart.current);
      if (j >= 0) {
        cursor.current = j + kwLen(kw.current.stop);
        finish(all.slice(recStart.current, j).join(' '));
      } else {
        setCaptured(all.slice(recStart.current).join(' '));
      }
    }
  };

  const finish = (instruction) => {
    const txt = instruction.trim();
    setCaptured(txt);
    setMode('waiting'); // keep listening for the next instruction
    if (txt) capRef.current(txt);
  };

  useEffect(() => {
    let offs = [];
    getRecognizer().then((r) => {
      setRec(r);
      if (!r) return;
      offs = [
        r.onPartial((text) => { partial.current = text; process(); }),
        r.onFinal((text) => { finals.current = `${finals.current} ${text}`; partial.current = ''; process(); }),
        r.onAudio ? r.onAudio((v) => setAudioOk(v)) : null,
        r.onState((st, reason) => {
          if (st === 'idle' && mode.current !== 'idle') {
            setMode('idle');
            if (reason && reason !== 'stopped') {
              if (reason === 'upstream_error' || reason === 'unavailable') noLang.current = true;
              setMicErr(micMessage(reason));
            }
          }
        }),
      ];
    });
    return () => offs.forEach((f) => f && f());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const micMessage = (code) => ({
    not_granted: lang === 'ar' ? 'لم يُسمح بالميكروفون. اضغطي على رمز القفل 🔒 بجانب عنوان الصفحة ← الميكروفون ← سماح، ثم أعيدي تحميل الصفحة وحاولي مجددًا.' : 'Microphone permission was refused. Click the lock 🔒 next to the address → Microphone → Allow, reload and try again.',
    dismissed: lang === 'ar' ? 'أُغلقت نافذة الإذن. اضغطي «ابدأ الاستماع» مرة أخرى ووافقي.' : 'The permission prompt was closed. Tap Start listening again and allow it.',
    unavailable: lang === 'ar' ? 'التعرّف على الكلام غير متاح بهذه اللغة هنا. اضغطي مرة أخرى للمحاولة بلغة المتصفح.' : 'Speech recognition is not available in this language here. Tap again to try the browser language.',
    no_gesture: lang === 'ar' ? 'اضغطي الزر مرة أخرى لبدء الاستماع.' : 'Tap the button again to start listening.',
    hidden: lang === 'ar' ? 'توقف الاستماع لأن الصفحة أصبحت مخفية. ابدئي مجددًا.' : 'Listening stopped because the page was hidden. Start again.',
    viewer_stopped: lang === 'ar' ? 'تم إيقاف الاستماع.' : 'Listening was stopped.',
    service_blocked: lang === 'ar' ? 'المتصفح منع خدمة التعرّف على الكلام. استخدمي Google Chrome (وليس Brave أو Opera أو Firefox)، وتأكدي أن الصفحة مفتوحة عبر https.' : 'The browser blocked the speech service. Use Google Chrome (not Brave, Opera or Firefox) over https.',
    network: lang === 'ar' ? 'Chrome لم يستطع الوصول إلى خدمة Google للتعرّف على الكلام. تأكدي من الاتصال بالإنترنت وأنك تستخدمين Google Chrome (متصفحات مثل Brave وEdge أحيانًا لا تدعم هذه الخدمة)، ثم حاولي مجددًا.' : "Chrome couldn't reach Google's speech service. Check the internet connection and use Google Chrome (Brave/Edge often don't support it), then try again.",
    no_mic: lang === 'ar' ? 'لم يُعثر على ميكروفون. وصّلي ميكروفونًا أو تأكدي أنه غير مستخدم من برنامج آخر، ثم جرّبي «اختبار الميكروفون».' : 'No microphone was found. Plug one in or close apps using it, then try “Test the microphone”.',
    lang_unsupported: lang === 'ar' ? 'هذه اللغة غير مدعومة في هذا المتصفح. جرّبي English في نافذة الكلمات، أو استخدمي Google Chrome.' : 'This language is not supported in this browser. Try English, or use Google Chrome.',
    rate_limited: lang === 'ar' ? 'الميكروفون مستخدم الآن (ربما في محادثة Claude أخرى). انتظري قليلًا ثم حاولي.' : 'The microphone is busy (maybe in another Claude chat). Wait a moment and try again.',
    time_limit: lang === 'ar' ? 'انتهت مدة الاستماع القصوى. اضغطي «ابدأ الاستماع» مرة أخرى.' : 'The listening time limit was reached. Tap Start listening again.',
    upstream_error: lang === 'ar'
      ? 'فشل الميكروفون أو خدمة تحويل الكلام إلى نص (upstream_error). جرّبي: ١) تأكدي أن المتصفح مسموح له باستخدام الميكروفون في إعدادات الجهاز (ماك: الإعدادات ← الخصوصية ← الميكروفون ← Chrome؛ ويندوز: الإعدادات ← الخصوصية ← الميكروفون). ٢) أغلقي أي برنامج آخر يستخدم الميكروفون (Zoom/Teams). ٣) اضغطي «ابدأ الاستماع» مرة أخرى — سأحاول هذه المرة بلغة المتصفح. ٤) إن استمر الخطأ مع العربية فقط، جرّبي «English» في نافذة الكلمات لمعرفة إن كانت المشكلة في دعم العربية. البديل المضمون للعربية: تطبيق الأندرويد.'
      : 'The microphone or the speech-to-text service failed (upstream_error). Try: 1) make sure the browser may use the microphone in your device settings; 2) close other apps using the mic (Zoom/Teams); 3) tap Start listening again — next time I will use the browser language; 4) if it only fails in Arabic, try English in the words window. Reliable alternative for Arabic: the Android app.',
  }[code] || (lang === 'ar' ? `تعذّر تشغيل الميكروفون (${code}).` : `Could not start the microphone (${code}).`));

  const ask = () => { const k = kwFor(speechLang); setWords(k); setErr(''); setMicErr(''); setAsking(true); };
  const saveAndListen = () => {
    const a = words.start.trim(), b = words.stop.trim();
    if (!a || !b) return;
    if (norm(a) === norm(b)) { setErr(t('wordsDiffer')); return; }
    actions.updateSettings({ startKeyword: { ...settings.startKeyword, [speechLang]: a }, stopKeyword: { ...settings.stopKeyword, [speechLang]: b } });
    kw.current = { start: a, stop: b };
    finals.current = ''; partial.current = ''; cursor.current = 0;
    setAsking(false); setCaptured(''); setHeard(''); setMicErr('');
    setMode('waiting');
    // Start inside this click: the microphone permission needs the teacher's gesture.
    Promise.resolve(rec.start(noLang.current ? undefined : speechLang)).catch((e) => {
      const code = e?.code || 'unknown';
      if (code === 'unavailable' || code === 'upstream_error') noLang.current = true;
      setMode('idle');
      setMicErr(micMessage(code));
    });
  };
  const stop = () => { setMode('idle'); Promise.resolve(rec?.stop()).catch(() => {}); };
  const manualStart = () => {
    const all = `${finals.current} ${partial.current}`.split(/\s+/).filter(Boolean);
    recStart.current = all.length;
    setCaptured('');
    setMode('recording');
  };
  const manualEnd = () => {
    const all = `${finals.current} ${partial.current}`.split(/\s+/).filter(Boolean);
    cursor.current = all.length;
    finish(all.slice(recStart.current).join(' '));
  };

  return (
    <div className="card voice-card">
      <div className="section-title" style={{ marginTop: 0 }}>🎙️ {t('voiceCapture')}</div>
      <div className="small muted" style={{ marginBottom: 10 }}>{t('wordsHint')}</div>
      {state !== 'idle' && (
        <div className="row wrap small" style={{ marginBottom: 10, gap: 8 }}>
          <span className="pill ok">▶ «{kw.current.start}»</span>
          <span className="pill warn">⏹ «{kw.current.stop}»</span>
        </div>
      )}
      {rec === null && <div className="warn-box">{t('micUnavailable')}</div>}
      {rec && <div className="small muted" style={{ marginBottom: 8 }}>🔧 {lang === 'ar' ? 'محرّك التعرّف على الكلام' : 'Speech engine'}: <b>{{ claude: 'claude.ai', native: lang === 'ar' ? 'الهاتف (Google)' : 'Phone (Google)', browser: 'Chrome (Google)' }[rec.kind]}</b> • {browserName()}</div>}
      <button className="btn block" style={{ marginBottom: 10 }} onClick={() => setMicTest(true)}>🎙️ {lang === 'ar' ? 'اختبار الميكروفون' : 'Test the microphone'}</button>
      {micTest && <MicTest onClose={() => setMicTest(false)} />}
      {micErr && <div className="warn-box" role="alert">⚠️ {micErr}</div>}
      {rec && (
        <>
          {state === 'idle' ? (
            <button className="btn primary block lg" onClick={ask} disabled={disabled}>🎙️ {t('listen')}</button>
          ) : (
            <button className="btn block lg" onClick={stop}>⏹ {t('stopListening')}</button>
          )}
          {state !== 'idle' && (
            <>
              <div className={`voice-status ${state}`}>
                {state === 'waiting' ? `👂 ${t('waitingKeyword')} «${kw.current.start}»` : `${t('recording')} «${kw.current.stop}»`}
              </div>
              {state !== 'idle' && rec?.kind === 'browser' && (
                <div className="small" style={{ margin: '6px 0' }}>{audioOk ? (audioOk === 'speech' ? '🟢 ' + (lang === 'ar' ? 'يسمع كلامًا' : 'Hearing speech') : '🟢 ' + (lang === 'ar' ? 'الميكروفون متصل' : 'Microphone connected')) : '⚪ ' + (lang === 'ar' ? 'بانتظار الميكروفون…' : 'Waiting for the microphone…')}</div>
              )}
              <div className="heard">
                <div className="small" style={{ fontWeight: 800 }}>🎧 {lang === 'ar' ? 'ما أسمعه الآن' : 'What I hear now'}</div>
                <div className="heard-txt">{heard || (lang === 'ar' ? '… (تكلّمي، يجب أن تظهر كلماتك هنا)' : '… (speak — your words should appear here)')}</div>
              </div>
              {state === 'waiting' ? (
                <button className="btn block" style={{ marginTop: 8 }} onClick={manualStart}>🔴 {lang === 'ar' ? 'ابدئي التسجيل يدويًا' : 'Start recording manually'}</button>
              ) : (
                <button className="btn ok block" style={{ marginTop: 8 }} onClick={manualEnd}>✅ {lang === 'ar' ? 'إنهاء التعليمة الآن' : 'End instruction now'}</button>
              )}
            </>
          )}
          {captured && <div className="voice-captured">“{captured}”</div>}
          {busy && <div className="voice-status">✨ {t('processing')}</div>}
        </>
      )}

      {asking && (
        <Modal onClose={() => setAsking(false)}>
          <h2>🎙️ {t('wordsTitle')}</h2>
          <div className="info-box small">{t('wordsHint')}</div>
          <div className="field"><span>{lang === 'ar' ? 'لغة الكلام' : 'Spoken language'}</span>
            <div className="seg">
              {['ar', 'en'].map((l) => (
                <button key={l} type="button" className={speechLang === l ? 'on' : ''} onClick={() => { setSpeechLang(l); setWords(kwFor(l)); }}>{l === 'ar' ? 'العربية' : 'English'}</button>
              ))}
            </div>
          </div>
          <label className="field"><span>▶ {t('startKeyword')}</span>
            <input id="w-start" className="input words-big" value={words.start} onChange={(e) => setWords({ ...words, start: e.target.value })} placeholder={speechLang === 'ar' ? 'مثال: ابدأ' : 'e.g. start now'} /></label>
          <label className="field"><span>⏹ {t('stopKeyword')}</span>
            <input id="w-stop" className="input words-big" value={words.stop} onChange={(e) => setWords({ ...words, stop: e.target.value })} placeholder={speechLang === 'ar' ? 'مثال: انتهى' : 'e.g. that is all'} /></label>
          <div className="small muted" style={{ marginBottom: 10 }}>{lang === 'ar' ? 'نصيحة: اختاري كلمة أو كلمتين واضحتين لا تقولينهما عادةً أثناء الشرح.' : 'Tip: pick one or two clear words you would not normally say while teaching.'}</div>
          {err && <div className="warn-box">{err}</div>}
          <button className="btn primary block lg" disabled={!words.start.trim() || !words.stop.trim()} onClick={saveAndListen}>🎙️ {t('saveAndListen')}</button>
          <button className="btn block" style={{ marginTop: 8 }} onClick={() => setAsking(false)}>{t('cancel')}</button>
        </Modal>
      )}
    </div>
  );
}

function browserName() {
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\//.test(ua)) return 'Opera';
  if (navigator.brave) return 'Brave';
  if (/SamsungBrowser/.test(ua)) return 'Samsung Internet';
  if (/Chrome\//.test(ua)) return /Android/.test(ua) ? 'Chrome (Android)' : 'Chrome';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'unknown';
}

/** Checks the microphone itself (no speech service): a level bar that moves with the voice. Nothing is recorded. */
function MicTest({ onClose }) {
  const { t, lang } = useT();
  const ar = lang === 'ar';
  const [level, setLevel] = useState(0);
  const [peak, setPeak] = useState(0);
  const [err, setErr] = useState('');
  useEffect(() => {
    let stream, ctx, raf, alive = true;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw { name: 'NotSupported' };
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!alive) { stream.getTracks().forEach((x) => x.stop()); return; }
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        const an = ctx.createAnalyser(); an.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(an);
        const buf = new Uint8Array(an.fftSize);
        const tick = () => {
          an.getByteTimeDomainData(buf);
          let sum = 0; for (const v of buf) sum += (v - 128) * (v - 128);
          const rms = Math.min(1, Math.sqrt(sum / buf.length) / 40);
          setLevel(rms); setPeak((p) => Math.max(p * 0.995, rms));
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch (e) {
        setErr(e?.name === 'NotAllowedError' ? (ar ? 'لم يُسمح بالميكروفون: اضغطي رمز القفل 🔒 بجانب العنوان ← الميكروفون ← سماح، ثم أعيدي التحميل.' : 'Microphone not allowed: click the lock 🔒 → Microphone → Allow, then reload.')
          : e?.name === 'NotFoundError' ? (ar ? 'لا يوجد ميكروفون متصل بهذا الجهاز.' : 'No microphone is connected.')
          : (ar ? `تعذّر تشغيل الميكروفون (${e?.name || 'unknown'}). جرّبي متصفح Google Chrome.` : `Could not start the microphone (${e?.name || 'unknown'}). Try Google Chrome.`));
      }
    })();
    return () => { alive = false; cancelAnimationFrame(raf); stream?.getTracks().forEach((x) => x.stop()); ctx?.close?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal onClose={onClose}>
      <h2>🎙️ {ar ? 'اختبار الميكروفون' : 'Test the microphone'}</h2>
      <div className="info-box small">{ar ? 'تكلّمي بصوت عادي. إذا تحرّك الشريط فالميكروفون يعمل. لا يتم تسجيل أي شيء.' : 'Speak normally. If the bar moves, the microphone works. Nothing is recorded.'}</div>
      {err ? <div className="warn-box" role="alert">⚠️ {err}</div> : (
        <>
          <div className="mic-meter"><span style={{ width: `${Math.round(level * 100)}%` }} /></div>
          <div className="small" style={{ marginTop: 8, fontWeight: 800 }}>
            {peak > 0.25 ? `✅ ${ar ? 'الميكروفون يعمل ويسمع صوتك.' : 'The microphone works and hears you.'}` : `… ${ar ? 'تكلّمي الآن' : 'Speak now'}`}
          </div>
          {peak > 0.25 && <div className="small muted" style={{ marginTop: 6 }}>{ar ? 'إذا كان الميكروفون يعمل لكن الكلمات لا تظهر عند الاستماع، فالمشكلة في خدمة التعرّف على الكلام: استخدمي Google Chrome مع اتصال إنترنت.' : 'If the microphone works but words do not appear while listening, the speech service is the problem: use Google Chrome with an internet connection.'}</div>}
        </>
      )}
      <button className="btn block" style={{ marginTop: 14 }} onClick={onClose}>{t('close')}</button>
    </Modal>
  );
}
