import { useState } from 'react';
import { useStore, useT, actions } from '../../store.js';
import { CATEGORIES } from '../../data/seed.js';
import { Sym, Modal, StudentChips, SymbolEditor, Seg, cardLabel } from '../../components.jsx';

export default function Board({ studentId, setStudentId }) {
  const { t, lang } = useT();
  const students = useStore((s) => s.students);
  const cards = useStore((s) => s.cards);
  const student = students.find((s) => s.id === studentId);
  const [edit, setEdit] = useState(null);
  if (!student) return null;
  const board = student.board.filter((id) => cards[id]);
  const hidden = Object.keys(cards).filter((id) => !board.includes(id));

  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= board.length) return;
    const n = [...board];
    [n[i], n[j]] = [n[j], n[i]];
    actions.setBoard(studentId, n);
  };

  return (
    <>
      <StudentChips students={students} value={studentId} onChange={setStudentId} />
      <div className="info-box small">
        {lang === 'ar' ? 'رتّب البطاقات بالأسهم، أخفِ ما لا يحتاجه الطالب، أو أضف بطاقات بصور حقيقية من بيئة المدرسة.' : 'Reorder with the arrows, hide cards the student does not need, or add cards with real photos from school.'}
      </div>
      <div className="edit-grid">
        {board.map((id, i) => {
          const c = cards[id];
          return (
            <div key={id} className="edit-tile" style={{ background: CATEGORIES[c.category]?.color }}>
              <Sym item={c} />
              <span>{cardLabel(c.label, lang, student)}</span>
              <div className="tools">
                <button onClick={() => move(i, -1)} aria-label="earlier">{lang === 'ar' ? '→' : '←'}</button>
                <button onClick={() => move(i, 1)} aria-label="later">{lang === 'ar' ? '←' : '→'}</button>
                <button onClick={() => setEdit(c)} aria-label="edit">✏️</button>
                <button onClick={() => actions.setBoard(studentId, board.filter((x) => x !== id))} aria-label="hide">🙈</button>
              </div>
            </div>
          );
        })}
        <button className="edit-tile" style={{ background: 'var(--primary-soft)', justifyContent: 'center' }}
          onClick={() => setEdit({ category: 'need', emoji: '⭐', img: null, label: { ar: '', en: '' } })}>
          <span className="sym" style={{ fontSize: 40 }}>＋</span>{t('addCard')}
        </button>
      </div>

      {hidden.length > 0 && (
        <>
          <div className="section-title">{t('hiddenCards')}</div>
          <div className="edit-grid">
            {hidden.map((id) => (
              <button key={id} className="edit-tile hidden-tile" onClick={() => actions.setBoard(studentId, [...board, id])}>
                <Sym item={cards[id]} /><span>{cardLabel(cards[id].label, lang, student)}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {edit && <CardForm initial={edit} studentId={studentId} onClose={() => setEdit(null)} />}
    </>
  );
}

function CardForm({ initial, studentId, onClose }) {
  const { t, lang } = useT();
  const [c, setC] = useState(initial);
  return (
    <Modal onClose={onClose}>
      <h2>{initial.id ? t('edit') : t('addCard')}</h2>
      <SymbolEditor emoji={c.emoji} img={c.img} onChange={(v) => setC({ ...c, ...v })} />
      <div style={{ height: 12 }} />
      <label className="field"><span>{t('labelAr')}</span>
        <input className="input" dir="rtl" value={c.label.ar} onChange={(e) => setC({ ...c, label: { ...c.label, ar: e.target.value, arF: undefined } })} /></label>
      <label className="field"><span>{t('labelEn')}</span>
        <input className="input" dir="ltr" value={c.label.en} onChange={(e) => setC({ ...c, label: { ...c.label, en: e.target.value } })} /></label>
      <div className="field"><span>{t('category')}</span>
        <Seg value={c.category} onChange={(v) => setC({ ...c, category: v })} options={Object.entries(CATEGORIES).map(([k, v]) => ({ value: k, label: v[lang] }))} />
      </div>
      <div className="row">
        <button className="btn grow" onClick={onClose}>{t('cancel')}</button>
        <button className="btn primary grow" disabled={!c.label.ar && !c.label.en}
          onClick={() => {
            const label = { ...c.label, ar: c.label.ar || c.label.en, en: c.label.en || c.label.ar };
            if (!label.arF) delete label.arF;
            actions.saveCard({ ...c, label }, studentId);
            onClose();
          }}>{t('save')}</button>
      </div>
    </Modal>
  );
}
