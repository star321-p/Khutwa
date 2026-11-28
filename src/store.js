import { useSyncExternalStore, useCallback, useRef } from 'react';
import { DEFAULT_CARDS, DEMO_STUDENTS, defaultScheduleItems, weekPlanItems } from './data/seed.js';
import { STRINGS } from './i18n.js';

const KEY = 'mysteps-v2';
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const todayStr = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function minutesAgo(m) {
  return Date.now() - m * 60000;
}

function seed() {
  const cards = {};
  DEFAULT_CARDS.forEach((c) => (cards[c.id] = c));
  const boardIds = DEFAULT_CARDS.map((c) => c.id);
  const today = todayStr();
  const students = DEMO_STUDENTS.map((s) => ({ ...s, board: [...boardIds], parentId: s.id === 's1' ? 'p1' : null }));
  const schedules = {};
  const wd = new Date().getDay();
  // Ahmed's parents already entered a weekly program; today's schedule comes from it.
  const weekly = { s1: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, weekPlanItems(d)])) };
  students.forEach((s) => (schedules[s.id] = { date: today, items: s.id === 's1' ? weekPlanItems(wd) : defaultScheduleItems() }));
  // Make Ahmed's morning partly done for a realistic demo
  schedules.s1.items.slice(0, 4).forEach((it) => (it.status = 'done'));
  schedules.s1.items[3].needHelp = true;

  const snap = (id) => {
    const c = cards[id];
    return { id: c.id, emoji: c.emoji, label: c.label, category: c.category };
  };
  const requests = [
    { id: uid(), studentId: 's1', card: snap('happy'), ts: minutesAgo(170), status: 'replied', reply: { emoji: '💛', text: { ar: 'أحسنت لأنك أخبرتني', en: 'Well done for telling me' }, ts: minutesAgo(168) }, replySeen: true },
    { id: uid(), studentId: 's1', card: snap('noise'), ts: minutesAgo(120), status: 'replied', reply: { emoji: '🎧', text: { ar: 'خذ سماعات الأذن', en: 'Take your headphones' }, ts: minutesAgo(119) }, replySeen: true },
    { id: uid(), studentId: 's1', card: snap('break'), ts: minutesAgo(95), status: 'replied', reply: { emoji: '🛋️', text: { ar: 'يمكنك الذهاب إلى ركن الهدوء', en: 'You can go to the calm corner' }, ts: minutesAgo(94) }, replySeen: true },
    { id: uid(), studentId: 's1', card: snap('calm'), ts: minutesAgo(80), status: 'seen', replySeen: true },
    { id: uid(), studentId: 's2', card: snap('water'), ts: minutesAgo(30), status: 'new', replySeen: true },
  ];
  // Past week of recorded selections for Ahmed (for the teacher's weekly insights).
  const PAST = [
    ['happy', 'calm', 'break', 'water'], ['anxious', 'noise', 'break', 'calm', 'help'], ['happy', 'happy', 'bathroom', 'calm'],
    ['tired', 'break', 'quiet', 'calm'], ['happy', 'calm', 'water'], ['confused', 'help', 'happy', 'break'],
  ];
  PAST.forEach((ids, d) => {
    const base = Date.now() - (6 - d) * 86400000;
    const day = new Date(base); day.setHours(8, 15, 0, 0);
    ids.forEach((id, i) => requests.push({ id: uid(), studentId: 's1', card: snap(id), ts: day.getTime() + i * 47 * 60000, status: 'replied', replySeen: true, checkin: i === 0 }));
  });
  const pastDate = (n) => todayStr(new Date(Date.now() - n * 86400000));
  const pastReports = [
    { n: 1, mood: 'اختار أحمد بطاقات المشاعر التالية خلال اليوم: 😕 أشعر بالحيرة (1)، 😊 أنا سعيد (1).', obs: '• شارك أحمد في حلقة الصباح ورفع يده للإجابة مرتين 🌟', comp: 'أكمل أحمد 9 من 10 أنشطة.' },
    { n: 2, mood: 'اختار أحمد بطاقات المشاعر التالية خلال اليوم: 😊 أنا سعيد (1)، 😌 أشعر بالهدوء (1).', obs: '• رسم أحمد لوحة جميلة في حصة الفن وأراها لأصدقائه.', comp: 'أكمل أحمد 10 من 10 أنشطة.' },
  ];
  const observations = [
    { id: uid(), studentId: 's1', ts: minutesAgo(118), type: 'stress', text: { ar: 'انزعج أحمد من صوت الجرس أثناء حصة العربية.', en: 'Ahmed was bothered by the bell sound during Arabic class.' } },
    { id: uid(), studentId: 's1', ts: minutesAgo(90), type: 'calm', text: { ar: 'ساعدته سماعات الأذن وخمس دقائق في ركن الهدوء.', en: 'Headphones and five minutes in the calm corner helped.' } },
    { id: uid(), studentId: 's1', ts: minutesAgo(60), type: 'achievement', text: { ar: 'استخدم أحمد بطاقة "أحتاج استراحة" بنفسه لأول مرة!', en: 'Ahmed used the "I need a break" card on his own for the first time!' } },
  ];
  return {
    lang: 'ar',
    session: { role: null, studentId: null },
    settings: { teacherPin: '1234', parentPin: '0000', parentCanSeeSchedule: true, photosAllowed: true, tts: true },
    teacherName: { ar: 'أ. سارة', en: 'Ms. Sara' },
    parents: [{ id: 'p1', name: { ar: 'والدة أحمد', en: "Ahmed's mother" }, studentId: 's1' }],
    cards,
    students,
    schedules,
    changes: [],
    requests,
    instructions: [],
    observations,
    strategies: { [`s1|${today}`]: ['headphones', 'corner'] },
    photos: [],
    reports: pastReports.map((r) => ({
      id: uid(), studentId: 's1', date: pastDate(r.n), status: 'approved', approvedAt: Date.now() - r.n * 86400000, parentSeen: true,
      content: { lang: 'ar', mood: r.mood, participated: 'جميع أنشطة اليوم.', completed: r.comp, help: 'لا يوجد.', breaks: 'طلب أحمد استراحة مرة واحدة باستخدام البطاقات — هذه مهارة تواصل رائعة.', requests: 'استخدم أحمد لوحة التواصل 4 مرات.', stress: 'لم تُلاحظ لحظات ضيق.', strategies: '🌬️ التنفس العميق.', observations: r.obs, photoIds: [] },
    })),
    weekly,
    device: { studentId: null, parentStudentId: null },
    messages: [
      { id: uid(), studentId: 's1', from: 'parent', text: 'صباح الخير، أحمد لم ينم جيدًا البارحة. شكرًا لكم 🌷', ts: minutesAgo(200), read: true },
      { id: uid(), studentId: 's1', from: 'teacher', text: 'صباح النور، شكرًا للتنبيه. سنمنحه استراحات إضافية اليوم 💛', ts: minutesAgo(190), read: true },
    ],
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return rollDay(JSON.parse(raw));
  } catch (e) { /* ignore */ }
  return seed();
}

