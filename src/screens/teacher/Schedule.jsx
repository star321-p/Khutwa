import { useState } from 'react';
import { useStore, useT, actions, uid } from '../../store.js';
import { ACTIVITY_LIBRARY } from '../../data/seed.js';
import { Sym, Modal, StudentChips, SymbolEditor, VideoButton } from '../../components.jsx';

export default function Schedule({ studentId, setStudentId }) {
  const { t, L, lang } = useT();
  const students = useStore((s) => s.students);
  const items = useStore((s) => s.schedules[studentId]?.items || []);
  const fromParents = useStore((s) => (s.weekly?.[studentId]?.[new Date().getDay()] || []).length > 0);
  const [adding, setAdding] = useState(false);
  const [changing, setChanging] = useState(null);
  const [flash, setFlash] = useState('');

  const save = (next) => actions.setSchedule(studentId, next);
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    save(next);
  };
  const say = (msg) => { setFlash(msg); setTimeout(() => setFlash(''), 2500); };

  return (
    <>
      <StudentChips students={students} value={studentId} onChange={setStudentId} />
      {fromParents && <div className="pill ok" style={{ marginBottom: 8 }}>👨‍👩‍👧 {t('setByParents')}</div>}
      <div className="info-box small">
        {lang === 'ar'
          ? '✓ = أنهى النشاط • 🤝 = احتاج مساعدة • 🔁 = تغيير النشاط (يظهر للطالب إشعار مصوّر مسبقًا)'
          : '✓ = completed • 🤝 = needed help • 🔁 = change activity (student gets a visual notice in advance)'}
      </div>

      {items.map((it, i) => (
        <div key={it.uid} className={`sched-row ${it.status === 'done' ? 'done' : ''}`}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <button className="iconbtn sm" onClick={() => move(i, -1)} disabled={i === 0}>▲</button>
            <button className="iconbtn sm" onClick={() => move(i, 1)} disabled={i === items.length - 1}>▼</button>
          </div>
          <Sym item={it} />
          <div className="grow">
            <div className="nm">{L(it.label)}</div>
            <div className="row" style={{ gap: 6, marginTop: 4 }}>
              <input className="input time" value={it.time || ''} placeholder="--:--"
                onChange={(e) => save(items.map((x) => (x.uid === it.uid ? { ...x, time: e.target.value } : x)))} />
              {it.changedFrom && <span className="pill warn">🔔 {L(it.changedFrom.label)}</span>}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 36px)', alignContent: 'start', gap: 4 }}>
            <button className="iconbtn sm" title={t('done')} style={it.status === 'done' ? { background: 'var(--ok)', color: '#fff' } : {}}
              onClick={() => actions.toggleActivityField(studentId, it.uid, 'status')}>✓</button>
            <button className="iconbtn sm" title={t('needHelp')} style={it.needHelp ? { background: 'var(--accent)' } : {}}
              onClick={() => actions.toggleActivityField(studentId, it.uid, 'needHelp')}>🤝</button>
            <button className="iconbtn sm" title={t('changeActivity')} onClick={() => setChanging(it)}>🔁</button>
            <button className="iconbtn sm" title={t('delete')} onClick={() => save(items.filter((x) => x.uid !== it.uid))}>🗑️</button>
            <VideoButton label={t('addVideo')} has={!!it.video} onUploaded={(url) => save(items.map((x) => (x.uid === it.uid ? { ...x, video: url } : x)))} />
          </div>
        </div>
      ))}

      <button className="btn primary block" onClick={() => setAdding(true)}>＋ {t('addActivity')}</button>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn grow" onClick={() => { actions.copyScheduleToAll(studentId); say('✓'); }}>📋 {t('copyToAll')}</button>
        <button className="btn grow" onClick={() => actions.resetDay(studentId)}>🔄 {t('resetDay')}</button>
      </div>
      {flash && <div className="center pill ok" style={{ marginTop: 10 }}>{flash}</div>}

      {adding && (
        <ActivityPicker
          title={t('addActivity')}
          onClose={() => setAdding(false)}
          onPick={(act) => { save([...items, { ...act, uid: uid(), status: 'todo', needHelp: false, time: '' }]); setAdding(false); }}
        />
      )}
      {changing && <ChangeModal item={changing} studentId={studentId} onClose={() => setChanging(null)} onSent={() => say(t('changeSent'))} />}
    </>
  );
}

