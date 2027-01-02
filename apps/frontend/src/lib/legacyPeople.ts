/**
 * People, roles and passwords of the old (single-file) app, kept in the same browser storage
 * («taali2») so that the portal and the embedded old sections always agree.
 * NOTE: this is a local access-level gate (like the old app), not server-side security.
 */
import { uniqueId } from "./uniqueId";
import { newDeviceToken } from "./rememberDevice";
import { clubPrefix, reissueCode } from "./personCode";
import { noteClubEdit, noteClubLogin, removeClubHistory } from "./clubHistory";
export type Role = "z" | "e" | "h" | "m" | "d";
export interface Person { id: string; /** role-based code (CH / LA / AS / DC) */ code?: string; n: string; r: Role; em: string; de: number; ee: number; pw?: string; ph?: string; /** کد ملی (فقط در همین مرورگر) */ nid?: string; /** id of the organization (from the Center's list) this person belongs to */ org?: string; /** hashes of «ورود خودکار» device tokens (never the password) */ dv?: string[] }
interface Assignable { asg?: Record<string, string>; asg4?: Record<string, string> }
interface LegacyState {
  people?: Person[];
  p?: { pw?: string; me?: string; role?: string; ev?: string; [k: string]: unknown };
  decl?: Assignable[];
  projects?: Assignable[];
  [k: string]: unknown;
}

export const ROLE_LABEL: Record<Role, string> = { z: "تدوینگر اظهارنامه", e: "ارزیاب", h: "سرارزیاب", m: "مسئول باشگاه تعالی", d: "داور" };
const ROLE_LEVEL: Record<Role, number> = { z: 1, e: 2, h: 3, m: 3, d: 1 };
/** Minimum level (1 = تدوینگر, 2 = ارزیاب, 3 = سرارزیاب) needed for each old-app section. */
export const SECTION_LEVEL: Record<string, number> = { decl: 1, dform: 1, book: 1, eval: 2, impl: 2, evz: 2, ana: 3, home: 3, out: 3, prefs: 0 };

export const STATE_KEY = "taali2";
const KEY = STATE_KEY;
const SESSION_KEY = "nejat.orgUser";

/** Same hash as the old app, so passwords set in either place work in both. */
export function hp(input: string): string {
  let h1 = 0xdeadbeef ^ 7, h2 = 0x41c6ce57 ^ 7;
  const s = "taali|" + input;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

function read(): LegacyState {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) || "null");
    return x && typeof x === "object" ? (x as LegacyState) : {};
  } catch { return {}; }
}
/** Edits made through the old modules; the signed-in person gets it in the history («تاریخچه») of his or her profile. */
export function mutateState(fn: (s: LegacyState & { people: Person[]; p: NonNullable<LegacyState["p"]> }) => void): void {
  mutate(fn);
  try { const me = currentUser(); if (me && typeof window !== "undefined") noteClubEdit(me.id, window.location.pathname); } catch { /* history is best-effort */ }
}
function mutate(fn: (s: LegacyState & { people: Person[]; p: NonNullable<LegacyState["p"]> }) => void): void {
  const s = read();
  if (!Array.isArray(s.people)) s.people = [];
  s.people = s.people.filter((x) => x && typeof x === "object");
  if (!s.p || typeof s.p !== "object") s.p = {};
  fn(s as LegacyState & { people: Person[]; p: NonNullable<LegacyState["p"]> });
  try { localStorage.setItem(KEY, JSON.stringify(s)); }
  catch { throw new Error("ذخیره‌سازی ناموفق بود (حافظه‌ی مرورگر پر است)."); }
}

const newId = () => uniqueId("q");
export const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
export const rank = (x: Person) => (+x.de || 0) * 2 * (+x.ee || 0);

