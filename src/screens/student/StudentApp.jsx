import { useEffect, useState } from 'react';
import { useStore, useT, actions } from '../../store.js';
import { CATEGORIES } from '../../data/seed.js';
import { Sym, Avatar, Modal, cardLabel, useHold } from '../../components.jsx';
import { speak, vibrate } from '../../tts.js';

export default function StudentApp({ studentId }) {
  const { t, lang } = useT();
  const student = useStore((s) => s.students.find((x) => x.id === studentId));
  const tts = useStore((s) => s.settings.tts);
  const pendingChange = useStore((s) => s.changes.find((c) => c.studentId === studentId && !c.seen));
  const pendingReply = useStore((s) => s.requests.find((r) => r.studentId === studentId && r.reply && !r.replySeen));
  const instr = useStore((s) => [...s.instructions].reverse().find((i) => i.studentId === studentId && i.active));
  const [tab, setTab] = useState('talk');
  const exit = useHold(() => actions.logout());

  // Student screens use the student's own language
  useEffect(() => {
    if (student?.lang && student.lang !== lang) actions.setLang(student.lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student?.lang]);

  // When a new instruction arrives, jump to it
  useEffect(() => { if (instr && !instr.steps.every((s) => s.done)) setTab('steps'); }, [instr?.id]);

  if (!student) return <div className="empty"><button className="btn" onClick={actions.logout}>{t('logout')}</button></div>;
  const name = cardLabel(student.name, lang);
  const say = (txt) => tts && speak(txt, lang);
  const stepsLeft = instr ? instr.steps.filter((s) => !s.done).length : 0;

  return (
    <div className="app student">
      <header className="topbar">
        <div className="s-hello"><Avatar student={student} /><b>{name}</b></div>
        <button className={`exitbtn ${exit.holding ? 'holding' : ''}`} {...exit.handlers} aria-label={t('holdToExit')} title={t('holdToExit')}>
          <span className="fill" /><span>🔒</span>
        </button>
      </header>

      <main className="content" style={{ paddingBottom: 130 }}>
        {tab === 'talk' && <Talk student={student} say={say} />}
        {tab === 'day' && <MyDay student={student} say={say} />}
        {tab === 'steps' && <MySteps student={student} instr={instr} say={say} />}
      </main>

      <nav className="s-tabs">
        <button className={`s-tab ${tab === 'talk' ? 'active' : ''}`} onClick={() => setTab('talk')}><span className="ic">💬</span>{t('talk')}</button>
        <button className={`s-tab ${tab === 'day' ? 'active' : ''}`} onClick={() => setTab('day')}><span className="ic">🗓️</span>{t('myDay')}</button>
        <button className={`s-tab ${tab === 'steps' ? 'active' : ''}`} onClick={() => setTab('steps')}>
          <span className="ic">👣</span>{t('mySteps')}
          {stepsLeft > 0 && <span className="badge">{stepsLeft}</span>}
        </button>
      </nav>

      {pendingChange ? (
        <ChangeNotice change={pendingChange} student={student} say={say} onOk={() => { actions.ackChange(pendingChange.id); setTab('day'); }} />
      ) : pendingReply ? (
        <ReplyNotice req={pendingReply} say={say} />
      ) : null}
    </div>
  );
}

function Talk({ student, say }) {
  const { lang } = useT();
  const cards = useStore((s) => s.cards);
  const [sent, setSent] = useState(null);
  const board = student.board.map((id) => cards[id]).filter(Boolean);
  const groups = Object.keys(CATEGORIES).map((k) => ({ k, items: board.filter((c) => c.category === k) })).filter((g) => g.items.length);

  const tap = (card) => {
    vibrate(30);
    say(cardLabel(card.label, lang, student));
    actions.sendRequest(student.id, card);
    setSent(card);
  };

  return (
    <>
      {groups.map((g) => (
        <section key={g.k}>
          <div className="cat-title"><span className="cat-dot" style={{ background: CATEGORIES[g.k].color, outline: '1px solid rgba(0,0,0,.08)' }} />{CATEGORIES[g.k][lang]}</div>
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
      {sent && <SentConfirm card={sent} student={student} onClose={() => setSent(null)} />}
    </>
  );
}

function SentConfirm({ card, student, onClose }) {
  const { t, lang } = useT();
  return (
    <Modal onClose={onClose}>
      <div className="big-confirm">
        <Sym item={card} />
        <div className="label">{cardLabel(card.label, lang, student)}</div>
        <div className="sent">✅ {t('sentToTeacher')}</div>
        <button className="btn primary lg block" onClick={onClose}>{t('ok')}</button>
      </div>
    </Modal>
  );
}

function ReplyNotice({ req, say }) {
  const { t, L } = useT();
  const text = L(req.reply.text);
  useEffect(() => { say(text); }, [req.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal onClose={() => actions.ackReply(req.id)}>
      <div className="big-confirm">
        <div className="muted" style={{ fontWeight: 800, fontSize: 20 }}>👩‍🏫 {t('teacherSays')}</div>
        <Sym item={{ emoji: req.reply.emoji }} />
        <div className="label">{text}</div>
        <div style={{ height: 20 }} />
        <button className="btn primary lg block" onClick={() => actions.ackReply(req.id)}>{t('ok')} 👍</button>
      </div>
    </Modal>
  );
}

function ChangeNotice({ change, student, say, onOk }) {
  const { t, L, lang } = useT();
  const msg = L(change.message);
  useEffect(() => { say(`${t('smallChange')} ${msg}`); }, [change.id]); // eslint-disable-line react-hooks/exhaustive-deps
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

function MyDay({ student, say }) {
  const { t, L } = useT();
  const items = useStore((s) => s.schedules[student.id]?.items || []);
  const curIdx = items.findIndex((i) => i.status !== 'done');
  const cur = items[curIdx];
  const next = curIdx >= 0 ? items[curIdx + 1] : null;

  return (
    <>
      <div className="progress" aria-label="progress">
        {items.map((it, i) => <span key={it.uid} className={it.status === 'done' ? 'done' : i === curIdx ? 'cur' : ''} />)}
      </div>

      {cur ? (
        <>
          <div className="now-card" onClick={() => say(L(cur.label))}>
            <span className="tag">⭐ {t('now')}</span>
            <Sym item={cur} />
            <div className="name">{L(cur.label)}</div>
            {cur.time && <div className="muted" style={{ fontWeight: 700, direction: 'ltr' }}>{cur.time}</div>}
            <button className="btn ok lg block" style={{ marginTop: 14 }}
              onClick={(e) => { e.stopPropagation(); vibrate(40); actions.completeActivity(student.id, cur.uid); }}>
              {t('iFinished')}
            </button>
          </div>
          {next && (
            <div className="next-card" onClick={() => say(L(next.label))}>
              <Sym item={next} />
              <div className="grow">
                <div className="muted" style={{ fontWeight: 800 }}>{t('next')} ➜</div>
                <div style={{ fontSize: 22, fontWeight: 800 }}>{L(next.label)}</div>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="now-card" style={{ borderColor: 'var(--ok)' }}>
          <div style={{ fontSize: 96 }}>🌟</div>
          <div className="name">{t('allDone')}</div>
        </div>
      )}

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
    </>
  );
}

function MySteps({ student, instr, say }) {
  const { t, lang } = useT();
  const steps = instr?.steps || [];
  const curIdx = steps.findIndex((s) => !s.done);
  const show = student.showPictures !== false;

  useEffect(() => { if (curIdx >= 0 && student.style !== 'list') say(steps[curIdx].text); }, [instr?.id, curIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!instr) return <div className="empty"><div className="ic">😊</div><div style={{ fontSize: 22, fontWeight: 800 }}>{t('noSteps')}</div></div>;

  if (curIdx < 0)
    return (
      <div className="now-card" style={{ borderColor: 'var(--ok)' }}>
        <div style={{ fontSize: 96 }}>🌟</div>
        <div className="name">{t('greatJob')}</div>
        <div style={{ height: 14 }} />
        <button className="btn ok lg block" onClick={() => actions.closeInstruction(instr.id)}>{t('ok')}</button>
      </div>
    );

  if (student.style === 'list')
    return (
      <>
        {steps.map((s, i) => (
          <div key={i} className={`step-row ${s.done ? 'done' : ''}`} onClick={() => say(s.text)}>
            {show && <Sym item={s} />}
            <div className="txt">{i + 1}. {s.text}</div>
            <button className="tl-check" style={s.done ? { background: 'var(--ok)', borderColor: 'var(--ok)', color: '#fff' } : {}}
              onClick={(e) => { e.stopPropagation(); vibrate(30); actions.completeStep(instr.id, i); }}>
              {s.done ? '✓' : ''}
            </button>
          </div>
        ))}
      </>
    );

  const s = steps[curIdx];
  return (
    <>
      <div className="center step-count">{t('step')} {curIdx + 1} {t('of')} {steps.length}</div>
      <div className="dots">{steps.map((x, i) => <span key={i} className={x.done ? 'done' : i === curIdx ? 'cur' : ''} />)}</div>
      <div className="step-big" onClick={() => say(s.text)}>
        {show && <Sym item={s} />}
        <div className="txt" dir={lang === 'ar' ? 'rtl' : 'ltr'}>{s.text}</div>
      </div>
      <div style={{ height: 16 }} />
      <button className="btn ok lg block" style={{ minHeight: 76, fontSize: 26 }} onClick={() => { vibrate(40); actions.completeStep(instr.id, curIdx); }}>
        {t('done')} ✓
      </button>
    </>
  );
}
