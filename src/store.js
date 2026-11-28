import { useSyncExternalStore, useCallback, useRef } from 'react';
import { DEFAULT_CARDS, defaultScheduleItems } from './data/seed.js';
import { STRINGS } from './i18n.js';
import { startSync, pushDiff } from './sync.js';

const KEY = 'mysteps-v3';
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const todayStr = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const stratKey = (studentId, date = todayStr()) => `${studentId}:${date}`;

export const DEFAULT_SETTINGS = {
  photosAllowed: true, tts: true, aiReplies: true, aiSimplify: true, movementCheck: false,
  startKeyword: { ar: 'خطواتي ابدأ', en: 'my steps start' },
  stopKeyword: { ar: 'خطواتي انتهى', en: 'my steps stop' },
};
export const defaultCards = () => Object.fromEntries(DEFAULT_CARDS.map((c) => [c.id, c]));

// No demo people: the app starts empty and fills from real accounts.
function empty() {
  return {
    // device-only
    lang: 'ar',
    session: { role: null, accountId: null, studentId: null },
    device: { studentId: null },
    sync: { mode: 'local', ready: false },
    // shared
    meta: { settings: DEFAULT_SETTINGS },
    accounts: {},
    cards: defaultCards(),
    students: [],
    schedules: {},
    weekly: {},
    strategies: {},
    requests: [],
    messages: [],
    observations: [],
    instructions: [],
    changes: [],
    reports: [],
    photos: [],
    alerts: [],
    examples: [], // teacher corrections of AI steps (the simplifier learns from them)
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = { ...empty(), ...JSON.parse(raw) };
      s.cards = { ...defaultCards(), ...s.cards };
      s.meta = { ...s.meta, settings: { ...DEFAULT_SETTINGS, ...(s.meta?.settings || {}) } };
      s.sync = { mode: 'local', ready: false };
      return rollDay(s);
    }
  } catch (e) { /* ignore */ }
  return empty();
}

// When a new day starts, today's schedule comes from the weekly program (or yesterday's list), reset.
export function rollDay(s) {
  const today = todayStr();
  for (const id of Object.keys(s.schedules)) {
    const sch = s.schedules[id];
    if (sch && sch.date !== today) {
      const plan = s.weekly?.[id]?.[new Date().getDay()];
      const base = plan && plan.length ? plan : sch.items || [];
      s.schedules[id] = { date: today, items: base.map((it) => ({ ...it, status: 'todo', needHelp: false, changedFrom: null })) };
    }
  }
  return s;
}

let state = load();
const listeners = new Set();
const notify = () => listeners.forEach((l) => l());

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    try { window.dispatchEvent(new CustomEvent('mysteps-storage-full')); } catch (_) { /* ignore */ }
    console.warn(STRINGS.storageFull[state.lang]);
  }
}

export function setState(updater) {
  const prev = state;
  const next = typeof updater === 'function' ? updater(structuredClone(state)) : updater;
  state = next || state;
  persist();
  notify();
  pushDiff(prev, state);
}

export function getState() {
  return state;
}

// Remote changes (other devices) land here without being written back.
export function applyRemote(patch) {
  state = { ...state, ...patch };
  if (patch.schedules) state = rollDay(structuredClone(state));
  persist();
  notify();
}

startSync({ getState, applyRemote, defaults: { settings: DEFAULT_SETTINGS, cards: defaultCards() } });

// Live sync between tabs when running without the shared database.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue || state.sync.mode === 'db') return;
    const incoming = JSON.parse(e.newValue);
    state = { ...incoming, session: state.session, lang: state.lang, device: state.device, sync: state.sync };
    notify();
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

export const useSettings = () => useStore((s) => s.meta.settings);
export const useAccount = () => useStore((s) => s.accounts[s.session.accountId] || null);
export const parentsOf = (s, studentId) => Object.values(s.accounts).filter((a) => a.role === 'parent' && a.studentId === studentId);

function newCode(s) {
  const used = new Set(s.students.map((x) => x.code));
  let c;
  do c = String(Math.floor(1000 + Math.random() * 9000)); while (used.has(c));
  return c;
}

