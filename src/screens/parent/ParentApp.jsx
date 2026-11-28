import { useState } from 'react';
import { useStore, useT, actions } from '../../store.js';
import { TopBar, LangToggle, Avatar, Sym, fmtDate } from '../../components.jsx';
import ReportView from '../ReportView.jsx';
import Chat from '../Chat.jsx';

export default function ParentApp() {
  const { t, L } = useT();
  const parent = useStore((s) => s.parents[0]);
  const student = useStore((s) => s.students.find((x) => x.id === parent?.studentId));
  const reports = useStore((s) => s.reports.filter((r) => r.studentId === parent?.studentId && r.status === 'approved').sort((a, b) => (a.date < b.date ? 1 : -1)));
  const unseen = reports.filter((r) => !r.parentSeen).length;
  const unreadMsgs = useStore((s) => s.messages.filter((m) => m.studentId === parent?.studentId && m.from === 'teacher' && !m.read).length);
  const [tab, setTab] = useState('reports');

  if (!student) return <div className="empty"><button className="btn" onClick={actions.logout}>{t('logout')}</button></div>;

  return (
    <div className="app">
      <TopBar
        title={<span className="row"><Avatar student={student} />{L(student.name)}</span>}
        right={<><LangToggle /><button className="iconbtn" onClick={actions.logout} title={t('logout')}>🚪</button></>}
      />
      <main className="content">
        {tab === 'reports' && <ParentReports reports={reports} />}
        {tab === 'day' && <ParentSchedule studentId={student.id} />}
        {tab === 'chat' && <Chat studentId={student.id} me="parent" />}
      </main>
      <nav className="bottomnav">
        <div className="bottomnav-inner">
          {[['reports', '📋', t('dailyReports'), unseen], ['day', '🗓️', t('todaySchedule')], ['chat', '💌', t('messageTeacher'), unreadMsgs]].map(([k, ic, label, b]) => (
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

function ParentSchedule({ studentId }) {
  const { t, L } = useT();
  const allowed = useStore((s) => s.settings.parentCanSeeSchedule);
  const items = useStore((s) => s.schedules[studentId]?.items || []);
  if (!allowed) return <div className="empty"><div className="ic">🔒</div>{t('scheduleHidden')}</div>;
  const curIdx = items.findIndex((i) => i.status !== 'done');
  return (
    <>
      <div className="progress">{items.map((it, i) => <span key={it.uid} className={it.status === 'done' ? 'done' : i === curIdx ? 'cur' : ''} />)}</div>
      {items.map((it, i) => (
        <div key={it.uid} className={`tl-item ${it.status === 'done' ? 'done' : ''} ${i === curIdx ? 'cur' : ''}`}>
          <Sym item={it} />
          <div className="nm">{L(it.label)}{it.time && <div className="small muted" style={{ direction: 'ltr', textAlign: 'start' }}>{it.time}</div>}</div>
          {it.changedFrom && <span className="pill warn">🔔 {L(it.changedFrom.label)}</span>}
          <div className="tl-check">{it.status === 'done' ? '✓' : i === curIdx ? '⭐' : ''}</div>
        </div>
      ))}
    </>
  );
}
