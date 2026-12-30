/**
 * Sample work for several years and several companies. The two environments are independent of each other:
 * - env "club": for each company and year the Club does the whole cycle (declaration, field evaluation by the lead assessor,
 *   evaluators' score sets, improvement projects, report cards). Nothing is sent to the Center and no Center data is read.
 * - env "center": for each company and year the Center receives the (self-made) declaration, the team works through the steps and the
 *   head records the final result. No Club data is read or written.
 * All data is fictional. Safe to run twice (finished cycles are skipped).
 */
import { listPeople, mutateState, readState, issuePassword, STATE_KEY } from "./legacyPeople";
import { startBatch } from "./batchStorage";
import { DEMO_STORE_KEY, pauseDemoPersist, saveDemoNow } from "./demoApi";
import { buildClubCycle, ensurePerson } from "./clubSampleCycle";
import { awardText, evaluationCompletion, evaluationScore, getEvaluation, type EvaluationProject } from "./legacyEval";
import { awardOf } from "./excellenceRules";
import { fillCenterEval360 } from "./sampleEval360";
import { SAMPLE_LEAD, SAMPLE_ORG, type Caller } from "./sampleCycle";
import type { ReportDoc } from "./report/model";

export const SAMPLE_YEARS = [1403, 1404, 1405] as const;
interface Company { name: string; code: string; industry: string; base: [number, number, number]; writer: string; e1: string; e2: string }
export const ALL_COMPANIES: Company[] = [
  { name: "فولاد مبارکه اصفهان", code: "ORG-MSC", industry: "فولاد و فلزات", base: [3, 3, 4], writer: "محمد حسینی", e1: "رضا کاظمی", e2: "بهزاد علوی" },
  { name: "فولاد خوزستان", code: "ORG-KSC", industry: "فولاد و فلزات", base: [2, 3, 3], writer: "زهرا صادقی", e1: "مینا اکبری", e2: "نیلوفر رحیمی" },
  { name: "فولاد خراسان", code: "ORG-KHSC", industry: "فولاد و فلزات", base: [2, 2, 3], writer: "امیر طاهری", e1: "سعید نوروزی", e2: "پیمان قاسمی" },
  { name: "فولاد هرمزگان", code: "ORG-HSC", industry: "فولاد و فلزات", base: [2, 3, 3], writer: "فاطمه جلالی", e1: "لیلا شریفی", e2: "شیرین فتحی" },
  { name: "فولاد اکسین خوزستان", code: "ORG-OXIN-KH", industry: "فولاد و فلزات", base: [2, 2, 3], writer: "علی‌اکبر مرادی", e1: "سعیده کریمی", e2: "حمید بهرامی" },
  { name: "فولاد کاوه جنوب", code: "ORG-KJS", industry: "فولاد و فلزات", base: [2, 3, 3], writer: "کیانوش آرین", e1: "سمیرا دهقان", e2: "مهدی پوررضا" },
  { name: "فولاد سپیدان فارس", code: "ORG-SFS", industry: "فولاد و فلزات", base: [3, 3, 3], writer: "ندا ملکی", e1: "آرش حیدری", e2: "الهام صالحی" },
  { name: "فولاد آلیاژی ایران", code: "ORG-AIS", industry: "فولاد و فلزات", base: [2, 2, 3], writer: "بابک زارعی", e1: "مهسا توکلی", e2: "کوروش منصوری" },
  { name: "فولاد غرب آسیا", code: "ORG-WAS", industry: "فولاد و فلزات", base: [3, 3, 4], writer: "پریسا عباسی", e1: "فرهاد ایمانی", e2: "یلدا نجفی" },
  { name: "فولاد پارسیان یزد", code: "ORG-PYS", industry: "فولاد و فلزات", base: [2, 3, 3], writer: "داریوش کیانی", e1: "شادی رستمی", e2: "وحید سلیمی" },
];
/** The default sample: the first five companies. */
export const SAMPLE_COMPANIES: Company[] = ALL_COMPANIES.slice(0, 5);
export const MAX_YEARS = 6;
export const MAX_COMPANIES = ALL_COMPANIES.length;
/** Every cycle adds about 70 KB to the browser storage and the run gets slower as data grows, so years × companies is capped. */
export const MAX_CYCLES = 30;
/** The last `n` Persian years ending with 1405 (3 → 1403, 1404, 1405). */
export const yearsFor = (n: number): number[] => { const k = Math.max(1, Math.min(MAX_YEARS, Math.round(n) || 1)); return Array.from({ length: k }, (_, i) => 1405 - k + 1 + i); };

