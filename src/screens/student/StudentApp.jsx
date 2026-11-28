import { useEffect, useRef, useState } from 'react';
import { useStore, useT, actions, todayStr, getState } from '../../store.js';
import { CATEGORIES } from '../../data/seed.js';
import { Sym, Avatar, Modal, cardLabel, useHold, useTheme } from '../../components.jsx';
import { speak, vibrate, chime } from '../../tts.js';
import { aiReply, aiEncourage } from '../../ai.js';
import { FlipCard, Player } from './LearnViews.jsx';
import { pendingFeedback, STRATEGY_META } from '../../learn.js';
import { MovementMonitor } from '../../movement.js';

export default function StudentApp({ studentId }) {
  const { t, lang } = useT();
  const student = useStore((s) => s.students.find((x) => x.id === studentId));
  const settings = useStore((s) => s.meta.settings);
  const pendingChange = useStore((s) => s.changes.find((c) => c.studentId === studentId && !c.seen));
  const pendingReply = useStore((s) => s.requests.find((r) => r.studentId === studentId && r.reply && !r.replySeen));
  const instr = useStore((s) => [...s.instructions].reverse().find((i) => i.studentId === studentId && i.active));
  const needsCheckin = useStore((s) => !s.requests.some((r) => r.studentId === studentId && r.checkin && todayStr(new Date(r.ts)) === todayStr()));
  const stars = useStore((s) => {
    const today = todayStr();
    const acts = (s.schedules[studentId]?.items || []).filter((i) => i.status === 'done').length;
    const steps = s.instructions.filter((i) => i.studentId === studentId && todayStr(new Date(i.ts)) === today).reduce((n, i) => n + i.steps.filter((x) => x.done).length, 0);
    return acts + steps;
  });
  const [tab, setTab] = useState('talk');
  const [timer, setTimer] = useState(null); // { min, purpose }
  const [modalOpen, setModalOpen] = useState(false);
  const [cheer, setCheer] = useState(null); // { text, emoji, next }
  const [moveAlert, setMoveAlert] = useState(null); // request id of a movement check-in
  const camStatus = useMovement(student && settings.movementCheck && student.movementConsent, (info) => {
    const id = actions.sensorAlert(student.id, info.level);
    setMoveAlert(id);
  });
  const doAction = (action) => {
    if (action === 'breathe') { setTimer({ breathe: true }); setTab('calm'); }
    else if (action === 'break') { setTimer({ min: 5, purpose: 'break' }); setTab('calm'); }
    else if (action === 'quiet') { setTimer({ min: 3, purpose: 'calm' }); setTab('calm'); }
  };
  const celebrate = (activity, items) => {
    const done = items.filter((i) => i.status === 'done').length + 1;
    const next = items.find((i) => i.status !== 'done' && i.uid !== activity.uid);
    const id = Date.now();
    setCheer({ id, loading: true, done, total: items.length, next });
    const Lb = (x) => x?.label?.[lang] || x?.label?.ar || '';
    aiEncourage({ student, lang, event: { type: 'activity', label: Lb(activity), done, total: items.length, next: next ? Lb(next) : null } })
      .then((r) => setCheer((c) => (c && c.id === id ? { ...c, ...r, loading: false } : c)));
  };
  const taskDone = (instr) => {
    const id = Date.now();
    setCheer({ id, loading: true, done: instr.steps.length, total: instr.steps.length, next: null });
    aiEncourage({ student, lang, event: { type: 'task', total: instr.steps.length, label: instr.steps.map((x) => x.text).join(' / ').slice(0, 120) } })
      .then((r) => setCheer((c) => (c && c.id === id ? { ...c, ...r, loading: false } : c)));
  };
  const [enc, setEnc] = useState(null);
  const encourage = (event) => {
    const id = Date.now();
    setEnc({ id, loading: true });
    aiEncourage({ student, lang, event }).then((r) => setEnc((e) => (e && e.id === id ? { ...e, ...r, loading: false } : e)));
  };
  const exit = useHold(() => actions.logout());
  useTheme(student?.color, student?.lowStim);

  useEffect(() => {
    if (student?.lang && student.lang !== lang) actions.setLang(student.lang);
  }, [student?.lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new instruction from the teacher opens "My steps"
  useEffect(() => { if (instr && !instr.steps.every((s) => s.done)) setTab('steps'); }, [instr?.id]);

  if (!student) return <div className="empty"><button className="btn" onClick={actions.logout}>{t('logout')}</button></div>;
  const name = cardLabel(student.name, lang);
  const say = (txt) => settings.tts && speak(txt, lang);
  const stepsLeft = instr ? instr.steps.filter((s) => !s.done).length : 0;
  const style = student.learningStyle || 'pictures';

  return (
    <div className="app student">
      <header className="topbar">
        <div className="s-hello"><Avatar student={student} /><b>{name}</b></div>
        {camStatus === 'starting' && <span className="cam-on" title={t('camOnHint')}>📷 …</span>}
        {camStatus === 'on' && <span className="cam-on" title={t('camOnHint')}>📷 {t('camOn')}</span>}
        {(camStatus === 'unavailable' || camStatus === 'denied') && <span className="cam-on off" title={t('camOffHint')}>📷✕ {camStatus === 'denied' ? t('camDenied') : t('camNA')}</span>}
        <span className="stars" title={t('myStars')}>⭐ {stars}</span>
        <div className="logout-hold">
          <button className={`exitbtn ${exit.holding ? 'holding' : ''}`} {...exit.handlers} aria-label={t('holdToExit')} title={t('holdToExit')}>
            <span className="fill" /><span>🔒</span>
          </button>
          {t('holdToExit')}
        </div>
      </header>

      <main className="content" style={{ paddingBottom: 130 }}>
        {tab === 'talk' && <Talk student={student} say={say} aiOn={settings.aiReplies} onModal={setModalOpen} onAction={doAction} onFeedback={(m, v) => encourage({ type: 'feedback', label: m, value: v })} />}
        {tab === 'day' && <MyDay student={student} say={say} style={style} onDone={celebrate} />}
        {tab === 'steps' && <MySteps student={student} instr={instr} say={say} style={style} onTaskDone={taskDone} />}
        {tab === 'calm' && <Calm student={student} say={say} auto={timer} onAutoUsed={() => setTimer(null)} onFeedback={(m, v) => encourage({ type: 'feedback', label: m, value: v })} />}
      </main>

      <nav className="s-tabs">
        <button className={`s-tab ${tab === 'talk' ? 'active' : ''}`} onClick={() => setTab('talk')}><span className="ic">💬</span>{t('talk')}</button>
        <button className={`s-tab ${tab === 'day' ? 'active' : ''}`} onClick={() => setTab('day')}><span className="ic">🗓️</span>{t('myDay')}</button>
        <button className={`s-tab ${tab === 'steps' ? 'active' : ''}`} onClick={() => setTab('steps')}>
          <span className="ic">📝</span>{t('myTask')}
          {stepsLeft > 0 && <span className="badge">{stepsLeft}</span>}
        </button>
        <button className={`s-tab ${tab === 'calm' ? 'active' : ''}`} onClick={() => setTab('calm')}><span className="ic">🌿</span>{t('calm')}</button>
      </nav>

      {needsCheckin ? (
        <CheckIn student={student} say={say} onDone={(c) => encourage({ type: 'checkin', label: cardLabel(c.label, lang, student), positive: ['happy', 'calm'].includes(c.id) })} />
      ) : pendingChange ? (
        <ChangeNotice change={pendingChange} student={student} say={say} onOk={() => { actions.ackChange(pendingChange.id); setTab('day'); }} />
      ) : pendingReply && !modalOpen ? (
        <ReplyNotice req={pendingReply} say={say} onAction={(a) => { actions.ackReply(pendingReply.id); doAction(a); }} onTimer={(m) => { actions.ackReply(pendingReply.id); setTimer({ min: m, purpose: 'break' }); setTab('calm'); }} />
      ) : null}
      {cheer && <Cheer cheer={cheer} onClose={() => setCheer(null)} />}
      {enc && !cheer && <EncourageCard enc={enc} onClose={() => setEnc(null)} />}
      {moveAlert && !needsCheckin && (
        <MovementPrompt onChoose={(choice) => { actions.setSensorChoice(moveAlert, choice); setMoveAlert(null); doAction(choice); }} />
      )}
    </div>
  );
}

function Talk({ student, say, aiOn, onModal, onAction, onFeedback }) {
  const { lang } = useT();
  const cards = useStore((s) => s.cards);
  const [sent, setSent] = useState(null); // { card, reqId }
  const board = student.board.map((id) => cards[id]).filter(Boolean);
  const groups = Object.keys(CATEGORIES).map((k) => ({ k, items: board.filter((c) => c.category === k) })).filter((g) => g.items.length);

  const tap = (card) => {
    vibrate(30);
    // no sound when the student taps a card: the reply is shown silently
    const reqId = actions.sendRequest(student.id, card);
    setSent({ card, reqId });
    onModal(true);
    if (aiOn) {
      aiReply({ card, student, lang }).then((reply) => {
        // The teacher may have answered first; never overwrite a human reply.
        const r = getState().requests.find((x) => x.id === reqId);
        if (r && !r.reply) actions.replyRequest(reqId, reply);
      });
    }
  };

  return (
    <>
      <FeedbackAsk studentId={student.id} onAnswer={onFeedback} />
      {groups.map((g) => (
        <section key={g.k}>
          <div className="cat-title"><span className="cat-dot" style={{ background: CATEGORIES[g.k].color }} />{CATEGORIES[g.k][lang]}</div>
          <div className="aac-grid">
            {g.items.map((c) => (
              <button key={c.id} className="aac" style={{ background: CATEGORIES[c.category]?.color || 'var(--surface)' }} onClick={() => tap(c)}>
                <Sym item={c} />
                <span>{cardLabel(c.label, lang, student)}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {sent && <SentConfirm sent={sent} student={student} aiOn={aiOn} say={say} onAction={onAction} onClose={() => { setSent(null); onModal(false); }} />}
    </>
  );
}

function SentConfirm({ sent, student, aiOn, say, onClose, onAction }) {
  const { t, L, lang } = useT();
  const req = useStore((s) => s.requests.find((r) => r.id === sent.reqId));
  const reply = req?.reply;
  const spoken = useRef(false);
  useEffect(() => {
    if (reply && !spoken.current) {
      spoken.current = true;
      setTimeout(() => quiet([L(reply.text), ...(reply.steps || []).map((x) => L(x.text))].join('. ')), 700);
    }
  }, [reply]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { if (reply && !reply.timer) actions.ackReply(sent.reqId); onClose(); };
  return (
    <Modal onClose={close}>
      <div className="big-confirm">
        <div className="chosen"><Sym item={sent.card} /><span>{cardLabel(sent.card.label, lang, student)}</span></div>
        {!aiOn && <div className="sent">✅ {t('sentToTeacher')}</div>}
        {reply ? (
          <ReplyBody reply={reply} onAction={(a) => { actions.ackReply(sent.reqId); onClose(); onAction(a); }} />
        ) : aiOn ? <div className="thinking">🤖 {t('aiThinking')}</div> : null}
        <button className="btn lg block" style={{ marginTop: 12 }} onClick={close}>{t('ok')}</button>
      </div>
    </Modal>
  );
}

/** What the helper (or teacher) says: one sentence, up to 3 tiny steps, and one action button. */
function ReplyBody({ reply, onAction }) {
  const { t, L } = useT();
  const byTeacher = reply.by === 'teacher' || !reply.by;
  const ACTION = { breathe: ['🌬️', 'actBreathe'], break: ['⏳', 'actBreak'], quiet: ['🛋️', 'actQuiet'], raise_hand: ['🙋', 'actRaiseHand'] };
  const act = ACTION[reply.action];
  return (
    <div className="reply-body">
      <div className="who">{byTeacher ? `👩‍🏫 ${t('teacherSays')}` : `🤖 ${t('assistantSays')}`}</div>
      <div className="reply-main"><Sym item={{ emoji: reply.emoji }} /><span>{L(reply.text)}</span></div>
      {reply.steps?.length > 0 && (
        <ol className="reply-steps">
          {reply.steps.map((x, i) => <li key={i}><span className="e">{x.emoji}</span>{L(x.text)}</li>)}
        </ol>
      )}
      {act && reply.action !== 'raise_hand' && (
        <button className="btn primary lg block" onClick={() => onAction(reply.action)}>{act[0]} {t(act[1])}</button>
      )}
      {reply.action === 'raise_hand' && <div className="raise">🙋 {t('actRaiseHand')}</div>}
      {reply.why && <div className="why">🧠 {L(reply.why)}</div>}
    </div>
  );
}

function Cheer({ cheer, onClose }) {
  const { t, L } = useT();
  useEffect(() => {
    if (cheer.loading) return;
    const id = setTimeout(onClose, 8000);
    return () => clearTimeout(id);
  }, [cheer.loading]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal onClose={onClose}>
      <div className="cheer">
        <div className="cheer-emoji">{cheer.loading ? '✨' : cheer.emoji}</div>
        <div className="cheer-text">{cheer.loading ? <span className="writing">🤖 {t('aiWriting')}</span> : cheer.text}</div>
        {!cheer.loading && cheer.by === 'ai' && <div className="small muted" style={{ marginTop: 4 }}>🤖 {t('fromAi')}</div>}
        <div className="cheer-stars">{[...Array(cheer.total)].map((_, i) => <span key={i} className={i < cheer.done ? 'on' : ''}>★</span>)}</div>
        {cheer.next && (
          <div className="next-card" style={{ marginTop: 14 }}>
            <Sym item={cheer.next} />
            <div className="grow" style={{ textAlign: 'start' }}>
              <div className="muted" style={{ fontWeight: 800 }}>{t('next')} ➜</div>
              <div style={{ fontSize: 22, fontWeight: 800 }}>{L(cheer.next.label)}</div>
            </div>
          </div>
        )}
        <button className="btn primary lg block" style={{ marginTop: 14 }} onClick={onClose}>{t('ok')} 👍</button>
      </div>
    </Modal>
  );
}

/** Non-blocking encouragement card (check-in, did-it-help answers). */
function EncourageCard({ enc, onClose }) {
  const { t } = useT();
  useEffect(() => {
    if (enc.loading) return;
    const id = setTimeout(onClose, 7000);
    return () => clearTimeout(id);
  }, [enc.loading]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="enc-card" role="status" onClick={onClose}>
      <span className="e">{enc.loading ? '✨' : enc.emoji}</span>
      <span className="grow">{enc.loading ? `🤖 ${t('aiWriting')}` : enc.text}</span>
      <button className="iconbtn sm" aria-label={t('close')} onClick={onClose}>✕</button>
    </div>
  );
}

function ReplyNotice({ req, say, onTimer, onAction }) {
  const { t, L } = useT();
  useEffect(() => { quiet([L(req.reply.text), ...(req.reply.steps || []).map((x) => L(x.text))].join('. ')); }, [req.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal onClose={() => actions.ackReply(req.id)}>
      <div className="big-confirm">
        <ReplyBody reply={req.reply} onAction={onAction} />
        <div style={{ height: 12 }} />
        {req.reply.timer ? (
          <button className="btn primary lg block" onClick={() => onTimer(req.reply.timer)}>⏳ {t('startTimer')} ({req.reply.timer} {t('minutes')})</button>
        ) : (
          <button className="btn lg block" onClick={() => actions.ackReply(req.id)}>{t('ok')} 👍</button>
        )}
      </div>
    </Modal>
  );
}

function ChangeNotice({ change, student, say, onOk }) {
  const { t, L, lang } = useT();
  const msg = L(change.message);
  useEffect(() => { quiet(`${t('smallChange')} ${msg}`); }, [change.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal>
      <div className="big-confirm">
        <div style={{ fontSize: 28, fontWeight: 800 }}>🔔 {t('smallChange')}</div>
        <div className="change-flow">
          <div className="box old"><Sym item={change.from} /><span>{L(change.from.label)}</span></div>
          <div className="arrow">➜</div>
          <div className="box new"><Sym item={change.to} /><span>{L(change.to.label)}</span></div>
        </div>
        {msg && <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 18 }}>{msg}</div>}
        <button className="btn ok lg block" onClick={onOk}>{lang === 'ar' && student.gender === 'f' ? 'فهمت، أنا مستعدة 👍' : t('imReady')}</button>
      </div>
    </Modal>
  );
}

function Timeline({ items, curIdx, say }) {
  const { L } = useT();
  return (
    <div className="timeline">
      {items.map((it, i) => (
        <div key={it.uid} className={`tl-item ${it.status === 'done' ? 'done' : ''} ${i === curIdx ? 'cur' : ''}`} onClick={() => say(L(it.label))}>
          <Sym item={it} />
          <div className="nm">{L(it.label)}</div>
          {it.changedFrom && <span className="pill warn">🔔</span>}
          <div className="tl-check">{it.status === 'done' ? '✓' : ''}</div>
        </div>
      ))}
    </div>
  );
}

function MyDay({ student, say, style, onDone }) {
  const { t, L, lang } = useT();
  const items = useStore((s) => s.schedules[student.id]?.items || []);
  const curIdx = items.findIndex((i) => i.status !== 'done');
  const cur = items[curIdx];
  const next = curIdx >= 0 ? items[curIdx + 1] : null;
  const finish = () => { vibrate(40); onDone?.(cur, items); actions.completeActivity(student.id, cur.uid); };

  const progress = (
    <div className="progress" aria-label="progress">
      {items.map((it, i) => <span key={it.uid} className={it.status === 'done' ? 'done' : i === curIdx ? 'cur' : ''} />)}
    </div>
  );

  if (!cur)
    return (
      <>
        {progress}
        <div className="now-card" style={{ borderColor: 'var(--ok)' }}><div style={{ fontSize: 96 }}>🌟</div><div className="name">{t('allDone')}</div></div>
        <Timeline items={items} curIdx={curIdx} say={say} />
      </>
    );

  return (
    <>
      {progress}
      {style === 'flashcards' ? (
        <>
          <div className="center"><span className="tag-now">⭐ {t('now')}</span></div>
          <FlipCard item={cur} text={`${L(cur.label)}${cur.time ? ` — ${cur.time}` : ''}`} say={say} onDone={finish} doneLabel={t('iFinished').replace(' ✓', '')} />
        </>
      ) : style === 'video' ? (
        <>
          <Player lang={lang} slides={items.slice(curIdx).map((it, k) => ({ ...it, text: `${k === 0 ? t('now') : k === 1 ? t('next') : ''} ${L(it.label)}`.trim() }))} />
          <button className="btn ok lg block" style={{ marginTop: 14 }} onClick={finish}>✓ {L(cur.label)} — {t('done')}</button>
        </>
      ) : (
        <div className="now-card" onClick={() => say(L(cur.label))}>
          <span className="tag">⭐ {t('now')}</span>
          <Sym item={cur} />
          <div className="name">{L(cur.label)}</div>
          {cur.time && <div className="muted" style={{ fontWeight: 700, direction: 'ltr' }}>{cur.time}</div>}
          <button className="btn ok lg block" style={{ marginTop: 14 }} onClick={(e) => { e.stopPropagation(); finish(); }}>{t('iFinished')}</button>
        </div>
      )}
      {next && style !== 'video' && (
        <div className="next-card" onClick={() => say(L(next.label))}>
          <Sym item={next} />
          <div className="grow">
            <div className="muted" style={{ fontWeight: 800 }}>{t('next')} ➜</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{L(next.label)}</div>
          </div>
        </div>
      )}
      <Timeline items={items} curIdx={curIdx} say={say} />
    </>
  );
}

function MySteps({ student, instr, say, style, onTaskDone }) {
  const doStep = (i) => {
    const finishing = instr && !instr.steps[i].done && instr.steps.filter((x) => !x.done).length === 1;
    actions.completeStep(instr.id, i);
    if (finishing) onTaskDone?.(instr);
  };
  const { t, lang } = useT();
  const steps = instr?.steps || [];
  const curIdx = steps.findIndex((s) => !s.done);
  const show = student.showPictures !== false;
  const stepLang = instr?.lang || lang;

  useEffect(() => { if (curIdx >= 0 && style === 'pictures' && student.style !== 'list') quiet(steps[curIdx].text); }, [instr?.id, curIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!instr)
    return (
      <div className="task-empty">
        <div className="ic">📝</div>
        <div style={{ fontSize: 24, fontWeight: 800 }}>{t('noTask')}</div>
        <p>{t('taskExplain')}</p>
        <div className="task-demo">
          <span>👩‍🏫</span><span className="arr">➜</span><span>1️⃣ 2️⃣ 3️⃣</span><span className="arr">➜</span><span>✅</span>
        </div>
      </div>
    );

  if (curIdx < 0)
    return (
      <div className="now-card" style={{ borderColor: 'var(--ok)' }}>
        <div style={{ fontSize: 96 }}>🌟</div>
        <div className="name">{t('greatJob')}</div>
        <div style={{ height: 14 }} />
        <button className="btn ok lg block" onClick={() => actions.closeInstruction(instr.id)}>{t('ok')}</button>
      </div>
    );

  const header = (
    <>
      <div className="task-hint">📝 {t('taskHint')}</div>
      <div className="center step-count">{t('step')} {curIdx + 1} {t('of')} {steps.length}</div>
      <div className="dots">{steps.map((x, i) => <span key={i} className={x.done ? 'done' : i === curIdx ? 'cur' : ''} />)}</div>
    </>
  );
  const s = steps[curIdx];

  if (style === 'flashcards')
    return (
      <>
        {header}
        <FlipCard item={s} text={s.text} say={say} onDone={() => doStep(curIdx)} doneLabel={t('done')} />
      </>
    );

  if (style === 'video')
    return (
      <>
        <div className="task-hint">📝 {t('taskHint')}</div>
        <Player lang={stepLang} slides={steps.map((x) => ({ ...x }))} startAt={curIdx} />
        <div style={{ height: 14 }} />
        {steps.map((x, i) => (
          <div key={i} className={`step-row ${x.done ? 'done' : ''}`}>
            <Sym item={x} />
            <div className="txt">{i + 1}. {x.text}</div>
            <button className="tl-check" style={x.done ? { background: 'var(--ok)', borderColor: 'var(--ok)', color: '#fff' } : {}}
              onClick={() => { vibrate(30); doStep(i); }}>{x.done ? '✓' : ''}</button>
          </div>
        ))}
      </>
    );

  if (student.style === 'list')
    return (
      <>
        <div className="task-hint">📝 {t('taskHint')}</div>
        {steps.map((x, i) => (
          <div key={i} className={`step-row ${x.done ? 'done' : ''}`} onClick={() => say(x.text)}>
            {show && <Sym item={x} />}
            <div className="txt">{i + 1}. {x.text}</div>
            <button className="tl-check" style={x.done ? { background: 'var(--ok)', borderColor: 'var(--ok)', color: '#fff' } : {}}
              onClick={(e) => { e.stopPropagation(); vibrate(30); doStep(i); }}>{x.done ? '✓' : ''}</button>
          </div>
        ))}
      </>
    );

  return (
    <>
      {header}
      <div className="step-big" onClick={() => say(s.text)}>
        {show && <Sym item={s} />}
        <div className="txt" dir={stepLang === 'ar' ? 'rtl' : 'ltr'}>{s.text}</div>
      </div>
      <div style={{ height: 16 }} />
      <button className="btn ok lg block" style={{ minHeight: 76, fontSize: 26 }} onClick={() => { vibrate(40); doStep(curIdx); }}>
        {t('done')} ✓
      </button>
    </>
  );
}

const CHECKIN_IDS = ['happy', 'calm', 'sad', 'anxious', 'angry', 'tired'];
function CheckIn({ student, say, onDone }) {
  const { t, lang } = useT();
  const cards = useStore((s) => s.cards);
  const name = cardLabel(student.name, lang);
  useEffect(() => { quiet(`${t('goodMorning')} ${name}. ${t('howDoYouFeel')}`); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal>
      <div className="center">
        <Avatar student={student} className="huge" />
        <div style={{ fontSize: 26, fontWeight: 800, marginTop: 10 }}>{t('goodMorning')} {name}! ☀️</div>
        <div style={{ fontSize: 22, fontWeight: 700 }}>{t('howDoYouFeel')}</div>
        <div className="checkin-grid">
          {CHECKIN_IDS.map((id) => cards[id]).filter(Boolean).map((c) => (
            <button key={c.id} onClick={() => { vibrate(30); actions.checkin(student.id, c); onDone?.(c); }}>
              <Sym item={c} />{cardLabel(c.label, lang, student)}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}

// The app does not talk to the student on its own (replies, praise, greetings, timers are text only).
// Only what the student taps is read aloud, as the student's own voice.
const quiet = () => {};

const PURPOSES = [
  { id: 'break', emoji: '⏸️' },
  { id: 'wait', emoji: '⏳' },
  { id: 'work', emoji: '✏️' },
  { id: 'calm', emoji: '🌿' },
];

/* Calm corner: guided breathing + a visual timer that always says what it is for and what comes next. */
function Calm({ student, say, auto, onAutoUsed, onFeedback }) {
  const { t, L } = useT();
  const items = useStore((s) => s.schedules[student.id]?.items || []);
  const nextAct = items.find((i) => i.status !== 'done');
  const [phase, setPhase] = useState(null);
  const [mins, setMins] = useState(3);
  const [purpose, setPurpose] = useState('break');
  const [endAt, setEndAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  const totalRef = useRef(0);
  const warned = useRef(false);

  useEffect(() => {
    if (!phase) return;
    const next = { in: 'hold', hold: 'out', out: 'in' }[phase];
    quiet(t({ in: 'breatheIn', hold: 'hold', out: 'breatheOut' }[phase]));
    const id = setTimeout(() => setPhase(next), 4000);
    return () => clearTimeout(id);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const startTimer = (m, p = purpose) => {
    totalRef.current = m * 60000;
    warned.current = m <= 1;
    setEndAt(Date.now() + m * 60000);
    setNow(Date.now());
    const P = PURPOSES.find((x) => x.id === p);
    quiet(`${t('timerFor')} ${t('tp_' + p)}. ${m} ${t('minutes')}`);
    return P;
  };
  useEffect(() => {
    if (!auto) return;
    if (auto.breathe) setPhase('in');
    else { setMins(auto.min); setPurpose(auto.purpose); startTimer(auto.min, auto.purpose); }
    onAutoUsed();
  }, [auto]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!endAt) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [endAt]);
  const left = endAt ? Math.max(0, endAt - now) : 0;
  const done = endAt && left === 0;
  useEffect(() => {
    if (endAt && !done && left <= 60000 && !warned.current) { warned.current = true; quiet(t('oneMinuteLeft')); }
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (done) { chime(); vibrate(300); quiet(`${t('nowTimeFor')} ${nextAct ? L(nextAct.label) : ''}`); }
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  const frac = endAt ? left / totalRef.current : 1;
  const a = frac * 2 * Math.PI;
  const r = 100, cx = 110, cy = 110;
  const x = cx + r * Math.sin(a), y = cy - r * Math.cos(a);
  const pie = frac >= 0.9999 ? null : `M${cx},${cy} L${cx},${cy - r} A${r},${r} 0 ${a > Math.PI ? 1 : 0} 1 ${x},${y} Z`;
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
  const P = PURPOSES.find((p) => p.id === purpose);
  const running = endAt && !done;

  const breathing = (
    <div className="card" key="breath">
      <div className="cat-title">🌬️ {t('breathe')}</div>
      <div className="breath-wrap">
        <div className={`breath ${phase || ''}`}>
          <div className="ring" />
          <div className="lbl">{phase ? t({ in: 'breatheIn', hold: 'hold', out: 'breatheOut' }[phase]) : '🌿'}</div>
        </div>
        <button className={`btn lg ${phase ? '' : 'primary'}`} style={{ minWidth: 200 }} onClick={() => setPhase(phase ? null : 'in')}>
          {phase ? `⏹ ${t('stop')}` : `▶ ${t('start')}`}
        </button>
      </div>
    </div>
  );
  return (
    <>
      <FeedbackAsk studentId={student.id} onAnswer={onFeedback} />
      {phase && breathing}
      <div className="card">
        <div className="cat-title">⏳ {t('visualTimer')}</div>
        <div className="small muted" style={{ marginBottom: 10 }}>{t('timerExplain')}</div>

        {!running && !done && (
          <>
            <div className="small" style={{ fontWeight: 800, marginBottom: 6 }}>{t('timerFor')}:</div>
            <div className="purpose-grid">
              {PURPOSES.map((p) => (
                <button key={p.id} className={purpose === p.id ? 'on' : ''} onClick={() => setPurpose(p.id)}>
                  <span className="e">{p.emoji}</span>{t('tp_' + p.id)}
                </button>
              ))}
            </div>
          </>
        )}

        {(running || done) && (
          <div className="timer-purpose"><span>{P.emoji}</span> {t('timerFor')}: <b>{t('tp_' + purpose)}</b></div>
        )}

        <svg className="timer-face" viewBox="0 0 220 220" role="img" aria-label={`${mm}:${String(ss).padStart(2, '0')}`}>
          <circle cx={cx} cy={cy} r={r} fill="var(--surface-2)" />
          {pie ? <path d={pie} fill={left <= 60000 && running ? 'var(--accent)' : 'var(--primary)'} /> : <circle cx={cx} cy={cy} r={r} fill={done ? 'var(--ok)' : 'var(--primary)'} />}
          <circle cx={cx} cy={cy} r={46} fill="var(--surface)" />
          <text x={cx} y={cy + 9} textAnchor="middle" fontSize="26" fill="var(--ink)">{done ? '✓' : endAt ? `${mm}:${String(ss).padStart(2, '0')}` : `${mins}:00`}</text>
        </svg>
        {running && <div className="center" style={{ fontWeight: 800, fontSize: 18 }}>{t('timeLeft')} {mm > 0 ? `${mm} ${t('minutes')}` : `${ss}s`}{left <= 60000 ? ` — ${t('oneMinuteLeft')}` : ''}</div>}

        {nextAct && (
          <div className={`next-card ${done ? 'now-next' : ''}`} style={{ marginTop: 12 }}>
            <Sym item={nextAct} />
            <div className="grow">
              <div className="muted" style={{ fontWeight: 800 }}>{done ? t('nowTimeFor') : t('afterThis')}</div>
              <div style={{ fontSize: 22, fontWeight: 800 }}>{L(nextAct.label)}</div>
            </div>
          </div>
        )}

        {!running && (
          <div className="seg seg-big" style={{ margin: '14px 0' }}>
            {[1, 3, 5, 10].map((m) => (
              <button key={m} className={mins === m ? 'on' : ''} onClick={() => { setMins(m); setEndAt(null); }}>{m} {t('minutes')}</button>
            ))}
          </div>
        )}
        <button className={`btn lg block ${running ? '' : 'primary'}`} style={{ marginTop: running ? 14 : 0 }} onClick={() => (running ? setEndAt(null) : startTimer(mins))}>
          {running ? `⏹ ${t('stop')}` : `▶ ${t('start')}`}
        </button>
      </div>

      {!phase && breathing}
    </>
  );
}

/** After a calming suggestion, ask the student (silently) whether it helped. The app learns from it. */
function FeedbackAsk({ studentId, onAnswer }) {
  const { t, lang } = useT();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(id); }, []);
  const req = useStore((s) => pendingFeedback(s, studentId, now));
  if (!req) return null;
  const m = STRATEGY_META[req.reply.action];
  return (
    <div className="feedback-ask" role="group" aria-label={t('helpedQ')}>
      <span className="e">{m.emoji}</span>
      <div className="grow"><b>{t('helpedQ')}</b><div className="small muted">{m[lang]}</div></div>
      <button className="fb up" onClick={() => { actions.setFeedback(req.id, 'up'); onAnswer?.(m[lang], 'up'); }} aria-label={t('helpedYes')}>👍</button>
      <button className="fb down" onClick={() => { actions.setFeedback(req.id, 'down'); onAnswer?.(m[lang], 'down'); }} aria-label={t('helpedNo')}>👎</button>
    </div>
  );
}

/** Starts/stops the on-device movement check-in. Returns 'on' | 'off' | 'denied' | 'unavailable'. */
function useMovement(enabled, onTrigger) {
  const [status, setStatus] = useState('off');
  const cbRef = useRef(onTrigger);
  cbRef.current = onTrigger;
  useEffect(() => {
    if (!enabled) return;
    const m = new MovementMonitor();
    setStatus('starting');
    m.start({ onTrigger: (info) => cbRef.current(info), onStatus: setStatus });
    // test hook (only when explicitly enabled on this device)
    try { if (localStorage.getItem('khutwa-test') === '1') window.__khutwaMovement = m; } catch (e) { /* ignore */ }
    return () => m.stop();
  }, [enabled]);
  return status;
}

/** Silent, gentle prompt when movement stays higher than this child's usual level. The child chooses. */
function MovementPrompt({ onChoose }) {
  const { t } = useT();
  const opts = [['break', '⏸️', 'actBreak'], ['quiet', '🛋️', 'actQuiet'], ['breathe', '🌬️', 'actBreathe'], ['fine', '👍', 'imFine']];
  return (
    <Modal>
      <div className="big-confirm">
        <div style={{ fontSize: 56 }}>🌿</div>
        <div className="label" style={{ fontSize: 26 }}>{t('moveAsk')}</div>
        <div className="move-opts">
          {opts.map(([k, e, label]) => (
            <button key={k} className={`move-opt ${k === 'fine' ? 'fine' : ''}`} onClick={() => onChoose(k)}><span className="e">{e}</span>{t(label)}</button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
