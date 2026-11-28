import { useState } from 'react';
import { useStore, useT, actions, parentsOf } from '../../store.js';
import { Modal, StudentChips, fmtTime } from '../../components.jsx';

/** Emergency: reach the child's parents now — phone number + call button, and an urgent in-app alert. */
export default function Emergency({ onClose, defaultStudent }) {
  const { t, L, lang } = useT();
  const students = useStore((s) => s.students);
  const [sid, setSid] = useState(defaultStudent || students[0]?.id);
  const student = students.find((s) => s.id === sid);
  const parents = useStore((s) => parentsOf(s, sid));
  const lastAlert = useStore((s) => [...s.alerts].reverse().find((a) => a.studentId === sid));
  const [msg, setMsg] = useState(t('emergencyDefault'));
  const [copied, setCopied] = useState(null);
  const [sent, setSent] = useState(false);
  const extra = student?.info?.emergencyContact;

  const copy = async (num) => {
    try { await navigator.clipboard.writeText(num); setCopied(num); } catch (e) { setCopied(null); }
  };

  return (
    <Modal onClose={onClose}>
      <h2 style={{ color: 'var(--danger)' }}>🆘 {t('emergencyTitle')}</h2>
      {students.length > 1 && <StudentChips students={students} value={sid} onChange={(id) => { setSid(id); setSent(false); }} />}
      {!student ? <div className="muted">{t('noStudentsYet')}</div> : (
        <>
          {(student.info?.conditions || student.info?.medications || student.info?.emergencyPlan || student.info?.medical) && (
            <div className="medical-box">
              <b>⚕️ {t('medicalInfo')}</b>
              {student.info.conditions && <div><b>{t('conditions')}:</b> {student.info.conditions}</div>}
              {student.info.medications && <div><b>💊</b> {student.info.medications}</div>}
              {student.info.medical && <div><b>⚠️</b> {student.info.medical}</div>}
              {student.info.emergencyPlan && <div><b>🚑 {t('emergencyPlan')}:</b> {student.info.emergencyPlan}</div>}
            </div>
          )}
          {parents.length === 0 && !extra && <div className="warn-box">{t('noParentLinked')} <span className="code-badge">{student.code}</span></div>}
          {parents.map((p) => (
            <div key={p.id} className="sos-card">
              <div style={{ fontWeight: 800 }}>👨‍👩‍👧 {p.name} — {L(student.name)}</div>
              <div className="sos-num" dir="ltr">{p.phone || '—'}</div>
              {p.phone && (
                <div className="row">
                  <a className="btn danger-fill grow" href={`tel:${p.phone.replace(/[^0-9+]/g, '')}`}>📞 {t('callParent')}</a>
                  <button className="btn grow" onClick={() => copy(p.phone)}>{copied === p.phone ? t('copied') : `📋 ${t('copyNumber')}`}</button>
                </div>
              )}
            </div>
          ))}
          {extra && (
            <div className="sos-card">
              <div style={{ fontWeight: 800 }}>☎️ {t('emergencyContact')}</div>
              <div className="sos-num" dir="ltr" style={{ fontSize: 20 }}>{extra}</div>
            </div>
          )}
          <div className="small muted" style={{ margin: '6px 0 12px' }}>{t('callHint')}</div>

          {parents.length > 0 && (
            <>
              <label className="field"><span>{t('emergencyMsg')}</span>
                <input id="sos-msg" className="input" value={msg} maxLength={140} onChange={(e) => setMsg(e.target.value)} /></label>
              <button className="btn danger-fill block lg" disabled={sent || !msg.trim()} onClick={() => { actions.sendAlert(sid, msg.trim()); setSent(true); }}>
                {sent ? `✓ ${t('alertSent')}` : `🚨 ${t('sendUrgentAlert')}`}
              </button>
              {lastAlert && (
                <div className="small muted" style={{ marginTop: 8 }}>
                  {fmtTime(lastAlert.ts, lang)} — {lastAlert.ack ? `✅ ${t('iSawIt')}` : '⏳'}
                </div>
              )}
            </>
          )}
        </>
      )}
      <button className="btn block" style={{ marginTop: 12 }} onClick={onClose}>{t('close')}</button>
    </Modal>
  );
}