// When a new day starts, reset schedule progress (keep the activities).
function rollDay(s) {
  const today = todayStr();
  for (const id of Object.keys(s.schedules)) {
    const sch = s.schedules[id];
    if (sch.date !== today) {
      const plan = s.weekly?.[id]?.[new Date().getDay()];
      const base = plan && plan.length ? plan : sch.items;
      s.schedules[id] = { date: today, items: base.map((it) => ({ ...it, status: 'todo', needHelp: false, changedFrom: undefined })) };
    }
  }
  return s;
}

let state = load();
const listeners = new Set();
let lastError = null;

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    lastError = null;
  } catch (e) {
    lastError = 'storage';
    try { window.dispatchEvent(new CustomEvent('mysteps-storage-full')); } catch (_) { /* ignore */ }
    console.warn(STRINGS.storageFull[state.lang]);
  }
}

export function setState(updater) {
  const next = typeof updater === 'function' ? updater(structuredClone(state)) : updater;
  state = next || state;
  persist();
  listeners.forEach((l) => l());
}

export function getState() {
  return state;
}

// Live sync between browser tabs/windows (great for demoing student + teacher side by side).
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    const incoming = JSON.parse(e.newValue);
    // keep this window's own session & language
    state = { ...incoming, session: state.session, lang: state.lang, device: state.device };
    listeners.forEach((l) => l());
  });
}

function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => Object.is(a[k], b[k]));
}

const subscribe = (cb) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

// Selectors may build new arrays (filter/sort); keep the previous result when it is
// shallow-equal so React does not re-render in a loop.
export function useStore(selector = (s) => s) {
  const prev = useRef();
  const getSnapshot = () => {
    const next = selector(state);
    if (prev.current !== undefined && shallowEqual(prev.current.v, next)) return prev.current.v;
    prev.current = { v: next };
    return next;
  };
  return useSyncExternalStore(subscribe, getSnapshot);
}

export function useT() {
  const lang = useStore((s) => s.lang);
  const t = useCallback((k) => STRINGS[k]?.[lang] ?? k, [lang]);
  const L = useCallback((obj) => (obj == null ? '' : typeof obj === 'string' ? obj : obj[lang] || obj.ar || obj.en || ''), [lang]);
  return { t, L, lang };
}

