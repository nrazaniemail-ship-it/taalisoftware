/**
 * 360° evaluation of evaluators (ارزشیابی ۳۶۰ درجه) — port of the old app's `EV*` / `ev*` helpers.
 * Data lives in `ev3` of the «taali2» storage: { list, cur, seq, tpl, fm: { [periodId]: { [filler]: record } } }.
 */
import { EV_AXES_DEFAULT, EV_QUESTIONS, EV_YESNO, type EvAxis } from "./legacyEvText";
import { myLevel, persianDate } from "./legacyDecl";
import { listPeople, mutateState, readState, type Person } from "./legacyPeople";

export interface Period { id: string; code: string; name: string; org?: string; orgCode?: string; year?: string; date?: string; open?: number }
interface Score { s?: (string | number)[]; ov?: string | number; sr?: string | number }
export interface FormRecord {
  f1?: { sc?: Record<string, Score>; cm?: string[]; gen?: string; eth?: string };
  f2?: { s?: (string | number)[]; t11?: string; y12?: string; y13?: string; y14?: string; t15?: string; nt?: string };
  ts?: number;
  /** when the filler handed the form in (final submit); 0/absent = still a draft */
  sub?: { f1?: number; f2?: number };
}
export interface LogItem { at: number; name: string; text: string }
interface Ev3 { list: Period[]; cur?: string; seq: number; tpl?: EvAxis[] | null; fm: Record<string, Record<string, FormRecord>>; log?: Record<string, LogItem[]> }
type Root = Record<string, unknown> & { ev3?: Ev3; p?: { me?: string } };

const norm = (e: Partial<Ev3> | undefined): Ev3 => {
  const o = (e && typeof e === "object" ? e : {}) as Ev3;
  if (!Array.isArray(o.list)) o.list = [];
  if (!o.fm || typeof o.fm !== "object") o.fm = {};
  o.seq = +o.seq || 0;
  return o;
};
const root = () => readState() as Root;
const ev = (): Ev3 => norm(root().ev3);
const write = (fn: (e: Ev3) => void) => mutateState((s) => { const r = s as unknown as Root; r.ev3 = norm(r.ev3); fn(r.ev3); });

export { EV_QUESTIONS, EV_YESNO };
export { EV_SCALE } from "./legacyEvText";
export const YESNO_KEYS = EV_YESNO.map((x) => x[0]) as ("y12" | "y13" | "y14")[];

export const evN = (v: unknown): number => { const x = +(v as number); return x >= 1 && x <= 10 ? x : 0; };
export const evM = (a: number[]): number => { const b = a.filter((x) => x > 0); return b.length ? b.reduce((t, x) => t + x, 0) / b.length : 0; };
export const evBand = (v: number): string => (v >= 9 ? "عالی" : v >= 7 ? "خوب" : v >= 5 ? "قابل قبول" : v >= 3 ? "ضعیف" : v > 0 ? "خیلی ضعیف" : "—");

/* ---------- people ---------- */
export const currentMember = (): Person | null => listPeople().find((x) => x.id === root().p?.me) ?? null;
export const isHead = (): boolean => myLevel() >= 3;
/** Heads first, then evaluators (the same order as the old `evAll`). */
export function evaluators(): Person[] { const l = listPeople().filter((x) => x.r === "h" || x.r === "e"); return [...l.filter((x) => x.r === "h"), ...l.filter((x) => x.r !== "h")]; }
export const evaluatorNo = (name: string): number => evaluators().findIndex((x) => x.n === name) + 1;
export const columnsFor = (me: Person | null): Person[] => evaluators().filter((x) => !me || x.n !== me.n);

