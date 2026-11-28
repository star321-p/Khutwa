// Keeps the shared parts of the app state in the page's shared database (claude.ai `db`),
// one document per record, live across devices. Without a database (Android app, local
// dev) nothing happens here and the app keeps working from the device's own storage.
import { cap } from './cap.js';

const ARRAYS = ['students', 'requests', 'messages', 'observations', 'instructions', 'changes', 'reports', 'photos', 'alerts', 'examples'];
const MAPS = ['accounts', 'schedules', 'weekly', 'strategies', 'cards'];
const SORT = { students: 'createdAt', reports: 'date' };

let db = null;
let ctx = null; // { getState, applyRemote, defaults }
const synced = {}; // "coll/id" -> JSON last seen in / written to the store
const ready = {};
const queues = {};

function toDocs(name, value) {
  if (name === 'meta') return { main: value };
  if (ARRAYS.includes(name)) return Object.fromEntries((value || []).map((x) => [x.id, x]));
  const out = {};
  for (const [k, v] of Object.entries(value || {})) {
    if (v == null) continue;
    if (name === 'cards') {
      const def = ctx.defaults.cards[k];
      if (def && JSON.stringify(def) === JSON.stringify(v)) continue; // built-in, unchanged
    }
    out[k] = name === 'strategies' ? { v } : v;
  }
  return out;
}

function fromDocs(name, docs) {
  if (name === 'meta') {
    const m = docs.main || {};
    return { ...m, settings: { ...ctx.defaults.settings, ...(m.settings || {}) } };
  }
  if (ARRAYS.includes(name)) {
    const key = SORT[name] || 'ts';
    return Object.values(docs).sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0));
  }
  if (name === 'strategies') return Object.fromEntries(Object.entries(docs).map(([k, d]) => [k, d.v || []]));
  if (name === 'cards') return { ...ctx.defaults.cards, ...docs };
  return docs;
}

const collName = (name) => (name === 'meta' ? 'app' : name);

function write(path, body) {
  const run = async () => {
    try {
      const ref = db.doc(path);
      if (body === null) await ref.delete();
      else await ref.set(body);
    } catch (e) {
      if (e?.code === 'unavailable') {
        await new Promise((r) => setTimeout(r, 400 + Math.random() * 600));
        try { body === null ? await db.doc(path).delete() : await db.doc(path).set(body); } catch (_) { /* give up */ }
      } else {
        console.warn('save failed', path, e?.code);
        if (e?.code === 'quota_exceeded') window.dispatchEvent(new CustomEvent('mysteps-storage-full'));
      }
    }
  };
  queues[path] = (queues[path] || Promise.resolve()).then(run);
}

/** Write every shared record that changed between two states. */
export function pushDiff(prev, next) {
  if (!db) return;
  for (const name of ['meta', ...ARRAYS, ...MAPS]) {
    if (!ready[name] || prev[name] === next[name]) continue;
    const coll = collName(name);
    const docs = toDocs(name, next[name]);
    for (const [id, body] of Object.entries(docs)) {
      const path = `${coll}/${id}`;
      const json = JSON.stringify(body);
      if (synced[path] !== json) {
        synced[path] = json;
        write(path, JSON.parse(json));
      }
    }
    for (const path of Object.keys(synced)) {
      if (path.startsWith(coll + '/') && !(path.slice(coll.length + 1) in docs)) {
        delete synced[path];
        write(path, null);
      }
    }
  }
}

export async function startSync(context) {
  ctx = context;
  db = await cap('db');
  if (!db) return;
  const names = ['meta', ...ARRAYS, ...MAPS];
  let pending = names.length;
  const timer = setTimeout(() => ctx.applyRemote({ sync: { mode: 'db', ready: true, slow: true } }), 10000);
  for (const name of names) {
    const coll = collName(name);
    db.collection(coll).onSnapshot(
      (snap) => {
        const docs = {};
        for (const path of Object.keys(synced)) if (path.startsWith(coll + '/')) delete synced[path];
        snap.docs.forEach((d) => {
          const body = d.data();
          docs[d.id] = body;
          synced[`${coll}/${d.id}`] = JSON.stringify(body);
        });
        const first = !ready[name];
        ready[name] = true;
        if (first) pending--;
        const patch = { [name]: fromDocs(name, structuredClone(docs)) };
        if (pending <= 0) { clearTimeout(timer); patch.sync = { mode: 'db', ready: true }; }
        else patch.sync = { mode: 'db', ready: false };
        ctx.applyRemote(patch);
      },
      (err) => console.warn('sync stopped', coll, err?.code),
    );
  }
}
