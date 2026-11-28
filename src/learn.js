// "Learning" in Khutwa = learning from each child's own recorded history and feedback.
// Everything here is plain statistics over stored data, so it works with or without AI,
// and every result can show the evidence behind it.
import { todayStr } from './store.js';

export const STRATEGIES = ['breathe', 'break', 'quiet'];
export const STRATEGY_META = {
  breathe: { emoji: '🌬️', ar: 'التنفّس الموجّه', en: 'Guided breathing' },
  break: { emoji: '⏸️', ar: 'استراحة قصيرة', en: 'Short break' },
  quiet: { emoji: '🛋️', ar: 'ركن الهدوء', en: 'Calm corner' },
};
// Cards that signal discomfort: the helper offers a calming strategy, and we learn which works.
export const DISTRESS = new Set(['sad', 'angry', 'scared', 'anxious', 'cantexpress', 'noise', 'light', 'tired', 'confused', 'dontunderstand']);
const WINDOW = 10 * 60 * 1000; // a new distress card within 10 minutes = it did not help

/** Did the suggestion in request r help? 'up' | 'down' | 'pending' | null (no strategy). */
export function outcome(r, requests, now = Date.now()) {
  const a = r.reply?.action;
  if (!STRATEGIES.includes(a)) return null;
  if (r.feedback === 'up' || r.feedback === 'down') return r.feedback;
  const again = requests.some((x) => x.studentId === r.studentId && x.id !== r.id && x.ts > r.ts && x.ts - r.ts <= WINDOW && DISTRESS.has(x.card?.id));
  if (again) return 'down';
  return now - r.ts > WINDOW ? 'up' : 'pending';
}

/** Per strategy: how often it was tried for this child and how often it helped. */
export function strategyStats(state, studentId) {
  const reqs = state.requests.filter((r) => r.studentId === studentId);
  const stats = Object.fromEntries(STRATEGIES.map((k) => [k, { tried: 0, helped: 0 }]));
  for (const r of reqs) {
    const o = outcome(r, reqs);
    if (!o || o === 'pending') continue;
    stats[r.reply.action].tried++;
    if (o === 'up') stats[r.reply.action].helped++;
  }
  return stats;
}

/**
 * Choose a calming strategy for this child: mostly the one that has worked best
 * (Laplace-smoothed success rate), sometimes another one to keep learning.
 */
export function pickStrategy(stats, fallback = 'breathe', explore = 0.15) {
  const score = (k) => (stats[k].helped + 1) / (stats[k].tried + 2);
  const ranked = [...STRATEGIES].sort((a, b) => score(b) - score(a));
  const anyData = STRATEGIES.some((k) => stats[k].tried > 0);
  if (!anyData) return { action: fallback, explored: false };
  if (Math.random() < explore) {
    const least = [...STRATEGIES].sort((a, b) => stats[a].tried - stats[b].tried)[0];
    if (least !== ranked[0]) return { action: least, explored: true };
  }
  return { action: ranked[0], explored: false };
}

/** The latest helper suggestion still waiting for the student's 👍/👎 (within 15 minutes). */
export function pendingFeedback(state, studentId, now = Date.now()) {
  return [...state.requests].reverse().find((r) => r.studentId === studentId && STRATEGIES.includes(r.reply?.action)
    && r.reply.by !== 'teacher' && !r.feedback && now - r.ts < 15 * 60 * 1000 && now - r.ts > 20 * 1000);
}

