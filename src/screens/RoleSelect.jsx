import { useState } from 'react';
import { useStore, useT, actions } from '../store.js';
import { AVATARS, COLORS } from '../data/seed.js';
import { Avatar, LangToggle, Seg, useTheme } from '../components.jsx';

export default function RoleSelect() {
  const { t } = useT();
  const [step, setStep] = useState('role'); // role | student | pin
  const [pinFor, setPinFor] = useState(null);

  return (
    <div className="welcome">
      <div className="row" style={{ alignSelf: 'stretch', justifyContent: 'space-between' }}>
        {step !== 'role' ? <button className="btn ghost" onClick={() => setStep('role')}>{document.dir === 'rtl' ? '→' : '←'} {t('back')}</button> : <span />}
        <LangToggle />
      </div>

      {step === 'role' && (
        <>
          <div className="logo">👣</div>
          <h1>{t('appName')}</h1>
          <div className="muted" style={{ marginTop: -12 }}>{t('tagline')}</div>
          <div className="muted" style={{ fontWeight: 700, marginTop: 8 }}>{t('login')} — {t('whoAreYou')}</div>
          <div className="roles">
            <button className="rolebtn" onClick={() => setStep('student')}>
              <span className="ic" style={{ background: 'var(--c-feeling)' }}>🧒</span>{t('student')}
            </button>
            <button className="rolebtn" onClick={() => { setPinFor('teacher'); setStep('pin'); }}>
              <span className="ic" style={{ background: 'var(--c-need)' }}>👩‍🏫</span>{t('teacher')}
            </button>
            <button className="rolebtn" onClick={() => { setPinFor('parent'); setStep('pin'); }}>
              <span className="ic" style={{ background: 'var(--c-talk)' }}>👨‍👩‍👧</span>{t('parent')}
            </button>
          </div>
        </>
      )}

      {step === 'student' && <StudentLogin />}
      {step === 'pin' && pinFor === 'teacher' && <PinPad role="teacher" onDone={() => actions.login('teacher')} />}
      {step === 'pin' && pinFor === 'parent' && <ParentLogin />}
    </div>
  );
}

/* ---------- student: name + favorite color are asked only the first time on this device ---------- */
function StudentLogin() {
  const { t, L, lang } = useT();
  const students = useStore((s) => s.students);
  const deviceId = useStore((s) => s.device?.studentId);
  const known = students.find((s) => s.id === deviceId);
  const [onboarding, setOnboarding] = useState(!known);

  if (known && !onboarding) return <WelcomeBack student={known} onNotMe={() => setOnboarding(true)} />;
  return <Onboarding students={students} t={t} L={L} lang={lang} />;
}

function WelcomeBack({ student, onNotMe }) {
  const { t, L } = useT();
  useTheme(student.color);
  return (
    <div className="onb">
      <div className="muted" style={{ fontSize: 22, fontWeight: 800 }}>{t('welcomeBack')} 👋</div>
      <Avatar student={student} className="huge" />
      <div style={{ fontSize: 36, fontWeight: 800 }}>{L(student.name)}</div>
      <button className="btn primary lg block" style={{ maxWidth: 360, minHeight: 72, fontSize: 24 }} onClick={() => actions.login('student', student.id)}>
        {t('login')} ➜
      </button>
      <button className="btn ghost" onClick={onNotMe}>{t('notYou')}</button>
    </div>
  );
}