export interface MultiYearRow { company: string; year: number; score: number; award: string; sent: boolean; completed: boolean; note?: string }
export interface MultiYearResult { rows: MultiYearRow[]; clubCycles: number; centerCycles: number; skipped: number; logins: { name: string; role: string; code: string }[] }
export type Progress = (message: string) => void;

interface Dir { id: string; userId: string; fullName: string; roles: string[]; isActive: boolean }
interface Proj { id: string; title: string; status: string }
interface Org { id: string; displayName?: string; legalName: string }

const fa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);
const slug = (code: string) => code.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const doc = (title: string, lines: string[][]): ReportDoc => ({ title, file: title, blocks: [{ k: "h", level: 1, text: title }, { k: "table", head: ["مورد", "شرح"], rows: lines }] });
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export interface MultiYearOptions { yearCount?: number; companyCount?: number; /** which environment the sample is made in (the two never touch each other) */ env?: "club" | "center" }

export async function runMultiYearSample(call: Caller, headId: string | undefined, progress: Progress = () => undefined, options: MultiYearOptions = {}): Promise<MultiYearResult> {
  const batch = startBatch([STATE_KEY, DEMO_STORE_KEY]);
  pauseDemoPersist(true);
  const checkpoint = async () => { saveDemoNow(); batch.flush(); await new Promise<void>((resolve) => setTimeout(resolve, 0)); };
  try { return await runInBatch(call, headId, progress, options, checkpoint); }
  finally { try { pauseDemoPersist(false); } finally { batch.stop(); } }
}