const toMin = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** Which activity was on the schedule at time ts (weekly program for that weekday, else today's list). */
export function activityAt(state, studentId, ts) {
  const d = new Date(ts);
  const plan = state.weekly?.[studentId]?.[d.getDay()];
  const items = (plan && plan.length ? plan : state.schedules[studentId]?.items || []).filter((i) => toMin(i.time) != null);
  const mins = d.getHours() * 60 + d.getMinutes();
  let found = null;
  for (const it of [...items].sort((a, b) => toMin(a.time) - toMin(b.time))) if (toMin(it.time) <= mins) found = it;
  return found;
}

const L = (o, lang) => (typeof o === 'string' ? o : o?.[lang] || o?.ar || o?.en || '');

/**
 * Plain-language patterns from the last 7 days. Observations only, never a diagnosis.
 * @returns {{icon:string, text:string, evidence:string}[]} plus a suggestion
 */
export function findPatterns(state, studentId, lang) {
  const ar = lang === 'ar';
  const since = Date.now() - 7 * 86400000;
  const reqs = state.requests.filter((r) => r.studentId === studentId && r.ts >= since);
  const out = [];
  let suggestion = null;

  // 1) break / discomfort requests concentrated in one activity
  const byAct = {};
  for (const r of reqs) {
    const id = r.card?.id;
    if (id !== 'break' && !DISTRESS.has(id)) continue;
    const act = activityAt(state, studentId, r.ts);
    if (!act) continue;
    const k = act.id || L(act.label, 'en');
    byAct[k] = byAct[k] || { act, n: 0, breaks: 0, noise: 0 };
    byAct[k].n++;
    if (id === 'break') byAct[k].breaks++;
    if (id === 'noise' || id === 'light') byAct[k].noise++;
  }
  const top = Object.values(byAct).sort((a, b) => b.n - a.n)[0];
  if (top && top.n >= 2) {
    const name = L(top.act.label, lang);
    const what = top.breaks >= top.n / 2 ? (ar ? 'طلبات استراحة' : 'break requests') : top.noise >= top.n / 2 ? (ar ? 'انزعاج من الصوت/الضوء' : 'noise/light discomfort') : (ar ? 'مشاعر صعبة' : 'difficult feelings');
    out.push({ icon: top.act.emoji || '📍', text: ar ? `${what} تتكرر أثناء «${name}»` : `${what} come up during “${name}”`, evidence: ar ? `${top.n} مرات هذا الأسبوع` : `${top.n} times this week` });
    suggestion = top.noise >= top.n / 2
      ? (ar ? `جرّبي السماعات قبل «${name}».` : `Try headphones before “${name}”.`)
      : (ar ? `جرّبي استراحة قصيرة (دقيقتان) قبل «${name}».` : `Try a short 2-minute break before “${name}”.`);
  }

  // 2) time of day
  const distress = reqs.filter((r) => DISTRESS.has(r.card?.id) || r.card?.id === 'break');
  const morning = distress.filter((r) => new Date(r.ts).getHours() < 10).length;
  const later = distress.filter((r) => new Date(r.ts).getHours() >= 11).length;
  if (distress.length >= 4 && (morning >= distress.length * 0.6 || later >= distress.length * 0.6)) {
    const when = morning > later ? (ar ? 'في الصباح الباكر (قبل 10:00)' : 'early in the morning (before 10:00)') : (ar ? 'بعد الساعة 11:00' : 'after 11:00');
    out.push({ icon: '🕘', text: ar ? `أغلب طلبات الانزعاج ${when}` : `Most discomfort requests happen ${when}`, evidence: `${Math.max(morning, later)}/${distress.length}` });
  }

  // 3) most used card
  const counts = {};
  reqs.filter((r) => !r.checkin).forEach((r) => { counts[r.card.id] = counts[r.card.id] || { card: r.card, n: 0 }; counts[r.card.id].n++; });
  const most = Object.values(counts).sort((a, b) => b.n - a.n)[0];
  if (most && most.n >= 3) out.push({ icon: most.card.emoji, text: ar ? `أكثر بطاقة استُخدمت: «${L(most.card.label, lang)}»` : `Most used card: “${L(most.card.label, lang)}”`, evidence: ar ? `${most.n} مرات` : `${most.n} times` });

  // 4) morning check-ins
  const checks = reqs.filter((r) => r.checkin);
  if (checks.length >= 3) {
    const good = checks.filter((r) => ['happy', 'calm'].includes(r.card.id)).length;
    out.push({ icon: '☀️', text: ar ? `تسجيل المشاعر الصباحي: ${good} من ${checks.length} أيام بدأت بشعور جيد` : `Morning check-in: ${good} of ${checks.length} days started feeling good`, evidence: ar ? 'آخر 7 أيام' : 'last 7 days' });
  }

  // 5) what helps
  const st = strategyStats(state, studentId);
  const best = STRATEGIES.filter((k) => st[k].tried >= 2).sort((a, b) => st[b].helped / st[b].tried - st[a].helped / st[a].tried)[0];
  if (best) out.push({ icon: STRATEGY_META[best].emoji, text: ar ? `أكثر ما يساعد على الهدوء: ${STRATEGY_META[best].ar}` : `What helps most: ${STRATEGY_META[best].en}`, evidence: `${st[best].helped}/${st[best].tried} ✓` });

  return { items: out, suggestion };
}

/** Steps this child found hard: took over 3 minutes, or "I don't understand" was tapped during them. */
export function stuckSteps(state, studentId) {
  const res = [];
  const ins = state.instructions.filter((i) => i.studentId === studentId).slice(-15);
  for (const i of ins) {
    let prev = i.ts;
    for (const s of i.steps) {
      if (!s.doneAt) break;
      const confused = state.requests.some((r) => r.studentId === studentId && ['dontunderstand', 'confused', 'help'].includes(r.card?.id) && r.ts > prev && r.ts < s.doneAt);
      if (s.doneAt - prev > 3 * 60 * 1000 || confused) res.push(s.text);
      prev = s.doneAt;
    }
  }
  return [...new Set(res)].slice(-5);
}

/** The teacher's most recent corrections for this language/level (few-shot examples for the AI). */
export function teacherExamples(state, { lang, level }) {
  return (state.examples || []).filter((e) => e.lang === lang && Math.abs((e.level || 2) - level) <= 1).slice(-3);
}

export const isToday = (ts) => todayStr(new Date(ts)) === todayStr();
