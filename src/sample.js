// "Load a sample week" for demos: one clearly marked sample student and 7 days of plausible data,
// so the learning features (what helps, patterns, briefing, simplifier memory) show immediately.
// Everything created here carries `sample: true` and is removed by removeSample().
import { setState, uid, todayStr } from './store.js';
import { DEFAULT_CARDS, weekPlanItems, ACTIVITY_LIBRARY } from './data/seed.js';

const card = (id) => {
  const c = DEFAULT_CARDS.find((x) => x.id === id);
  return { id: c.id, emoji: c.emoji, label: c.label, category: c.category };
};
const at = (daysAgo, hh, mm) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(hh, mm, 0, 0); return d.getTime(); };
const T = (ar, en) => ({ ar, en });
const ST = { breathe: ['🌬️', T('تنفّس ببطء 5 مرات.', 'Breathe slowly 5 times.')], break: ['⏸️', T('خذ استراحة 5 دقائق.', 'Take a 5-minute break.')], quiet: ['🛋️', T('اذهب إلى ركن الهدوء 3 دقائق.', 'Go to the calm corner for 3 minutes.')] };
const reply = (action) => ({ emoji: ST[action][0], text: T('لنهدأ خطوة خطوة.', "Let's calm down step by step."), steps: [{ emoji: ST[action][0], text: ST[action][1] }], action, by: 'auto' });

// Math at 9:30 every day and Music at 11:00 on some days, so the patterns are clear.
function samplePlan(d) {
  const items = weekPlanItems(d).map((it) => ({ ...it, uid: `smp${d}-${it.uid}` }));
  const math = ACTIVITY_LIBRARY.find((a) => a.id === 'math');
  const music = ACTIVITY_LIBRARY.find((a) => a.id === 'music');
  items[4] = { ...items[4], ...math, time: '9:30' };
  if (d % 2 === 0) items[7] = { ...items[7], ...music, time: '11:00' };
  return items;
}

