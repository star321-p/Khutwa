// Account security: salted PBKDF2 password hashes (never the password itself), lockout after
// repeated failures, and a login history on each account.
import { getState, actions, uid } from './store.js';

const ITER = 150000;
const MAX_FAILS = 5;
const LOCK_MS = 5 * 60 * 1000;
export const IDLE_MS = 20 * 60 * 1000;

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function pbkdf2(password, saltBytes) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: ITER }, key, 256);
  return b64(bits);
}

export const normUser = (u) => (u || '').trim().toLowerCase();
export const validUsername = (u) => /^[a-z0-9._-]{3,24}$/.test(u);

/** Returns a list of unmet rules (empty = strong enough). */
export function passwordProblems(pw) {
  const p = [];
  if ((pw || '').length < 8) p.push('len');
  if (!/[A-Za-z؀-ۿ]/.test(pw || '')) p.push('letter');
  if (!/\d/.test(pw || '')) p.push('digit');
  return p;
}

export function genCode(len = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const a = crypto.getRandomValues(new Uint8Array(len));
  return [...a].map((x) => chars[x % chars.length]).join('');
}

/**
 * @returns {Promise<{ok:true, account} | {ok:false, error:string}>}
 */
export async function signup({ role, username, password, name, phone, email, childCode, schoolCode, acceptedTerms }) {
  const s = getState();
  const id = normUser(username);
  if (!acceptedTerms) return { ok: false, error: 'terms' };
  if (!validUsername(id)) return { ok: false, error: 'username' };
  if (s.accounts[id]) return { ok: false, error: 'taken' };
  if (passwordProblems(password).length) return { ok: false, error: 'weak' };
  if (!name?.trim()) return { ok: false, error: 'name' };
  if (role === 'parent' && !/^[0-9+\-\s]{7,16}$/.test(phone || '')) return { ok: false, error: 'phone' };

  let studentId = null;
  const hasTeacher = Object.values(s.accounts).some((a) => a.role === 'teacher');
  if (role === 'teacher' && hasTeacher) {
    if (!s.meta.schoolCode || (schoolCode || '').trim().toUpperCase() !== s.meta.schoolCode) return { ok: false, error: 'schoolCode' };
  }
  if (role === 'parent') {
    const stu = s.students.find((x) => x.code === (childCode || '').trim());
    if (!stu) return { ok: false, error: 'childCode' };
    studentId = stu.id;
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const account = {
    id, role, name: name.trim(), phone: (phone || '').trim(), email: (email || '').trim(),
    studentId, salt: b64(salt), hash: await pbkdf2(password, salt),
    createdAt: Date.now(), termsAcceptedAt: Date.now(), failed: 0, lockedUntil: 0,
    logins: [{ ts: Date.now(), ok: true, ua: navigator.userAgent.slice(0, 60) }],
    admin: role === 'teacher' && !hasTeacher,
  };
  actions.saveAccount(account);
  if (account.admin && !s.meta.schoolCode) actions.setSchoolCode(genCode(6));
  return { ok: true, account };
}

export async function login(username, password) {
  const s = getState();
  const id = normUser(username);
  const acc = s.accounts[id];
  // Same message for unknown user and wrong password, so usernames can't be probed.
  if (!acc) { await new Promise((r) => setTimeout(r, 400)); return { ok: false, error: 'wrong' }; }
  if (acc.lockedUntil && acc.lockedUntil > Date.now()) {
    return { ok: false, error: 'locked', minutes: Math.ceil((acc.lockedUntil - Date.now()) / 60000) };
  }
  const hash = await pbkdf2(password, unb64(acc.salt));
  const logins = [...(acc.logins || []), { ts: Date.now(), ok: hash === acc.hash, ua: navigator.userAgent.slice(0, 60) }].slice(-10);
  if (hash !== acc.hash) {
    const failed = (acc.failed || 0) + 1;
    actions.saveAccount({ id, failed, logins, lockedUntil: failed >= MAX_FAILS ? Date.now() + LOCK_MS : 0 });
    return failed >= MAX_FAILS ? { ok: false, error: 'locked', minutes: 5 } : { ok: false, error: 'wrong', left: MAX_FAILS - failed };
  }
  actions.saveAccount({ id, failed: 0, lockedUntil: 0, logins });
  return { ok: true, account: { ...acc, failed: 0 } };
}

export async function changePassword(id, oldPw, newPw) {
  const r = await login(id, oldPw);
  if (!r.ok) return r;
  if (passwordProblems(newPw).length) return { ok: false, error: 'weak' };
  const salt = crypto.getRandomValues(new Uint8Array(16));
  actions.saveAccount({ id, salt: b64(salt), hash: await pbkdf2(newPw, salt) });
  return { ok: true };
}

// Student devices: a 4-digit code from the teacher, rate-limited per device.
const SKEY = 'mysteps-code-tries';
export function studentCodeLogin(code) {
  let t = { n: 0, until: 0 };
  try { t = JSON.parse(localStorage.getItem(SKEY)) || t; } catch (e) { /* ignore */ }
  if (t.until > Date.now()) return { ok: false, error: 'wait', seconds: Math.ceil((t.until - Date.now()) / 1000) };
  const stu = getState().students.find((x) => x.code === code);
  if (!stu) {
    t.n += 1;
    if (t.n >= 5) { t = { n: 0, until: Date.now() + 60000 }; }
    try { localStorage.setItem(SKEY, JSON.stringify(t)); } catch (e) { /* ignore */ }
    return { ok: false, error: 'code' };
  }
  try { localStorage.removeItem(SKEY); } catch (e) { /* ignore */ }
  return { ok: true, student: stu };
}

export { uid };