/* ---------- periods ---------- */
export const listPeriods = (): Period[] => ev().list;
export function currentPeriod(): Period | null { const e = ev(); return e.list.find((x) => x.id === e.cur) ?? e.list[0] ?? null; }
export const selectPeriod = (id: string): void => write((e) => { e.cur = id; });
const yearNow = () => new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", { year: "numeric" }).format(new Date()).replace(/\D/g, "");
export const defaultYear = yearNow;
export function addPeriod(input: { name: string; org: string; orgCode?: string; year?: string }): string {
  const name = input.name.trim(), org = input.org.trim();
  if (!name || !org) throw new Error("عنوان دوره و نام سازمان متقاضی را وارد کنید.");
  const id = "v" + Date.now(), year = (input.year ?? "").replace(/\D/g, "") || yearNow();
  write((e) => { e.list.push({ id, code: `EV-${year}-${String(++e.seq).padStart(3, "0")}`, name, org, orgCode: (input.orgCode ?? "").trim(), year, date: persianDate(), open: 1 }); e.cur = id; });
  return id;
}
export function updatePeriod(id: string, patch: { name?: string; org?: string; orgCode?: string; year?: string }): void {
  write((e) => { const p = e.list.find((x) => x.id === id); if (!p) return; p.name = (patch.name ?? "").trim() || p.name; p.org = (patch.org ?? "").trim(); p.orgCode = (patch.orgCode ?? "").trim(); p.year = (patch.year ?? "").replace(/\D/g, "") || p.year; });
}
export const togglePeriod = (id: string): void => write((e) => { const p = e.list.find((x) => x.id === id); if (p) p.open = p.open === 0 ? 1 : 0; });
export function movePeriod(id: string, d: -1 | 1): void { write((e) => { const i = e.list.findIndex((x) => x.id === id), j = i + d; if (i >= 0 && j >= 0 && j < e.list.length) [e.list[i], e.list[j]] = [e.list[j]!, e.list[i]!]; }); }
export function removePeriod(id: string): void { write((e) => { e.list = e.list.filter((x) => x.id !== id); delete e.fm[id]; if (e.cur === id) e.cur = e.list[0]?.id ?? ""; }); }

/* ---------- template (axes) ---------- */
export function axes(): EvAxis[] { const t = ev().tpl; return Array.isArray(t) && t.length > 0 && t.every((x) => x && typeof x.t === "string" && Array.isArray(x.i)) ? t : EV_AXES_DEFAULT; }
export function saveAxes(rows: { t: string; i: string }[]): void {
  const cur = axes();
  write((e) => { e.tpl = cur.map((s, k) => { const r = rows[k]; const i = (r?.i ?? "").split("\n").map((x) => x.trim()).filter(Boolean); return { t: (r?.t ?? "").trim() || s.t, i: i.length ? i : s.i }; }); });
}
export const resetAxes = (): void => write((e) => { e.tpl = null; });

/* ---------- forms ---------- */
export const getRecord = (pid: string, filler: string): FormRecord | null => { const m = ev().fm[pid]; const r = m?.[filler]; return r && typeof r === "object" ? r : null; };
function withRecord(pid: string, filler: string, fn: (r: FormRecord & { f1: NonNullable<FormRecord["f1"]>; f2: NonNullable<FormRecord["f2"]> }) => void): void {
  write((e) => {
    const m = (e.fm[pid] = e.fm[pid] ?? {}), r = (m[filler] = m[filler] ?? {}) as FormRecord;
    r.f1 = r.f1 && typeof r.f1 === "object" ? r.f1 : {}; r.f1.sc = r.f1.sc && typeof r.f1.sc === "object" ? r.f1.sc : {}; if (!Array.isArray(r.f1.cm)) r.f1.cm = [];
    r.f1.gen = r.f1.gen ?? ""; r.f1.eth = r.f1.eth ?? "";
    r.f2 = r.f2 && typeof r.f2 === "object" ? r.f2 : {}; if (!Array.isArray(r.f2.s)) r.f2.s = [];
    (["t11", "y12", "y13", "y14", "t15", "nt"] as const).forEach((k) => { r.f2![k] = r.f2![k] ?? ""; });
    r.ts = Date.now();
    fn(r as never);
  });
}
const score = (r: NonNullable<FormRecord["f1"]>, n: string): Score => { const q = (r.sc![n] = r.sc![n] ?? {}); if (!Array.isArray(q.s)) q.s = []; q.ov = q.ov ?? ""; q.sr = q.sr ?? ""; return q; };
export const setAxisScore = (pid: string, filler: string, target: string, axis: number, v: string): void => withRecord(pid, filler, (r) => { score(r.f1, target).s![axis] = v; });
export const setOverall = (pid: string, filler: string, target: string, v: string): void => withRecord(pid, filler, (r) => { score(r.f1, target).ov = v; });
export const setSenior = (pid: string, filler: string, target: string, v: string): void => withRecord(pid, filler, (r) => { score(r.f1, target).sr = v; });
export const setAxisComment = (pid: string, filler: string, axis: number, v: string): void => withRecord(pid, filler, (r) => { r.f1.cm![axis] = v; });
export const setForm1Text = (pid: string, filler: string, key: "gen" | "eth", v: string): void => withRecord(pid, filler, (r) => { r.f1[key] = v; });
export const setQuestion = (pid: string, filler: string, i: number, v: string): void => withRecord(pid, filler, (r) => { r.f2.s![i] = v; });
export const setForm2Field = (pid: string, filler: string, key: "t11" | "y12" | "y13" | "y14" | "t15" | "nt", v: string): void => withRecord(pid, filler, (r) => { r.f2[key] = v; });

