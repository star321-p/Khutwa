import { useState } from 'react';
import { useStore, useT, actions } from '../store.js';
import { Avatar, LangToggle } from '../components.jsx';

export default function RoleSelect() {
  const { t, L } = useT();
  const students = useStore((s) => s.students);
  const settings = useStore((s) => s.settings);
  const [step, setStep] = useState('role'); // role | student | pin
  const [pinFor, setPinFor] = useState(null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState(false);

  const press = (d) => {
    setErr(false);
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) {
      const ok = next === (pinFor === 'teacher' ? settings.teacherPin : settings.parentPin);
      if (ok) actions.login(pinFor);
      else setTimeout(() => { setErr(true); setPin(''); }, 150);
    }
  };

  return (
    <div className="welcome">
      <div style={{ alignSelf: 'flex-end' }}><LangToggle /></div>
      <div className="logo">👣</div>
      <h1>{t('appName')}</h1>
      <div className="muted" style={{ marginTop: -12 }}>{t('tagline')}</div>

      {step === 'role' && (
        <>
          <div className="muted" style={{ fontWeight: 700 }}>{t('whoAreYou')}</div>
          <div className="roles">
            <button className="rolebtn" onClick={() => setStep('student')}>
              <span className="ic" style={{ background: 'var(--c-feeling)' }}>🧒</span>{t('student')}
            </button>
            <button className="rolebtn" onClick={() => { setPinFor('teacher'); setPin(''); setStep('pin'); }}>
              <span className="ic" style={{ background: 'var(--c-need)' }}>👩‍🏫</span>{t('teacher')}
            </button>
            <button className="rolebtn" onClick={() => { setPinFor('parent'); setPin(''); setStep('pin'); }}>
              <span className="ic" style={{ background: 'var(--c-talk)' }}>👨‍👩‍👧</span>{t('parent')}
            </button>
          </div>
        </>
      )}

      {step === 'student' && (
        <>
          <div style={{ fontSize: 24, fontWeight: 800 }}>{t('pickYourPicture')}</div>
          <div className="stupick">
            {students.map((s) => (
              <button key={s.id} onClick={() => actions.login('student', s.id)}>
                <Avatar student={s} /> {L(s.name)}
              </button>
            ))}
          </div>
          <button className="btn ghost" onClick={() => setStep('role')}>{t('back')}</button>
        </>
      )}

      {step === 'pin' && (
        <>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{t(pinFor)} — {t('enterPin')}</div>
          <div className="pindots">{[0, 1, 2, 3].map((i) => <span key={i} className={pin.length > i ? 'on' : ''} />)}</div>
          <div style={{ minHeight: 24, color: 'var(--danger)', fontWeight: 700 }}>{err ? t('wrongPin') : ''}</div>
          <div className="pinpad">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <button key={d} onClick={() => press(String(d))}>{d}</button>)}
            <button onClick={() => setStep('role')} style={{ fontSize: 16 }}>{t('back')}</button>
            <button onClick={() => press('0')}>0</button>
            <button onClick={() => setPin(pin.slice(0, -1))}>⌫</button>
          </div>
          <div className="small muted">{t('demoPins')}</div>
        </>
      )}
    </div>
  );
}