function Onboarding({ students, t, L, lang }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [existing, setExisting] = useState(null);
  const [gender, setGender] = useState('m');
  const [color, setColor] = useState('teal');
  const [avatar, setAvatar] = useState('⭐');
  useTheme(step > 0 ? color : null);

  const pickExisting = (s) => {
    setExisting(s);
    setName(L(s.name));
    setGender(s.gender || 'm');
    setColor(s.color || 'teal');
    setAvatar(s.avatar || '⭐');
  };

  const finish = () => {
    let id;
    if (existing) {
      actions.upsertStudent({ id: existing.id, color, avatar, photo: existing.photo });
      actions.setDevice({ studentId: existing.id });
      id = existing.id;
    } else {
      const n = name.trim();
      id = actions.registerStudent({ name: { ar: n, en: n }, color, avatar, gender, lang });
    }
    actions.login('student', id);
  };

  const dots = <div className="dots">{[0, 1, 2].map((i) => <span key={i} className={i < step ? 'done' : i === step ? 'cur' : ''} />)}</div>;

  if (step === 0)
    return (
      <div className="onb">
        {dots}
        <div style={{ fontSize: 30, fontWeight: 800 }}>👋 {t('whatsYourName')}</div>
        <input className="input name-input" autoFocus value={name} placeholder={t('typeName')}
          onChange={(e) => { setName(e.target.value); setExisting(null); }} />
        {!existing && <Seg value={gender} onChange={setGender} options={[{ value: 'm', label: `👦 ${t('iAmBoy')}` }, { value: 'f', label: `👧 ${t('iAmGirl')}` }]} />}
        {students.length > 0 && (
          <>
            <div className="muted small" style={{ fontWeight: 700 }}>{t('orPickName')}</div>
            <div className="stu-chips" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
              {students.map((s) => (
                <button key={s.id} className={existing?.id === s.id ? 'on' : ''} onClick={() => pickExisting(s)}>
                  <Avatar student={s} /> {L(s.name)}
                </button>
              ))}
            </div>
          </>
        )}
        <button className="btn primary lg block" style={{ maxWidth: 360 }} disabled={!name.trim()} onClick={() => setStep(1)}>{t('nextStep')} ➜</button>
      </div>
    );

  if (step === 1)
    return (
      <div className="onb">
        {dots}
        <div style={{ fontSize: 30, fontWeight: 800 }}>🎨 {t('favColor')}</div>
        <div className="color-grid">
          {COLORS.map((c) => (
            <button key={c.id} className={`swatch ${color === c.id ? 'on' : ''}`} style={{ '--sw': c.hex }} onClick={() => setColor(c.id)} aria-label={c[lang]}>
              <span className="dot" />
              <span>{c[lang]}</span>
            </button>
          ))}
        </div>
        <button className="btn primary lg block" style={{ maxWidth: 360 }} onClick={() => setStep(2)}>{t('nextStep')} ➜</button>
      </div>
    );

  return (
    <div className="onb">
      {dots}
      <div style={{ fontSize: 30, fontWeight: 800 }}>{t('pickAvatar')}</div>
      <div className="avatar-grid">
        {AVATARS.map((a) => (
          <button key={a} className={avatar === a ? 'on' : ''} onClick={() => setAvatar(a)}>{a}</button>
        ))}
      </div>
      <div className="row" style={{ fontSize: 26, fontWeight: 800 }}>
        <Avatar student={{ avatar, photo: existing?.photo }} /> {name}
      </div>
      <button className="btn primary lg block" style={{ maxWidth: 360, minHeight: 72, fontSize: 24 }} onClick={finish}>{t('letsGo')} 🚀</button>
    </div>
  );
}

/* ---------- parent: pick the child once, then PIN ---------- */
function ParentLogin() {
  const { t, L } = useT();
  const students = useStore((s) => s.students);
  const remembered = useStore((s) => s.device?.parentStudentId);
  const child = students.find((s) => s.id === remembered);
  const [picking, setPicking] = useState(!child);

  if (picking)
    return (
      <>
        <div style={{ fontSize: 24, fontWeight: 800 }}>👨‍👩‍👧 {t('whoIsYourChild')}</div>
        <div className="stupick">
          {students.map((s) => (
            <button key={s.id} onClick={() => { actions.setDevice({ parentStudentId: s.id }); setPicking(false); }}>
              <Avatar student={s} /> {L(s.name)}
            </button>
          ))}
        </div>
      </>
    );
  return (
    <>
      <div className="row" style={{ fontSize: 22, fontWeight: 800 }}>
        <Avatar student={child} /> {L(child.name)}
        <button className="btn ghost small" onClick={() => setPicking(true)}>{t('changeChild')}</button>
      </div>
      <PinPad role="parent" onDone={() => actions.login('parent', child.id)} />
    </>
  );
}

function PinPad({ role, onDone }) {
  const { t } = useT();
  const settings = useStore((s) => s.settings);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState(false);
  const press = (d) => {
    setErr(false);
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) {
      if (next === (role === 'teacher' ? settings.teacherPin : settings.parentPin)) onDone();
      else setTimeout(() => { setErr(true); setPin(''); }, 150);
    }
  };
  return (
    <>
      <div style={{ fontSize: 20, fontWeight: 800 }}>{t(role)} — {t('enterPin')}</div>
      <div className="pindots">{[0, 1, 2, 3].map((i) => <span key={i} className={pin.length > i ? 'on' : ''} />)}</div>
      <div style={{ minHeight: 24, color: 'var(--danger)', fontWeight: 700 }}>{err ? t('wrongPin') : ''}</div>
      <div className="pinpad">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <button key={d} onClick={() => press(String(d))}>{d}</button>)}
        <span />
        <button onClick={() => press('0')}>0</button>
        <button onClick={() => setPin(pin.slice(0, -1))}>⌫</button>
      </div>
      <div className="small muted">{t('demoPins')}</div>
    </>
  );
}