/* ---------- per-project hand-in and history (period id = evaluation project id) ---------- */
export const markSubmitted = (pid: string, filler: string, which: "f1" | "f2"): void => write((e) => { const r = e.fm[pid]?.[filler]; if (r) r.sub = { ...(r.sub ?? {}), [which]: Date.now() }; });
export const submittedAt = (pid: string, filler: string, which: "f1" | "f2"): number => getRecord(pid, filler)?.sub?.[which] ?? 0;
export const getLog = (pid: string): LogItem[] => [...(ev().log?.[pid] ?? [])].reverse();
export const logAdd = (pid: string, name: string, text: string): void => write((e) => { e.log = e.log ?? {}; e.log[pid] = [...(e.log[pid] ?? []), { at: Date.now(), name, text }]; });
/** Deletes the forms of one filler (or of everybody when filler is null) in a project; the history keeps a line about it. */
export const clearForms = (pid: string, filler: string | null, by: string): void => { write((e) => { if (filler === null) delete e.fm[pid]; else if (e.fm[pid]) delete e.fm[pid][filler]; }); logAdd(pid, by, filler === null ? "همهٔ فرم‌های ارزشیابی این پروژه را حذف کرد." : "فرم‌های ارزشیابی خود را حذف کرد."); };
export const dropProject = (pid: string): void => write((e) => { delete e.fm[pid]; if (e.log) delete e.log[pid]; });

/** Progress of one filler in one period: evaluators rated, (of columns), questions answered. */
export function progress(pid: string, filler: string): { a: number; b: number; g: number } {
  const r = getRecord(pid, filler), cols = columnsFor(currentMember()), T = axes().length;
  let a = 0;
  if (r?.f1?.sc) cols.forEach((c) => { const q = r.f1!.sc![c.n]; if (q && (q.s ?? []).filter(evN).length >= T && evN(q.ov)) a++; });
  return { a, b: cols.length, g: r?.f2?.s ? r.f2.s.filter(evN).length : 0 };
}

/* ---------- results ---------- */
/** null = everything (head); otherwise only the signed-in person's own forms. */
export const visibleFiller = (): string | null => (isHead() ? null : currentMember()?.n ?? "\u0000");
export interface Row { fl: string; en: string; s: number[]; avg: number; ov: number; sr: number; m2: number; o2: number }
export function rows(pid: string, only: string | null): Row[] {
  const m = ev().fm[pid] ?? {}, out: Row[] = [], T = axes();
  Object.keys(m).forEach((fl) => {
    if (only && fl !== only) return;
    const r = m[fl] ?? {}, sc = r.f1?.sc ?? {}, s2 = (r.f2?.s ?? []).map(evN);
    Object.keys(sc).forEach((en) => {
      const q = sc[en] ?? {}, s = T.map((_, k) => evN((q.s ?? [])[k]));
      if (!s.some((x) => x) && !evN(q.ov) && !evN(q.sr)) return;
      out.push({ fl, en, s, avg: evM(s), ov: evN(q.ov), sr: evN(q.sr), m2: evM(s2.slice(0, 9)), o2: s2[9] ?? 0 });
    });
  });
  return out;
}
export interface Aggregate { en: string; n: number; s: number[]; avg: number; ov: number; sr: number }
export function aggregate(rs: Row[]): Aggregate[] {
  const o: Record<string, Row[]> = {}, T = axes().length;
  rs.forEach((r) => { (o[r.en] = o[r.en] ?? []).push(r); });
  return Object.entries(o).map(([en, list]) => ({ en, n: list.length, s: Array.from({ length: T }, (_, k) => evM(list.map((r) => r.s[k]!))), avg: evM(list.map((r) => r.avg)), ov: evM(list.map((r) => r.ov)), sr: evM(list.map((r) => r.sr)) })).sort((x, y) => y.avg - x.avg);
}
export interface Form2Row { fl: string; s: number[]; m2: number; o2: number; g: NonNullable<FormRecord["f2"]> }
export function form2Rows(pid: string, only: string | null): Form2Row[] {
  const m = ev().fm[pid] ?? {};
  return Object.keys(m).filter((fl) => !only || fl === only).map((fl) => { const g = m[fl]?.f2 ?? {}, s = (g.s ?? []).map(evN); return { fl, s, m2: evM(s.slice(0, 9)), o2: s[9] ?? 0, g }; })
    .filter((x) => x.s.some((v) => v) || (["t11", "y12", "y13", "y14", "t15", "nt"] as const).some((k) => x.g[k]));
}
/** Which fillers have handed in which form (head's overview). */
export function receipt(pid: string): { name: string; f1: boolean; f2: boolean }[] {
  return evaluators().map((x) => { const r = getRecord(pid, x.n); return { name: x.n, f1: !!(r?.f1 && Object.keys(r.f1.sc ?? {}).length), f2: !!(r?.f2 && (r.f2.s ?? []).some(evN)) }; });
}
export const storedFormCount = (pid: string): number => Object.keys(ev().fm[pid] ?? {}).length;

