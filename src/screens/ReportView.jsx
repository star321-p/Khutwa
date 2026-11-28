import { useStore, useT } from '../store.js';
import { REPORT_FIELDS } from '../report.js';
import { Avatar, fmtDate } from '../components.jsx';

export const FIELD_ICONS = { mood: '😊', participated: '🙌', completed: '✅', help: '🤝', breaks: '⏸️', requests: '💬', stress: '🌧️', strategies: '🌬️', observations: '📝', photos: '📷' };

export default function ReportView({ report }) {
  const { t, L, lang } = useT();
  const student = useStore((s) => s.students.find((x) => x.id === report.studentId));
  const photos = useStore((s) => s.photos.filter((p) => (report.content.photoIds || []).includes(p.id)));
  const photosAllowed = useStore((s) => s.meta.settings.photosAllowed);
  const teacher = useStore((s) => s.accounts[report.approvedBy]?.name || '');
  const c = report.content;
  return (
    <div className="card report" dir={c.lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="report-head">
        <Avatar student={student} />
        <div className="grow">
          <div style={{ fontWeight: 800, fontSize: 18 }}>{L(student?.name)}</div>
          <div className="small muted">{t('reportFor')} {fmtDate(report.date, lang)}</div>
        </div>
        <span className={`pill ${report.status === 'approved' ? 'ok' : 'warn'}`}>{report.status === 'approved' ? t('approved') : t('draft')}</span>
      </div>
      {REPORT_FIELDS.map((f) => (c[f] ? (
        <div key={f}>
          <h3>{FIELD_ICONS[f]} {t('r_' + f)}</h3>
          <p>{c[f]}</p>
        </div>
      ) : null))}
      {photosAllowed && photos.length > 0 && (
        <>
          <h3>{FIELD_ICONS.photos} {t('r_photos')}</h3>
          <div className="photo-grid">
            {photos.map((p) => <figure key={p.id}><img src={p.dataUrl} alt={p.caption || ''} />{p.caption && <figcaption>{p.caption}</figcaption>}</figure>)}
          </div>
        </>
      )}
      {teacher && <div className="small muted" style={{ marginTop: 16 }}>— {teacher} 💛</div>}
    </div>
  );
}
