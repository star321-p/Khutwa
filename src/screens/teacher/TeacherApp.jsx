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
import { MorningBriefing } from '../LearnCards.jsx';
import CameraTest from './CameraTest.jsx';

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
    <div className="app">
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
        {!sub && tab === 'inbox' && <div className="small muted" style={{ marginBottom: 8 }}>{t('loggedInAs')} <b>{me?.name}</b> (@{me?.id})</div>}
        {students.length === 0 && NEEDS_STUDENT.includes(view) ? (
          <div className="empty"><div className="ic">🧒</div><p>{t('noStudentsYet')}</p>
            <button className="btn primary" onClick={() => { setTab('more'); setSub('students'); }}>＋ {t('addStudent')}</button></div>
        ) : <>
        {view === 'inbox' && <CameraStatus onSettings={() => { setTab('more'); setSub('settings'); }} />}
        {view === 'inbox' && <MorningBriefing onOpen={() => { setTab('more'); setSub('insights'); }} />}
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
            <button onClick={() => setSub('settings')}><span className="ic">📷</span>{t('movementCheck')}</button>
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

/** Teacher home: movement check-in status, with on/off and a live test, always visible. */
function CameraStatus({ onSettings }) {
  const { t, lang } = useT();
  const ar = lang === 'ar';
  const on = useStore((s) => !!s.meta.settings.movementCheck);
  const students = useStore((s) => s.students);
  const consented = students.filter((st) => st.movementConsent);
  const [test, setTest] = useState(false);
  return (
    <div className={`card cam-status ${on ? 'on' : ''}`} style={{ marginBottom: 14 }}>
      <div className="row">
        <span className="cam-ic">📷</span>
        <div className="grow">
          <b>{t('movementCheck')}: {on ? (ar ? 'يعمل' : 'On') : (ar ? 'متوقف' : 'Off')}</b>
          <div className="small muted">
            {on
              ? (consented.length
                ? (ar ? `يعمل عند دخول: ${consented.map((st) => st.name?.ar).join('، ')}` : `Runs when they log in: ${consented.map((st) => st.name?.en || st.name?.ar).join(', ')}`)
                : (ar ? 'لم يوافق أي ولي أمر بعد — يوافق الأهل من «معلومات الطفل».' : 'No parent has agreed yet — parents agree in “Child information”.'))
              : (ar ? 'شغّليه ليعمل للطلاب الذين وافق أهلهم (في تطبيق الأندرويد).' : 'Turn it on to run for students whose parents agreed (in the Android app).')}
          </div>
        </div>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className={`btn grow ${on ? '' : 'primary'}`} onClick={() => actions.updateSettings({ movementCheck: !on })}>{on ? (ar ? '⏸ إيقاف' : '⏸ Turn off') : (ar ? '▶ تشغيل' : '▶ Turn on')}</button>
        <button className="btn grow" onClick={() => setTest(true)}>🧪 {ar ? 'اختبار' : 'Test'}</button>
        <button className="iconbtn" onClick={onSettings} aria-label={t('settings')}>⚙️</button>
      </div>
      {test && <CameraTest onClose={() => setTest(false)} />}
    </div>
  );
}
