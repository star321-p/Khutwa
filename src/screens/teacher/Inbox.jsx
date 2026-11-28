import { useState } from 'react';
import { useStore, useT, actions, todayStr } from '../../store.js';
import { CATEGORIES, QUICK_REPLIES, ICON_PICKER } from '../../data/seed.js';
import { Sym, Avatar, Modal, IconPicker, fmtTime, cardLabel } from '../../components.jsx';

export default function Inbox() {
  const { t, L, lang } = useT();
  const students = useStore((s) => s.students);
  const all = useStore((s) => s.requests);
  const [filter, setFilter] = useState('all');
  const [replyTo, setReplyTo] = useState(null);
  const today = todayStr();
  const reqs = all
    .filter((r) => todayStr(new Date(r.ts)) === today && (filter === 'all' || r.studentId === filter))
    .sort((a, b) => (a.status === 'new') - (b.status === 'new') || a.ts - b.ts)
    .reverse();

  return (
    <>
      <div className="stu-chips">
        <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')} style={{ padding: '6px 16px' }}>👥 {lang === 'ar' ? 'الكل' : 'All'}</button>
        {students.map((s) => {
          const n = all.filter((r) => r.studentId === s.id && r.status === 'new').length;
          return (
            <button key={s.id} className={filter === s.id ? 'on' : ''} onClick={() => setFilter(s.id)}>
              <Avatar student={s} /> {L(s.name)} {n > 0 && <span className="badge inline">{n}</span>}
            </button>
          );
        })}
      </div>

      {reqs.length === 0 && <div className="empty"><div className="ic">🌤️</div>{t('noRequests')}</div>}

      {reqs.map((r) => {
        const s = students.find((x) => x.id === r.studentId);
        return (
          <div key={r.id} className={`req ${r.status === 'new' ? 'new' : ''}`} onClick={() => actions.markRequestSeen(r.id)}>
            <Sym item={r.card} className="card-sym" style={{ background: CATEGORIES[r.card.category]?.color }} />
            <div className="grow">
              <div className="who">
                <Avatar student={s} /> {L(s?.name)}
                <span className="muted small" style={{ fontWeight: 500 }}>• {fmtTime(r.ts, lang)}</span>
                {r.checkin && <span className="pill primary">☀️ {t('checkin')}</span>}
                {r.sensor && <span className="pill">📷 {t('movementCheck')}</span>}
                {r.status === 'new' && <span className="pill warn">{t('new')}</span>}
              </div>
              <div className="msg">{cardLabel(r.card.label, lang, s)}</div>
              {r.sensor && (
                <div className="small" style={{ marginBottom: 6 }}>
                  {r.choice
                    ? <>{t('studentChose')}: <b>{{ break: `⏸️ ${t('actBreak')}`, quiet: `🛋️ ${t('actQuiet')}`, breathe: `🌬️ ${t('actBreathe')}`, fine: `👍 ${t('imFine')}` }[r.choice]}</b></>
                    : <span className="muted">⏳ {t('noChoiceYet')}</span>}
                </div>
              )}
              {r.reply && (
                <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}>
                  <div className={`pill ${r.reply.by === 'teacher' || !r.reply.by ? 'ok' : 'primary'}`} style={{ whiteSpace: 'normal' }}>
                    {r.reply.by === 'ai' || r.reply.by === 'auto' ? '🤖 ' : ''}{r.reply.emoji} {L(r.reply.text)}
                  </div>
                  {r.feedback && <span className={`pill ${r.feedback === 'up' ? 'ok' : 'warn'}`}>{r.feedback === 'up' ? '👍' : '👎'}</span>}
                  {r.reply.steps?.length > 0 && <div className="small muted">{r.reply.steps.map((x) => `${x.emoji} ${L(x.text)}`).join(' • ')}</div>}
                </div>
              )}
              {(!r.reply || r.reply.by === 'ai' || r.reply.by === 'auto') && (
                <button className="btn primary" style={{ minHeight: 40 }} onClick={(e) => { e.stopPropagation(); actions.markRequestSeen(r.id); setReplyTo(r); }}>
                  ↩️ {t('reply')}
                </button>
              )}
            </div>
          </div>
        );
      })}

      {replyTo && <ReplyModal req={replyTo} onClose={() => setReplyTo(null)} />}
    </>
  );
}

function ReplyModal({ req, onClose }) {
  const { t, lang } = useT();
  const [emoji, setEmoji] = useState('👍');
  const [text, setText] = useState('');
  const [picked, setPicked] = useState(null);
  const [showIcons, setShowIcons] = useState(false);

  const send = () => {
    const q = picked != null ? QUICK_REPLIES[picked] : null;
    const reply = { by: 'teacher', ...(q && !text ? { emoji: q.emoji, text: { ar: q.ar, en: q.en }, ...(q.timer ? { timer: q.timer } : {}) } : { emoji, text: text.trim() }) };
    if (!reply.text) return;
    actions.replyRequest(req.id, reply);
    onClose();
  };

  return (
    <Modal onClose={onClose}>
      <h2>↩️ {t('reply')}</h2>
      <div className="row" style={{ marginBottom: 6 }}>
        <Sym item={req.card} style={{ width: 44, height: 44, fontSize: 38 }} />
        <b>{typeof req.card.label === 'string' ? req.card.label : req.card.label[lang]}</b>
      </div>
      <div className="quick">
        {QUICK_REPLIES.map((q, i) => (
          <button key={i} className={picked === i ? 'on' : ''} onClick={() => { setPicked(i); setText(''); setEmoji(q.emoji); }}>
            <span className="e">{q.emoji}</span>{q[lang]}
          </button>
        ))}
      </div>
      <div className="row">
        <button className="iconbtn" style={{ fontSize: 26 }} onClick={() => setShowIcons(!showIcons)}>{emoji}</button>
        <input className="input" placeholder={t('customReply')} value={text} maxLength={60}
          onChange={(e) => { setText(e.target.value); setPicked(null); }} />
      </div>
      {showIcons && <div style={{ marginTop: 8 }}><IconPicker icons={ICON_PICKER} value={emoji} onChange={(e) => { setEmoji(e); setShowIcons(false); }} /></div>}
      <div className="row" style={{ marginTop: 16 }}>
        <button className="btn grow" onClick={onClose}>{t('cancel')}</button>
        <button className="btn primary grow" onClick={send} disabled={picked == null && !text.trim()}>{t('send')}</button>
      </div>
    </Modal>
  );
}
