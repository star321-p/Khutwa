import { useEffect } from 'react';
import { useStore } from './store.js';
import RoleSelect from './screens/RoleSelect.jsx';
import StudentApp from './screens/student/StudentApp.jsx';
import TeacherApp from './screens/teacher/TeacherApp.jsx';
import ParentApp from './screens/parent/ParentApp.jsx';

export default function App() {
  const lang = useStore((s) => s.lang);
  const session = useStore((s) => s.session);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  if (session.role === 'student' && session.studentId) return <StudentApp studentId={session.studentId} />;
  if (session.role === 'teacher') return <TeacherApp />;
  if (session.role === 'parent') return <ParentApp />;
  return <RoleSelect />;
}