async function runInBatch(call: Caller, headId: string | undefined, progress: Progress, options: MultiYearOptions, checkpoint: () => Promise<void>): Promise<MultiYearResult> {
  const YEARS = yearsFor(options.yearCount ?? SAMPLE_YEARS.length);
  const COMPANIES = ALL_COMPANIES.slice(0, Math.max(1, Math.min(MAX_COMPANIES, Math.round(options.companyCount ?? 5) || 1)));
  const logins: MultiYearResult["logins"] = [];
  if (YEARS.length * COMPANIES.length > MAX_CYCLES) throw new Error(`حاصل‌ضرب تعداد سال در تعداد شرکت باید حداکثر ${MAX_CYCLES} باشد (حافظهٔ مرورگر محدود است).`);

  const env = options.env ?? "center";
  const inCenter = env === "center";
  const orgOf = new Map<string, Org>();
  let dir: Dir[] = [];
  let head: string | undefined;
  let leads: Dir[] = [], pool: Dir[] = [];
  if (inCenter) {
  // ---- Center: companies, their excellence officers and the assessor pool
  progress("ساخت سازمان‌ها و مسئولان تعالی در مرکز…");
  let orgs = await call<Org[]>("/organizations");
  dir = await call<Dir[]>("/center/directory");
  const mkPerson = async (fullName: string, email: string, type: string, roles: string[], roleLabel: string): Promise<Dir> => {
    const p = await call<Dir>("/center/directory", { method: "POST", body: { fullName, email, directoryType: type } });
    for (const roleCode of roles) await call(`/center/directory/${p.id}/roles`, { method: "POST", body: { roleCode, action: "grant" } });
    const c = await call<{ code: string }>(`/center/directory/${p.id}/credentials/issue`, { method: "POST", body: {} });
    logins.push({ name: fullName, role: roleLabel, code: c.code });
    return { ...p, roles };
  };
  for (const c of COMPANIES) {
    let org = orgs.find((o) => (o.displayName ?? o.legalName) === c.name || o.legalName === c.name);
    if (!org) {
      const officer = await mkPerson(`مسئول تعالی ${c.name}`, `${slug(c.code)}.officer@example.test`, "excellence_officer", ["excellence_officer"], `مسئول تعالی ${c.name}`);
      org = await call<Org>("/center/organizations", { method: "POST", body: { displayName: c.name, code: c.code, industry: c.industry, sizeCategory: "large", excellenceOfficerId: officer.userId } });
    }
    orgOf.set(c.name, org);
  }
  orgs = await call<Org[]>("/organizations");
  dir = await call<Dir[]>("/center/directory");
  let razani = dir.find((p) => p.fullName === SAMPLE_LEAD);
  if (!razani) razani = await mkPerson(SAMPLE_LEAD, "nabiollah.razani@example.test", "assessor", ["assessor", "lead_assessor"], "سرارزیاب");
  dir = await call<Dir[]>("/center/directory");
  head = headId || dir.find((p) => p.isActive && p.roles.includes("center_head"))?.id;
  if (!head) throw new Error("مسئول مرکز تعالی در دایرکتوری یافت نشد؛ نمونه‌کار برای پذیرش اظهارنامه به او نیاز دارد.");
  const byName = (n: string): Dir => {
    const p = dir.find((x) => x.fullName === n && x.isActive);
    if (!p) throw new Error(`کاربر «${n}» در دایرکتوری مرکز یافت نشد؛ داده‌ی پیش‌فرض برنامه کامل نیست.`);
    return p;
  };
  leads = [byName(SAMPLE_LEAD), byName("سارا احمدی"), byName("علی رضایی")];
  pool = [byName("سارا احمدی"), byName("علی رضایی"), byName("مریم کاظمی"), byName("حسین نوری"), byName("نرگس فرهادی"), byName(SAMPLE_LEAD)];
  }

  // ---- Club: one cycle per company and year (oldest year first)
  const club = new Map<string, { declId: string; evId: string; score: number; award: string; completion: number }>();
  let clubCycles = 0;
  const clubRows: MultiYearRow[] = [];
  if (!inCenter) {
  const hadHead = listPeople().some((x) => x.r === "h");
  const prev = readState().p as { me?: string; role?: string; ev?: string } | undefined;
  const keep = { me: prev?.me ?? "", role: prev?.role ?? "", ev: prev?.ev ?? "" };
  const lead = ensurePerson(SAMPLE_LEAD, "h", "nabiollah.razani@example.test", "", 12, 6);
  if (!hadHead) logins.push({ name: lead.n, role: "سرارزیاب (باشگاه)", code: issuePassword(lead.id) });
  // «خودارزیابی قبلی» evaluations made by older versions of this sample (they had no text) are removed
  clearClubSample(COMPANIES.map((c) => c.name), YEARS.flatMap((y) => COMPANIES.map((c) => `ارزیابی ${fa(y - 1)} ${c.name} (خودارزیابی قبلی)`)));
  mutateState((s) => { s.p.me = lead.id; s.p.role = "h"; s.p.ev = lead.n; });
  try {
    for (const year of YEARS) {
      for (const c of COMPANIES) {
        const declName = `اظهارنامه ${c.name} ${fa(year)}`;
        const evalName = `ارزیابی ${c.name} ${fa(year)}`;
        const now = readState() as { decl?: { id: string; name: string }[]; projects?: { id: string; name: string }[] };
        const existing = (now.decl ?? []).find((d) => d.name === declName);
        const ev = (now.projects ?? []).find((d) => d.name === evalName);
        const whole = !!ev && evaluationCompletion(getEvaluation(ev.id) as EvaluationProject) >= 100;
        if (existing && whole) continue;
        // a cycle left half-done by an interrupted run is removed and built again
        if (existing || ev) clearClubSample([c.name], [declName, evalName]);
        progress(`باشگاه — ${c.name} — ${fa(year)}`);
        await checkpoint();
        const orgId = "";
        const writer = ensurePerson(c.writer, "z", `${slug(c.code)}.writer@example.test`, orgId, 3, 3);
        const e1 = ensurePerson(c.e1, "e", `${slug(c.code)}.evaluator1@example.test`, orgId, 6, 4);
        const e2 = ensurePerson(c.e2, "e", `${slug(c.code)}.evaluator2@example.test`, orgId, 5, 4);
        const yi = Math.max(0, Math.min(2, 2 - (1405 - year)));
        const out = buildClubCycle({ orgName: c.name, year, lead, writer, e1, e2, base: c.base[yi]! });
        club.set(`${c.name}|${year}`, { declId: out.declId, evId: out.evId, score: out.score, award: out.award, completion: out.completion });
        clubCycles++;
      }
    }
  } finally {
    mutateState((s) => { s.p.me = keep.me; s.p.role = keep.role; s.p.ev = keep.ev; });
  }
  // every cycle (new or done earlier) is listed with its score
  const st = readState() as { decl?: { id: string; name: string }[]; projects?: { id: string; name: string }[] };
  for (const year of YEARS) for (const c of COMPANIES) {
    const hit = club.get(`${c.name}|${year}`);
    const e = (st.projects ?? []).find((x) => x.name === `ارزیابی ${c.name} ${fa(year)}`);
    const ev = e ? getEvaluation(e.id) : null;
    const score = hit?.score ?? (ev ? evaluationScore(ev) : 0);
    clubRows.push({ company: c.name, year, score, award: hit?.award ?? (ev ? awardText(ev) : ""), sent: false, completed: false, note: hit ? undefined : "از پیش وجود داشت" });
  }
  }

  // ---- Center: the cycles, each with a declaration made here (nothing comes from the Club)
  const rows: MultiYearRow[] = [];
  let centerCycles = 0, skipped = 0, n = 0;
  let projects = inCenter ? await call<Proj[]>("/center/projects") : [];
  if (!inCenter) return { rows: clubRows, clubCycles, centerCycles: 0, skipped: clubRows.filter((r) => r.note).length, logins };
  for (const year of YEARS) {
    for (const [ci, c] of COMPANIES.entries()) {
      const title = `ارزیابی تعالی ${fa(year)} — ${c.name}`;
      const yi0 = Math.max(0, Math.min(2, 2 - (1405 - year)));
      const found = sampleFacts(c, year, ci, yi0);
      const old = projects.find((p) => p.title === title);
      if (old) { skipped++; rows.push({ company: c.name, year, score: found?.score ?? 0, award: found?.award ?? "", sent: true, completed: old.status === "completed", note: "از پیش وجود داشت" }); continue; }
      progress(`مرکز — ${c.name} — ${fa(year)}`);
      await checkpoint();
      const org = orgOf.get(c.name)!;
      const leadDir = leads[n % 3]!;
      const others = pool.filter((p) => p.userId !== leadDir.userId);
      const team = [0, 1, 2].map((k) => others[(n + k) % others.length]!);
      n++;
      const project = await call<Proj>("/center/projects", { method: "POST", body: { organizationId: org.id, title, year, leadAssessorId: leadDir.userId, assessorIds: team.map((a) => a.userId) } });
      projects = [project, ...projects];

      // the declaration is received (made here), the Center head accepts it
      const sub = await call<{ id: string }>("/org/submissions", { method: "POST", orgId: org.id, body: { projectId: project.id, kind: "statement", title: `اظهارنامه ${c.name} ${fa(year)}`, payload: found.statement } });
      await call(`/center/submissions/${sub.id}/review`, { method: "POST", body: { decision: "accept", actorId: head } });

      // individual assessment reports of the team
      const score = found.score;
      const reportScores = [score - 14, score + 8, score - 3, score];
      for (const [i, a] of [...team, leadDir].entries()) {
        await call(`/center/projects/${project.id}/assessor-reports`, { method: "POST", body: { actorId: a.id, doc: doc(`گزارش ارزیابی — ${a.fullName}`, [["سازمان", c.name], ["سال", fa(year)], ["جمع‌بندی", "نقاط قوت و فرصت‌های بهبود بر پایه‌ی اظهارنامه"]]), summary: { evalName: `${c.name} ${fa(year)}`, level: "m", score: clamp(reportScores[i]!, 0, 1000), completion: 100, award: "" } } });
      }
      for (const index of [2, 1, 3, 4, 5, 6]) await call(`/center/projects/${project.id}/steps`, { method: "POST", body: { actorId: leadDir.id, index, state: "finish" } });

      // the field-evaluation report, accepted by the head
      const sent = true;
      const fs = await call<{ id: string }>("/org/submissions", { method: "POST", orgId: org.id, body: { projectId: project.id, kind: "assessment", title: `گزارش ارزیابی میدانی ${c.name} ${fa(year)}`, payload: found.field } });
      await call(`/center/submissions/${fs.id}/review`, { method: "POST", body: { decision: "accept", actorId: head } });

      // the lead assessor evaluates the team, then the head records the result
      const detail = await call<{ axes: unknown[]; assessors: { userId: string }[] }>(`/center/projects/${project.id}/assessor-eval`);
      const byAssessor = Object.fromEntries(detail.assessors.map((a, i) => [a.userId, { s: detail.axes.map(() => 7 + ((i + ci) % 3)), ov: 8, note: "همکاری مؤثر و گزارش دقیق" }]));
      await call(`/center/projects/${project.id}/assessor-eval`, { method: "POST", body: { actorId: leadDir.id, byAssessor, strengths: "تحلیل دقیق شواهد و رعایت زمان‌بندی", submitted: true } });
      await call(`/center/projects/${project.id}/evaluation-report`, { method: "POST", body: { actorId: leadDir.id, doc: doc(`گزارش ارزشیابی — ${c.name} ${fa(year)}`, [["سرارزیاب", leadDir.fullName], ["نتیجه", "ارزیابان معیارها را مؤثر به‌کار بستند"]]) } });
      await fillCenterEval360(call, project.id, [leadDir.id, ...team.map((x) => x.id)], ci);
      const total = clamp(Math.round(score), 0, 1000);
      const enablers = Math.round(total * 0.55);
      await call(`/center/projects/${project.id}/result`, { method: "POST", body: { level: "m", enablers, results: total - enablers, kpPct: clamp(Math.round(total / 12 + 5), 20, 95) } });
      rows.push({ company: c.name, year, score: total, award: found.award, sent, completed: true });
      centerCycles++;
    }
  }
  return { rows, clubCycles, centerCycles, skipped, logins };
}

