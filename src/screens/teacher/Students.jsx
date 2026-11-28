import { useState } from 'react';
import { useStore, useT, actions } from '../../store.js';
import { AVATARS } from '../../data/seed.js';
import { Avatar, Modal, Seg, Toggle, IconPicker, PhotoButton, ConfirmButton } from '../../components.jsx';

export default function Students() {
  const { t, L } = useT();
  const students = useStore((s) => s.students);
  const [edit, setEdit] = useState(null);
  return (
    <>
      {students.map((s) => (
        <button key={s.id} className="list-item" style={{ width: '100%', textAlign: 'start' }} onClick={() => setEdit(s)}>
          <Avatar student={s} />
          <div className="grow">
            <div style={{ fontWeight: 800 }}>{L(s.name)}</div>
            <div className="small muted">{t('languageLevel')} {s.level} • {t(s.style === 'list' ? 'styleList' : 'styleOne')} • {s.lang === 'en' ? 'EN' : 'ع'}</div>
          </div>
          <span>✏️</span>
        </button>
      ))}
      <div style={{ height: 12 }} />
      <button className="btn primary block" onClick={() => setEdit({ name: { ar: '', en: '' }, avatar: '⭐', gender: 'm', level: 2, style: 'one', showPictures: true, lang: 'ar' })}>
        ＋ {t('addStudent')}
      </button>
      {edit && <StudentForm initial={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function StudentForm({ initial, onClose }) {
  const { t, lang } = useT();
  const [s, setS] = useState(initial);
  const set = (patch) => setS({ ...s, ...patch });
  return (
    <Modal onClose={onClose}>
      <h2>{initial.id ? t('edit') : t('addStudent')}</h2>
      <div className="row" style={{ marginBottom: 10 }}>
        <Avatar student={s} className="" />
        <PhotoButton label={t('uploadPhoto')} max={300} onPick={(d) => set({ photo: d })} />
        {s.photo && <button className="btn ghost danger" onClick={() => set({ photo: null })}>✕</button>}
      </div>
      <IconPicker icons={AVATARS} value={s.photo ? null : s.avatar} onChange={(a) => set({ avatar: a, photo: null })} />
      <div style={{ height: 12 }} />
      <label className="field"><span>{t('nameAr')}</span><input className="input" dir="rtl" value={s.name.ar} onChange={(e) => set({ name: { ...s.name, ar: e.target.value } })} /></label>
      <label className="field"><span>{t('nameEn')}</span><input className="input" dir="ltr" value={s.name.en} onChange={(e) => set({ name: { ...s.name, en: e.target.value } })} /></label>
      <div className="field"><span>{lang === 'ar' ? 'صيغة المخاطبة بالعربية' : 'Arabic grammatical gender'}</span>
        <Seg value={s.gender || 'm'} onChange={(v) => set({ gender: v })} options={[{ value: 'm', label: lang === 'ar' ? 'مذكر (أنا سعيد)' : 'Masc. (سعيد)' }, { value: 'f', label: lang === 'ar' ? 'مؤنث (أنا سعيدة)' : 'Fem. (سعيدة)' }]} />
      </div>
      <div className="field"><span>{t('studentLang')}</span>
        <Seg value={s.lang} onChange={(v) => set({ lang: v })} options={[{ value: 'ar', label: t('arabic') }, { value: 'en', label: t('english') }]} />
      </div>
      <div className="field"><span>{t('languageLevel')}</span>
        <Seg value={s.level} onChange={(v) => set({ level: v })} options={[1, 2, 3].map((v) => ({ value: v, label: t('level' + v) }))} />
      </div>
      <div className="field"><span>{t('instructionStyle')}</span>
        <Seg value={s.style} onChange={(v) => set({ style: v })} options={[{ value: 'one', label: t('styleOne') }, { value: 'list', label: t('styleList') }]} />
      </div>
      <Toggle label={t('showPictures')} on={s.showPictures !== false} onChange={(v) => set({ showPictures: v })} />
      <div className="row" style={{ marginTop: 16 }}>
        {initial.id && <ConfirmButton onConfirm={() => { actions.deleteStudent(initial.id); onClose(); }} confirmText={t('tapAgain')}>🗑️</ConfirmButton>}
        <button className="btn grow" onClick={onClose}>{t('cancel')}</button>
        <button className="btn primary grow" disabled={!s.name.ar && !s.name.en}
          onClick={() => { actions.upsertStudent({ ...s, name: { ar: s.name.ar || s.name.en, en: s.name.en || s.name.ar } }); onClose(); }}>{t('save')}</button>
      </div>
    </Modal>
  );
}