export function ActivityPicker({ title, onPick, onClose }) {
  const { t, L } = useT();
  const [custom, setCustom] = useState(null);
  if (custom)
    return (
      <Modal onClose={onClose}>
        <h2>{title}</h2>
        <SymbolEditor emoji={custom.emoji} img={custom.img} onChange={(v) => setCustom({ ...custom, ...v })} />
        <label className="field" style={{ marginTop: 12 }}><span>{t('labelAr')}</span>
          <input className="input" dir="rtl" value={custom.ar} onChange={(e) => setCustom({ ...custom, ar: e.target.value })} /></label>
        <label className="field"><span>{t('labelEn')}</span>
          <input className="input" dir="ltr" value={custom.en} onChange={(e) => setCustom({ ...custom, en: e.target.value })} /></label>
        <div className="row">
          <button className="btn grow" onClick={() => setCustom(null)}>{t('back')}</button>
          <button className="btn primary grow" disabled={!custom.ar && !custom.en}
            onClick={() => onPick({ id: 'custom-' + uid(), emoji: custom.emoji, img: custom.img, label: { ar: custom.ar || custom.en, en: custom.en || custom.ar } })}>
            {t('save')}
          </button>
        </div>
      </Modal>
    );
  return (
    <Modal onClose={onClose} wide>
      <h2>{title}</h2>
      <div className="edit-grid">
        {ACTIVITY_LIBRARY.map((a) => (
          <button key={a.id} className="edit-tile" style={{ background: 'var(--surface-2)' }} onClick={() => onPick(a)}>
            <Sym item={a} />{L(a.label)}
          </button>
        ))}
        <button className="edit-tile" style={{ background: 'var(--primary-soft)' }} onClick={() => setCustom({ emoji: '⭐', img: null, ar: '', en: '' })}>
          <span className="sym" style={{ fontSize: 40 }}>＋</span>{t('add')} / 📷
        </button>
      </div>
      <button className="btn block" style={{ marginTop: 14 }} onClick={onClose}>{t('cancel')}</button>
    </Modal>
  );
}

function ChangeModal({ item, studentId, onClose, onSent }) {
  const { t, L, lang } = useT();
  const [act, setAct] = useState(null);
  const [msg, setMsg] = useState('');
  const [picking, setPicking] = useState(true);

  const defaultMsg = (a) => ({
    ar: `بدلًا من ${L({ ar: item.label.ar })}، سنقوم بـ ${a.label.ar}.`,
    en: `Instead of ${item.label.en}, we will do ${a.label.en}.`,
  });

  if (picking)
    return (
      <ActivityPicker
        title={`🔁 ${t('chooseNewActivity')}`}
        onClose={onClose}
        onPick={(a) => { setAct(a); setMsg(defaultMsg(a)[lang]); setPicking(false); }}
      />
    );

  return (
    <Modal onClose={onClose}>
      <h2>🔔 {t('smallChange')}</h2>
      <div className="change-flow">
        <div className="box old"><Sym item={item} /><span>{L(item.label)}</span></div>
        <div className="arrow">➜</div>
        <div className="box new"><Sym item={act} /><span>{L(act.label)}</span></div>
      </div>
      <label className="field"><span>{t('changeMsg')}</span>
        <input className="input" value={msg} maxLength={90} onChange={(e) => setMsg(e.target.value)} /></label>
      <div className="row">
        <button className="btn grow" onClick={() => setPicking(true)}>{t('back')}</button>
        <button className="btn primary grow" onClick={() => {
          const m = defaultMsg(act);
          const message = msg === m[lang] ? m : msg;
          actions.changeActivity(studentId, item.uid, act, message);
          onSent();
          onClose();
        }}>{t('send')}</button>
      </div>
    </Modal>
  );
}
