// Builds a DRAFT daily report from what was actually recorded today.
// It never interprets or diagnoses: feelings are reported as "selected" cards,
// everything else comes from the schedule and the teacher's own notes.
import { todayStr, stratKey } from './store.js';
import { CALM_STRATEGIES } from './data/seed.js';

const isToday = (ts, date) => todayStr(new Date(ts)) === date;
const L = (obj, lang) => (typeof obj === 'string' ? obj : obj?.[lang] || obj?.ar || obj?.en || '');

export function buildDraft(state, studentId, lang, date = todayStr()) {
  const stu = state.students.find((s) => s.id === studentId);
  const name = L(stu.name, lang);
  const ar = lang === 'ar';
  const F = stu.gender === 'f';
  const g = (m, f) => (F ? f : m);
  const reqs = state.requests.filter((r) => r.studentId === studentId && isToday(r.ts, date));
  const items = state.schedules[studentId]?.items || [];
  const obs = state.observations.filter((o) => o.studentId === studentId && isToday(o.ts, date));
  const strategies = state.strategies[stratKey(studentId, date)] || [];
  const photos = state.photos.filter((p) => p.studentId === studentId && p.date === date);

  // feelings selected
  const feelings = {};
  reqs.filter((r) => r.card.category === 'feeling').forEach((r) => {
    const k = r.card.emoji + ' ' + L(r.card.label, lang);
    feelings[k] = (feelings[k] || 0) + 1;
  });
  const feelList = Object.entries(feelings).sort((a, b) => b[1] - a[1]);
  const mood = feelList.length
    ? (ar ? `${g('اختار','اختارت')} ${name} بطاقات المشاعر التالية خلال اليوم: ` : `During the day ${name} chose these feeling cards: `) +
      feelList.map(([k, n]) => `${k} (${n})`).join(ar ? '، ' : ', ') + '.'
    : ar ? `لم ${g('يختر','تختر')} ${name} بطاقات مشاعر اليوم.` : `${name} did not choose any feeling cards today.`;

  const done = items.filter((i) => i.status === 'done');
  const helped = items.filter((i) => i.needHelp);
  const participatedSet = [...new Set([...done, ...helped].map((i) => i.emoji + ' ' + L(i.label, lang)))];
  const sep = ar ? '، ' : ', ';
  const participated = participatedSet.length ? participatedSet.join(sep) + '.' : ar ? 'لم يتم تسجيل أنشطة بعد.' : 'No activities recorded yet.';
  const completed = done.length
    ? (ar ? `${g('أكمل','أكملت')} ${name} ${done.length} من ${items.length} أنشطة: ` : `${name} completed ${done.length} of ${items.length} activities: `) +
      done.map((i) => L(i.label, lang)).join(sep) + '.'
    : ar ? 'لم يتم تسجيل أنشطة مكتملة.' : 'No completed activities recorded.';
  const help = helped.length
    ? (ar ? `${g('تلقّى','تلقّت')} ${name} دعمًا إضافيًا في: ` : `${name} received extra support in: `) + helped.map((i) => L(i.label, lang)).join(sep) + '.'
    : ar ? 'لا يوجد.' : 'None recorded.';

  const breakCount = reqs.filter((r) => r.card.id === 'break').length;
  const breaks = breakCount
    ? ar ? `${g('طلب','طلبت')} ${name} استراحة ${breakCount} ${breakCount === 1 ? 'مرة' : 'مرات'} باستخدام البطاقات — هذه مهارة تواصل رائعة.` : `${name} asked for a break ${breakCount} time${breakCount === 1 ? '' : 's'} using the cards — a great communication skill.`
    : ar ? g('لم يطلب استراحة اليوم.', 'لم تطلب استراحة اليوم.') : 'No break requests today.';

  const nonFeeling = {};
  reqs.filter((r) => r.card.category !== 'feeling').forEach((r) => {
    const k = r.card.emoji + ' ' + L(r.card.label, lang);
    nonFeeling[k] = (nonFeeling[k] || 0) + 1;
  });
  const requests = reqs.length
    ? (ar ? `${g('استخدم','استخدمت')} ${name} لوحة التواصل ${reqs.length} ${reqs.length === 1 ? 'مرة' : 'مرات'}. ` : `${name} used the communication board ${reqs.length} time${reqs.length === 1 ? '' : 's'}. `) +
      (Object.keys(nonFeeling).length ? (ar ? 'الطلبات: ' : 'Requests: ') + Object.entries(nonFeeling).map(([k, n]) => `${k} (${n})`).join(sep) + '.' : '')
    : ar ? 'لم يتم تسجيل طلبات تواصل.' : 'No communication requests recorded.';

  const byType = (t) => obs.filter((o) => o.type === t).map((o) => '• ' + L(o.text, lang)).join('\n');
  const stress = byType('stress') || (ar ? 'لم تُلاحظ لحظات ضيق.' : 'No moments of discomfort were observed.');
  const stratText = [
    ...strategies.map((id) => CALM_STRATEGIES.find((s) => s.id === id)).filter(Boolean).map((s) => `${s.emoji} ${s[lang]}`),
  ].join(sep);
  const calmObs = byType('calm');
  const strategiesOut = [stratText && stratText + '.', calmObs].filter(Boolean).join('\n') || (ar ? 'لا يوجد.' : 'None recorded.');
  const observations = [byType('achievement'), byType('note')].filter(Boolean).join('\n') ||
    (ar ? `كان يومًا جيدًا مع ${name}.` : `It was a good day with ${name}.`);

  return {
    mood, participated, completed, help, breaks, requests, stress,
    strategies: strategiesOut, observations,
    photoIds: state.meta.settings.photosAllowed ? photos.map((p) => p.id) : [],
    lang,
  };
}

export const REPORT_FIELDS = ['mood', 'participated', 'completed', 'help', 'breaks', 'requests', 'stress', 'strategies', 'observations'];

const NEGATIVE = [
  'difficult child', 'naughty', 'bad boy', 'bad girl', 'lazy', 'stubborn', 'aggressive', 'problem child', 'disobedient', 'misbehav', 'tantrum', 'retard', 'weird',
  'صعب المراس', 'شقي', 'مشاغب', 'كسول', 'عنيد', 'سيء', 'سيئ', 'عدواني', 'مزعج', 'طفل مشكلة', 'قليل أدب', 'نوبة غضب', 'متخلف', 'غريب الأطوار',
];
export function findNegative(text) {
  const t = (text || '').toLowerCase();
  return NEGATIVE.filter((w) => t.includes(w));
}
