import { useState } from 'react';
import { useStore, useT, actions } from '../store.js';
import { AVATARS, COLORS } from '../data/seed.js';
import { Avatar, LangToggle, useTheme, Modal, ConfirmButton } from '../components.jsx';
import { signup, login, passwordProblems, studentCodeLogin, normUser } from '../auth.js';
import Terms from './Terms.jsx';
import logoUrl from '../assets/logo.svg';

export default function RoleSelect() {
  const { t } = useT();
  const [role, setRole] = useState(null);
  const [terms, setTerms] = useState(false);
  const [reset, setReset] = useState(false);
  const sync = useStore((s) => s.sync);
  const idle = useStore((s) => s.session.idleLogout);

  return (
    <div className="welcome">
      <div className="row" style={{ alignSelf: 'stretch', justifyContent: 'space-between' }}>
        {role ? <button className="btn ghost" onClick={() => setRole(null)}>{document.dir === 'rtl' ? '→' : '←'} {t('back')}</button> : <span />}
        <LangToggle />
      </div>

      {!role && (
        <>
          <img className="logo-img" src={logoUrl} alt={t('appName')} width="96" height="96" />
          <h1>{t('appName')}</h1>
          <div className="muted" style={{ marginTop: -12 }}>{t('tagline')}</div>
          {idle && <div className="warn-box">{t('idleLogout')}</div>}
          <div className="muted" style={{ fontWeight: 700, marginTop: 8 }}>{t('whoAreYou')}</div>
          <div className="roles">
            <button className="rolebtn" onClick={() => setRole('student')}><span className="ic" style={{ background: 'var(--c-feeling)' }}>🧒</span>{t('student')}</button>
            <button className="rolebtn" onClick={() => setRole('teacher')}><span className="ic" style={{ background: 'var(--c-need)' }}>👩‍🏫</span>{t('teacher')}</button>
            <button className="rolebtn" onClick={() => setRole('parent')}><span className="ic" style={{ background: 'var(--c-talk)' }}>👨‍👩‍👧</span>{t('parent')}</button>
          </div>
        </>
      )}

      {role === 'student' && <StudentLogin />}
      {(role === 'teacher' || role === 'parent') && <AccountForm role={role} onTerms={() => setTerms(true)} />}

      <div className="small muted center" style={{ marginTop: 'auto', paddingTop: 16 }}>
        <span className={`sync-dot ${sync.mode === 'db' ? (sync.ready ? 'on' : 'wait') : ''}`} />{' '}
        {sync.mode === 'db' ? (sync.ready ? t('syncedMode') : t('connecting')) : t('offlineMode')}
        <br />
        <button className="linkbtn" onClick={() => setTerms(true)}>📜 {t('termsTitle')}</button>
        {sync.mode !== 'db' && (
          <>
            <br />
            <button className="linkbtn" onClick={() => setReset(true)}>🔑 {t('forgotStartOver')}</button>
          </>
        )}
      </div>
      {terms && <Terms onClose={() => setTerms(false)} />}
      {reset && <StartOver onClose={() => setReset(false)} />}
    </div>
  );
}

