import { useStore, useT, todayStr } from '../../store.js';
import { WEEKDAYS } from '../../data/seed.js';
import { StudentChips, cardLabel } from '../../components.jsx';
import { WhatHelps, Patterns } from '../LearnCards.jsx';

/** Weekly view built only from recorded selections — no interpretation. */
export default function Insights({ studentId, setStudentId }) {
  const { t, L, lang } = useT();
  const students = useStore((s) => s.students);
  const student = students.find((s) => s.id === studentId);
  const requests = useStore((s) => s.requests.filter((r) => r.studentId === studentId));

  const days = [...Array(7)].map((_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000);
    const key = todayStr(d);
    const reqs = requests.filter((r) => todayStr(new Date(r.ts)) === key);
    return {
      key, wd: d.getDay(), isToday: i === 6,
      total: reqs.length,
      feelings: reqs.filter((r) => r.card.category === 'feeling').map((r) => r.card),
    };
  });
  const max = Math.max(1, ...days.map((d) => d.total));

  const needs = {};
  requests
    .filter((r) => r.card.category !== 'feeling' && Date.now() - r.ts < 7 * 86400000)
    .forEach((r) => {
      const k = r.card.id;
      needs[k] = needs[k] || { card: r.card, n: 0 };
      needs[k].n++;
    });
  const topNeeds = Object.values(needs).sort((a, b) => b.n - a.n).slice(0, 5);
  const needMax = Math.max(1, ...topNeeds.map((x) => x.n));
  const dayName = (d) => (d.isToday ? t('today') : WEEKDAYS[d.wd][lang]);

  return (
    <>
      <StudentChips students={students} value={studentId} onChange={setStudentId} />
      <div className="info-box small">ℹ️ {t('insightsHint')}</div>
      <Patterns studentId={studentId} />
      <div style={{ height: 12 }} />
      <WhatHelps studentId={studentId} />
      <div style={{ height: 12 }} />

      <div className="card">
        <div className="section-title" style={{ marginTop: 0 }}>💬 {t('requestsPerDay')} — {L(student?.name)}</div>
        <div className="bars" role="img" aria-label={t('requestsPerDay')}>
          {days.map((d) => (
            <div key={d.key} className={`bar-col ${d.isToday ? 'today' : ''}`} title={`${dayName(d)}: ${d.total}`}>
              <span className="v">{d.total || ''}</span>
              <div className="bar-stack" style={{ height: `${(d.total / max) * 120}px` }}>
                <span style={{ height: '100%', background: 'var(--primary)', opacity: d.isToday ? 1 : 0.7 }} />
              </div>
              <span className="d">{dayName(d)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="section-title" style={{ marginTop: 0 }}>😊 {t('feelingsWeek')}</div>
        {days.map((d) => (
          <div key={d.key} className="list-item" style={{ padding: '8px 12px' }}>
            <b style={{ width: 70, color: d.isToday ? 'var(--primary)' : undefined }}>{dayName(d)}</b>
            <span className="grow" style={{ fontSize: 26, letterSpacing: 2 }} title={d.feelings.map((c) => cardLabel(c.label, lang, student)).join('، ')}>
              {d.feelings.length ? d.feelings.map((c) => c.emoji).join(' ') : <span className="small muted">—</span>}
            </span>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="section-title" style={{ marginTop: 0 }}>🙋 {t('topNeeds')}</div>
        {topNeeds.length === 0 && <div className="muted">{t('noData')}</div>}
        {topNeeds.map(({ card, n }) => (
          <div key={card.id} className="hbar" title={`${cardLabel(card.label, lang, student)}: ${n}`}>
            <span className="lbl">{card.emoji} {cardLabel(card.label, lang, student)}</span>
            <span className="track"><span className="fill" style={{ display: 'block', width: `${(n / needMax) * 100}%` }} /></span>
            <span className="n">{n}</span>
          </div>
        ))}
      </div>
    </>
  );
}
