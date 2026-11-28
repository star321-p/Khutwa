import { useRef, useState, useEffect } from 'react';
import { useT, actions } from './store.js';
import { ICON_PICKER, colorHex } from './data/seed.js';
import { cap } from './cap.js';

/** Renders a picture symbol: uploaded photo if present, otherwise emoji. */
export function Sym({ item, className = '', style }) {
  if (!item) return null;
  return (
    <span className={`sym ${className}`} style={style} aria-hidden="true">
      {item.img ? <img src={item.img} alt="" /> : item.emoji}
    </span>
  );
}

export function Avatar({ student, className = '' }) {
  if (!student) return null;
  return <span className={`avatar ${className}`}>{student.photo ? <img src={student.photo} alt="" /> : student.avatar}</span>;
}

/** Switch the app accent to a student's favorite color while mounted. */
export function useTheme(colorId, lowStim = false) {
  useEffect(() => {
    document.documentElement.classList.toggle('low-stim', !!lowStim);
    return () => document.documentElement.classList.remove('low-stim');
  }, [lowStim]);
  useEffect(() => {
    if (!colorId) return;
    const root = document.documentElement.style;
    const hex = colorHex(colorId);
    root.setProperty('--primary', hex);
    root.setProperty('--primary-soft', `color-mix(in srgb, ${hex} 15%, #fbfaf6)`);
    root.setProperty('--bg', `color-mix(in srgb, ${hex} 5%, #f3f1eb)`);
    root.setProperty('--accent', `color-mix(in srgb, ${hex} 55%, #e6a85c)`);
    return () => ['--primary', '--primary-soft', '--bg', '--accent'].forEach((k) => root.removeProperty(k));
  }, [colorId]);
}

/** Picks the label variant for a student (Arabic feminine forms when relevant). */
export function cardLabel(label, lang, student) {
  if (!label) return '';
  if (typeof label === 'string') return label;
  if (lang === 'ar' && student?.gender === 'f' && label.arF) return label.arF;
  return label[lang] || label.ar || label.en || '';
}

export function Modal({ children, onClose, wide }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true">{children}</div>
    </div>
  );
}

export function TopBar({ title, left, right }) {
  return (
    <header className="topbar">
      {left}
      <h1>{title}</h1>
      {right}
    </header>
  );
}

export function LangToggle() {
  const { lang } = useT();
  return (
    <button className="lang-toggle" onClick={() => actions.setLang(lang === 'ar' ? 'en' : 'ar')} aria-label="Language">
      {lang === 'ar' ? 'EN' : 'ع'}
    </button>
  );
}

export function Toggle({ on, onChange, label, hint }) {
  return (
    <div className="toggle" onClick={() => onChange(!on)} role="switch" aria-checked={on}>
      <div className="grow">
        <div style={{ fontWeight: 700 }}>{label}</div>
        {hint && <div className="small muted">{hint}</div>}
      </div>
      <div className={`switch ${on ? 'on' : ''}`} />
    </div>
  );
}

export function Seg({ value, options, onChange }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)} type="button">
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Resize an image file to a small JPEG data URL so it fits in local storage. */
export function fileToDataUrl(file, max = 480, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * scale);
        cv.height = Math.round(img.height * scale);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function PhotoButton({ onPick, label, max, className = 'btn' }) {
  const ref = useRef();
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current.click()}>📷 {label}</button>
      <input
        ref={ref} type="file" accept="image/*" hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) onPick(await fileToDataUrl(f, max));
          e.target.value = '';
        }}
      />
    </>
  );
}

export function IconPicker({ value, onChange, icons = ICON_PICKER }) {
  return (
    <div className="icon-grid">
      {icons.map((ic) => (
        <button key={ic} type="button" className={value === ic ? 'on' : ''} onClick={() => onChange(ic)}>{ic}</button>
      ))}
    </div>
  );
}

/** Symbol editor: emoji picker + optional real photo. */
export function SymbolEditor({ emoji, img, onChange }) {
  const { t } = useT();
  return (
    <div>
      <div className="row" style={{ marginBottom: 10 }}>
        <Sym item={{ emoji, img }} style={{ width: 72, height: 72, fontSize: 60 }} />
        <div className="grow stack">
          <PhotoButton label={t('uploadPhoto')} onPick={(d) => onChange({ emoji, img: d })} />
          {img && <button type="button" className="btn ghost danger" onClick={() => onChange({ emoji, img: null })}>{t('removePhoto')}</button>}
        </div>
      </div>
      <div className="small muted" style={{ marginBottom: 6 }}>{t('chooseIcon')}</div>
      <IconPicker value={img ? null : emoji} onChange={(e) => onChange({ emoji: e, img: null })} />
    </div>
  );
}

export function StudentChips({ students, value, onChange }) {
  const { L } = useT();
  return (
    <div className="stu-chips">
      {students.map((s) => (
        <button key={s.id} className={value === s.id ? 'on' : ''} onClick={() => onChange(s.id)}>
          <Avatar student={s} /> {L(s.name)}{s.sample && <span className="tag-sample">🧪</span>}
        </button>
      ))}
    </div>
  );
}

export function Toast({ children, onDone, ms = 3500 }) {
  useEffect(() => {
    const id = setTimeout(onDone, ms);
    return () => clearTimeout(id);
  }, [onDone, ms]);
  return <div className="toast" onClick={onDone}>{children}</div>;
}

export function fmtTime(ts, lang) {
  return new Date(ts).toLocaleTimeString(lang === 'ar' ? 'ar' : 'en', { hour: 'numeric', minute: '2-digit' });
}
export function fmtDate(dateStr, lang) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(lang === 'ar' ? 'ar' : 'en', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Two-tap confirm (browser confirm() dialogs are not available everywhere). */
export function ConfirmButton({ onConfirm, children, confirmText, className = 'btn danger' }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(id);
  }, [armed]);
  return (
    <button type="button" className={className} style={armed ? { background: 'var(--danger)', color: '#fff' } : undefined}
      onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>
      {armed ? confirmText : children}
    </button>
  );
}

export function useHold(onDone, ms = 1500) {
  const timer = useRef();
  const [holding, setHolding] = useState(false);
  const start = () => {
    setHolding(true);
    timer.current = setTimeout(() => { setHolding(false); onDone(); }, ms);
  };
  const stop = () => { setHolding(false); clearTimeout(timer.current); };
  return {
    holding,
    handlers: { onPointerDown: start, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop, onContextMenu: (e) => e.preventDefault() },
  };
}

/** Upload a short video clip (claude.ai asset store). Hidden where uploads aren't available. */
export function VideoButton({ onUploaded, label, has }) {
  const ref = useRef();
  const [assets, setAssets] = useState(undefined);
  const [busy, setBusy] = useState(false);
  useEffect(() => { cap('assets').then(setAssets); }, []);
  if (!assets) return null;
  return (
    <>
      <button type="button" className={`iconbtn sm ${has ? 'on-video' : ''}`} title={label} aria-label={label} disabled={busy} onClick={() => ref.current.click()}>
        {busy ? '…' : '🎬'}
      </button>
      <input ref={ref} type="file" accept="video/mp4,video/webm,video/*" hidden onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f || f.size > 20 * 1024 * 1024) return;
        setBusy(true);
        try { const r = await assets.upload(f); onUploaded(r.url); } catch (err) { console.warn('upload failed', err?.code); }
        setBusy(false);
      }} />
    </>
  );
}