/* ---------- teacher / parent: real accounts ---------- */
function AccountForm({ role, onTerms }) {
  const { t } = useT();
  const sync = useStore((s) => s.sync);
  const hasTeacher = useStore((s) => Object.values(s.accounts).some((a) => a.role === 'teacher'));
  const [mode, setMode] = useState('in');
  const [f, setF] = useState({ username: '', password: '', password2: '', name: '', phone: '', email: '', childCode: '', schoolCode: '', terms: false });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }); setErr(''); };
  const blocked = sync.mode === 'db' && !sync.ready;
  const probs = passwordProblems(f.password);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      if (mode === 'in') {
        const r = await login(f.username, f.password);
        if (!r.ok) setErr(r.error === 'locked' ? `${t('err_locked')} ${r.minutes}` : `${t('err_wrong')}${r.left ? ` — ${t('attemptsLeft')} ${r.left}` : ''}`);
        else if (r.account.role !== role) setErr(t('wrongRole'));
        else actions.loginAccount(r.account);
      } else {
        if (f.password !== f.password2) { setErr(t('pwMismatch')); return; }
        const r = await signup({ role, ...f, acceptedTerms: f.terms });
        if (!r.ok) setErr(t('err_' + r.error));
        else actions.loginAccount(r.account);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="auth card" onSubmit={submit} autoComplete="on">
      <div style={{ fontSize: 22, fontWeight: 800, textAlign: 'center', marginBottom: 12 }}>
        {role === 'teacher' ? '👩‍🏫' : '👨‍👩‍👧'} {t(role)}
      </div>
      <div className="seg" style={{ marginBottom: 14 }}>
        <button type="button" className={mode === 'in' ? 'on' : ''} onClick={() => { setMode('in'); setErr(''); }}>{t('signIn')}</button>
        <button type="button" className={mode === 'up' ? 'on' : ''} onClick={() => { setMode('up'); setErr(''); }}>{t('signUp')}</button>
      </div>

      {mode === 'up' && (
        <label className="field"><span>{t('fullName')}</span><input id="f-name" className="input" value={f.name} onChange={set('name')} autoComplete="name" required /></label>
      )}
      <label className="field"><span>{t('username')}</span>
        <input id="f-user" className="input" dir="ltr" value={f.username} onChange={(e) => setF({ ...f, username: normUser(e.target.value) })} autoComplete="username" autoCapitalize="none" required />
        {mode === 'up' && <small className="muted">{t('usernameHint')}</small>}
      </label>
      <label className="field"><span>{t('password')}</span>
        <input id="f-pass" className="input" type="password" dir="ltr" value={f.password} onChange={set('password')} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required />
        {mode === 'up' && <PwMeter problems={probs} pw={f.password} />}
      </label>
      {mode === 'up' && (
        <>
          <label className="field"><span>{t('confirmPassword')}</span><input id="f-pass2" className="input" type="password" dir="ltr" value={f.password2} onChange={set('password2')} autoComplete="new-password" required /></label>
          <label className="field"><span>{t('phone')}{role === 'parent' ? ' *' : ''}</span>
            <input id="f-phone" className="input" type="tel" dir="ltr" value={f.phone} onChange={set('phone')} autoComplete="tel" required={role === 'parent'} />
            <small className="muted">{t('phoneHint')}</small></label>
          <label className="field"><span>{t('emailOpt')}</span><input id="f-email" className="input" type="email" dir="ltr" value={f.email} onChange={set('email')} autoComplete="email" /></label>
          {role === 'parent' && (
            <label className="field"><span>{t('childCodeLabel')}</span><input id="f-child" className="input" dir="ltr" inputMode="numeric" maxLength={4} value={f.childCode} onChange={set('childCode')} required /></label>
          )}
          {role === 'teacher' && (hasTeacher ? (
            <label className="field"><span>{t('schoolCodeLabel')}</span><input id="f-school" className="input" dir="ltr" value={f.schoolCode} onChange={(e) => setF({ ...f, schoolCode: e.target.value.toUpperCase() })} maxLength={6} required /></label>
          ) : <div className="info-box small">🏫 {t('firstTeacher')}</div>)}
          <label className="check">
            <input id="f-terms" type="checkbox" checked={f.terms} onChange={set('terms')} />
            <span>{t('acceptTerms')} <button type="button" className="linkbtn" onClick={onTerms}>{t('termsTitle')}</button></span>
          </label>
        </>
      )}

      {err && <div className="warn-box" role="alert">⚠️ {err}</div>}
      {blocked && <div className="small muted center">{t('connecting')}</div>}
      <button className="btn primary lg block" type="submit" disabled={busy || blocked || (mode === 'up' && (!f.terms || probs.length > 0))}>
        {busy ? '…' : mode === 'in' ? t('signIn') : t('signUp')}
      </button>
    </form>
  );
}

function PwMeter({ problems, pw }) {
  const { t } = useT();
  const score = pw ? 3 - problems.length + (pw.length >= 12 ? 1 : 0) : 0;
  return (
    <div className="pw-meter">
      <div className="bars4">{[0, 1, 2, 3].map((i) => <span key={i} className={i < score ? `on s${score}` : ''} />)}</div>
      <small className="muted">{t('pwRules')}</small>
    </div>
  );
}

/* ---------- student: code once per device, then favorite color + picture once ---------- */
function StudentLogin() {
  const students = useStore((s) => s.students);
  const deviceId = useStore((s) => s.device?.studentId);
  const known = students.find((s) => s.id === deviceId);
  const [found, setFound] = useState(null);
  const [newDevice, setNewDevice] = useState(false);

  if (known && !newDevice && !found) return <WelcomeBack student={known} onNotMe={() => setNewDevice(true)} />;
  if (found) return <Personalize student={found} />;
  return <CodePad onFound={(st) => (st.onboarded ? actions.loginStudent(st.id) : setFound(st))} />;
}

function CodePad({ onFound }) {
  const { t } = useT();
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [match, setMatch] = useState(null);
  const press = (d) => {
    setErr('');
    const next = (code + d).slice(0, 4);
    setCode(next);
    if (next.length === 4) {
      const r = studentCodeLogin(next);
      if (r.ok) setMatch(r.student);
      else setTimeout(() => { setErr(r.error === 'wait' ? `${t('waitSeconds')} ${r.seconds}` : t('wrongCode')); setCode(''); }, 150);
    }
  };
  if (match) return <ConfirmMe student={match} onYes={() => onFound(match)} onNo={() => { setMatch(null); setCode(''); }} />;
  return (
    <>
      <div style={{ fontSize: 28, fontWeight: 800 }}>🔢 {t('enterYourCode')}</div>
      <div className="small muted center">{t('codeFromTeacher')}</div>
      <div className="pindots">{[0, 1, 2, 3].map((i) => <span key={i} className={code.length > i ? 'on' : ''} />)}</div>
      <div style={{ minHeight: 24, color: 'var(--danger)', fontWeight: 700 }}>{err}</div>
      <div className="pinpad">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <button key={d} onClick={() => press(String(d))}>{d}</button>)}
        <span />
        <button onClick={() => press('0')}>0</button>
        <button onClick={() => setCode(code.slice(0, -1))} aria-label="delete">⌫</button>
      </div>
    </>
  );
}