/** Facts of one Center sample cycle, made here from the company's base level (no Club data involved). */
function sampleFacts(c: Company, year: number, ci: number, yi: number): { score: number; award: string; statement: unknown; field: unknown } {
  const score = Math.min(960, 380 + c.base[yi]! * 70 + ((ci * 7 + yi * 13) % 30));
  const enablers = Math.round(score * 0.55);
  return {
    score, award: awardOf({ level: "m", score }).label,
    statement: { نوع: "اظهارنامهٔ نمونه", سازمان: c.name, سال: fa(year), خلاصه: `اظهارنامهٔ فرضی ${c.name} برای چرخهٔ ${fa(year)}؛ داده‌ها نمونه‌اند.` },
    field: { نوع: "گزارش ارزیابی میدانی نمونه", سازمان: c.name, سال: fa(year), امتیاز: score, توانمندسازها: enablers, نتایج: score - enablers },
  };
}

/** People made for the single-company sample. */
const SINGLE_CAST = ["کامبیز نیک‌زاد", "آزاده سلطانی", "رضا بیات"];
export const allSampleOrgNames = (): string[] => [...new Set([...ALL_COMPANIES.map((c) => c.name), SAMPLE_ORG])];

export interface ClearCenterResult { organizations: number; projects: number; submissions: number; people: number }
/** Center: removes every sample organization with its projects, documents and the people made for them (old and multi-year samples alike). */
export function clearCenterSample(call: Caller, names: string[] = allSampleOrgNames()): Promise<ClearCenterResult> {
  const officers = names.map((n) => `مسئول تعالی ${n}`).concat("مسئول تعالی فولاد اکسین");
  return call<ClearCenterResult>("/center/sample/reset", { method: "POST", body: { orgNames: names, personNames: [SAMPLE_LEAD, ...officers] } });
}

