import { useState } from 'react';
import { useStore, useT, actions, uid } from '../../store.js';
import { WEEKDAYS, defaultScheduleItems } from '../../data/seed.js';
import { TopBar, LangToggle, Avatar, Sym, fmtDate, ConfirmButton } from '../../components.jsx';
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
  const [tab, setTab] = useState('reports');

  if (!student) return <div className="empty"><button className="btn" onClick={actions.logout}>{t('logout')}</button></div>;

  return (
    <div className="app">
      <TopBar
        title={<span className="row"><Avatar student={student} />{L(student.name)}</span>}
        right={<><LangToggle /><button className="btn" style={{ minHeight: 44 }} onClick={actions.logout}>🚪 {t('logout')}</button></>}
      />
      <main className="content">
        {tab === 'reports' && <ParentReports reports={reports} />}
        {tab === 'program' && <WeeklyProgram studentId={student.id} />}
        {tab === 'chat' && <Chat studentId={student.id} me="parent" />}
      </main>
      <nav className="bottomnav">
        <div className="bottomnav-inner">
          {[['reports', '📋', t('dailyReports'), unseen], ['program', '🗓️', t('weeklyProgram')], ['chat', '💌', t('messageTeacher'), unreadMsgs]].map(([k, ic, label, b]) => (
            <button key={k} className={`navbtn ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>
              <span className="ic">{ic}</span>{label}{b > 0 && <span className="badge">{b}</span>}
            </button>
          ))}
        </div>
      </nav>
    </div>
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
