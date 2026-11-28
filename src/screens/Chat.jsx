import { useEffect, useRef, useState } from 'react';
import { useStore, useT, actions } from '../store.js';
import { StudentChips, fmtTime } from '../components.jsx';

/** Teacher <-> parent messages about one student. */
export default function Chat({ studentId, setStudentId, me }) {
  const { t, lang } = useT();
  const students = useStore((s) => s.students);
  const msgs = useStore((s) => s.messages.filter((m) => m.studentId === studentId));
  const unreadKey = msgs.filter((m) => m.from !== me && !m.read).length;
  const [text, setText] = useState('');
  const end = useRef();

  useEffect(() => { if (unreadKey) actions.markMessagesRead(studentId, me); }, [unreadKey, studentId, me]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);

  const send = () => {
    if (!text.trim()) return;
    actions.sendMessage(studentId, me, text.trim());
    setText('');
  };

  return (
    <>
      {me === 'teacher' && <StudentChips students={students.filter((s) => s.parentId)} value={studentId} onChange={setStudentId} />}
      {me === 'teacher' && !students.find((s) => s.id === studentId)?.parentId && (
        <div className="info-box small">{lang === 'ar' ? 'لا يوجد حساب ولي أمر مرتبط بهذا الطالب في نسخة العرض.' : 'No parent account is linked to this student in the demo.'}</div>
      )}
      <div className="chat" style={{ paddingBottom: 70 }}>
        {msgs.length === 0 && <div className="empty">{t('noMessages')}</div>}
        {msgs.map((m) => (
          <div key={m.id} className={`bubble ${m.from === me ? 'me' : ''}`}>
            {m.text}
            <span className="ts">{m.from === 'teacher' ? '👩‍🏫' : '👨‍👩‍👧'} {fmtTime(m.ts, lang)}</span>
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="chat-input">
        <input className="input grow" value={text} placeholder={t('typeMessage')} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} />
        <button className="btn primary" onClick={send}>{t('send')}</button>
      </div>
    </>
  );
}
