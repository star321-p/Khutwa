import { useEffect, useRef, useState } from 'react';
import { useStore, useT, actions, todayStr } from '../../store.js';
import { TopBar, LangToggle, Toast, Sym } from '../../components.jsx';
import { chime, vibrate } from '../../tts.js';
import Inbox from './Inbox.jsx';
import Schedule from './Schedule.jsx';
import Simplifier from './Simplifier.jsx';
import Reports from './Reports.jsx';
import Students from './Students.jsx';
import Board from './Board.jsx';
import Notes from './Notes.jsx';
import Chat from '../Chat.jsx';
import Settings from './Settings.jsx';
import Insights from './Insights.jsx';
import Emergency from './Emergency.jsx';

const NEEDS_STUDENT = ['inbox', 'schedule', 'simplifier', 'reports', 'board', 'notes', 'chat', 'insights'];

export default function TeacherApp() {
  const { t, L } = useT();
  const [tab, setTab] = useState('inbox');
  const [sub, setSub] = useState(null);
  const [studentId, setStudentId] = useState(null);
  const students = useStore((s) => s.students);
  const requests = useStore((s) => s.requests);
  const unreadMsgs = useStore((s) => s.messages.filter((m) => m.from === 'parent' && !m.read).length);
  const newCount = requests.filter((r) => r.status === 'new').length;
  const [toast, setToast] = useState(null);
  const [sos, setSos] = useState(false);
  const me = useStore((s) => s.accounts[s.session.accountId]);
  const seen = useRef(new Set(requests.map((r) => r.id)));

  const sid = studentId && students.some((s) => s.id === studentId) ? studentId : students[0]?.id;

  // Notify the teacher when a new request comes in (live across tabs/windows)
  useEffect(() => {
    const fresh = requests.filter((r) => !seen.current.has(r.id));
    fresh.forEach((r) => seen.current.add(r.id));
    const latest = fresh.filter((r) => r.status === 'new' && todayStr(new Date(r.ts)) === todayStr()).pop();
    if (latest) {
      chime();
      vibrate(200);
      setToast(latest);
    }
  }, [requests]);

  const common = { studentId: sid, setStudentId };
  const go = (t2) => { setTab(t2); setSub(null); window.scrollTo(0, 0); };

  const titles = { inbox: t('inbox'), schedule: t('schedule'), simplifier: t('simplifier'), reports: t('reports'), more: t('more'),
    students: t('students'), insights: t('insights'), board: t('board'), notes: t('notes'), chat: t('chat'), settings: t('settings') };
  const view = sub || tab;

  return (
    <div className="app" data-role="teacher">
      <TopBar
        title={`${sub ? '' : '👩‍🏫 '}${titles[view]}`}
        left={sub ? <button className="iconbtn" onClick={() => setSub(null)}>{document.dir === 'rtl' ? '→' : '←'}</button> : null}
        right={<>
          <button className="btn sos" onClick={() => setSos(true)} aria-label={t('emergency')}>🆘 <span className="hide-sm">{t('emergency')}</span></button>
          <LangToggle />
          <button className="btn" style={{ minHeight: 44, padding: '6px 12px' }} onClick={actions.logout} title={`${t('loggedInAs')} ${me?.name || ''}`}>🚪 <span className="hide-sm">{t('logout')}</span></button>
        </>}
      />
      <main className="content">
        {!sub && tab === 'inbox' && <TeacherDash me={me} newCount={newCount} go={go} />}
        {students.length === 0 && NEEDS_STUDENT.includes(view) ? (
          <div className="empty"><div className="ic">🧒</div><p>{t('noStudentsYet')}</p>
            <button className="btn primary" onClick={() => { setTab('more'); setSub('students'); }}>＋ {t('addStudent')}</button></div>
        ) : <>
        {view === 'inbox' && <Inbox />}
        {view === 'schedule' && <Schedule {...common} />}
        {view === 'simplifier' && <Simplifier {...common} />}
        {view === 'reports' && <Reports {...common} />}
        {view === 'students' && <Students />}
        {view === 'board' && <Board {...common} />}
        {view === 'notes' && <Notes {...common} />}
        {view === 'chat' && <Chat {...common} me="teacher" />}
        {view === 'settings' && <Settings />}
        {view === 'insights' && <Insights {...common} />}
        </>}
        {view === 'more' && (
          <div className="more-grid">
            <button onClick={() => setSub('insights')}><span className="ic">📊</span>{t('insights')}</button>
            <button onClick={() => setSub('students')}><span className="ic">🧒</span>{t('students')}</button>
            <button onClick={() => setSub('board')}><span className="ic">🧩</span>{t('board')}</button>
            <button onClick={() => setSub('notes')}><span className="ic">📝</span>{t('notes')} / {t('photos')}</button>
            <button onClick={() => setSub('chat')}><span className="ic">💌</span>{t('chat')}{unreadMsgs > 0 && <span className="badge">{unreadMsgs}</span>}</button>
            <button onClick={() => setSub('settings')}><span className="ic">⚙️</span>{t('settings')}</button>
          </div>
        )}
      </main>

      <nav className="bottomnav">
        <div className="bottomnav-inner">
          {[
            ['inbox', '🔔', t('inbox'), newCount],
            ['schedule', '🗓️', t('schedule')],
            ['simplifier', '✨', t('simplifier')],
            ['reports', '📋', t('reports')],
            ['more', '☰', t('more'), unreadMsgs],
          ].map(([k, ic, label, badge]) => (
            <button key={k} className={`navbtn ${tab === k ? 'active' : ''}`} onClick={() => go(k)}>
              <span className="ic">{ic}</span>{label}
              {badge > 0 && <span className="badge">{badge}</span>}
            </button>
          ))}
        </div>
      </nav>

      {sos && <Emergency onClose={() => setSos(false)} defaultStudent={sid} />}
      {toast && (
        <Toast onDone={() => setToast(null)}>
          <Sym item={toast.card} />
          <div>
            <div className="small" style={{ opacity: 0.8 }}>{t('newRequestFrom')} {L(students.find((s) => s.id === toast.studentId)?.name)}</div>
            <div>{L(toast.card.label)}</div>
          </div>
        </Toast>
      )}
    </div>
  );
}

