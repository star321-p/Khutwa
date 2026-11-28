import { useEffect, useState } from 'react';
import { useStore, useT, actions, uid } from '../../store.js';
import { WEEKDAYS, defaultScheduleItems } from '../../data/seed.js';
import { TopBar, LangToggle, Avatar, Sym, fmtDate, fmtTime, ConfirmButton, Modal, Toggle, VideoButton } from '../../components.jsx';
import { chime } from '../../tts.js';
import SecurityCard from '../SecurityCard.jsx';
import { ActivityPicker } from '../teacher/Schedule.jsx';
import ReportView from '../ReportView.jsx';
import Chat from '../Chat.jsx';

export default function ParentApp() {
  const { t, L } = useT();
  const studentId = useStore((s) => s.session.studentId);
  const student = useStore((s) => s.students.find((x) => x.id === studentId));
  const reports = useStore((s) => s.reports.filter((r) => r.studentId === studentId && r.status === 'approved').sort((a, b) => (a.date < b.date ? 1 : -1)));
  const unseen = reports.filter((r) => !r.parentSeen).length;
  const unreadMsgs = useStore((s) => s.messages.filter((m) => m.studentId === studentId && m.from === 'teacher' && !m.read).length);
  const alert = useStore((s) => s.alerts.find((a) => a.studentId === studentId && !a.ack));
  const [tab, setTab] = useState(student && !student.learningStyleSetAt ? 'child' : 'reports');

  if (!student) return <div className="empty"><button className="btn" onClick={actions.logout}>{t('logout')}</button></div>;

  return (
    <div className="app" data-role="parent">
      <TopBar
        title={<span className="row"><Avatar student={student} />{L(student.name)}</span>}
        right={<><LangToggle /><button className="btn" style={{ minHeight: 44 }} onClick={actions.logout}>🚪 <span className="hide-sm">{t('logout')}</span></button></>}
      />
      <main className="content">
        {!student.learningStyleSetAt && tab !== 'child' && (
          <button className="warn-box block-btn" onClick={() => setTab('child')}>📝 {t('completeInfo')} ➜</button>
        )}
        {tab === 'reports' && <ParentHome student={student} />}
        {tab === 'reports' && <ParentReports reports={reports} />}
        {tab === 'program' && <WeeklyProgram studentId={student.id} />}
        {tab === 'child' && <ChildProfile student={student} />}
        {tab === 'chat' && <Chat studentId={student.id} me="parent" />}
      </main>
      <nav className="bottomnav">
        <div className="bottomnav-inner">
          {[['reports', '📋', t('dailyReports'), unseen], ['program', '🗓️', t('weeklyProgram')], ['child', '🧩', t('childInfo')], ['chat', '💌', t('chat'), unreadMsgs]].map(([k, ic, label, b]) => (
            <button key={k} className={`navbtn ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>
              <span className="ic">{ic}</span>{label}{b > 0 && <span className="badge">{b}</span>}
            </button>
          ))}
        </div>
      </nav>
      {alert && <UrgentAlert alert={alert} />}
    </div>
  );
}

function UrgentAlert({ alert }) {
  const { t, lang } = useT();
  const teacher = useStore((s) => s.accounts[alert.by]);
  useEffect(() => {
    chime(true);
    const id = setInterval(() => chime(true), 6000);
    return () => clearInterval(id);
  }, [alert.id]);
  return (
    <Modal>
      <div className="urgent">
        <div style={{ fontSize: 64 }}>🚨</div>
        <h2>{t('urgentFromSchool')}</h2>
        <p style={{ fontSize: 20, fontWeight: 700 }}>{alert.text}</p>
        <div className="small muted">{teacher?.name ? `👩‍🏫 ${teacher.name}` : ''}{teacher?.phone ? ` — ` : ''}{teacher?.phone && <span dir="ltr">{teacher.phone}</span>} • {fmtTime(alert.ts, lang)}</div>
        <button className="btn danger-fill block lg" style={{ marginTop: 16 }} onClick={() => actions.ackAlert(alert.id)}>✅ {t('iSawIt')}</button>
      </div>
    </Modal>
  );
}

const STYLES = [
  { id: 'pictures', icon: '🖼️' },
  { id: 'video', icon: '🎬' },
  { id: 'flashcards', icon: '🃏' },
];
const INFO_FIELDS = [['birthDate', '🎂', 'date'], ['sensory', '👂'], ['likes', '💛'], ['calmers', '🌿'], ['medical', '⚕️'], ['emergencyContact', '☎️', 'tel']];

/** Parents choose the learning style that suits their child and share key info with the teacher. */
function ChildProfile({ student }) {
  const { t, L, lang } = useT();
  const [style, setStyle] = useState(student.learningStyle || 'pictures');
  const [info, setInfo] = useState(student.info || {});
  const [lowStim, setLowStim] = useState(!!student.lowStim);
  const [ok, setOk] = useState(false);
  const save = () => {
    actions.upsertStudent({ id: student.id, learningStyle: style, info, lowStim, learningStyleSetAt: Date.now() });
    const summary = lang === 'ar'
      ? `📋 حدّثنا معلومات ${L(student.name)}. نمط التعلم المناسب: ${t('ls_' + style)}.${info.calmers ? ` ما يساعده على الهدوء: ${info.calmers}.` : ''}`
      : `📋 We updated ${L(student.name)}'s info. Learning style: ${t('ls_' + style)}.${info.calmers ? ` What helps them calm down: ${info.calmers}.` : ''}`;
    actions.sendMessage(student.id, 'parent', summary);
    setOk(true);
  };
  return (
    <>
      <div className="info-box small">💡 {t('childInfoHint')}</div>
      <div className="section-title">🎯 {t('learningStyle')}</div>
      <div className="style-grid">
        {STYLES.map((s) => (
          <button key={s.id} className={`style-opt ${style === s.id ? 'on' : ''}`} onClick={() => { setStyle(s.id); setOk(false); }}>
            <span className="e">{s.icon}</span>
            <b>{t('ls_' + s.id)}</b>
            <span className="small muted">{t('ls_' + s.id + '_d')}</span>
          </button>
        ))}
      </div>
      <div className="section-title">🧩 {t('childInfo')}</div>
      <div className="card">
        {INFO_FIELDS.map(([k, ic, type]) => (
          <label key={k} className="field"><span>{ic} {t(k)}</span>
            {type ? (
              <input id={`ci-${k}`} className="input" type={type} dir={type === 'tel' ? 'ltr' : undefined} value={info[k] || ''} onChange={(e) => { setInfo({ ...info, [k]: e.target.value }); setOk(false); }} />
            ) : (
              <textarea id={`ci-${k}`} className="textarea" style={{ minHeight: 60 }} value={info[k] || ''} maxLength={300} onChange={(e) => { setInfo({ ...info, [k]: e.target.value }); setOk(false); }} />
            )}
          </label>
        ))}
        <Toggle label={t('lowStim')} on={lowStim} onChange={(v) => { setLowStim(v); setOk(false); }} />
      </div>
      <button className="btn primary block lg" onClick={save} disabled={ok}>{ok ? t('sentToTeacherOk') : `📤 ${t('sendToTeacher')}`}</button>
      <div style={{ height: 16 }} />
      <SecurityCard />
    </>
  );
}

function ParentReports({ reports }) {
  const { t, lang } = useT();
  const [open, setOpen] = useState(reports[0]?.id);
  if (!reports.length) return <div className="empty"><div className="ic">📭</div>{t('noReports')}</div>;
  return (
    <>
      {reports.some((r) => !r.parentSeen) && <div className="info-box" style={{ fontWeight: 800 }}>🔔 {t('newReport')}</div>}
      {reports.map((r) => (
        <div key={r.id} style={{ marginBottom: 10 }}>
          <button className="list-item" style={{ width: '100%', textAlign: 'start' }}
            onClick={() => { setOpen(open === r.id ? null : r.id); actions.markReportSeen(r.id); }}>
            <span style={{ fontSize: 22 }}>📋</span>
            <span className="grow" style={{ fontWeight: 800 }}>{fmtDate(r.date, lang)}</span>
            {!r.parentSeen && <span className="pill warn">{t('new')}</span>}
            <span>{open === r.id ? '▾' : '▸'}</span>
          </button>
          {open === r.id && <div style={{ marginTop: 8 }} onClick={() => !r.parentSeen && actions.markReportSeen(r.id)}><ReportView report={r} /></div>}
        </div>
      ))}
    </>
  );
}

/** Parents set the child's program for each day of the week. */
function WeeklyProgram({ studentId }) {
  const { t, L, lang } = useT();
  const todayWd = new Date().getDay();
  const [day, setDay] = useState(todayWd);
  const [adding, setAdding] = useState(false);
  const weekly = useStore((s) => s.weekly?.[studentId] || {});
  const todayItems = useStore((s) => s.schedules[studentId]?.items || []);
  const items = weekly[day] || [];
  const save = (next) => actions.setWeekly(studentId, day, next);
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const n = [...items];
    [n[i], n[j]] = [n[j], n[i]];
    save(n);
  };
  const curIdx = todayItems.findIndex((i) => i.status !== 'done');
  const cur = todayItems[curIdx];
  const fresh = (list) => list.map((it) => ({ ...it, uid: uid(), status: 'todo', needHelp: false, changedFrom: undefined }));

  return (
    <>
      <div className="card">
        <div className="section-title" style={{ marginTop: 0 }}>📍 {t('todayProgress')}</div>
        <div className="progress">{todayItems.map((it, i) => <span key={it.uid} className={it.status === 'done' ? 'done' : i === curIdx ? 'cur' : ''} />)}</div>
        {cur ? (
          <div className="row"><Sym item={cur} style={{ width: 48, height: 48, fontSize: 40 }} />
            <div><div className="small muted">{t('now')}</div><b style={{ fontSize: 18 }}>{L(cur.label)}</b></div></div>
        ) : <b>🌟 {t('allDone')}</b>}
      </div>

      <div className="section-title">🗓️ {t('weeklyProgram')}</div>
      <div className="info-box small">{t('programHint')}</div>
      <div className="day-chips">
        {WEEKDAYS.map((w, d) => (
          <button key={d} className={day === d ? 'on' : ''} onClick={() => setDay(d)}>
            {w[lang]}
            <span className="n">{(weekly[d] || []).length || '—'}</span>
            {d === todayWd && <span className="today-dot" title={t('today')} />}
          </button>
        ))}
      </div>

      {items.length === 0 && (
        <div className="card center">
          <div className="muted" style={{ marginBottom: 10 }}>{t('emptyDay')}</div>
          <button className="btn" onClick={() => save(fresh(defaultScheduleItems()))}>🏫 {lang === 'ar' ? 'ابدأ بيوم مدرسي نموذجي' : 'Start from a typical school day'}</button>
        </div>
      )}

      {items.map((it, i) => (
        <div key={it.uid} className="sched-row">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <button className="iconbtn sm" onClick={() => move(i, -1)} disabled={i === 0}>▲</button>
            <button className="iconbtn sm" onClick={() => move(i, 1)} disabled={i === items.length - 1}>▼</button>
          </div>
          <Sym item={it} />
          <div className="grow">
            <div className="nm">{L(it.label)}</div>
            <input className="input time" style={{ marginTop: 4 }} value={it.time || ''} placeholder="--:--"
              onChange={(e) => save(items.map((x) => (x.uid === it.uid ? { ...x, time: e.target.value } : x)))} />
          </div>
          <VideoButton label={t('addVideo')} has={!!it.video} onUploaded={(url) => save(items.map((x) => (x.uid === it.uid ? { ...x, video: url } : x)))} />
          <button className="iconbtn sm" onClick={() => save(items.filter((x) => x.uid !== it.uid))}>🗑️</button>
        </div>
      ))}

      <button className="btn primary block" onClick={() => setAdding(true)}>＋ {t('addActivity')}</button>
      {items.length > 0 && <div style={{ height: 10 }} />}
      {items.length > 0 && (
        <ConfirmButton className="btn block" confirmText={t('tapAgain')}
          onConfirm={() => [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== day).forEach((d) => actions.setWeekly(studentId, d, fresh(items)))}>
          📋 {t('copyDayTo')}
        </ConfirmButton>
      )}

      {adding && (
        <ActivityPicker title={`${t('addActivity')} — ${WEEKDAYS[day][lang]}`} onClose={() => setAdding(false)}
          onPick={(act) => { save([...items, { ...act, uid: uid(), status: 'todo', needHelp: false, time: '' }]); setAdding(false); }} />
      )}
    </>
  );
}

/** Parent home: how today is going, at a glance (recorded data only). */
function ParentHome({ student }) {
  const { t, L, lang } = useT();
  const me = useStore((s) => s.accounts[s.session.accountId]);
  const items = useStore((s) => s.schedules[student.id]?.items || []);
  const lastFeeling = useStore((s) => [...s.requests].reverse().find((r) => r.studentId === student.id && r.card.category === 'feeling' && new Date(r.ts).toDateString() === new Date().toDateString()));
  const requestsToday = useStore((s) => s.requests.filter((r) => r.studentId === student.id && new Date(r.ts).toDateString() === new Date().toDateString()).length);
  const done = items.filter((i) => i.status === 'done').length;
  const cur = items.find((i) => i.status !== 'done');
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  return (
    <>
      <div className="hello">
        <span className="avatar" style={{ background: 'var(--lavender-soft)' }}>👨‍👩‍👧</span>
        <div><b>{lang === 'ar' ? 'أهلًا' : 'Hello'}، {me?.name}</b><div className="muted">{L(student.name)} • {t('today')}</div></div>
      </div>
      <div className="card today-card" style={{ marginBottom: 16 }}>
        <div className="row"><b className="grow">📍 {t('todayProgress')}</b><span className="pill ok">{done}/{items.length}</span></div>
        <div className="meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct}%` }} /></div>
        {cur ? (
          <div className="row-now"><Sym item={cur} /><div><div className="small muted">{t('now')}</div><b>{L(cur.label)}</b></div></div>
        ) : items.length ? <b>🌟 {t('allDone')}</b> : null}
        <div className="dash" style={{ marginBottom: 0 }}>
          <div className="dash-tile t-lav"><span className="ic">{lastFeeling ? lastFeeling.card.emoji : '—'}</span><span><span className="l">{lang === 'ar' ? 'آخر شعور اختاره' : 'Last feeling chosen'}</span><br /><b>{lastFeeling ? L(lastFeeling.card.label) : '—'}</b></span></div>
          <div className="dash-tile t-blue"><span className="ic">💬</span><span><span className="v">{requestsToday}</span><br /><span className="l">{lang === 'ar' ? 'رسائل اليوم' : 'Messages today'}</span></span></div>
        </div>
      </div>
    </>
  );
}
