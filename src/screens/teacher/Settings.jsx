import { useStore, useT, actions, resetDemo } from '../../store.js';
import { Toggle, ConfirmButton } from '../../components.jsx';

export default function Settings() {
  const { t } = useT();
  const s = useStore((x) => x.settings);
  return (
    <>
      <div className="card">
        <Toggle label={t('parentSeesSchedule')} on={s.parentCanSeeSchedule} onChange={(v) => actions.updateSettings({ parentCanSeeSchedule: v })} />
        <Toggle label={t('photosAllowed')} on={s.photosAllowed} onChange={(v) => actions.updateSettings({ photosAllowed: v })} />
        <Toggle label={t('speakAloud')} on={s.tts} onChange={(v) => actions.updateSettings({ tts: v })} />
      </div>
      <div className="card">
        <label className="field"><span>{t('teacherPin')}</span>
          <input className="input" inputMode="numeric" maxLength={4} value={s.teacherPin} onChange={(e) => /^\d{0,4}$/.test(e.target.value) && actions.updateSettings({ teacherPin: e.target.value })} /></label>
        <label className="field"><span>{t('parentPin')}</span>
          <input className="input" inputMode="numeric" maxLength={4} value={s.parentPin} onChange={(e) => /^\d{0,4}$/.test(e.target.value) && actions.updateSettings({ parentPin: e.target.value })} /></label>
      </div>
      <div className="card">
        <ConfirmButton className="btn danger block" onConfirm={resetDemo} confirmText={`⚠️ ${t('tapAgain')}`}>🔄 {t('resetDemo')}</ConfirmButton>
        <p className="small muted">{t('confirmReset')}</p>
      </div>
      <p className="small muted center">{t('appName')} • v1.0</p>
    </>
  );
}
