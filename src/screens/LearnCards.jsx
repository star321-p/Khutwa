import { useEffect, useState } from 'react';
import { useStore, useT, getState, todayStr } from '../store.js';
import { strategyStats, findPatterns, STRATEGIES, STRATEGY_META } from '../learn.js';
import { aiBriefing } from '../ai.js';
import { Avatar } from '../components.jsx';

/** What calms this child, learned from outcomes and 👍/👎. */
export function WhatHelps({ studentId, compact }) {
  const { t, lang } = useT();
  // a string selector keeps the value stable between renders
  const stats = JSON.parse(useStore((s) => JSON.stringify(strategyStats(s, studentId))));
  const any = STRATEGIES.some((k) => stats[k].tried > 0);
  return (
    <div className={compact ? '' : 'card'}>
      <div className="section-title" style={{ marginTop: 0 }}>🧠 {t('whatHelps')}</div>
      {!any ? <div className="small muted">{t('notEnoughData')}</div> : STRATEGIES.map((k) => {
        const st = stats[k];
        const pct = st.tried ? Math.round((st.helped / st.tried) * 100) : 0;
        return (
          <div key={k} className="learn-row" title={`${st.helped}/${st.tried}`}>
            <span className="lbl">{STRATEGY_META[k].emoji} {STRATEGY_META[k][lang]}</span>
            <span className="track"><span className="fill" style={{ width: `${pct}%` }} /></span>
            <span className="n">{st.tried ? `${st.helped}/${st.tried}` : '—'}</span>
          </div>
        );
      })}
      <div className="small muted" style={{ marginTop: 6 }}>{t('learningNote')}</div>
    </div>
  );
}

/** Patterns the app noticed for one student (last 7 days). */
export function Patterns({ studentId }) {
  const { t, lang } = useT();
  const sig = useStore((s) => `${s.requests.length}|${s.instructions.length}|${JSON.stringify(s.weekly?.[studentId] ? 1 : 0)}`);
  const [p, setP] = useState({ items: [], suggestion: null });
  useEffect(() => { setP(findPatterns(getState(), studentId, lang)); }, [studentId, lang, sig]);
  return (
    <div className="card">
      <div className="section-title" style={{ marginTop: 0 }}>🔎 {t('patterns')}</div>
      {p.items.length === 0 && <div className="small muted">{t('noPatternsYet')}</div>}
      {p.items.map((it, i) => (
        <div key={i} className="pattern">
          <span className="e">{it.icon}</span>
          <div className="grow"><div style={{ fontWeight: 700 }}>{it.text}</div><div className="ev">{it.evidence}</div></div>
        </div>
      ))}
      {p.suggestion && <div className="suggest">💡 {t('suggestionLbl')}: {p.suggestion}</div>}
    </div>
  );
}

/** Teacher home: a short morning briefing for the whole class (AI-written when available). */
export function MorningBriefing({ onOpen }) {
  const { t, L, lang } = useT();
  const students = useStore((s) => s.students);
  const reqCount = useStore((s) => s.requests.length);
  const [brief, setBrief] = useState(null);

  useEffect(() => {
    const state = getState();
    const facts = students
      .map((s) => ({ id: s.id, name: L(s.name), ...findPatterns(state, s.id, lang) }))
      .filter((f) => f.items.length);
    const rules = { by: 'rules', items: facts.slice(0, 3).map((f) => ({ name: f.name, text: f.items[0].text, evidence: f.items[0].evidence })), suggestion: facts.find((f) => f.suggestion)?.suggestion || '' };
    setBrief(rules);
    if (!facts.length) return;
    const key = `khutwa-brief-${todayStr()}-${lang}-${reqCount}`;
    try {
      const cached = JSON.parse(localStorage.getItem(key) || 'null');
      if (cached) { setBrief(cached); return; }
    } catch (e) { /* ignore */ }
    let alive = true;
    aiBriefing({ facts, lang }).then((r) => {
      if (!alive || !r || !r.items.length) return;
      const b = { by: 'ai', ...r };
      setBrief(b);
      try { localStorage.setItem(key, JSON.stringify(b)); } catch (e) { /* ignore */ }
    });
    return () => { alive = false; };
  }, [students.length, lang, reqCount]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!brief || (!brief.items.length && !brief.suggestion)) return null;
  return (
    <div className="card briefing" style={{ marginBottom: 14 }}>
      <div className="row" style={{ marginBottom: 6 }}>
        <b className="grow">☀️ {t('morningBriefing')}</b>
        <span className="pill">{brief.by === 'ai' ? `🤖 ${t('briefingByAi')}` : `📊 ${t('briefingByRules')}`}</span>
      </div>
      {brief.items.map((it, i) => {
        const s = students.find((x) => L(x.name) === it.name);
        return (
          <div key={i} className="pattern">
            {s ? <Avatar student={s} className="tiny" /> : <span className="e">•</span>}
            <div className="grow"><span className="who">{it.name}:</span> {it.text}{it.evidence ? <span className="ev"> ({it.evidence})</span> : null}</div>
          </div>
        );
      })}
      {brief.suggestion && <div className="suggest">💡 {brief.suggestion}</div>}
      {onOpen && <button className="btn block" style={{ marginTop: 10 }} onClick={onOpen}>📊 {t('insights')}</button>}
    </div>
  );
}