export function resetDemo() {
  state = seed();
  persist();
  listeners.forEach((l) => l());
}

export const getLastError = () => lastError;

/* ---------- actions ---------- */
export const actions = {
  setLang: (lang) => setState((s) => ({ ...s, lang })),
  login: (role, studentId = null) => setState((s) => ({ ...s, session: { role, studentId } })),
  logout: () => setState((s) => ({ ...s, session: { role: null, studentId: null } })),

  registerStudent: ({ name, color, avatar, gender, lang }) => {
    const id = 's_' + uid();
    setState((s) => {
      s.students.push({
        id, name, color, avatar, gender, lang, level: 2, style: 'one', showPictures: true, parentId: null,
        board: DEFAULT_CARDS.map((c) => c.id),
      });
      s.schedules[id] = { date: todayStr(), items: defaultScheduleItems() };
      s.device.studentId = id;
      return s;
    });
    return id;
  },
  setDevice: (patch) => setState((s) => ({ ...s, device: { ...s.device, ...patch } })),
  setWeekly: (studentId, weekday, items) =>
    setState((s) => {
      s.weekly = s.weekly || {};
      s.weekly[studentId] = { ...(s.weekly[studentId] || {}), [weekday]: items };
      // Editing today's program updates today's schedule, keeping progress already made.
      if (weekday === new Date().getDay()) {
        const prev = Object.fromEntries((s.schedules[studentId]?.items || []).map((it) => [it.uid, it]));
        s.schedules[studentId] = { date: todayStr(), items: items.map((it) => ({ ...it, status: prev[it.uid]?.status || 'todo', needHelp: prev[it.uid]?.needHelp || false })) };
      }
      return s;
    }),
  checkin: (studentId, card) =>
    setState((s) => {
      s.requests.push({ id: uid(), studentId, ts: Date.now(), status: 'new', replySeen: true, checkin: true,
        card: { id: card.id, emoji: card.emoji, img: card.img, label: card.label, category: card.category } });
      return s;
    }),

  sendRequest: (studentId, card) =>
    setState((s) => {
      s.requests.push({
        id: uid(), studentId, ts: Date.now(), status: 'new', replySeen: true,
        card: { id: card.id, emoji: card.emoji, img: card.img, label: card.label, category: card.category },
      });
      return s;
    }),
  markRequestSeen: (id) =>
    setState((s) => {
      const r = s.requests.find((x) => x.id === id);
      if (r && r.status === 'new') r.status = 'seen';
      return s;
    }),
  replyRequest: (id, reply) =>
    setState((s) => {
      const r = s.requests.find((x) => x.id === id);
      if (r) {
        r.status = 'replied';
        r.reply = { ...reply, ts: Date.now() };
        r.replySeen = false;
      }
      return s;
    }),
  ackReply: (id) =>
    setState((s) => {
      const r = s.requests.find((x) => x.id === id);
      if (r) r.replySeen = true;
      return s;
    }),

  upsertStudent: (stu) =>
    setState((s) => {
      const i = s.students.findIndex((x) => x.id === stu.id);
      if (i >= 0) s.students[i] = { ...s.students[i], ...stu };
      else {
        const id = uid();
        s.students.push({ board: Object.keys(s.cards).filter((k) => !s.cards[k].custom || false), parentId: null, ...stu, id });
        s.schedules[id] = { date: todayStr(), items: defaultScheduleItems() };
      }
      return s;
    }),
  deleteStudent: (id) =>
    setState((s) => {
      s.students = s.students.filter((x) => x.id !== id);
      delete s.schedules[id];
      return s;
    }),

  setBoard: (studentId, board) =>
    setState((s) => {
      const st = s.students.find((x) => x.id === studentId);
      if (st) st.board = board;
      return s;
    }),
  saveCard: (card, studentId) =>
    setState((s) => {
      const isNew = !card.id;
      const id = card.id || 'c_' + uid();
      s.cards[id] = { ...card, id, custom: s.cards[id]?.custom ?? isNew };
      if (isNew && studentId) s.students.find((x) => x.id === studentId)?.board.push(id);
      return s;
    }),

  setSchedule: (studentId, items) =>
    setState((s) => {
      s.schedules[studentId] = { date: todayStr(), items };
      return s;
    }),
  copyScheduleToAll: (fromId) =>
    setState((s) => {
      const src = s.schedules[fromId].items;
      s.students.forEach((st) => {
        if (st.id !== fromId)
          s.schedules[st.id] = { date: todayStr(), items: src.map((it) => ({ ...it, status: 'todo', needHelp: false })) };
      });
      return s;
    }),
  resetDay: (studentId) =>
    setState((s) => {
      s.schedules[studentId].items.forEach((it) => { it.status = 'todo'; it.needHelp = false; });
      return s;
    }),
  completeActivity: (studentId, itemUid) =>
    setState((s) => {
      const it = s.schedules[studentId].items.find((x) => x.uid === itemUid);
      if (it) { it.status = 'done'; it.doneAt = Date.now(); }
      return s;
    }),
  toggleActivityField: (studentId, itemUid, field) =>
    setState((s) => {
      const it = s.schedules[studentId].items.find((x) => x.uid === itemUid);
      if (it) {
        if (field === 'status') it.status = it.status === 'done' ? 'todo' : 'done';
        else it[field] = !it[field];
      }
      return s;
    }),
  changeActivity: (studentId, itemUid, newAct, message) =>
    setState((s) => {
      const items = s.schedules[studentId].items;
      const i = items.findIndex((x) => x.uid === itemUid);
      if (i < 0) return s;
      const old = items[i];
      items[i] = { ...old, id: newAct.id, emoji: newAct.emoji, img: newAct.img, label: newAct.label, changedFrom: { emoji: old.emoji, img: old.img, label: old.label } };
      s.changes.push({
        id: uid(), studentId, ts: Date.now(), seen: false, message,
        from: { emoji: old.emoji, img: old.img, label: old.label },
        to: { emoji: newAct.emoji, img: newAct.img, label: newAct.label },
      });
      return s;
    }),
  ackChange: (id) =>
    setState((s) => {
      const c = s.changes.find((x) => x.id === id);
      if (c) c.seen = true;
      return s;
    }),

  sendInstruction: (studentId, original, steps) =>
    setState((s) => {
      s.instructions.forEach((x) => { if (x.studentId === studentId) x.active = false; });
      s.instructions.push({ id: uid(), studentId, original, ts: Date.now(), active: true, steps: steps.map((st) => ({ ...st, done: false })) });
      return s;
    }),
  completeStep: (instrId, idx) =>
    setState((s) => {
      const ins = s.instructions.find((x) => x.id === instrId);
      if (ins) {
        ins.steps[idx].done = !ins.steps[idx].done;
        if (ins.steps.every((x) => x.done)) ins.completedAt = Date.now();
      }
      return s;
    }),
  closeInstruction: (instrId) =>
    setState((s) => {
      const ins = s.instructions.find((x) => x.id === instrId);
      if (ins) ins.active = false;
      return s;
    }),

  addObservation: (studentId, type, text) =>
    setState((s) => {
      s.observations.push({ id: uid(), studentId, type, text, ts: Date.now() });
      return s;
    }),
  deleteObservation: (id) =>
    setState((s) => {
      s.observations = s.observations.filter((o) => o.id !== id);
      return s;
    }),
  toggleStrategy: (studentId, stratId) =>
    setState((s) => {
      const k = `${studentId}|${todayStr()}`;
      const arr = s.strategies[k] || [];
      s.strategies[k] = arr.includes(stratId) ? arr.filter((x) => x !== stratId) : [...arr, stratId];
      return s;
    }),
  addPhoto: (studentId, dataUrl, caption) =>
    setState((s) => {
      s.photos.push({ id: uid(), studentId, dataUrl, caption, ts: Date.now(), date: todayStr() });
      return s;
    }),
  deletePhoto: (id) =>
    setState((s) => {
      s.photos = s.photos.filter((p) => p.id !== id);
      s.reports.forEach((r) => { r.content.photoIds = (r.content.photoIds || []).filter((x) => x !== id); });
      return s;
    }),

  saveReport: (report) =>
    setState((s) => {
      const i = s.reports.findIndex((r) => r.id === report.id);
      if (i >= 0) s.reports[i] = report;
      else s.reports.push({ ...report, id: report.id || uid() });
      return s;
    }),
  approveReport: (id) =>
    setState((s) => {
      const r = s.reports.find((x) => x.id === id);
      if (r) { r.status = 'approved'; r.approvedAt = Date.now(); r.parentSeen = false; }
      return s;
    }),
  markReportSeen: (id) =>
    setState((s) => {
      const r = s.reports.find((x) => x.id === id);
      if (r) r.parentSeen = true;
      return s;
    }),

  sendMessage: (studentId, from, text) =>
    setState((s) => {
      s.messages.push({ id: uid(), studentId, from, text, ts: Date.now(), read: false });
      return s;
    }),
  markMessagesRead: (studentId, reader) =>
    setState((s) => {
      s.messages.forEach((m) => { if (m.studentId === studentId && m.from !== reader) m.read = true; });
      return s;
    }),

  updateSettings: (patch) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } })),
};