function ConfirmMe({ student, onYes, onNo }) {
  const { t, L } = useT();
  useTheme(student.color);
  return (
    <div className="onb">
      <Avatar student={student} className="huge" />
      <div style={{ fontSize: 30, fontWeight: 800 }}>{t('areYou')} {L(student.name)}؟</div>
      <button className="btn primary lg block" style={{ maxWidth: 360 }} onClick={onYes}>👍 {t('yesItsMe')}</button>
      <button className="btn" onClick={onNo}>{t('no')}</button>
    </div>
  );
}

function WelcomeBack({ student, onNotMe }) {
  const { t, L } = useT();
  useTheme(student.color, student.lowStim);
  return (
    <div className="onb">
      <div className="muted" style={{ fontSize: 22, fontWeight: 800 }}>{t('welcomeBack')} 👋</div>
      <Avatar student={student} className="huge" />
      <div style={{ fontSize: 36, fontWeight: 800 }}>{L(student.name)}</div>
      <button className="btn primary lg block" style={{ maxWidth: 360, minHeight: 72, fontSize: 24 }} onClick={() => actions.loginStudent(student.id)}>
        {t('login')} ➜
      </button>
      <button className="btn ghost" onClick={onNotMe}>{t('notYou')}</button>
    </div>
  );
}

// Asked only the first time: favorite color (becomes the theme) and a picture.
function Personalize({ student }) {
  const { t, L, lang } = useT();
  const [step, setStep] = useState(0);
  const [color, setColor] = useState(student.color || 'teal');
  const [avatar, setAvatar] = useState(student.avatar || '⭐');
  useTheme(color);
  const finish = () => {
    actions.upsertStudent({ id: student.id, color, avatar, onboarded: true });
    actions.loginStudent(student.id);
  };
  const dots = <div className="dots">{[0, 1].map((i) => <span key={i} className={i < step ? 'done' : i === step ? 'cur' : ''} />)}</div>;

  if (step === 0)
    return (
      <div className="onb">
        {dots}
        <div style={{ fontSize: 28, fontWeight: 800 }}>👋 {L(student.name)}</div>
        <div style={{ fontSize: 26, fontWeight: 800 }}>🎨 {t('favColor')}</div>
        <div className="color-grid">
          {COLORS.map((c) => (
            <button key={c.id} className={`swatch ${color === c.id ? 'on' : ''}`} style={{ '--sw': c.hex }} onClick={() => setColor(c.id)} aria-label={c[lang]}>
              <span className="dot" /><span>{c[lang]}</span>
            </button>
          ))}
        </div>
        <button className="btn primary lg block" style={{ maxWidth: 360 }} onClick={() => setStep(1)}>{t('nextStep')} ➜</button>
      </div>
    );
  return (
    <div className="onb">
      {dots}
      <div style={{ fontSize: 28, fontWeight: 800 }}>{t('pickAvatar')}</div>
      <div className="avatar-grid">
        {AVATARS.map((a) => <button key={a} className={avatar === a ? 'on' : ''} onClick={() => setAvatar(a)}>{a}</button>)}
      </div>
      <div className="row" style={{ fontSize: 26, fontWeight: 800 }}><Avatar student={{ avatar, photo: student.photo }} /> {L(student.name)}</div>
      <button className="btn primary lg block" style={{ maxWidth: 360, minHeight: 72, fontSize: 24 }} onClick={finish}>{t('letsGo')} 🚀</button>
    </div>
  );
}

/**
 * Forgot the password? Passwords are stored only as salted hashes, so they cannot be recovered.
 * On a device-only install (GitHub Pages / Android) the teacher can wipe this device and start fresh.
 */
function StartOver({ onClose }) {
  const { t } = useT();
  const wipe = () => {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('mysteps') || k.startsWith('khutwa')).forEach((k) => localStorage.removeItem(k));
    } catch (e) { /* ignore */ }
    window.location.reload();
  };
  return (
    <Modal onClose={onClose}>
      <h2>🔑 {t('forgotStartOver')}</h2>
      <div className="info-box small">{t('forgotWhy')}</div>
      <div className="warn-box">⚠️ {t('startOverWarn')}</div>
      <ConfirmButton className="btn danger block lg" onConfirm={wipe} confirmText={`⚠️ ${t('tapAgain')}`}>🗑️ {t('startOverBtn')}</ConfirmButton>
      <button className="btn block" style={{ marginTop: 10 }} onClick={onClose}>{t('cancel')}</button>
    </Modal>
  );
}
