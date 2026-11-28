import { useState } from 'react';
import { useStore, useT } from '../store.js';
import { changePassword, passwordProblems } from '../auth.js';

/** Recent sign-ins + change password, for teacher and parent accounts. */
export default function SecurityCard() {
  const { t, lang } = useT();
  const me = useStore((s) => s.accounts[s.session.accountId]);
  const [oldPw, setOld] = useState('');
  const [newPw, setNew] = useState('');
  const [msg, setMsg] = useState('');
  if (!me) return null;
  const fmt = (ts) => new Date(ts).toLocaleString(lang === 'ar' ? 'ar' : 'en', { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <div className="card">
      <div className="section-title" style={{ marginTop: 0 }}>🔐 {t('security')} — @{me.id}</div>
      <div className="small" style={{ fontWeight: 800, marginBottom: 6 }}>{t('loginHistory')}</div>
      {[...(me.logins || [])].reverse().slice(0, 5).map((l, i) => (
        <div key={i} className="small row" style={{ padding: '4px 0', borderBottom: '1px solid var(--line)' }}>
          <span>{l.ok ? '✅' : '⛔'}</span>
          <span className="grow">{fmt(l.ts)}</span>
          <span className="muted" style={{ direction: 'ltr', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.ua}</span>
        </div>
      ))}
      <form style={{ marginTop: 14 }} onSubmit={async (e) => {
        e.preventDefault();
        const r = await changePassword(me.id, oldPw, newPw);
        setMsg(r.ok ? t('saved') : t('err_' + r.error));
        if (r.ok) { setOld(''); setNew(''); }
      }}>
        <div className="small" style={{ fontWeight: 800, marginBottom: 6 }}>{t('changePassword')}</div>
        <input id="pw-old" className="input" type="password" dir="ltr" placeholder={t('currentPassword')} value={oldPw} onChange={(e) => setOld(e.target.value)} autoComplete="current-password" />
        <div style={{ height: 8 }} />
        <input id="pw-new" className="input" type="password" dir="ltr" placeholder={t('newPassword')} value={newPw} onChange={(e) => setNew(e.target.value)} autoComplete="new-password" />
        <div className="small muted">{t('pwRules')}</div>
        {msg && <div className="small" style={{ fontWeight: 700, margin: '6px 0' }}>{msg}</div>}
        <button className="btn block" type="submit" disabled={!oldPw || passwordProblems(newPw).length > 0} style={{ marginTop: 8 }}>{t('changePassword')}</button>
      </form>
    </div>
  );
}