/** Teacher home: greeting + today at a glance. Tiles open the matching page. */
function TeacherDash({ me, newCount, go }) {
  const { t, lang } = useT();
  const today = todayStr();
  const students = useStore((s) => s.students.length);
  const tasks = useStore((s) => s.instructions.filter((i) => todayStr(new Date(i.ts)) === today).length);
  const approved = useStore((s) => s.reports.filter((r) => r.date === today && r.status === 'approved').length);
  const hour = new Date().getHours();
  const hi = lang === 'ar' ? (hour < 12 ? 'صباح الخير' : 'مساء الخير') : hour < 12 ? 'Good morning' : 'Good afternoon';
  return (
    <>
      <div className="hello">
        <span className="avatar" style={{ background: 'var(--blue-soft)' }}>👩‍🏫</span>
        <div><b>{hi}، {me?.name}</b><div className="muted">@{me?.id} • {t('teacher')}</div></div>
      </div>
      <div className="dash">
        <button className="dash-tile t-lav" onClick={() => go('inbox')}><span className="ic">🔔</span><span><span className="v">{newCount}</span><br /><span className="l">{lang === 'ar' ? 'طلبات جديدة' : 'New requests'}</span></span></button>
        <button className="dash-tile t-blue" onClick={() => go('more')}><span className="ic">🧒</span><span><span className="v">{students}</span><br /><span className="l">{t('students')}</span></span></button>
        <button className="dash-tile t-mint" onClick={() => go('simplifier')}><span className="ic">📝</span><span><span className="v">{tasks}</span><br /><span className="l">{lang === 'ar' ? 'مهام اليوم' : 'Tasks today'}</span></span></button>
        <button className="dash-tile t-warn" onClick={() => go('reports')}><span className="ic">📋</span><span><span className="v">{approved}/{students}</span><br /><span className="l">{lang === 'ar' ? 'تقارير معتمدة' : 'Reports approved'}</span></span></button>
      </div>
    </>
  );
}