/* ---------- actions ---------- */
export const actions = {
  setLang: (lang) => setState((s) => ({ ...s, lang })),
  // session (device-only)
  loginAccount: (acc) => setState((s) => ({ ...s, session: { role: acc.role, accountId: acc.id, studentId: acc.studentId || null } })),
  loginStudent: (studentId) => setState((s) => ({ ...s, session: { role: 'student', accountId: null, studentId }, device: { ...s.device, studentId } })),
  logout: () => setState((s) => ({ ...s, session: { role: null, accountId: null, studentId: null } })),

  // accounts
  saveAccount: (acc) => setState((s) => { s.accounts[acc.id] = { ...(s.accounts[acc.id] || {}), ...acc }; return s; }),
  linkParent: (accountId, studentId) => setState((s) => {
    if (s.accounts[accountId]) s.accounts[accountId].studentId = studentId;
    s.session.studentId = studentId;
    return s;
  }),

  // emergency alerts to parents
  sendAlert: (studentId, text) => setState((s) => {
    s.alerts.push({ id: uid(), studentId, text, ts: Date.now(), ack: false, by: s.session.accountId });
    return s;
  }),
  ackAlert: (id) => setState((s) => { const a = s.alerts.find((x) => x.id === id); if (a) a.ack = true; return s; }),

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

  sendRequest: (studentId, card) => {
    const id = uid();
    setState((s) => {
      s.requests.push({
        id, studentId, ts: Date.now(), status: 'new', replySeen: true,
        card: { id: card.id, emoji: card.emoji, img: card.img || null, label: card.label, category: card.category },
      });
      return s;
    });
    return id;
  },
  // Movement check-in: the teacher is told right away; the student's choice is added when made.
  sensorAlert: (studentId, level) => {
    const id = uid();
    setState((s) => {
      s.requests.push({
        id, studentId, ts: Date.now(), status: 'new', replySeen: true, sensor: true, level,
        card: { id: 'movement', emoji: '📷', label: { ar: 'الحركة أعلى من المعتاد', en: 'Movement higher than usual' }, category: 'sensor' },
      });
      return s;
    });
    return id;
  },
  setSensorChoice: (id, choice) =>
    setState((s) => {
      const r = s.requests.find((x) => x.id === id);
      if (!r) return s;
      r.choice = choice;
      if (['breathe', 'break', 'quiet'].includes(choice)) {
        r.reply = { emoji: { breathe: '🌬️', break: '⏸️', quiet: '🛋️' }[choice], text: { ar: 'اختار الطالب طريقة للهدوء', en: 'The student chose a calming option' }, action: choice, by: 'auto' };
      }
      return s;
    }),
  // 👍/👎 from the student on whether the helper's suggestion helped
  setFeedback: (reqId, value) =>
    setState((s) => {
      const r = s.requests.find((x) => x.id === reqId);
      if (r) { r.feedback = value; r.feedbackAt = Date.now(); }
      return s;
    }),
  // the simplifier learns from how the teacher edits AI steps
  addExample: (ex) =>
    setState((s) => {
      s.examples = [...(s.examples || []), { id: uid(), ts: Date.now(), ...ex }].slice(-60);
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
        const id = 's' + uid();
        s.students.push({
          board: DEFAULT_CARDS.map((c) => c.id), level: 2, style: 'one', showPictures: true, learningStyle: 'pictures', lowStim: false,
          color: 'teal', avatar: '⭐', ...stu, id, code: newCode(s), createdAt: Date.now(),
        });
        s.schedules[id] = { date: todayStr(), items: defaultScheduleItems() };
      }
      return s;
    }),
  deleteStudent: (id) =>
    setState((s) => {
      s.students = s.students.filter((x) => x.id !== id);
      delete s.schedules[id];
      if (s.weekly) delete s.weekly[id];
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

  sendInstruction: (studentId, original, steps, lang = null, by = 'teacher') =>
    setState((s) => {
      s.instructions.forEach((x) => { if (x.studentId === studentId) x.active = false; });
      s.instructions.push({ id: uid(), studentId, original, lang, by, ts: Date.now(), active: true, steps: steps.map((st) => ({ ...st, done: false })) });
      return s;
    }),
  completeStep: (instrId, idx) =>
    setState((s) => {
      const ins = s.instructions.find((x) => x.id === instrId);
      if (ins) {
        ins.steps[idx].done = !ins.steps[idx].done;
        ins.steps[idx].doneAt = ins.steps[idx].done ? Date.now() : null;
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
      const k = stratKey(studentId);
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
      if (r) { r.status = 'approved'; r.approvedAt = Date.now(); r.approvedBy = s.session.accountId; r.parentSeen = false; }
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

  setSchoolCode: (code) => setState((s) => ({ ...s, meta: { ...s.meta, schoolCode: code } })),
  updateSettings: (patch) => setState((s) => ({ ...s, meta: { ...s.meta, settings: { ...s.meta.settings, ...patch } } })),
};