export function loadSample() {
  setState((s) => {
    if (s.students.some((x) => x.sample)) return s;
    const id = 'smp' + uid();
    const used = new Set(s.students.map((x) => x.code));
    let code; do code = String(Math.floor(1000 + Math.random() * 9000)); while (used.has(code));
    s.students.push({
      id, code, sample: true, createdAt: Date.now(), onboarded: true,
      name: T('طالب تجريبي', 'Sample student'), gender: 'm', avatar: '🐼', color: 'blue', lang: 'ar',
      level: 2, style: 'one', showPictures: true, learningStyle: 'pictures', lowStim: false,
      board: DEFAULT_CARDS.map((c) => c.id),
      info: {
        calmers: 'السماعات والتنفس البطيء', sensory: 'الأصوات العالية والجرس', likes: 'القطارات والرسم',
        conditions: 'ربو خفيف (مثال تجريبي)', medications: 'بخاخ عند الحاجة (مثال)', emergencyPlan: 'إجلاسه بهدوء وإعطاؤه البخاخ والاتصال بالأهل (مثال)',
      },
      learningStyleSetAt: Date.now(),
    });
    s.weekly = s.weekly || {};
    s.weekly[id] = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, samplePlan(d)]));
    s.schedules[id] = { date: todayStr(), items: samplePlan(new Date().getDay()).map((it, i) => ({ ...it, status: i < 3 ? 'done' : 'todo' })) };

    const R = (daysAgo, hh, mm, cid, extra = {}) => s.requests.push({ id: uid(), studentId: id, sample: true, card: card(cid), ts: at(daysAgo, hh, mm), status: 'replied', replySeen: true, ...extra });
    const moods = ['happy', 'anxious', 'happy', 'calm', 'happy', 'anxious', 'happy'];
    for (let d = 6; d >= 1; d--) {
      R(d, 8, 5, moods[d], { checkin: true });
      // break / discomfort during Math (9:30–10:15)
      if (d !== 3) R(d, 9, 40 + d, d % 2 ? 'break' : 'anxious', { reply: reply(d % 2 ? 'break' : 'breathe'), feedback: d % 2 ? (d === 5 ? 'down' : 'up') : 'up' });
      // noise during Music on music days
      if (new Date(at(d, 11, 0)).getDay() % 2 === 0) R(d, 11, 10, 'noise', { reply: reply(d === 2 ? 'quiet' : 'breathe'), feedback: d === 2 ? 'down' : 'up' });
      if (d === 4) R(d, 12, 0, 'water');
    }
    // A break that did not help (another distress card right after)
    R(2, 9, 35, 'break', { reply: reply('break') });
    R(2, 9, 41, 'angry', { reply: reply('breathe'), feedback: 'up' });

    // Past instructions: one step took a long time (the simplifier learns to split it)
    const ins = (daysAgo, steps) => {
      const t0 = at(daysAgo, 10, 0);
      let t = t0;
      s.instructions.push({
        id: uid(), studentId: id, sample: true, original: '', lang: 'ar', by: 'ai', ts: t0, active: false, completedAt: t0 + 900000,
        steps: steps.map(([emoji, text, mins]) => { t += mins * 60000; return { emoji, text, done: true, doneAt: t }; }),
      });
    };
    ins(3, [['📖', 'افتح كتاب الرياضيات.', 1], ['📄', 'اذهب إلى صفحة 12.', 1], ['✏️', 'حل المسائل واكتب الإجابات في الدفتر.', 7]]);
    ins(1, [['🎒', 'خذ دفترك.', 1], ['✏️', 'اكتب التاريخ واسمك وعنوان الدرس.', 5], ['👀', 'انظر إلى السبورة.', 1]]);

    // Two corrections the teacher made to AI steps
    const ex = (before, after) => s.examples = [...(s.examples || []), { id: uid(), ts: Date.now() - 86400000, sample: true, lang: 'ar', level: 2, style: 'pictures', input: '', before, after }];
    ex(['افتح الكتاب على الصفحة المطلوبة.', 'أجب عن الأسئلة.'], ['افتح كتاب العلوم.', 'اذهب إلى صفحة 5.', 'أجب عن السؤال 1.']);
    ex(['رتّب أغراضك واستعد للخروج.'], ['ضع كتبك في الحقيبة.', 'البس معطفك.', 'قف عند الباب.']);

    // Two approved daily reports (for the parent view)
    [2, 1].forEach((n) => s.reports.push({
      id: uid(), studentId: id, sample: true, date: todayStr(new Date(Date.now() - n * 86400000)), status: 'approved', approvedAt: Date.now() - n * 86400000, parentSeen: false,
      content: { lang: 'ar', mood: 'اختار الطالب بطاقات: 😊 أنا سعيد، 😟 أشعر بالقلق.', participated: 'جميع أنشطة اليوم.', completed: 'أكمل 9 من 10 أنشطة.', help: 'الرياضيات.', breaks: 'طلب استراحة مرة واحدة باستخدام البطاقات — مهارة تواصل رائعة.', requests: 'استخدم لوحة التواصل 4 مرات.', stress: '• انزعج من الصوت في حصة الموسيقى.', strategies: '🌬️ التنفس العميق، 🎧 السماعات.', observations: '• (بيانات تجريبية) شارك في حلقة الصباح ورفع يده.', photoIds: [] },
    }));
    return s;
  });
}

export function removeSample() {
  setState((s) => {
    const ids = new Set(s.students.filter((x) => x.sample).map((x) => x.id));
    s.students = s.students.filter((x) => !x.sample);
    for (const k of ['requests', 'instructions', 'reports', 'observations', 'changes', 'messages', 'photos', 'alerts']) s[k] = (s[k] || []).filter((x) => !x.sample && !ids.has(x.studentId));
    s.examples = (s.examples || []).filter((x) => !x.sample);
    ids.forEach((id) => { delete s.schedules[id]; if (s.weekly) delete s.weekly[id]; });
    return s;
  });
}
