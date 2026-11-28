import { useEffect, useRef, useState } from 'react';
import { useT } from '../../store.js';
import { Modal } from '../../components.jsx';
import { MovementMonitor } from '../../movement.js';

/**
 * "Test the camera" for the teacher: runs the same movement check-in on THIS device and shows the
 * live movement number, the learned usual level and progress toward a check-in. No video is shown or kept.
 */
export default function CameraTest({ onClose }) {
  const { t, lang } = useT();
  const ar = lang === 'ar';
  const [status, setStatus] = useState('starting');
  const [s, setS] = useState(null);
  const [triggers, setTriggers] = useState(0);
  const mon = useRef(null);

  useEffect(() => {
    const m = new MovementMonitor({ cooldown: 15000 });
    mon.current = m;
    m.start({ onStatus: setStatus, onSample: setS, onTrigger: () => setTriggers((n) => n + 1) });
    try { if (localStorage.getItem('khutwa-test') === '1') window.__khutwaTest = m; } catch (e) { /* ignore */ }
    return () => m.stop();
  }, []);

  const max = Math.max(30, (s?.high || 0) * 1.6);
  const pct = (v) => `${Math.min(100, (v / max) * 100)}%`;
  const phase = !s ? null : s.learning ? 'learning' : s.score > s.high ? 'high' : 'normal';

  return (
    <Modal onClose={onClose}>
      <h2>🧪 {ar ? 'اختبار الكاميرا على هذا الجهاز' : 'Test the camera on this device'}</h2>
      <div className="info-box small">{ar ? 'لا يظهر أي فيديو ولا يُحفظ شيء. ترى فقط رقم كمية الحركة. تحرّكي أمام الكاميرا لتري المؤشر يرتفع.' : 'No video is shown and nothing is saved. You only see the movement number. Move in front of the camera to see it rise.'}</div>

      {status === 'starting' && <div className="voice-status">⏳ {ar ? 'جارٍ تشغيل الكاميرا…' : 'Starting the camera…'}</div>}
      {(status === 'unavailable' || status === 'denied') && (
        <div className="warn-box" role="alert">
          {status === 'denied'
            ? (ar ? '⛔ لم يُسمح بالكاميرا. اسمحي بها من إعدادات الجهاز/التطبيق ثم أعيدي الاختبار.' : '⛔ Camera permission was refused. Allow it in the device/app settings and test again.')
            : (ar ? '📵 الكاميرا غير متاحة هنا. موقع claude.ai لا يسمح للصفحات باستخدام الكاميرا — جرّبي هذا الاختبار في تطبيق الأندرويد «خطوة».' : '📵 The camera is not available here. claude.ai pages are not allowed to use the camera — run this test in the Khutwa Android app.')}
        </div>
      )}

      {status === 'on' && (
        <>
          <div className="cam-state">
            <span className={`dot ${phase || ''}`} />
            <b>
              {phase === 'learning' && (ar ? `يتعلّم المستوى المعتاد… ${s.learnLeft} ث` : `Learning the usual level… ${s.learnLeft}s`)}
              {phase === 'normal' && (ar ? 'حركة عادية' : 'Normal movement')}
              {phase === 'high' && (ar ? 'حركة أعلى من المعتاد' : 'Higher than usual')}
              {!phase && (ar ? 'يعمل…' : 'Running…')}
            </b>
          </div>

          <div className="small" style={{ fontWeight: 800, margin: '10px 0 4px' }}>{ar ? 'كمية الحركة الآن' : 'Movement now'}: <span dir="ltr">{s ? s.score.toFixed(1) : '—'}</span></div>
          <div className="meter-wrap">
            <div className="meter-bar" style={{ width: s ? pct(s.score) : 0, background: phase === 'high' ? 'var(--accent)' : 'var(--primary)' }} />
            {s && <div className="meter-line usual" style={{ insetInlineStart: pct(s.baseline) }} title="usual" />}
            {s && <div className="meter-line high" style={{ insetInlineStart: pct(s.high) }} title="high" />}
          </div>
          <div className="row small muted" style={{ justifyContent: 'space-between' }}>
            <span>│ {ar ? 'المعتاد' : 'usual'}: <span dir="ltr">{s ? s.baseline.toFixed(1) : '—'}</span></span>
            <span>┃ {ar ? 'حدّ «أعلى من المعتاد»' : '“higher” line'}: <span dir="ltr">{s ? s.high.toFixed(1) : '—'}</span></span>
          </div>

          <div className="small" style={{ fontWeight: 800, margin: '14px 0 4px' }}>
            {ar ? 'التقدّم نحو تنبيه (يحتاج 70% من آخر 20 ثانية فوق الحد)' : 'Progress to a check-in (needs 70% of the last 20 s above the line)'}
          </div>
          <div className="meter-wrap"><div className="meter-bar" style={{ width: s ? `${Math.min(100, (s.above / s.need) * 100)}%` : 0, background: 'var(--ok)' }} /></div>

          {triggers > 0 && (
            <div className="suggest" style={{ marginTop: 14 }}>
              ✅ {ar ? `يعمل! كان سيُسأل الطالب الآن وتصل المعلمة رسالة (${triggers})` : `It works! The student would be asked now and the teacher alerted (${triggers})`}
            </div>
          )}
          <div className="small muted" style={{ marginTop: 10 }}>
            {ar ? 'للتجربة: اجلسي بهدوء 20 ثانية حتى يتعلّم، ثم تحرّكي كثيرًا (لوّحي بيديك) 20 ثانية.' : 'To try it: sit still 20 s while it learns, then move a lot (wave your arms) for 20 s.'}
          </div>
        </>
      )}
      <button className="btn block" style={{ marginTop: 14 }} onClick={onClose}>{t('close')}</button>
    </Modal>
  );
}