/** Starting password of the heads (مسئول مرکز تعالی / مسئول باشگاه تعالی); they are asked to change it after the first sign-in. */
export const DEFAULT_HEAD_PASSWORD = "1567";
/** Gives every person without a role-based code one (older data); changes nothing when all have codes. */
export function ensureCodes(): void {
  if (listPeople().every((x) => x.code && x.code.startsWith(clubPrefix(x.r) + "-"))) return;
  try { mutate((s) => { for (const x of s.people) x.code = reissueCode(x.code, clubPrefix(x.r), s.people.filter((y) => y !== x).map((y) => y.code)); }); } catch { /* storage full: codes are shown on the next save */ }
}
export function listPeople(): Person[] { const s = read(); return Array.isArray(s.people) ? s.people.filter((x) => x && typeof x === "object") : []; }
export function hasHead(): boolean { return listPeople().some((x) => x.r === "h" || x.r === "m"); }
const CLUB_SEED_KEY = "nejat.club.headSeed";
/** Adds the default «مسئول باشگاه تعالی سازمان» (password 1567, to be changed after the first sign-in) once; deleting it later is respected. */
export function ensureDefaultClubHead(): void {
  try {
    if (localStorage.getItem(CLUB_SEED_KEY)) return;
    localStorage.setItem(CLUB_SEED_KEY, "1");
    mutate((s) => { if (!s.people.some((x) => x.r === "m")) s.people.push({ id: newId(), n: "مسئول باشگاه تعالی سازمان", r: "m", em: "club-head@example.test", de: 0, ee: 0, pw: hp(DEFAULT_HEAD_PASSWORD) }); });
  } catch { /* storage unavailable */ }
}
const pwOf = (s: LegacyState, x: Person) => (x.r === "h" ? s.p?.pw : x.pw);
export function hasPassword(x: Person): boolean { return !!pwOf(read(), x); }

export function currentUser(): Person | null {
  const id = read().p?.me;
  if (!id || sessionStorage.getItem(SESSION_KEY) !== id) return null;
  return listPeople().find((x) => x.id === id) ?? null;
}
export function levelOf(me: Person | null): number {
  if (!hasHead()) return 3;
  return me ? ROLE_LEVEL[me.r] ?? 1 : 0;
}

/** Called when the gate is shown: nobody is signed in on this tab, so clear the old app's identity as well. */
export function clearIdentity(): void {
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
  const s = read();
  if (s.p && s.p.me) mutate((m) => { m.p.me = ""; m.p.role = ""; });
}

function setIdentity(x: Person): void {
  mutate((s) => { s.p.me = x.id; s.p.role = x.r; s.p.ev = x.n; });
  try { sessionStorage.setItem(SESSION_KEY, x.id); } catch { /* ignore */ }
}

export type LoginResult = { ok: true } | { ok: false; reason: "unknown" | "nopw" | "wrong" };
export function login(id: string, password: string): LoginResult {
  const s = read();
  const x = listPeople().find((p) => p.id === id);
  if (!x) return { ok: false, reason: "unknown" };
  const stored = pwOf(s, x);
  if (!stored) return { ok: false, reason: "nopw" };
  if (hp(password) !== stored) return { ok: false, reason: "wrong" };
  setIdentity(x);
  noteClubLogin(x.id, "login");
  return { ok: true };
}
export function logout(): void { const me = currentUser(); if (me) noteClubLogin(me.id, "logout"); clearIdentity(); }

/** «مرا به خاطر بسپار»: gives this device a random token (only its hash is kept here); the password is never stored. */
export function issueDeviceToken(id: string): string {
  const t = newDeviceToken();
  mutate((s) => { const x = s.people.find((p) => p.id === id); if (x) x.dv = [...(x.dv ?? []), hp(t)].slice(-5); });
  return t;
}
export function revokeDeviceToken(id: string, token: string): void {
  mutate((s) => { const x = s.people.find((p) => p.id === id); if (x && x.dv) x.dv = x.dv.filter((d) => d !== hp(token)); });
}
/** Signs in with a remembered device token; false when it is unknown or was revoked (password change / sign-out). */
export function loginWithToken(id: string, token: string): boolean {
  const x = listPeople().find((p) => p.id === id);
  if (!x || !pwOf(read(), x) || !(x.dv ?? []).includes(hp(token))) return false;
  setIdentity(x);
  noteClubLogin(x.id, "login");
  return true;
}

