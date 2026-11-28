import { useEffect } from 'react';
import { useStore, setState, getState } from './store.js';
import { IDLE_MS } from './auth.js';
import RoleSelect from './screens/RoleSelect.jsx';
import StudentApp from './screens/student/StudentApp.jsx';
import TeacherApp from './screens/teacher/TeacherApp.jsx';
import ParentApp from './screens/parent/ParentApp.jsx';

// Teacher and parent sessions end after 20 minutes without activity.
function useIdleLogout(role) {
  useEffect(() => {
    if (role !== 'teacher' && role !== 'parent') return;
    let last = Date.now();
    const bump = () => { last = Date.now(); };
    const evs = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const id = setInterval(() => {
      if (Date.now() - last > IDLE_MS) setState((s) => ({ ...s, session: { role: null, accountId: null, studentId: null, idleLogout: true } }));
    }, 30000);
    return () => { clearInterval(id); evs.forEach((e) => window.removeEventListener(e, bump)); };
  }, [role]);
}

export default function App() {
  const lang = useStore((s) => s.lang);
  const session = useStore((s) => s.session);
  const account = useStore((s) => s.accounts[s.session.accountId]);
  const syncReady = useStore((s) => s.sync.mode !== 'db' || s.sync.ready);
  useIdleLogout(session.role);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // A deleted account (or one removed on another device) is signed out.
  useEffect(() => {
    if (syncReady && (session.role === 'teacher' || session.role === 'parent') && !account) {
      const s = getState();
      setState({ ...s, session: { role: null, accountId: null, studentId: null } });
    }
  }, [syncReady, session.role, account]);

  if (session.role === 'student' && session.studentId) return <StudentApp studentId={session.studentId} />;
  if (session.role === 'teacher' && account) return <TeacherApp />;
  if (session.role === 'parent' && account) return <ParentApp />;
  return <RoleSelect />;
}