/* ---------- File exchange between devices (port of evSend / evImp) ---------- */
export const exchangeName = (title: string, code: string): string => ("Taali-" + title + (code ? "-" + code : "")).replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, "_") + ".json";

/** Period file (head evaluator only) or the current member's own forms. Returns the file or an error message. */
export function buildExchange(kind: "proj" | "form", pid: string): { name: string; text: string; hint: string } | { error: string } {
  const p = ev().list.find((x) => x.id === pid); if (!p) return { error: "دوره پیدا نشد." };
  if (kind === "proj") {
    if (!isHead()) return { error: "فقط سرارزیاب می‌تواند فایل دوره را بسازد." };
    const o = { t: "taali-ev-proj", v: 1, p: { id: p.id, code: p.code, name: p.name, org: p.org, orgCode: p.orgCode, year: p.year, date: p.date }, tpl: ev().tpl ?? null };
    return { name: exchangeName("دوره-ارزشیابی", p.code), text: JSON.stringify(o), hint: "آن را برای ارزیابان بفرستید." };
  }
  const me = currentMember(); if (!me) return { error: "ابتدا در تنظیمات ← نمایه نام خود را انتخاب کنید." };
  const r = getRecord(pid, me.n); if (!r) return { error: "هنوز فرمی تکمیل نکرده‌اید." };
  const o = { t: "taali-ev-form", v: 1, pid: p.id, code: p.code, fl: me.n, rec: r };
  return { name: exchangeName("فرم-ارزشیابی-" + me.n, p.code), text: JSON.stringify(o), hint: "آن را برای سرارزیاب بفرستید." };
}

/** Imports a period or a form file. Returns a user-facing message and whether it succeeded. */
export function importExchange(text: string): { ok: boolean; msg: string } {
  let o: { t?: string; p?: Partial<Period> & { id?: string }; tpl?: unknown; pid?: string; code?: string; fl?: string; rec?: FormRecord };
  try { o = JSON.parse(text); } catch { return { ok: false, msg: "فایل قابل خواندن نیست." }; }
  if (o?.t === "taali-ev-proj" && o.p && o.p.id && typeof o.p.name === "string") {
    const q = o.p; const name = q.name!;
    write((e) => {
      const old = e.list.find((x) => x.id === String(q.id));
      if (old) Object.assign(old, { name: q.name, org: q.org || "", orgCode: q.orgCode || "", year: q.year || old.year });
      else e.list.push({ id: String(q.id), code: String(q.code || ""), name: q.name!, org: q.org || "", orgCode: q.orgCode || "", year: String(q.year || ""), date: q.date || persianDate(), open: 1 });
      if (Array.isArray(o.tpl) && !e.tpl) e.tpl = o.tpl as EvAxis[];
      e.cur = String(q.id);
    });
    return { ok: true, msg: `دوره «${name}» وارد شد.` };
  }
  if (o?.t === "taali-ev-form" && o.rec && o.fl) {
    if (!isHead()) return { ok: false, msg: "دریافت فرم دیگران فقط برای سرارزیاب ممکن است." };
    const q = ev().list.find((x) => x.id === o.pid || x.code === o.code);
    if (!q) return { ok: false, msg: "دوره مربوط به این فرم در این دستگاه نیست." };
    const old = ev().fm[q.id]?.[o.fl];
    if (old && (old.ts || 0) > (o.rec.ts || 0)) return { ok: false, msg: "فرم موجود جدیدتر است و جایگزین نشد." };
    write((e) => { (e.fm[q.id] = e.fm[q.id] ?? {})[String(o.fl)] = o.rec!; });
    return { ok: true, msg: `فرم «${o.fl}» دریافت شد.` };
  }
  return { ok: false, msg: "فایل معتبر نیست." };
}