export interface ClearClubResult { declarations: number; evaluations: number; baskets: number; people: number }
/** Club: removes the sample declarations, evaluations, improvement baskets, report-card marks and the people made for them. */
export function clearClubSample(names: string[] = allSampleOrgNames(), exact?: string[]): ClearClubResult {
  const hit = (v: unknown) => typeof v === "string" && (exact ? exact.includes(v) : names.some((n) => v.includes(n)));
  const out: ClearClubResult = { declarations: 0, evaluations: 0, baskets: 0, people: 0 };
  const cast = [...ALL_COMPANIES.filter((c) => names.includes(c.name)).flatMap((c) => [c.writer, c.e1, c.e2]), ...(names.includes(SAMPLE_ORG) ? SINGLE_CAST : [])];
  mutateState((raw) => {
    const s = raw as unknown as Record<string, unknown> & { people: { id: string; n: string; r: string; em: string }[]; p: { me?: string; role?: string; ev?: string } };
    const list = (k: string) => (Array.isArray(s[k]) ? (s[k] as { id: string; name?: string; ev?: string; own?: string }[]) : []);
    const obj = (k: string) => ((s[k] && typeof s[k] === "object" ? s[k] : {}) as Record<string, unknown>);
    const goneDecl = new Set(list("decl").filter((d) => hit(d.name)).map((d) => d.id));
    const goneEval = new Set(list("projects").filter((d) => hit(d.name)).map((d) => d.id));
    const goneBasket = new Set(list("ib").filter((b) => goneEval.has(b.ev ?? "") || (!exact && hit(b.name))).map((b) => b.id));
    const usedByGone = JSON.stringify([...goneBasket].map((id) => obj("ibd")[id]));
    s.decl = list("decl").filter((d) => !goneDecl.has(d.id));
    s.projects = list("projects").filter((d) => !goneEval.has(d.id));
    s.ib = list("ib").filter((b) => !goneBasket.has(b.id));
    for (const [k, ids] of [["dd", goneDecl], ["d", goneEval], ["ibd", goneBasket]] as const) {
      const o = obj(k); for (const id of ids) delete o[id]; s[k] = o;
    }
    const keptBaskets = JSON.stringify(Object.values(obj("ibd")));
    s.mgrs = list("mgrs").filter((m) => !(usedByGone.includes(m.id) && !keptBaskets.includes(m.id)));
    if (goneDecl.has(String(s.dzp))) s.dzp = "";
    if (goneEval.has(String(s.cur))) s.cur = "";
    if (goneBasket.has(String(s.ibp))) s.ibp = "";
    if (exact) { out.declarations = goneDecl.size; out.evaluations = goneEval.size; out.baskets = goneBasket.size; return; }
    for (const k of ["evp", "zvp"]) { const o = obj(k); for (const n of [...cast, SAMPLE_LEAD]) delete o[n]; s[k] = o; }
    // people made for the samples (never the last head, never someone still owning other work)
    const owners = new Set([...list("decl"), ...list("projects"), ...list("ib")].map((x) => x.own));
    const madeBy = (x: { em: string; n: string }) => x.em.endsWith("@example.test") && (cast.includes(x.n) || x.n === SAMPLE_LEAD);
    const heads = s.people.filter((x) => x.r === "h" || x.r === "m");
    for (const x of [...s.people]) {
      if (!madeBy(x) || owners.has(x.id) || x.id === s.p.me) continue;
      if ((x.r === "h" || x.r === "m") && heads.filter((h) => h.id !== x.id).length === 0) continue;
      s.people = s.people.filter((y) => y.id !== x.id); out.people++;
    }
    out.declarations = goneDecl.size; out.evaluations = goneEval.size; out.baskets = goneBasket.size;
  });
  return out;
}
