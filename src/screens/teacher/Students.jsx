import { useState } from 'react';
import { useStore, useT, actions, parentsOf } from '../../store.js';
import { AVATARS } from '../../data/seed.js';
import { Avatar, Modal, Seg, Toggle, IconPicker, PhotoButton, ConfirmButton } from '../../components.jsx';
import { WhatHelps } from '../LearnCards.jsx';

const LS_ICON = { pictures: '🖼️', video: '🎬', flashcards: '🃏' };

export default function Students() {
  const { t, L } = useT();
  const students = useStore((s) => s.students);
  const state = useStore((s) => s.accounts);
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(null);
  return (
    <>
      <div className="info-box small">
        {t('studentCode')}: {useT().lang === 'ar' ? 'أعطي الرمز للطالب ليدخل من جهازه (مرة واحدة)، وللأهل ليربطوا حسابهم بطفلهم.' : 'Give the code to the student to sign in on their device (once), and to the parents to link their account.'}
      </div>
      {students.length === 0 && <div className="empty"><div className="ic">🧒</div>{t('noStudentsYet')}</div>}
      {students.map((s) => {
        const parents = Object.values(state).filter((a) => a.role === 'parent' && a.studentId === s.id);
        return (
          <div key={s.id} className="list-item">
            <Avatar student={s} />
            <button className="grow" style={{ textAlign: 'start' }} onClick={() => setView(s)}>
              <div style={{ fontWeight: 800 }}>{L(s.name)} <span className="code-badge">{s.code}</span></div>
              <div className="small muted">
                {LS_ICON[s.learningStyle || 'pictures']} {t('ls_' + (s.learningStyle || 'pictures'))} • {t('languageLevel')} {s.level} • {parents.length ? `👨‍👩‍👧 ${parents.map((p) => p.name).join('، ')}` : '👨‍👩‍👧 —'}
              </div>
            </button>
            <button className="iconbtn sm" onClick={() => setEdit(s)} aria-label={t('edit')}>✏️</button>
          </div>
        );
      })}
      <div style={{ height: 12 }} />
      <button className="btn primary block" onClick={() => setEdit({ name: { ar: '', en: '' }, avatar: '⭐', gender: 'm', level: 2, style: 'one', showPictures: true, lang: 'ar' })}>
        ＋ {t('addStudent')}
      </button>
      {edit && <StudentForm initial={edit} onClose={() => setEdit(null)} />}
      {view && <ChildInfo student={view} onClose={() => setView(null)} />}
    </>
  );
}

function ChildInfo({ student, onClose }) {
  const { t, L } = useT();
  const s = useStore((x) => x.students.find((y) => y.id === student.id)) || student;
  const parents = useStore((x) => parentsOf(x, student.id));
  const info = s.info || {};
  const rows = [['birthDate', '🎂'], ['sensory', '👂'], ['likes', '💛'], ['calmers', '🌿'], ['medical', '⚕️'], ['emergencyContact', '☎️']];
  return (
    <Modal onClose={onClose}>
      <div className="row" style={{ marginBottom: 10 }}>
        <Avatar student={s} />
        <div className="grow"><h2 style={{ margin: 0 }}>{L(s.name)}</h2><span className="code-badge">{s.code}</span></div>
      </div>
      <div className={`pill ${s.movementConsent ? 'ok' : ''}`} style={{ marginBottom: 6 }}>📷 {s.movementConsent ? t('consentOn') : t('consentOff')}</div>
      <div className="pill primary" style={{ marginBottom: 10 }}>{LS_ICON[s.learningStyle || 'pictures']} {t('learningStyle')}: {t('ls_' + (s.learningStyle || 'pictures'))}</div>
      {(info.conditions || info.medications || info.emergencyPlan || info.medical) && (
        <div className="medical-box">
          <b>⚕️ {t('medicalInfo')}</b>
          {info.conditions && <div><b>{t('conditions')}:</b> {info.conditions}</div>}
          {info.medications && <div><b>💊 {t('medications')}:</b> {info.medications}</div>}
          {info.medical && <div><b>⚠️ {t('medical')}:</b> {info.medical}</div>}
          {info.emergencyPlan && <div><b>🚑 {t('emergencyPlan')}:</b> {info.emergencyPlan}</div>}
        </div>
      )}
      {rows.map(([k, ic]) => (
        <div key={k} className="info-row"><b>{ic} {t(k)}</b><span>{info[k] || '—'}</span></div>
      ))}
      <div className="info-row"><b>👨‍👩‍👧 {t('parent')}</b><span>{parents.length ? parents.map((p) => `${p.name} (${p.phone})`).join(' • ') : '—'}</span></div>
      <div style={{ height: 12 }} />
      <WhatHelps studentId={s.id} compact />
      <button className="btn block" style={{ marginTop: 14 }} onClick={onClose}>{t('close')}</button>
    </Modal>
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
        <Avatar student={s} />
        <PhotoButton label={t('uploadPhoto')} max={300} onPick={(d) => set({ photo: d })} />
        {s.photo && <button className="btn ghost danger" onClick={() => set({ photo: null })}>✕</button>}
      </div>
      <IconPicker icons={AVATARS} value={s.photo ? null : s.avatar} onChange={(a) => set({ avatar: a, photo: null })} />
      <div style={{ height: 12 }} />
      <label className="field"><span>{t('nameAr')}</span><input id="st-ar" className="input" dir="rtl" value={s.name.ar} onChange={(e) => set({ name: { ...s.name, ar: e.target.value } })} /></label>
      <label className="field"><span>{t('nameEn')}</span><input id="st-en" className="input" dir="ltr" value={s.name.en} onChange={(e) => set({ name: { ...s.name, en: e.target.value } })} /></label>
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
      <Toggle label={t('lowStim')} on={!!s.lowStim} onChange={(v) => set({ lowStim: v })} />
      <div className="row" style={{ marginTop: 16 }}>
        {initial.id && <ConfirmButton onConfirm={() => { actions.deleteStudent(initial.id); onClose(); }} confirmText={t('tapAgain')}>🗑️</ConfirmButton>}
        <button className="btn grow" onClick={onClose}>{t('cancel')}</button>
        <button className="btn primary grow" disabled={!s.name.ar && !s.name.en}
          onClick={() => { actions.upsertStudent({ ...s, name: { ar: s.name.ar || s.name.en, en: s.name.en || s.name.ar } }); onClose(); }}>{t('save')}</button>
      </div>
    </Modal>
  );
}
