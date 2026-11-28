import { useState } from 'react';
import { useStore, useT, actions, getState, todayStr, uid } from '../../store.js';
import { buildDraft, REPORT_FIELDS, findNegative } from '../../report.js';
import { StudentChips, fmtDate } from '../../components.jsx';
import ReportView, { FIELD_ICONS } from '../ReportView.jsx';

export default function Reports({ studentId, setStudentId }) {
  const { t, lang } = useT();
  const students = useStore((s) => s.students);
  const reports = useStore((s) => s.reports.filter((r) => r.studentId === studentId).sort((a, b) => (a.date < b.date ? 1 : -1)));
  const today = todayStr();
  const todays = reports.find((r) => r.date === today);
  const [editing, setEditing] = useState(false);
  const [openId, setOpenId] = useState(null);

  const prepare = () => {
    const content = buildDraft(getState(), studentId, lang, today);
    actions.saveReport({ id: todays?.id || uid(), studentId, date: today, status: 'draft', content });
    setEditing(true);
  };

  return (
    <>
      <StudentChips students={students} value={studentId} onChange={(id) => { setStudentId(id); setEditing(false); }} />
      <div className="section-title">📅 {t('today')} — {fmtDate(today, lang)}</div>

      {!todays && (
        <div className="card center">
          <div style={{ fontSize: 48 }}>📋</div>
          <p className="muted">{lang === 'ar' ? 'يتم إعداد المسودة من اختيارات الطالب والجدول وملاحظاتك المسجلة اليوم.' : 'The draft is built from the student’s selections, the schedule and your notes recorded today.'}</p>
          <button className="btn primary lg block" onClick={prepare}>✨ {t('generateDraft')}</button>
        </div>
      )}

      {todays && todays.status === 'draft' && (editing ? (
        <ReportEditor report={todays} onRegenerate={prepare} onDone={() => setEditing(false)} />
      ) : (
        <>
          <ReportView report={todays} />
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn grow" onClick={() => setEditing(true)}>✏️ {t('edit')}</button>
            <button className="btn ok grow" onClick={() => actions.approveReport(todays.id)}>✅ {t('approveSend')}</button>
          </div>
        </>
      ))}

      {todays && todays.status === 'approved' && <ReportView report={todays} />}

      {reports.filter((r) => r.date !== today).length > 0 && <div className="section-title">🗂️ {t('dailyReports')}</div>}
      {reports.filter((r) => r.date !== today).map((r) => (
        <div key={r.id}>
          <button className="list-item" style={{ width: '100%', textAlign: 'start' }} onClick={() => setOpenId(openId === r.id ? null : r.id)}>
            <span className="grow" style={{ fontWeight: 700 }}>{fmtDate(r.date, lang)}</span>
            <span className={`pill ${r.status === 'approved' ? 'ok' : 'warn'}`}>{r.status === 'approved' ? t('approved') : t('draft')}</span>
          </button>
          {openId === r.id && <div style={{ margin: '8px 0 12px' }}><ReportView report={r} /></div>}
        </div>
      ))}
    </>
  );
}

function ReportEditor({ report, onRegenerate, onDone }) {
  const { t } = useT();
  const [c, setC] = useState(report.content);
  const photos = useStore((s) => s.photos.filter((p) => p.studentId === report.studentId && p.date === report.date));
  const photosAllowed = useStore((s) => s.meta.settings.photosAllowed);
  const warnings = [...new Set(REPORT_FIELDS.flatMap((f) => findNegative(c[f])))];
  const dir = c.lang === 'ar' ? 'rtl' : 'ltr';

  const save = (approve) => {
    actions.saveReport({ ...report, content: c });
    if (approve) actions.approveReport(report.id);
    onDone();
  };

  return (
    <div className="card">
      <div className="info-box">💡 {t('languageNote')}</div>
      {REPORT_FIELDS.map((f) => (
        <label key={f} className="field">
          <span>{FIELD_ICONS[f]} {t('r_' + f)}</span>
          <textarea className="textarea" dir={dir} value={c[f]} onChange={(e) => setC({ ...c, [f]: e.target.value })}
            style={{ minHeight: f === 'observations' || f === 'stress' ? 100 : 70 }} />
        </label>
      ))}
      {photosAllowed && photos.length > 0 && (
        <div className="field"><span>{FIELD_ICONS.photos} {t('r_photos')}</span>
          <div className="photo-grid">
            {photos.map((p) => {
              const on = (c.photoIds || []).includes(p.id);
              return (
                <figure key={p.id} onClick={() => setC({ ...c, photoIds: on ? c.photoIds.filter((x) => x !== p.id) : [...(c.photoIds || []), p.id] })} style={{ opacity: on ? 1 : 0.45 }}>
                  <img src={p.dataUrl} alt="" />
                  <label className="sel">{on ? '✅' : '⬜'}</label>
                </figure>
              );
            })}
          </div>
        </div>
      )}
      {warnings.length > 0 && <div className="warn-box">⚠️ {t('negativeWarning')} <b>{warnings.join('، ')}</b></div>}
      <div className="row wrap" style={{ marginTop: 12 }}>
        <button className="btn" onClick={onRegenerate}>🔄 {t('regenerate')}</button>
        <button className="btn grow" onClick={() => save(false)}>💾 {t('save')}</button>
      </div>
      <button className="btn ok block lg" style={{ marginTop: 10 }} onClick={() => save(true)}>✅ {t('approveSend')}</button>
    </div>
  );
}