/** First run: there is no head assessor yet, so the first person becomes one and sets the head password. */
export function createFirstHead(name: string, email: string, password: string, org?: string): void {
  const id = newId();
  mutate((s) => {
    s.people.push({ id, n: name.trim(), r: "h", em: email.trim(), de: 0, ee: 0, ...(org ? { org } : {}) });
    s.p.pw = hp(password);
  });
  const x = listPeople().find((p) => p.id === id);
  if (x) setIdentity(x);
}

export function savePerson(input: { id?: string; n: string; r: Role; em: string; de: number; ee: number; org?: string; nid?: string }): void {
  mutate((s) => {
    const clean = { nid: input.nid?.trim() || undefined, org: input.org || undefined, n: input.n.trim(), r: input.r, em: input.em.trim(), de: Math.max(0, Math.round(+input.de || 0)), ee: Math.max(0, Math.round(+input.ee || 0)) };
    const cur = input.id ? s.people.find((x) => x.id === input.id) : undefined;
    if (cur) {
      if (cur.r === "h" && clean.r !== "h" && s.people.filter((x) => x.r === "h").length === 1) throw new Error("باید دست‌کم یک سرارزیاب باقی بماند.");
      Object.assign(cur, clean);
    } else s.people.push({ id: newId(), ...clean });
    const saved = cur ?? s.people[s.people.length - 1]!;
    try { const me = currentUser(); if (me) noteClubEdit(me.id, "/portal/users"); } catch { /* best-effort */ }
    saved.code = reissueCode(saved.code, clubPrefix(saved.r), s.people.filter((x) => x !== saved).map((x) => x.code));
    if (saved.r === "m" && !saved.pw) saved.pw = hp(DEFAULT_HEAD_PASSWORD);
  });
}
export function removePerson(id: string): void {
  mutate((s) => {
    const x = s.people.find((p) => p.id === id);
    if (!x) return;
    if (x.r === "h" && s.people.filter((p) => p.r === "h").length === 1) throw new Error("آخرین سرارزیاب را نمی‌توان حذف کرد.");
    if (s.p.me === id) throw new Error("نمی‌توانید حساب خودتان را حذف کنید.");
    s.people = s.people.filter((p) => p.id !== id);
  });
  removeClubHistory(id);
}
export function setPassword(id: string, password: string): void {
  if (password.length < 4) throw new Error("رمز باید دست‌کم ۴ نویسه باشد.");
  mutate((s) => {
    const x = s.people.find((p) => p.id === id);
    if (!x) throw new Error("فرد پیدا نشد.");
    if (x.r === "h") s.p.pw = hp(password); else x.pw = hp(password);
    x.dv = [];
  });
}
/** Gives the person the default password (1567); they change it themselves whenever they want. */
export function issuePassword(id: string): string {
  const code = DEFAULT_HEAD_PASSWORD;
  setPassword(id, code);
  return code;
}
export function changeOwnPassword(id: string, oldPw: string, newPw: string): void {
  const s = read(); const x = listPeople().find((p) => p.id === id);
  if (!x) throw new Error("فرد پیدا نشد.");
  if (hp(oldPw) !== pwOf(s, x)) throw new Error("رمز فعلی اشتباه است.");
  setPassword(id, newPw);
}
/** Number of assignments (declaration / evaluation steps) given to a person in the old app. */
export function taskCount(id: string): number {
  const s = read(); let n = 0;
  const walk = (list?: Assignable[]) => (list ?? []).forEach((o) => [o.asg, o.asg4].forEach((m) => Object.values(m ?? {}).forEach((v) => { if (v === id) n++; })));
  walk(s.decl); walk(s.projects);
  return n;
}

export function readState(): LegacyState { return read(); }

/** One person of the club by id (null when missing). */
export function getPerson(id: string): Person | null { return listPeople().find((x) => x.id === id) ?? null; }
