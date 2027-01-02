/* In-memory sample backend for open (demo) mode. Resets on page reload. */

import { newDeviceToken } from "./rememberDevice";
import { MANUAL_STEPS, PROJECT_STEP_TITLES, isStepState, progressOf, stepStates, type StepState } from "./projectSteps";

import { hp, DEFAULT_HEAD_PASSWORD } from "./legacyPeople";
import { centerPrefix, reissueCode } from "./personCode";
import { AWARD_LEVELS, awardKey, awardOf } from "./excellenceRules";
import { latestRanks, rankCycle, type RankEntry, type RankedEntry } from "./rankings";
import { CENTER_DEFAULT, CENTER_LOCKED, CENTER_SECTIONS, mergeMatrix, type AccessMatrix } from "./accessMatrix";
import { EV_AXES_DEFAULT, EV_QUESTIONS, EV_YESNO } from "./legacyEvText";
import type { ReportDoc } from "./report/model";

type Json = Record<string, unknown>;
interface Init { method?: string; body?: unknown; orgId?: string | null }

let counter = 100;
const uid = (prefix: string) => `${prefix}-${++counter}`;
const now = () => new Date().toISOString();
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

interface Org { id: string; code: string; legalName: string; displayName: string; status: string; industry: string | null; sizeCategory: string | null; logo?: string | null; excellenceOfficerId?: string | null; /** Persian year the organization was registered in the Center. */ createdYear?: number }
interface LoginEvent { personId: string; at: string; kind: "login" | "logout" }
interface Person {
  /** hashes of the device tokens of «ورود خودکار» (never the password) */
  devices?: string[];
  id: string; userId: string; directoryCode: string; fullName: string; email: string | null; phone: string | null;
  directoryType: string; specialties: string[]; experienceYears: number | null; qualificationStatus: string;
  isActive: boolean; credentialStatus: string; roles: string[];
  organizationId?: string | null; pwHash?: string; nationalId?: string | null;
}
interface Member { userId: string; fullName: string; role: "lead_assessor" | "assessor" }
/** A member of the project's jury («کمیته داوران») or scientific committee («کمیته علمی»). */
interface CommitteeMember { userId: string; fullName: string }
/** Final result of a finished assessment: «m» = full 1000-point model, «c» = commitment-certificate level (score out of 100). */
interface ProjectResult { level: "m" | "c"; score: number; enablers?: number; results?: number; kpPct?: number; completedAt: string }
/** One lead assessor's evaluation of the assessors of one project (a «project card» kept in the lead's profile). Scores are 1–10. */
interface AssessorScore { s: (number | null)[]; ov: number | null; sr: number | null; note: string }
interface AssessorEval { byAssessor: Record<string, AssessorScore>; strengths: string; submitted: boolean; updatedAt: string }
/** Evaluation report that an assessor / lead assessor chose to send to the project's card. `backup` is the project backup file text the head can import in the Club. */
interface AssessorReport { sentAt: string; summary: { evalName: string; level: string; score: number; completion: number; award: string }; doc: ReportDoc | null }
/** The lead assessor's evaluation report (about the assessors), sent to the project card. */
interface EvalReportRec { sentAt: string; doc: ReportDoc }
/** Form 1 filled by one assessor about the other team members (lead assessor included). The lead assessor's own form 1 is `assessorEval`. */
interface PeerForm { sc: Record<string, AssessorScore>; cm: string[]; gen: string; eth: string; submitted: boolean; updatedAt: string }
/** Form 2: the survey about the national award, filled by the lead assessor and every assessor. */
interface Survey { s: (number | null)[]; t11: string; y12: string; y13: string; y14: string; t15: string; nt: string; submitted: boolean; updatedAt: string }
/** One line of the project's evaluation history shown on the project card. */
interface EvalLogItem { at: string; userId: string; fullName: string; text: string; /** zero-based project step the edit belongs to */ step?: number }
/** Tenth step of a project: the document is generated, then approved by the Center head, then saved. `snapshot` is the JSON copy kept in the system. */
interface ArchiveRec { generatedAt?: string; approvedAt?: string; approvedBy?: string; savedAt?: string; savedTo?: string; snapshot?: string; checksum?: string }
interface Project {
  id: string; code: string; title: string; status: string; organizationId: string; organizationName: string;
  modelTitle: string; modelVersion: string; team: Member[]; jury?: CommitteeMember[]; scientific?: CommitteeMember[]; result?: ProjectResult; assessorEval?: AssessorEval; reports?: Record<string, AssessorReport>; evaluationReport?: EvalReportRec; archive?: ArchiveRec; stepMarks?: Record<string, StepState>; peerEval?: Record<string, PeerForm>; survey?: Record<string, Survey>; evalLog?: EvalLogItem[]; kind?: "evaluation";
}
interface Submission {
  id: string; kind: "statement" | "assessment"; title: string; status: "pending" | "accepted" | "returned";
  organizationId: string; organizationName: string; projectId: string; projectCode: string; projectTitle: string;
  submittedAt: string; submittedByName: string; payloadSha256: string; reviewNote: string | null;
  /** How the declaration reached the Center: sent from the Club, or uploaded by the organization's excellence officer. */
  source?: "club" | "upload"; payload?: unknown; file?: { name: string; type: string; size: number; dataUrl: string };
}
interface OrgUser { userId: string; organizationId: string; directoryCode: string; fullName: string; email: string | null; phone: string | null; isActive: boolean; roles: string[]; credentialStatus: string }

const orgs: Org[] = [
  { createdYear: 1404, id: "org-1", code: "ORG-001", legalName: "شرکت نمونه‌ی صنعتی آرمان", displayName: "صنعتی آرمان", status: "active", industry: "تولید صنعتی", sizeCategory: "large", logo: null, excellenceOfficerId: "u-7" },
  { createdYear: 1403, id: "org-2", code: "ORG-002", legalName: "مؤسسه‌ی فناوری پارس", displayName: "فناوری پارس", status: "active", industry: "فناوری اطلاعات", sizeCategory: "medium" },
  { createdYear: 1403, id: "org-3", code: "ORG-003", legalName: "بیمارستان نمونه‌ی مهر", displayName: "بیمارستان مهر", status: "active", industry: "سلامت", sizeCategory: "medium" },
  { createdYear: 1404, id: "org-4", code: "ORG-004", legalName: "دانشگاه نمونه‌ی البرز", displayName: "دانشگاه البرز", status: "active", industry: "آموزش", sizeCategory: "large" },
];
const person = (n: number, fullName: string, roles: string[], type: string, specialties: string[]): Person => ({
  id: `p-${n}`, userId: `u-${n}`, directoryCode: `DR-${String(n).padStart(3, "0")}`, fullName,
  email: `user${n}@example.test`, phone: null, directoryType: type, specialties, experienceYears: 5 + n,
  qualificationStatus: "qualified", isActive: true, credentialStatus: "none", roles,
});
const people: Person[] = [
  person(1, "سارا احمدی", ["assessor", "lead_assessor"], "assessor", ["راهبرد", "رهبری"]),
  person(2, "علی رضایی", ["assessor", "lead_assessor"], "assessor", ["فرایندها"]),
  person(3, "مریم کاظمی", ["assessor"], "assessor", ["منابع انسانی"]),
  person(4, "حسین نوری", ["assessor"], "assessor", ["مشتریان"]),
  person(5, "نرگس فرهادی", ["assessor"], "assessor", ["نتایج کلیدی"]),
  person(6, "کامران یوسفی", [], "center_staff", []),
  { ...person(7, "رضا مرادی", ["excellence_officer"], "excellence_officer", ["مسئول تعالی سازمان"]), organizationId: "org-1" },
];
const team = (lead: string, a: [string, string, string]): Member[] => {
  const byId = (id: string) => people.find((p) => p.userId === id)!;
  return [
    { userId: lead, fullName: byId(lead).fullName, role: "lead_assessor" },
    ...a.map((id) => ({ userId: id, fullName: byId(id).fullName, role: "assessor" as const })),
  ];
};
const projects: Project[] = [
  { id: "prj-1", code: "PRJ-1405-001", title: "ارزیابی تعالی ۱۴۰۵ — صنعتی آرمان", status: "assessment_in_progress", organizationId: "org-1", organizationName: "صنعتی آرمان", modelTitle: "مدل تعالی سازمانی", modelVersion: "1.0", team: team("u-1", ["u-3", "u-4", "u-5"]) },
  { id: "prj-2", code: "PRJ-1405-002", title: "ارزیابی تعالی ۱۴۰۵ — فناوری پارس", status: "statement_in_progress", organizationId: "org-2", organizationName: "فناوری پارس", modelTitle: "مدل تعالی سازمانی", modelVersion: "1.0", team: team("u-2", ["u-3", "u-4", "u-5"]) },
  { id: "prj-3", code: "PRJ-1405-003", title: "ارزیابی تعالی ۱۴۰۵ — بیمارستان مهر", status: "draft", organizationId: "org-3", organizationName: "بیمارستان مهر", modelTitle: "مدل تعالی سازمانی", modelVersion: "1.0", team: team("u-1", ["u-2", "u-4", "u-5"]) },
];
const done = (n: number, year: number, org: Org, lead: string, a: [string, string, string], result: Omit<ProjectResult, "completedAt">, daysAgo: number): Project => ({
  id: `prj-${n}`, code: `PRJ-${year}-${String(n).padStart(3, "0")}`, title: `ارزیابی تعالی ${year} — ${org.displayName}`, status: "completed",
  organizationId: org.id, organizationName: org.displayName, modelTitle: "مدل تعالی سازمانی", modelVersion: "1.0", team: team(lead, a), result: { ...result, completedAt: ago(daysAgo) },
});
projects.push(
  done(4, 1404, orgs[3]!, "u-2", ["u-1", "u-3", "u-4"], { level: "m", score: 655, enablers: 330, results: 325, kpPct: 46 }, 200),
  done(5, 1404, orgs[0]!, "u-1", ["u-2", "u-3", "u-5"], { level: "m", score: 742, enablers: 380, results: 362, kpPct: 58 }, 190),
  done(6, 1404, orgs[1]!, "u-2", ["u-3", "u-4", "u-5"], { level: "m", score: 548, enablers: 280, results: 268, kpPct: 44 }, 180),
  done(7, 1404, orgs[2]!, "u-1", ["u-3", "u-4", "u-5"], { level: "m", score: 462, enablers: 240, results: 222, kpPct: 40 }, 170),
  done(8, 1403, orgs[2]!, "u-2", ["u-3", "u-4", "u-5"], { level: "m", score: 318, enablers: 170, results: 148, kpPct: 35 }, 420),
  done(9, 1403, orgs[1]!, "u-1", ["u-3", "u-4", "u-5"], { level: "c", score: 72 }, 400),
);
const seedDoc = (title: string, project: string): ReportDoc => ({ title, file: "sample", blocks: [{ k: "h", level: 2, text: title }, { k: "p", text: `پروژه: ${project}` }, { k: "p", text: "این گزارش نمونه برای نمایش در نسخهٔ آزمایشی است.", muted: true }] });
const evalSeed = (a: string[], base: number): AssessorEval => ({
  byAssessor: Object.fromEntries(a.map((id, i) => [id, { s: EV_AXES_DEFAULT.map((_, k) => Math.min(10, base + ((i + k) % 3))), ov: Math.min(10, base + 1), sr: null, note: "" }])),
  strengths: "همکاری تیمی و رعایت منشور اخلاقی مناسب بود.", submitted: true, updatedAt: ago(150),
});
for (const pr of projects) if (pr.id === "prj-4" || pr.id === "prj-5") pr.assessorEval = evalSeed(pr.team.filter((t) => t.role === "assessor").map((t) => t.userId), pr.id === "prj-4" ? 7 : 8);
for (const pr of projects) if (pr.id === "prj-5") {
  const [lead, a1] = [pr.team[0]!, pr.team[1]!];
  pr.reports = {
    [lead.userId]: { sentAt: ago(185), summary: { evalName: pr.title, level: "m", score: 742, completion: 100, award: "تندیس زرین" }, doc: seedDoc("گزارش بازخورد ارزیابی", pr.title) },
    [a1.userId]: { sentAt: ago(186), summary: { evalName: pr.title, level: "m", score: 735, completion: 100, award: "تندیس زرین" }, doc: seedDoc("گزارش بازخورد ارزیابی", pr.title) },
  };
  pr.evaluationReport = { sentAt: ago(184), doc: seedDoc("گزارش ارزشیابی ارزیابان", pr.title) };
}
const submissions: Submission[] = [
  { id: "sub-1", kind: "statement", title: "اظهارنامه‌ی سازمان — نسخه ۱", status: "accepted", organizationId: "org-1", organizationName: "صنعتی آرمان", projectId: "prj-1", projectCode: "PRJ-1405-001", projectTitle: projects[0]!.title, submittedAt: ago(20), submittedByName: "مسئول تعالی آرمان", payloadSha256: "a".repeat(64), reviewNote: null },
  { id: "sub-2", kind: "statement", title: "اظهارنامه‌ی سازمان — نسخه ۱", status: "pending", organizationId: "org-2", organizationName: "فناوری پارس", projectId: "prj-2", projectCode: "PRJ-1405-002", projectTitle: projects[1]!.title, submittedAt: ago(2), submittedByName: "مسئول تعالی پارس", payloadSha256: "b".repeat(64), reviewNote: null },
  { id: "sub-3", kind: "assessment", title: "گزارش ارزیابی میدانی", status: "returned", organizationId: "org-1", organizationName: "صنعتی آرمان", projectId: "prj-1", projectCode: "PRJ-1405-001", projectTitle: projects[0]!.title, submittedAt: ago(8), submittedByName: "مسئول تعالی آرمان", payloadSha256: "c".repeat(64), reviewNote: "شواهد معیار ۳ تکمیل شود." },
];
const orgUsers: OrgUser[] = [
  { userId: "ou-1", organizationId: "org-1", directoryCode: "OU-001", fullName: "مسئول تعالی آرمان", email: "officer@arman.example.test", phone: null, isActive: true, roles: ["organization_excellence_officer"], credentialStatus: "active" },
  { userId: "ou-2", organizationId: "org-1", directoryCode: "OU-002", fullName: "کارشناس اظهارنامه", email: "editor@arman.example.test", phone: null, isActive: true, roles: ["statement_editor"], credentialStatus: "temporary" },
  { userId: "ou-3", organizationId: "org-2", directoryCode: "OU-003", fullName: "مسئول تعالی پارس", email: "officer@pars.example.test", phone: null, isActive: true, roles: ["organization_excellence_officer"], credentialStatus: "active" },
];

const loginLog: LoginEvent[] = [];
/** Award cycles (دوره جایزه تعالی سازمانی): one per assessment year; a project belongs to the cycle of its year. */
interface Cycle { id: string; name: string; year: number; createdAt: string }
const cycles: Cycle[] = [];
/** Evaluation projects created by hand in «ارزشیابی» (not tied to an assessment project's card). */
const evalProjects: Project[] = [];
const allP = () => [...projects, ...evalProjects];

// ---- persistence: the sample data survives reloads and is shared by the Center and the organization portal
const STORE_KEY = "nejat.demo.v2";
let centerAccess: AccessMatrix | null = null;
try {
  const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null") as { orgs?: Org[]; people?: Person[]; projects?: Project[]; submissions?: Submission[]; orgUsers?: OrgUser[]; loginLog?: LoginEvent[]; cycles?: Cycle[]; evalProjects?: Project[]; access?: AccessMatrix; counter?: number } | null;
  if (saved) {
    if (Array.isArray(saved.orgs)) orgs.splice(0, orgs.length, ...saved.orgs);
    if (Array.isArray(saved.people)) people.splice(0, people.length, ...saved.people);
    if (Array.isArray(saved.projects)) projects.splice(0, projects.length, ...saved.projects);
    if (Array.isArray(saved.submissions)) submissions.splice(0, submissions.length, ...saved.submissions);
    if (Array.isArray(saved.orgUsers)) orgUsers.splice(0, orgUsers.length, ...saved.orgUsers);
    if (Array.isArray(saved.loginLog)) loginLog.splice(0, loginLog.length, ...saved.loginLog);
    if (Array.isArray(saved.cycles)) cycles.splice(0, cycles.length, ...saved.cycles);
    if (Array.isArray(saved.evalProjects)) evalProjects.splice(0, evalProjects.length, ...saved.evalProjects);
    if (saved.access) centerAccess = saved.access;
    if (typeof saved.counter === "number") counter = Math.max(counter, saved.counter);
  }
} catch { /* ignore a broken saved copy */ }
/** The old built-in demo organizations (آرمان، پارس، مهر، البرز) and their projects/documents are not shipped any more: only the sample cycle in Settings → «نمونه‌کار» makes data. Tests keep them (flag set in the test setup) and old saved copies are cleaned on load. */
const OLD_SEED_ORGS = new Set(["org-1", "org-2", "org-3", "org-4"]);
const keepOldSeed = (globalThis as { __NEJAT_OLD_SEED__?: boolean }).__NEJAT_OLD_SEED__ === true;
const purgeOldSeed = () => {
  if (keepOldSeed) return;
  const drop = <T,>(arr: T[], bad: (x: T) => boolean) => { for (let k = arr.length - 1; k >= 0; k--) if (bad(arr[k]!)) arr.splice(k, 1); };
  const oldProjects = new Set(projects.filter((x) => OLD_SEED_ORGS.has(x.organizationId)).map((x) => x.id));
  drop(projects, (x) => oldProjects.has(x.id));
  drop(submissions, (x) => OLD_SEED_ORGS.has(x.organizationId) || oldProjects.has(x.projectId));
  drop(orgUsers, (x) => OLD_SEED_ORGS.has(x.organizationId));
  drop(orgs, (x) => OLD_SEED_ORGS.has(x.id));
  drop(people, (x) => x.id === "p-7" && x.organizationId === "org-1");
};
purgeOldSeed();
/** The Center head («مسئول مرکز تعالی») is the only one who may open the user directory. Older saved data has none: give the role to whoever already signs in as the Center manager so nobody is locked out. */
export const CENTER_HEAD = "center_head";
(() => {
  // every Center manager (role «کارشناس نجات») with a password is a head; if nobody is, the first person with a password is
  for (const x of people) if (x.pwHash && x.roles.includes("nejat_expert") && !x.roles.includes(CENTER_HEAD)) x.roles.push(CENTER_HEAD);
  if (people.some((x) => x.roles.includes(CENTER_HEAD)) || !people.some((x) => x.pwHash)) return;
  people.find((x) => x.pwHash)?.roles.push(CENTER_HEAD);
})();

/** Default «مسئول مرکز تعالی سازمانی» account (password 1567, to be changed after the first sign-in). Added once; deleting it later is respected. */
const HEAD_SEED_KEY = "nejat.demo.headSeed";
try {
  if (!localStorage.getItem(HEAD_SEED_KEY)) {
    if (!people.some((x) => x.id === "p-head")) people.push({ id: "p-head", userId: "u-head", directoryCode: "DR-HEAD", fullName: "مسئول مرکز تعالی سازمانی", email: "center-head@example.test", phone: null, directoryType: "center_staff", specialties: [], experienceYears: null, qualificationStatus: "qualified", isActive: true, credentialStatus: "temporary", roles: [CENTER_HEAD], pwHash: hp(DEFAULT_HEAD_PASSWORD) });
    localStorage.setItem(HEAD_SEED_KEY, "1");
  }
} catch { /* storage unavailable: the first-run screen still works */ }
/** Role-based code (HD / LA / AS / EO / ST): kept while the role is unchanged, re-issued when it changes. */
const recode = (p: Person) => { p.directoryCode = reissueCode(p.directoryCode, centerPrefix(p.roles, p.directoryType), people.filter((x) => x !== p).map((x) => x.directoryCode)); };
for (const x of people) recode(x);
const persist = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify({ orgs, people, projects, submissions, orgUsers, loginLog, cycles, evalProjects, access: centerAccess ?? undefined, counter })); } catch { /* storage full */ } };

class DemoError extends Error {}
/** Assessment work (reports, evaluation, final result) opens only after the Center accepted the declaration. */
const ASSESSMENT_OPEN = new Set(["assessment_in_progress", "consensus", "completed"]);
const NEED_ACCEPTED = "ارزیابی پس از پذیرش اظهارنامه توسط مرکز ممکن است.";
const assessmentOpen = (status: string): boolean => ASSESSMENT_OPEN.has(status);
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const pub = (p: Person) => { const { pwHash, ...rest } = p; void pwHash; return rest; };
/** Every issued password is the default 1567 (demo only); people change it themselves after the first sign-in. */
const newCode = () => DEFAULT_HEAD_PASSWORD;
const orgOf = (id: string) => orgs.find((o) => o.id === id);
const isOfficer = (p: Person) => p.roles.includes("excellence_officer") || p.directoryType === "excellence_officer";
const officerOf = (o: Org | undefined) => { const p = o?.excellenceOfficerId ? people.find((x) => x.userId === o.excellenceOfficerId) : undefined; return p ? { userId: p.userId, fullName: p.fullName } : null; };
const jalaliYear = (d = new Date()): number => Number(new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", { year: "numeric" }).format(d).replace(/\D/g, ""));
/** Registration year: stored, else the year of its earliest project, else this year. */
const regYear = (o: Org): number => o.createdYear ?? (Math.min(...projects.filter((p) => p.organizationId === o.id).map((p) => Number(/^PRJ-(\d{4})-/.exec(p.code)?.[1] ?? 9999)), jalaliYear()));
const withCount = (o: Org) => ({ ...o, registeredYear: regYear(o), projectCount: projects.filter((p) => p.organizationId === o.id).length, excellenceOfficer: officerOf(o) });
const faDigits = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);
const projectYear = (p: Project): number => { const y = Number(/PRJ-(\d{4})-/.exec(p.code)?.[1]); return y >= 1380 && y <= 1500 ? y : 1405; };
const cycleName = (year: number) => `جایزه تعالی سازمانی - ${faDigits(year)}`;
/** Every year that has a live project has a cycle card (created on demand, named after the year). */
const ensureCycles = () => {
  for (const y of new Set(projects.filter((x) => x.status !== "cancelled").map(projectYear))) if (!cycles.some((c) => c.year === y)) cycles.push({ id: uid("cyc"), name: cycleName(y), year: y, createdAt: now() });
};
const liveIn = (year: number) => projects.filter((x) => x.status !== "cancelled" && projectYear(x) === year);
const cycleOut = (c: Cycle) => { const l = liveIn(c.year); return { ...c, projectCount: l.length, completed: l.filter((x) => x.status === "completed").length, organizations: new Set(l.map((x) => x.organizationId)).size }; };
/** Filled 360° evaluation forms of a project: one form 1 (or lead part) and one survey per team member. */
const evalCounts = (p: Project): { done: number; total: number; state: StepState } => {
  const total = p.team.length * 2;
  const done = Object.values(p.peerEval ?? {}).filter((x) => x.submitted).length + (p.assessorEval?.submitted ? 1 : 0) + Object.values(p.survey ?? {}).filter((x) => x.submitted).length;
  const started = done > 0 || !!p.assessorEval || Object.keys(p.peerEval ?? {}).length > 0 || Object.keys(p.survey ?? {}).length > 0;
  return { done, total, state: total > 0 && done >= total ? "finish" : started ? "process" : "wait" };
};
/** Validates «lead + exactly 3 distinct assessors» and returns the team. */
const teamFrom = (leadId: string, ids: string[]): Member[] => {
  const lead = people.find((p) => p.userId === leadId && p.roles.includes("lead_assessor"));
  const assessors = ids.map((id) => people.find((p) => p.userId === id && p.roles.includes("assessor")));
  if (!lead || ids.length !== 3 || assessors.some((a) => !a) || new Set([lead.userId, ...ids]).size !== 4) throw new DemoError("تیم باید یک سرارزیاب و سه ارزیاب متفاوت باشد.");
  return [{ userId: lead.userId, fullName: lead.fullName, role: "lead_assessor" }, ...assessors.map((a) => ({ userId: a!.userId, fullName: a!.fullName, role: "assessor" as const }))];
};
/** Validates a committee of exactly 3 distinct active people (`role` = required directory role, or null for «any user»). */
const committeeFrom = (raw: unknown, role: string | null, label: string): CommitteeMember[] => {
  const ids = Array.isArray(raw) ? raw.map(String) : [];
  const list = ids.map((id) => people.find((p) => p.userId === id && p.isActive && (!role || p.roles.includes(role))));
  if (ids.length !== 3 || new Set(ids).size !== 3 || list.some((x) => !x)) throw new DemoError(`${label} باید دقیقاً سه نفر متفاوت${role ? " با نقش داور" : ""} باشد.`);
  return list.map((x) => ({ userId: x!.userId, fullName: x!.fullName }));
};
const projOut = (p: Project) => { const o = orgOf(p.organizationId); const { reports, stepMarks, archive, ...rest } = p; void reports; const ev = evalCounts(p); const steps = stepStates(p.status, stepMarks, ev.state, archive?.savedAt ? "finish" : archive?.generatedAt ? "process" : "wait"); return { ...rest, archive: archive ? { generatedAt: archive.generatedAt, approvedAt: archive.approvedAt, approvedBy: archive.approvedBy, savedAt: archive.savedAt, savedTo: archive.savedTo, checksum: archive.checksum, hasSnapshot: !!archive.snapshot } : null, year: projectYear(p), steps, progress: progressOf(steps), eval360: { done: ev.done, total: ev.total }, organizationLogo: o?.logo ?? null, officer: officerOf(o) }; };
/** A submission without its heavy content (payload / uploaded file); `hasFile` tells whether a file is attached. */
const subOut = (x: Submission) => { const { payload, file, ...rest } = x; void payload; return { ...rest, source: x.source ?? "club", hasFile: !!file }; };
const UPLOAD_MAX = 1_000_000;
/** Document kinds the Center receives: the declaration (before assessment) and the field-assessment report (after the declaration is accepted). */
const checkKind = (raw: unknown, projectStatus: string, projectId: string): "statement" | "assessment" => {
  const kind = raw === undefined ? "statement" : raw;
  if (kind !== "statement" && kind !== "assessment") throw new DemoError("نوع سند نامعتبر است؛ اظهارنامه یا گزارش ارزیابی میدانی.");
  if (kind === "statement" && assessmentOpen(projectStatus)) throw new DemoError("اظهارنامهٔ این پروژه پذیرفته شده و ارزیابی آغاز شده است؛ ارسال مجدد ممکن نیست.");
  if (kind === "assessment" && !assessmentOpen(projectStatus)) throw new DemoError("گزارش ارزیابی میدانی پس از پذیرش اظهارنامه توسط مرکز قابل ارسال است.");
  if (submissions.some((x) => x.projectId === projectId && x.kind === kind && x.status === "pending")) throw new DemoError(kind === "statement" ? "برای این پروژه اظهارنامه‌ی در انتظار بررسی وجود دارد." : "برای این پروژه گزارش ارزیابی میدانی در انتظار بررسی وجود دارد.");
  return kind;
};
const UPLOAD_EXT = /\.(pdf|docx?)$/i;
const isReviewer = (p: Person) => p.roles.includes(CENTER_HEAD) || p.roles.includes("nejat_expert");
const LOGO_MAX = 400_000;


/** A report document received from the browser: must look like a ReportDoc and stay reasonably small. */
const asDoc = (v: unknown): ReportDoc | null => {
  if (!v || typeof v !== "object") return null;
  const d = v as ReportDoc;
  if (typeof d.title !== "string" || typeof d.file !== "string" || !Array.isArray(d.blocks) || d.blocks.length > 5000) return null;
  return JSON.stringify(d).length <= 1_500_000 ? d : null;
};
const nScore = (v: unknown): number | null => { const x = typeof v === "number" ? v : Number(v); return v !== null && v !== "" && Number.isFinite(x) && x >= 1 && x <= 10 ? x : null; };
const isLeadOf = (pr: Project, userId: string) => pr.team.some((t) => t.userId === userId && t.role === "lead_assessor");
const evalFilled = (pr: Project) => {
  const as = pr.team.filter((t) => t.role === "assessor"); const e = pr.assessorEval;
  const done = as.filter((t) => { const r = e?.byAssessor[t.userId]; return !!r && r.s.length === EV_AXES_DEFAULT.length && r.s.every((v) => v !== null); }).length;
  const all = as.flatMap((t) => e?.byAssessor[t.userId]?.s ?? []).filter((v): v is number => v !== null);
  return { filled: done, total: as.length, avg: all.length ? Math.round((all.reduce((a, b) => a + b, 0) / all.length) * 100) / 100 : 0 };
};
const evalCard = (pr: Project) => {
  const lead = pr.team.find((t) => t.role === "lead_assessor");
  return { projectId: pr.id, kind: pr.kind ?? "project", code: pr.code, title: pr.title, organizationName: pr.organizationName, status: pr.status, leadUserId: lead?.userId ?? "", leadId: people.find((x) => x.userId === lead?.userId)?.id ?? "", leadName: lead?.fullName ?? "", ...evalFilled(pr), submitted: !!pr.assessorEval?.submitted, updatedAt: pr.assessorEval?.updatedAt ?? null };
};

// ---- evaluation (ارزشیابی) of one project: form 1 by the lead and by each assessor, form 2 survey, overall results, history on the card
const isMember = (pr: Project, userId: string) => pr.team.some((t) => t.userId === userId);
const stateOf = (started: boolean, done: boolean): "none" | "draft" | "done" => (done ? "done" : started ? "draft" : "none");
/** The project step an edit belongs to, read from its text: 10th (archive), 9th (360° evaluation) or 2nd (individual study report). */
const stepOfText = (text: string): number | undefined => (text.includes("(گام ۱۰)") ? 9 : /ارزشیابی|نظرسنجی/.test(text) ? 8 : text.includes("گزارش ارزیابی") ? 1 : undefined);
const evalLogAdd = (pr: Project, actor: Person, text: string, step: number | undefined = stepOfText(text)) => { (pr.evalLog ??= []).push({ at: now(), userId: actor.userId, fullName: actor.fullName, text, ...(step === undefined ? {} : { step }) }); };
/** The person logged in (actorId) and the person the forms belong to: the head may fill and edit the forms of a team member (asId). */
const actingAs = (body: Json): { login: Person | undefined; subject: Person | undefined } => {
  const login = people.find((x) => x.id === str(body.actorId) && x.isActive);
  const as = str(body.asId);
  return { login, subject: as && login?.roles.includes(CENTER_HEAD) ? people.find((x) => x.id === as && x.isActive) : login };
};
const logAs = (pr: Project, login: Person, subject: Person, text: string) => evalLogAdd(pr, login, login === subject ? text : `${text} (به نام ${subject.fullName})`);
const scoreFilled = (r: AssessorScore | undefined) => !!r && r.s.length === EV_AXES_DEFAULT.length && r.s.every((v) => v !== null) && r.ov !== null;
const surveyDone = (v: Survey | undefined) => !!v?.submitted;
const mean = (a: (number | null)[]) => { const b = a.filter((x): x is number => x !== null); return b.length ? b.reduce((t, x) => t + x, 0) / b.length : 0; };
const eval360Card = (pr: Project, p: Person) => {
  const head = p.roles.includes(CENTER_HEAD); const lead = isLeadOf(pr, p.userId); const member = isMember(pr, p.userId);
  const peerStarted = !!pr.peerEval?.[p.userId]; const mineS = pr.survey?.[p.userId];
  return {
    ...evalCard(pr), myRole: head && !member ? "head" : lead ? "lead_assessor" : "assessor", open: assessmentOpen(pr.status),
    parts: {
      lead: lead ? stateOf(!!pr.assessorEval, !!pr.assessorEval?.submitted) : null,
      peer: member && !lead ? stateOf(peerStarted, !!pr.peerEval?.[p.userId]?.submitted) : null,
      survey: member ? stateOf(!!mineS, surveyDone(mineS)) : null,
    },
    peerDone: Object.values(pr.peerEval ?? {}).filter((x) => x.submitted).length + (pr.assessorEval?.submitted ? 1 : 0),
    surveyDone: Object.values(pr.survey ?? {}).filter((x) => x.submitted).length, members: pr.team.length,
  };
};
/** A member still has evaluation work to do: the project is open for it and at least one of his forms is not submitted. Once all are submitted the card leaves his «ارزشیابی» and profile. */
const evalPending = (pr: Project, p: Person): boolean => {
  if (pr.status === "cancelled" || !isMember(pr, p.userId) || !assessmentOpen(pr.status)) return false;
  const { lead, peer, survey } = eval360Card(pr, p).parts;
  return [lead, peer, survey].some((x) => x !== null && x !== "done");
};
const eval360Results = (pr: Project) => {
  const nameOf = (u: string) => pr.team.find((t) => t.userId === u)?.fullName ?? u;
  const surveyOf = (u: string) => { const v = pr.survey?.[u]; return v?.submitted ? { m2: mean(v.s.slice(0, 9)), o2: v.s[9] ?? 0 } : { m2: 0, o2: 0 }; };
  const rows: { fillerId: string; filler: string; fillerRole: string; targetId: string; target: string; s: (number | null)[]; avg: number; ov: number; sr: number; m2: number; o2: number }[] = [];
  const add = (fillerId: string, forms: Record<string, AssessorScore>) => {
    const fl = pr.team.find((t) => t.userId === fillerId); if (!fl) return;
    for (const [tid, r] of Object.entries(forms)) { const sv = surveyOf(fillerId); rows.push({ fillerId, filler: fl.fullName, fillerRole: fl.role, targetId: tid, target: nameOf(tid), s: r.s, avg: mean(r.s), ov: r.ov ?? 0, sr: r.sr ?? 0, m2: sv.m2, o2: sv.o2 }); }
  };
  const lead = pr.team.find((t) => t.role === "lead_assessor");
  if (lead && pr.assessorEval?.submitted) add(lead.userId, pr.assessorEval.byAssessor);
  for (const [fid, f] of Object.entries(pr.peerEval ?? {})) if (f.submitted) add(fid, f.sc);
  const targets = [...new Set(rows.map((r) => r.targetId))].map((tid) => {
    const list = rows.filter((r) => r.targetId === tid);
    return { targetId: tid, target: nameOf(tid), n: list.length, s: EV_AXES_DEFAULT.map((_, k) => mean(list.map((r) => r.s[k] ?? null))), avg: mean(list.map((r) => r.avg || null)), ov: mean(list.map((r) => r.ov || null)), sr: mean(list.map((r) => r.sr || null)) };
  });
  const surveys = pr.team.filter((t) => surveyDone(pr.survey?.[t.userId])).map((t) => { const v = pr.survey![t.userId]!; return { userId: t.userId, fullName: t.fullName, role: t.role, s: v.s, m2: mean(v.s.slice(0, 9)), o2: v.s[9] ?? 0, t11: v.t11, y12: v.y12, y13: v.y13, y14: v.y14, t15: v.t15, nt: v.nt }; });
  return { rows, targets, surveys, surveyMean: mean(surveys.map((x) => x.m2 || null)), surveyOverall: mean(surveys.map((x) => x.o2 || null)) };
};
const eval360Detail = (pr: Project, actor: Person) => {
  const head = actor.roles.includes(CENTER_HEAD); const lead = isLeadOf(pr, actor.userId); const member = isMember(pr, actor.userId);
  const others = pr.team.filter((t) => t.userId !== actor.userId).map((t) => ({ userId: t.userId, fullName: t.fullName, role: t.role }));
  return {
    ...eval360Card(pr, actor), axes: EV_AXES_DEFAULT, questions: EV_QUESTIONS, yesNo: EV_YESNO,
    team: pr.team, memberList: pr.team.map((t) => ({ personId: people.find((x) => x.userId === t.userId)?.id ?? "", userId: t.userId, fullName: t.fullName, role: t.role })), targets: others, isLead: lead, isMember: member, isHead: head,
    peer: member && !lead ? pr.peerEval?.[actor.userId] ?? null : null,
    leadEval: lead ? evalDetail(pr).eval : null, leadAssessors: lead ? evalDetail(pr).assessors : [],
    survey: member ? pr.survey?.[actor.userId] ?? null : null,
    results: head ? eval360Results(pr) : null,
  };
};
/** Ranking entries of one cycle (year): every team member of every live project, with the project's award level and his or her evaluation score. */
const rankingEntries = (year: number): RankEntry[] => {
  const out: RankEntry[] = [];
  for (const pr of liveIn(year)) {
    const key = pr.result ? awardKey(awardOf(pr.result)) : null;
    const targets = eval360Results(pr).targets;
    for (const t of pr.team) {
      const tg = targets.find((x) => x.targetId === t.userId);
      out.push({ userId: t.userId, fullName: t.fullName, role: t.role, projectId: pr.id, projectTitle: pr.title, organizationName: pr.organizationName, award: key, score: tg ? Math.round(tg.ov * 100) / 100 : 0 });
    }
  }
  return out;
};
const rankRows = (year: number): RankedEntry[] => rankCycle(rankingEntries(year));
const awardTitle = (k: string | null) => (k === null ? "بدون نتیجه" : AWARD_LEVELS.find((x) => x.key === k)?.title ?? "بدون سطح");
/** Everything a person edited in projects (from the projects' logs), newest first: used by the sign-in calendar of the profile. */
const editsOf = (userId: string) => allP().flatMap((pr) => (pr.evalLog ?? []).filter((e) => e.userId === userId).map((e) => ({ at: e.at, projectId: pr.id, projectTitle: pr.title, step: e.step ?? null, text: e.text }))).sort((a, b) => b.at.localeCompare(a.at));
/** Rank history of one person: one line per cycle and role, newest first. */
const rankHistoryOf = (userId: string) => {
  ensureCycles();
  return cycles.slice().sort((a, b) => b.year - a.year).flatMap((c) => rankRows(c.year).filter((r) => r.userId === userId).map((r) => ({ cycleId: c.id, cycleName: c.name, year: c.year, role: r.role, rank: r.rank, award: awardTitle(r.award), score: r.score, projectTitle: r.projectTitle })));
};
const evalDetail = (pr: Project) => ({
  ...evalCard(pr), axes: EV_AXES_DEFAULT,
  assessors: pr.team.filter((t) => t.role === "assessor").map((t) => ({ userId: t.userId, fullName: t.fullName })),
  eval: pr.assessorEval ?? { byAssessor: {}, strengths: "", submitted: false, updatedAt: null },
});

function scopeOrg(init: Init): string {
  const id = init.orgId ?? "";
  if (!orgOf(id)) throw new DemoError("سازمان انتخاب نشده است.");
  return id;
}

function route(method: string, path: string, query: URLSearchParams, init: Init): unknown {
  const body = (init.body && typeof init.body === "object" ? init.body : {}) as Json;
  let m: RegExpMatchArray | null;

  // ---- security page (2FA needs a real server)
  if (path.startsWith("/auth/native/mfa")) return { available: false, enabled: false, recoveryCodesLeft: 0 };

  // ---- center sign-in gate (local, like the portal's)
  if (path === "/center/gate/people" && method === "GET") return people.filter((p) => p.isActive).map((p) => ({ id: p.id, fullName: p.fullName, hasPassword: !!p.pwHash }));
  if (path === "/center/gate/login" && method === "POST") {
    const p = people.find((x) => x.id === str(body.personId) && x.isActive);
    if (!p) throw new DemoError("کاربر یافت نشد.");
    if (!p.pwHash) throw new DemoError("برای این کاربر هنوز رمزی تعیین نشده است.");
    if (hp(String(body.password ?? "")) !== p.pwHash) throw new DemoError("رمز اشتباه است.");
    loginLog.push({ personId: p.id, at: now(), kind: "login" });
    const out: { id: string; fullName: string; roles: string[]; deviceToken?: string } = { id: p.id, fullName: p.fullName, roles: [...p.roles] };
    if (body.remember === true) { const t = newDeviceToken(); p.devices = [...(p.devices ?? []), hp(t)].slice(-5); out.deviceToken = t; }
    return out;
  }
  if (path === "/center/gate/resume" && method === "POST") {
    const p = people.find((x) => x.id === str(body.personId) && x.isActive);
    if (!p || !p.pwHash || !(p.devices ?? []).includes(hp(String(body.token ?? "")))) throw new DemoError("ورود خودکار منقضی شده است؛ دوباره وارد شوید.");
    loginLog.push({ personId: p.id, at: now(), kind: "login" });
    return { id: p.id, fullName: p.fullName, roles: [...p.roles] };
  }
  if ((m = path.match(/^\/center\/gate\/me\/([^/]+)$/)) && method === "GET") {
    const p = people.find((x) => x.id === m![1] && x.isActive); if (!p) throw new DemoError("کاربر یافت نشد.");
    return { id: p.id, fullName: p.fullName, roles: [...p.roles] };
  }
  if (path === "/center/gate/password" && method === "POST") {
    const p = people.find((x) => x.id === str(body.personId) && x.isActive); if (!p) throw new DemoError("کاربر یافت نشد.");
    if (!p.pwHash || hp(String(body.oldPassword ?? "")) !== p.pwHash) throw new DemoError("رمز فعلی اشتباه است.");
    const np = String(body.newPassword ?? ""); if (np.length < 4) throw new DemoError("رمز باید دست‌کم ۴ نویسه باشد.");
    p.pwHash = hp(np); p.credentialStatus = "active"; p.devices = []; return { ok: true };
  }
  if (path === "/center/gate/logout" && method === "POST") {
    const p = people.find((x) => x.id === str(body.personId));
    if (p) { loginLog.push({ personId: p.id, at: now(), kind: "logout" }); if (body.token) p.devices = (p.devices ?? []).filter((d) => d !== hp(String(body.token))); }
    return { ok: true };
  }
  if (path === "/center/gate/first" && method === "POST") {
    if (people.some((p) => p.pwHash)) throw new DemoError("مدیر مرکز قبلاً تعریف شده است.");
    const fullName = str(body.fullName), email = str(body.email).toLowerCase(), password = String(body.password ?? "");
    if (!fullName || !email) throw new DemoError("نام و ایمیل الزامی است.");
    if (password.length < 4) throw new DemoError("رمز باید دست‌کم ۴ نویسه باشد.");
    let p = people.find((x) => x.email === email);
    if (!p) {
      p = { id: uid("p"), userId: uid("u"), directoryCode: `DR-${String(people.length + 1).padStart(3, "0")}`, fullName, email, phone: null, directoryType: "center_staff", specialties: [], experienceYears: null, qualificationStatus: "qualified", isActive: true, credentialStatus: "active", roles: [], organizationId: null };
      people.push(p);
    }
    if (!p.roles.includes("nejat_expert")) p.roles.push("nejat_expert");
    if (!p.roles.includes(CENTER_HEAD)) p.roles.push(CENTER_HEAD);
    p.pwHash = hp(password); p.credentialStatus = "active";
    recode(p);
    loginLog.push({ personId: p.id, at: now(), kind: "login" });
    return { id: p.id, fullName: p.fullName, roles: [...p.roles] };
  }

  // ---- center: remove the sample cycles (organizations by name, their projects, documents and the people made only for them)
  if (path === "/center/sample/reset" && method === "POST") {
    const names = Array.isArray(body.orgNames) ? (body.orgNames as unknown[]).map(str).filter(Boolean) : [];
    const personNames = Array.isArray(body.personNames) ? (body.personNames as unknown[]).map(str).filter(Boolean) : [];
    const gone = orgs.filter((o) => names.includes(o.displayName ?? "") || names.includes(o.legalName));
    const ids = new Set(gone.map((o) => o.id));
    const officers = new Set(gone.map((o) => o.excellenceOfficerId).filter((v): v is string => !!v));
    const count = { organizations: gone.length, projects: 0, submissions: 0, people: 0 };
    for (let k = projects.length - 1; k >= 0; k--) if (ids.has(projects[k]!.organizationId)) { projects.splice(k, 1); count.projects++; }
    for (let k = submissions.length - 1; k >= 0; k--) if (ids.has(submissions[k]!.organizationId)) { submissions.splice(k, 1); count.submissions++; }
    for (let k = orgUsers.length - 1; k >= 0; k--) if (ids.has(orgUsers[k]!.organizationId)) orgUsers.splice(k, 1);
    for (let k = orgs.length - 1; k >= 0; k--) if (ids.has(orgs[k]!.id)) orgs.splice(k, 1);
    for (let k = people.length - 1; k >= 0; k--) {
      const x = people[k]!;
      const made = (officers.has(x.userId) || personNames.includes(x.fullName)) && (x.email ?? "").endsWith("@example.test");
      if (!made || x.roles.includes(CENTER_HEAD) || projects.some((pr) => pr.team.some((t) => t.userId === x.userId))) continue;
      if (orgs.some((o) => o.excellenceOfficerId === x.userId)) continue;
      for (let j = loginLog.length - 1; j >= 0; j--) if (loginLog[j]!.personId === x.id) loginLog.splice(j, 1);
      people.splice(k, 1); count.people++;
    }
    return count;
  }

  // ---- center: organizations
  if (path === "/center/organizations" && method === "GET") return orgs.map(withCount);
  if ((m = path.match(/^\/center\/organizations\/([^/]+)$/)) && (method === "PATCH" || method === "DELETE")) {
    const o = orgOf(m[1]!); if (!o) throw new DemoError("سازمان یافت نشد.");
    if (method === "DELETE") {
      if (projects.some((p) => p.organizationId === o.id) || submissions.some((x) => x.organizationId === o.id)) throw new DemoError("سازمانی که پروژه یا سند دارد حذف نمی‌شود؛ می‌توانید آن را غیرفعال کنید.");
      orgs.splice(orgs.indexOf(o), 1);
      return { ok: true };
    }
    const code = str(body.code); const displayName = str(body.displayName);
    if (body.displayName !== undefined && !displayName) throw new DemoError("نام سازمان الزامی است.");
    if (code && orgs.some((x) => x !== o && x.code.toLowerCase() === code.toLowerCase())) throw new DemoError("این کد سازمان قبلاً ثبت شده است.");
    if (code) o.code = code;
    if (displayName) { o.displayName = displayName; for (const pr of projects) if (pr.organizationId === o.id) pr.organizationName = displayName; }
    if (body.legalName !== undefined) o.legalName = str(body.legalName) || o.displayName;
    if (body.industry !== undefined) o.industry = str(body.industry) || null;
    if (body.sizeCategory !== undefined) o.sizeCategory = str(body.sizeCategory) || null;
    if (body.status === "active" || body.status === "inactive") o.status = body.status;
    if (body.logo !== undefined) { const logo = str(body.logo); if (logo && (!/^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(logo) || logo.length > LOGO_MAX)) throw new DemoError("فایل آرم معتبر نیست یا حجم آن زیاد است."); o.logo = logo || null; }
    if (body.excellenceOfficerId !== undefined) { const off = str(body.excellenceOfficerId); if (off && !people.some((x) => x.userId === off && isOfficer(x))) throw new DemoError("مسئول تعالی انتخاب‌شده در دایرکتوری یافت نشد."); o.excellenceOfficerId = off || null; }
    return withCount(o);
  }
  if (path === "/center/organizations" && method === "POST") {
    const code = str(body.code) || `ORG-${String(orgs.length + 1).padStart(3, "0")}`;
    const displayName = str(body.displayName);
    if (!displayName) throw new DemoError("نام سازمان الزامی است.");
    if (orgs.some((o) => o.code.toLowerCase() === code.toLowerCase())) throw new DemoError("این کد سازمان قبلاً ثبت شده است.");
    const org: Org = { id: uid("org"), code, displayName, legalName: str(body.legalName) || displayName, status: "active", industry: str(body.industry) || null, sizeCategory: str(body.sizeCategory) || null, logo: null, excellenceOfficerId: null, createdYear: jalaliYear() };
    const logo = str(body.logo);
    if (logo) { if (!/^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(logo) || logo.length > LOGO_MAX) throw new DemoError("فایل آرم معتبر نیست یا حجم آن زیاد است."); org.logo = logo; }
    const officer = str(body.excellenceOfficerId);
    if (officer) { if (!people.some((x) => x.userId === officer && isOfficer(x))) throw new DemoError("مسئول تعالی انتخاب‌شده در دایرکتوری یافت نشد."); org.excellenceOfficerId = officer; }
    orgs.push(org);
    return withCount(org);
  }
  if (path === "/center/model-versions") return [{ id: "mv-1", title: "مدل تعالی سازمانی", version: "1.0" }];

  // ---- center: ranking of assessors / lead assessors per award cycle
  if (path === "/center/rankings" && method === "GET") {
    ensureCycles();
    return cycles.slice().sort((a, b) => b.year - a.year).map((c) => { const rows = rankRows(c.year); return { id: c.id, name: c.name, year: c.year, people: new Set(rows.map((r) => r.userId)).size, ranked: rows.filter((r) => r.rank !== null).length }; });
  }
  if (path === "/center/rankings/latest" && method === "GET") {
    ensureCycles();
    return latestRanks(cycles.map((c) => ({ year: c.year, rows: rankRows(c.year) })));
  }
  if ((m = path.match(/^\/center\/rankings\/([^/]+)$/)) && method === "GET") {
    const c = cycles.find((x) => x.id === m![1]); if (!c) throw new DemoError("دوره یافت نشد.");
    return { cycle: { id: c.id, name: c.name, year: c.year }, rows: rankRows(c.year).map((r) => ({ ...r, awardTitle: awardTitle(r.award), code: people.find((x) => x.userId === r.userId)?.directoryCode ?? "" })) };
  }
  // ---- center: award cycles (دوره جایزه تعالی سازمانی)
  if (path === "/center/cycles" && method === "GET") { ensureCycles(); return cycles.slice().sort((a, b) => b.year - a.year).map(cycleOut); }
  if (path === "/center/cycles" && method === "POST") {
    const year = Number(body.year);
    if (!Number.isInteger(year) || year < 1380 || year > 1500) throw new DemoError("سال دوره نامعتبر است.");
    if (cycles.some((c) => c.year === year)) throw new DemoError("برای این سال از قبل دوره‌ای ثبت شده است.");
    const c: Cycle = { id: uid("cyc"), name: str(body.name) || cycleName(year), year, createdAt: now() };
    cycles.push(c);
    return cycleOut(c);
  }
  if ((m = path.match(/^\/center\/cycles\/([^/]+)$/)) && (method === "PATCH" || method === "DELETE")) {
    const c = cycles.find((x) => x.id === m![1]); if (!c) throw new DemoError("دوره یافت نشد.");
    if (method === "DELETE") {
      if (liveIn(c.year).length) throw new DemoError("این دوره پروژه دارد؛ ابتدا پروژه‌های آن را لغو کنید.");
      cycles.splice(cycles.indexOf(c), 1);
      return { ok: true };
    }
    if (body.year !== undefined && Number(body.year) !== c.year) {
      const year = Number(body.year);
      if (!Number.isInteger(year) || year < 1380 || year > 1500) throw new DemoError("سال دوره نامعتبر است.");
      if (liveIn(c.year).length) throw new DemoError("سال دورهٔ دارای پروژه تغییر نمی‌کند.");
      if (cycles.some((x) => x.year === year)) throw new DemoError("برای این سال از قبل دوره‌ای ثبت شده است.");
      c.year = year;
    }
    if (body.name !== undefined) { const n = str(body.name); if (!n) throw new DemoError("نام دوره الزامی است."); c.name = n; }
    return cycleOut(c);
  }

  // ---- center: evaluation projects created by hand in «ارزشیابی» (the head only)
  if (path === "/center/eval-projects" && method === "POST") {
    const head = people.find((x) => x.id === str(body.actorId) && x.isActive && x.roles.includes(CENTER_HEAD));
    if (!head) throw new DemoError("ایجاد پروژهٔ ارزشیابی فقط برای مسئول مرکز ممکن است.");
    const title = str(body.title); if (!title) throw new DemoError("عنوان پروژهٔ ارزشیابی الزامی است.");
    const linked = body.linkedProjectId ? projects.find((x) => x.id === str(body.linkedProjectId) && x.status !== "cancelled") : undefined;
    if (body.linkedProjectId && !linked) throw new DemoError("پروژهٔ ارزیابی انتخاب‌شده یافت نشد.");
    let team: Member[];
    if (linked) team = linked.team.map((t) => ({ ...t }));
    else {
      const lead = people.find((x) => x.userId === str(body.leadAssessorId) && x.roles.includes("lead_assessor"));
      const ids = Array.isArray(body.assessorIds) ? body.assessorIds.map(String) : [];
      const assessors = ids.map((id) => people.find((x) => x.userId === id && x.roles.includes("assessor")));
      if (!lead || assessors.length < 1 || assessors.length > 6 || assessors.some((a) => !a) || new Set([lead.userId, ...ids]).size !== ids.length + 1) throw new DemoError("تیم باید یک سرارزیاب و یک تا شش ارزیاب متفاوت باشد.");
      team = [{ userId: lead.userId, fullName: lead.fullName, role: "lead_assessor" }, ...assessors.map((a) => ({ userId: a!.userId, fullName: a!.fullName, role: "assessor" as const }))];
    }
    const yearNo = Number(body.year); const year = Number.isInteger(yearNo) && yearNo >= 1380 && yearNo <= 1500 ? yearNo : 1405;
    const pr: Project = { id: uid("evp"), code: `EV-${year}-${String(evalProjects.length + 1).padStart(3, "0")}`, title, status: "assessment_in_progress", organizationId: linked?.organizationId ?? "", organizationName: linked?.organizationName ?? "—", modelTitle: "ارزشیابی", modelVersion: "1.0", team, kind: "evaluation" };
    evalProjects.unshift(pr);
    evalLogAdd(pr, head, "پروژهٔ ارزشیابی را ایجاد کرد.");
    return evalCard(pr);
  }
  if ((m = path.match(/^\/center\/eval-projects\/([^/]+)$/)) && (method === "PATCH" || method === "DELETE")) {
    const pr = evalProjects.find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژهٔ ارزشیابی یافت نشد.");
    const head = people.find((x) => x.id === str(body.actorId ?? query.get("actorId")) && x.isActive && x.roles.includes(CENTER_HEAD));
    if (!head) throw new DemoError("ویرایش و حذف پروژهٔ ارزشیابی فقط برای مسئول مرکز ممکن است.");
    if (method === "DELETE") { evalProjects.splice(evalProjects.indexOf(pr), 1); return { ok: true }; }
    const title = str(body.title); if (!title) throw new DemoError("عنوان پروژهٔ ارزشیابی الزامی است.");
    pr.title = title; evalLogAdd(pr, head, "عنوان پروژهٔ ارزشیابی را ویرایش کرد.");
    return evalCard(pr);
  }

  // ---- center: projects
  if (path === "/center/projects" && method === "GET") return projects.map(projOut);
  if (path === "/center/projects" && method === "POST") {
    const org = orgOf(str(body.organizationId));
    if (!org) throw new DemoError("سازمان نامعتبر است.");
    const title = str(body.title);
    if (!title) throw new DemoError("عنوان پروژه الزامی است.");
    const team = teamFrom(str(body.leadAssessorId), Array.isArray(body.assessorIds) ? body.assessorIds.map(String) : []);
    const jury = Array.isArray(body.juryIds) ? committeeFrom(body.juryIds, "juror", "کمیته داوران") : undefined;
    const scientific = Array.isArray(body.scientificIds) ? committeeFrom(body.scientificIds, null, "کمیته علمی") : undefined;
    const yearNo = Number(body.year);
    const year = Number.isInteger(yearNo) && yearNo >= 1380 && yearNo <= 1500 ? yearNo : 1405;
    const project: Project = {
      id: uid("prj"), code: `PRJ-${year}-${String(projects.length + 1).padStart(3, "0")}`, title, status: "draft",
      organizationId: org.id, organizationName: org.displayName, modelTitle: "مدل تعالی سازمانی", modelVersion: "1.0",
      team, ...(jury ? { jury } : {}), ...(scientific ? { scientific } : {}),
    };
    projects.unshift(project);
    return projOut(project);
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/steps$/)) && method === "POST") {
    const p = projects.find((x) => x.id === m![1]); if (!p) throw new DemoError("پروژه یافت نشد.");
    const actor = people.find((x) => x.id === str(body.actorId) && x.isActive);
    if (!actor || !(actor.roles.includes("center_head") || isLeadOf(p, actor.userId))) throw new DemoError("گام‌های پروژه را فقط مسئول مرکز یا سرارزیاب همین پروژه ثبت می‌کند.");
    if (p.status !== "assessment_in_progress" && p.status !== "consensus") throw new DemoError(p.status === "completed" ? "پروژه تکمیل شده است." : NEED_ACCEPTED);
    const index = Number(body.index); const state = body.state;
    if (!MANUAL_STEPS.includes(index) || !isStepState(state)) throw new DemoError("گام یا وضعیت نامعتبر است؛ گام اول و آخر خودکار هستند.");
    (p.stepMarks ??= {})[String(index)] = state;
    evalLogAdd(p, actor, `وضعیت «${PROJECT_STEP_TITLES[index]}» را ویرایش کرد.`, index);
    return projOut(p);
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/cancel$/)) && method === "POST") {
    const p = projects.find((x) => x.id === m![1]);
    if (!p) throw new DemoError("پروژه یافت نشد.");
    if (p.status !== "draft" || submissions.some((s) => s.projectId === p.id)) throw new DemoError("فقط پروژه‌ی آماده‌ی شروع و بدون سند قابل لغو است.");
    p.status = "cancelled";
    return projOut(p);
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)$/))) {
    const p = (method === "GET" ? allP() : projects).find((x) => x.id === m![1]);
    if (!p) throw new DemoError("پروژه یافت نشد.");
    if (method === "PATCH") {
      const t = str(body.title);
      const wantsTeam = "leadAssessorId" in body || "assessorIds" in body, wantsJury = "juryIds" in body, wantsSci = "scientificIds" in body;
      if ((wantsTeam || wantsJury || wantsSci) && (p.status === "completed" || p.status === "cancelled")) throw new DemoError("تیم و کمیته‌های پروژهٔ پایان‌یافته یا لغوشده قابل تغییر نیست.");
      // validate everything first so a bad field changes nothing
      const team = wantsTeam ? teamFrom(str(body.leadAssessorId), Array.isArray(body.assessorIds) ? body.assessorIds.map(String) : []) : null;
      const jury = wantsJury ? committeeFrom(body.juryIds, "juror", "کمیته داوران") : null;
      const scientific = wantsSci ? committeeFrom(body.scientificIds, null, "کمیته علمی") : null;
      const actor = people.find((x) => x.id === str(body.actorId) && x.isActive);
      if (t) p.title = t;
      if (team) { p.team = team; if (actor) evalLogAdd(p, actor, "تیم ارزیابی (سرارزیاب و ارزیابان) ویرایش شد."); }
      if (jury) { p.jury = jury; if (actor) evalLogAdd(p, actor, "کمیته داوران ویرایش شد."); }
      if (scientific) { p.scientific = scientific; if (actor) evalLogAdd(p, actor, "کمیته علمی ویرایش شد."); }
    }
    return projOut(p);
  }

  // ---- center: submissions
  if (path === "/center/submissions" && method === "GET") {
    const projectId = query.get("projectId");
    const status = query.get("status");
    const viewer = people.find((x) => x.id === query.get("actorId") && x.isActive);
    const own = viewer && isOfficer(viewer) && !isReviewer(viewer) ? new Set(orgs.filter((o) => o.excellenceOfficerId === viewer.userId).map((o) => o.id)) : null;
    return submissions.filter((s) => (!projectId || s.projectId === projectId) && (!status || s.status === status) && (!own || own.has(s.organizationId))).map(subOut);
  }
  if ((m = path.match(/^\/center\/submissions\/([^/]+)\/review$/)) && method === "POST") {
    const s = submissions.find((x) => x.id === m![1]);
    if (!s) throw new DemoError("سند یافت نشد.");
    if (s.status !== "pending") throw new DemoError("این سند قبلاً بررسی شده است.");
    if (body.actorId !== undefined) { const who = people.find((x) => x.id === str(body.actorId) && x.isActive); if (!who || !isReviewer(who)) throw new DemoError("بررسی اسناد فقط با مسئول مرکز یا کارشناس مرکز تعالی است."); }
    const raw = str(body.decision);
    const decision = raw === "accept" ? "accepted" : raw === "return" ? "returned" : raw;
    if (decision !== "accepted" && decision !== "returned") throw new DemoError("تصمیم نامعتبر است.");
    const pr = projects.find((x) => x.id === s.projectId);
    if (pr && s.kind === "statement" && decision === "accepted" && ["draft", "statement_in_progress", "submitted"].includes(pr.status)) pr.status = "assessment_in_progress";
    if (pr && s.kind === "statement" && decision === "returned" && pr.status === "submitted") pr.status = "statement_in_progress";
    s.status = decision; s.reviewNote = str(body.note) || null;
    return subOut(s);
  }
  if ((m = path.match(/^\/center\/submissions\/([^/]+)$/)) && method === "GET") {
    const s = submissions.find((x) => x.id === m![1]);
    if (!s) throw new DemoError("سند یافت نشد.");
    return { ...subOut(s), file: s.file ?? null, payload: s.payload ?? { نمونه: true, سازمان: s.organizationName, عنوان: s.title, توضیح: "این محتوای نمونه‌ی نسخه‌ی نمایشی است." } };
  }

  // ---- center: directory
  if (path === "/center/directory" && method === "GET") {
    const type = query.get("type"); const q = (query.get("q") ?? query.get("search") ?? "").toLowerCase();
    return people.map(pub).filter((p) => (!type || p.directoryType === type) && (!q || `${p.fullName} ${p.email ?? ""} ${p.directoryCode}`.toLowerCase().includes(q)));
  }
  if (path === "/center/directory" && method === "POST") {
    const fullName = str(body.fullName); const email = str(body.email).toLowerCase();
    if (!fullName || !email) throw new DemoError("نام و ایمیل الزامی است.");
    if (people.some((p) => p.email === email)) throw new DemoError("این ایمیل قبلاً ثبت شده است.");
    const n = people.length + 1;
    const p: Person = { id: uid("p"), userId: uid("u"), directoryCode: `DR-${String(n).padStart(3, "0")}`, fullName, nationalId: str(body.nationalId) || null, email, phone: str(body.phone) || null, directoryType: str(body.directoryType) || "assessor", specialties: Array.isArray(body.specialties) ? body.specialties.map(String) : [], experienceYears: typeof body.experienceYears === "number" ? body.experienceYears : null, qualificationStatus: "pending", isActive: true, credentialStatus: "none", roles: [], organizationId: orgOf(str(body.organizationId)) ? str(body.organizationId) : null };
    if (p.directoryType === "excellence_officer") { p.roles = ["excellence_officer"]; p.pwHash = hp(DEFAULT_HEAD_PASSWORD); p.credentialStatus = "temporary"; }
    recode(p); people.push(p); return pub(p);
  }
  if ((m = path.match(/^\/center\/directory\/([^/]+)\/profile$/)) && method === "GET") {
    const p = people.find((x) => x.id === m![1] || x.userId === m![1]); if (!p) throw new DemoError("پروفایل یافت نشد.");
    const mine: { project: Project; role: string }[] = [];
    for (const pr of projects) {
      const mem = pr.team.find((t) => t.userId === p.userId);
      if (mem) mine.push({ project: pr, role: mem.role === "lead_assessor" ? "سرارزیاب" : "ارزیاب" });
      else if (orgOf(pr.organizationId)?.excellenceOfficerId === p.userId) mine.push({ project: pr, role: "مسئول تعالی سازمان" });
    }
    const out = (x: { project: Project; role: string }) => ({ role: x.role, project: projOut(x.project) });
    return {
      person: pub(p),
      officerOf: orgs.filter((o) => o.excellenceOfficerId === p.userId).map((o) => ({ id: o.id, displayName: o.displayName })),
      tasks: mine.filter((x) => !["completed", "cancelled"].includes(x.project.status)).map(out),
      history: mine.filter((x) => x.project.status === "completed").map(out),
      evaluations: projects.filter((pr) => isLeadOf(pr, p.userId) && evalPending(pr, p)).map(evalCard),
      /** projects in which this person still has evaluation (ارزشیابی) work: shown as task rows next to the assessment task */
      evalTasks: allP().filter((pr) => evalPending(pr, p)).map((pr) => pr.id),
      logins: loginLog.filter((e) => e.personId === p.id).slice().reverse(),
      rankHistory: rankHistoryOf(p.userId),
      edits: editsOf(p.userId),
    };
  }
  if ((m = path.match(/^\/center\/directory\/([^/]+)\/credentials\/issue$/)) && method === "POST") {
    const p = people.find((x) => x.id === m![1]); if (!p) throw new DemoError("پروفایل یافت نشد.");
    const code = newCode(); p.pwHash = hp(code); p.credentialStatus = "temporary"; return { sent: false, code };
  }
  if ((m = path.match(/^\/center\/directory\/([^/]+)\/roles$/)) && method === "POST") {
    const p = people.find((x) => x.id === m![1]); if (!p) throw new DemoError("پروفایل یافت نشد.");
    const role = str(body.roleCode);
    if (role === CENTER_HEAD && body.action === "revoke" && !people.some((x) => x !== p && x.roles.includes(CENTER_HEAD))) throw new DemoError("باید دست‌کم یک مسئول مرکز تعالی باقی بماند.");
    p.roles = body.action === "revoke" ? p.roles.filter((r) => r !== role) : Array.from(new Set([...p.roles, role]));
    if ((role === CENTER_HEAD || role === "excellence_officer") && body.action !== "revoke" && !p.pwHash) { p.pwHash = hp(DEFAULT_HEAD_PASSWORD); p.credentialStatus = "temporary"; }
    recode(p);
    return pub(p);
  }
  if ((m = path.match(/^\/center\/directory\/([^/]+)$/)) && method === "PATCH") {
    const p = people.find((x) => x.id === m![1]); if (!p) throw new DemoError("پروفایل یافت نشد.");
    if (str(body.fullName)) p.fullName = str(body.fullName);
    if (str(body.email)) {
      const em = str(body.email).toLowerCase();
      if ([...orgUsers, ...people].some((u) => u.email === em && u !== p)) throw new DemoError("این ایمیل قبلاً ثبت شده است.");
      p.email = em;
    }
    p.phone = str(body.phone) || null;
    if ("nationalId" in body) p.nationalId = str(body.nationalId) || null;
    if (str(body.directoryType)) p.directoryType = str(body.directoryType);
    if (Array.isArray(body.specialties)) p.specialties = body.specialties.map(String);
    if (typeof body.isActive === "boolean") p.isActive = body.isActive;
    if (str(body.qualificationStatus)) p.qualificationStatus = str(body.qualificationStatus);
    if ("organizationId" in body) p.organizationId = orgOf(str(body.organizationId)) ? str(body.organizationId) : null;
    recode(p);
    return pub(p);
  }

  if ((m = path.match(/^\/center\/directory\/([^/]+)$/)) && method === "DELETE") {
    const i = people.findIndex((x) => x.id === m![1]); if (i < 0) throw new DemoError("پروفایل یافت نشد.");
    const p = people[i];
    if (p.roles.includes(CENTER_HEAD) && !people.some((x) => x !== p && x.roles.includes(CENTER_HEAD))) throw new DemoError("آخرین مسئول مرکز تعالی را نمی‌توان حذف کرد.");
    if (projects.some((pr) => pr.status !== "completed" && pr.status !== "cancelled" && pr.team.some((t) => t.userId === p.userId))) throw new DemoError("این فرد عضو تیم یک پروژهٔ جاری است؛ نخست او را از تیم خارج کنید.");
    orgs.forEach((o) => { if (o.excellenceOfficerId === p.userId) o.excellenceOfficerId = null; });
    for (let k = loginLog.length - 1; k >= 0; k--) if (loginLog[k].personId === p.id) loginLog.splice(k, 1);
    people.splice(i, 1);
    return { ok: true };
  }

  if ((m = path.match(/^\/center\/projects\/([^/]+)\/result$/)) && method === "POST") {
    const pr = projects.find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژه یافت نشد.");
    if (pr.status === "cancelled") throw new DemoError("نتیجهٔ پروژهٔ لغوشده ثبت نمی‌شود.");
    if (!assessmentOpen(pr.status)) throw new DemoError(NEED_ACCEPTED);
    const level = body.level === "c" ? "c" : "m";
    const n = (v: unknown) => (typeof v === "number" ? v : Number(v));
    const within = (v: number, max: number) => Number.isFinite(v) && v >= 0 && v <= max;
    let result: Omit<ProjectResult, "completedAt">;
    if (level === "c") {
      const score = n(body.score);
      if (!within(score, 100)) throw new DemoError("امتیاز گواهینامه باید بین ۰ تا ۱۰۰ باشد.");
      result = { level, score: Math.round(score * 10) / 10 };
    } else {
      const enablers = n(body.enablers), results = n(body.results), kpPct = n(body.kpPct);
      if (!within(enablers, 550)) throw new DemoError("امتیاز توانمندسازها باید بین ۰ تا ۵۵۰ باشد.");
      if (!within(results, 450)) throw new DemoError("امتیاز نتایج باید بین ۰ تا ۴۵۰ باشد.");
      if (!within(kpPct, 100)) throw new DemoError("درصد امتیاز فرایندها و نتایج مشتریان و نتایج کلیدی باید بین ۰ تا ۱۰۰ باشد.");
      result = { level, score: Math.round((enablers + results) * 10) / 10, enablers, results, kpPct };
    }
    pr.result = { ...result, completedAt: now() }; pr.status = "completed";
    return projOut(pr);
  }

  // ---- center: access table (which role opens which section); only the head edits it
  if (path === "/center/access" && method === "GET") return { matrix: mergeMatrix(centerAccess, CENTER_DEFAULT, CENTER_SECTIONS, CENTER_LOCKED) };
  if (path === "/center/access" && method === "POST") {
    const actor = people.find((x) => x.id === str(body.actorId) && x.isActive);
    if (!actor || !actor.roles.includes(CENTER_HEAD)) throw new DemoError("فقط مسئول مرکز تعالی می‌تواند دسترسی‌ها را تعیین کند.");
    centerAccess = mergeMatrix(body.matrix, CENTER_DEFAULT, CENTER_SECTIONS, CENTER_LOCKED);
    return { matrix: centerAccess };
  }

  // ---- center: lead assessors evaluate the assessors of their projects (cards kept in the lead's profile)
  if ((m = path.match(/^\/center\/evaluation\/cards\/([^/]+)$/)) && method === "GET") {
    const p = people.find((x) => x.id === m![1] && x.isActive); if (!p) throw new DemoError("کاربر یافت نشد.");
    const head = p.roles.includes(CENTER_HEAD);
    if (!head && !p.roles.includes("lead_assessor")) throw new DemoError("ورود به ارزشیابی فقط برای مسئول مرکز و سرارزیابان ممکن است.");
    return projects.filter((pr) => pr.status !== "cancelled" && (head || isLeadOf(pr, p.userId))).map(evalCard);
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/assessor-eval$/)) && method === "GET") {
    const pr = allP().find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژه یافت نشد.");
    return evalDetail(pr);
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/assessor-eval$/)) && method === "POST") {
    const pr = allP().find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژه یافت نشد.");
    const { login, subject: actor } = actingAs(body);
    if (!login || !actor || !isLeadOf(pr, actor.userId)) throw new DemoError("فقط سرارزیاب همین پروژه می‌تواند ارزیابان را ارزشیابی کند.");
    if (pr.status === "cancelled") throw new DemoError("پروژهٔ لغوشده را نمی‌توان ارزشیابی کرد.");
    if (!assessmentOpen(pr.status)) throw new DemoError(NEED_ACCEPTED);
    const raw = (body.byAssessor && typeof body.byAssessor === "object" ? body.byAssessor : {}) as Record<string, Json>;
    const byAssessor: Record<string, AssessorScore> = {};
    for (const t of pr.team.filter((x) => x.role === "assessor")) {
      const r = raw[t.userId] ?? {}; const sRaw = Array.isArray(r.s) ? r.s : [];
      byAssessor[t.userId] = { s: EV_AXES_DEFAULT.map((_, k) => nScore(sRaw[k])), ov: nScore(r.ov), sr: nScore(r.sr), note: str(r.note) };
    }
    const submitted = body.submitted === true;
    if (submitted && Object.values(byAssessor).some((r) => r.s.some((v) => v === null))) throw new DemoError("برای ثبت نهایی، همهٔ محورها را برای هر ارزیاب امتیاز دهید.");
    const firstLead = !pr.assessorEval;
    pr.assessorEval = { byAssessor, strengths: str(body.strengths), submitted, updatedAt: now() };
    if (submitted) logAs(pr, login, actor, "ارزشیابی ارزیابان توسط سرارزیاب (فرم ۱) را ثبت نهایی کرد."); else if (firstLead) logAs(pr, login, actor, "ارزشیابی ارزیابان توسط سرارزیاب (فرم ۱) را آغاز کرد.");
    return evalDetail(pr);
  }


  // ---- center: evaluation of one project (cards for lead assessors, assessors and the head; form 1 of assessors; form 2 survey; overall results; history)
  if ((m = path.match(/^\/center\/eval360\/cards\/([^/]+)$/)) && method === "GET") {
    const p = people.find((x) => x.id === m![1] && x.isActive); if (!p) throw new DemoError("کاربر یافت نشد.");
    const head = p.roles.includes(CENTER_HEAD);
    if (!head && !p.roles.includes("lead_assessor") && !p.roles.includes("assessor")) throw new DemoError("ورود به ارزشیابی فقط برای مسئول مرکز، سرارزیابان و ارزیابان ممکن است.");
    const onlyPending = query.get("pending") === "1" && !head;
    return allP().filter((pr) => pr.status !== "cancelled" && (head || isMember(pr, p.userId)) && (!onlyPending || evalPending(pr, p))).map((pr) => eval360Card(pr, p));
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/eval360$/)) && method === "GET") {
    const pr = allP().find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژه یافت نشد.");
    const actor = people.find((x) => x.id === query.get("actorId") && x.isActive);
    if (!actor || (!actor.roles.includes(CENTER_HEAD) && !isMember(pr, actor.userId))) throw new DemoError("این پروژه جزو پروژه‌های ارزشیابی شما نیست.");
    // the head may open the forms of a team member (asId) to fill or edit them for him
    const asP = actor.roles.includes(CENTER_HEAD) && query.get("asId") ? people.find((x) => x.id === query.get("asId") && x.isActive) : undefined;
    if (asP && !isMember(pr, asP.userId)) throw new DemoError("این فرد عضو تیم پروژه نیست.");
    return asP ? { ...eval360Detail(pr, asP), results: eval360Results(pr), isHead: true } : eval360Detail(pr, actor);
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/eval360\/log$/)) && method === "GET") {
    const pr = allP().find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژه یافت نشد.");
    return (pr.evalLog ?? []).slice().reverse();
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/eval360\/(peer|survey)$/)) && method === "POST") {
    const pr = allP().find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژه یافت نشد.");
    const { login, subject: actor } = actingAs(body);
    if (!login || !actor || !isMember(pr, actor.userId)) throw new DemoError("فقط اعضای تیم همین پروژه می‌توانند ارزشیابی را تکمیل کنند.");
    if (pr.status === "cancelled") throw new DemoError("پروژهٔ لغوشده را نمی‌توان ارزشیابی کرد.");
    if (!assessmentOpen(pr.status)) throw new DemoError(NEED_ACCEPTED);
    const submitted = body.submitted === true;
    if (m[2] === "peer") {
      if (isLeadOf(pr, actor.userId)) throw new DemoError("ارزشیابی ارزیابان توسط سرارزیاب در بخش «ارزشیابی ارزیابان» ثبت می‌شود.");
      const raw = (body.sc && typeof body.sc === "object" ? body.sc : {}) as Record<string, Json>;
      const sc: Record<string, AssessorScore> = {};
      for (const t of pr.team.filter((x) => x.userId !== actor.userId)) {
        const r = raw[t.userId] ?? {}; const sRaw = Array.isArray(r.s) ? r.s : [];
        sc[t.userId] = { s: EV_AXES_DEFAULT.map((_, k) => nScore(sRaw[k])), ov: nScore(r.ov), sr: nScore(r.sr), note: str(r.note) };
      }
      if (submitted && Object.values(sc).some((r) => !scoreFilled(r))) throw new DemoError("برای ثبت نهایی، همهٔ محورها و جمع‌بندی را برای هر همکار امتیاز دهید.");
      const cmRaw = Array.isArray(body.cm) ? body.cm : [];
      const first = !pr.peerEval?.[actor.userId];
      (pr.peerEval ??= {})[actor.userId] = { sc, cm: EV_AXES_DEFAULT.map((_, k) => str(cmRaw[k])), gen: str(body.gen), eth: str(body.eth), submitted, updatedAt: now() };
      if (submitted) logAs(pr, login, actor, "ارزشیابی همکاران (فرم ۱) را ثبت نهایی کرد."); else if (first) logAs(pr, login, actor, "ارزشیابی همکاران (فرم ۱) را آغاز کرد.");
    } else {
      const sRaw = Array.isArray(body.s) ? body.s : [];
      const s = EV_QUESTIONS.map((_, k) => nScore(sRaw[k]));
      const yn = (v: unknown) => (v === "yes" || v === "no" ? v : "");
      if (submitted && s.some((v) => v === null)) throw new DemoError("برای ثبت نهایی، به همهٔ ده پرسش امتیازی پاسخ دهید.");
      const first = !pr.survey?.[actor.userId];
      (pr.survey ??= {})[actor.userId] = { s, t11: str(body.t11), y12: yn(body.y12), y13: yn(body.y13), y14: yn(body.y14), t15: str(body.t15), nt: str(body.nt), submitted, updatedAt: now() };
      if (submitted) logAs(pr, login, actor, "نظرسنجی جایزهٔ ملی (فرم ۲) را ثبت نهایی کرد."); else if (first) logAs(pr, login, actor, "نظرسنجی جایزهٔ ملی (فرم ۲) را آغاز کرد.");
    }
    return { ...eval360Detail(pr, actor), results: login.roles.includes(CENTER_HEAD) ? eval360Results(pr) : null, isHead: login.roles.includes(CENTER_HEAD) };
  }

  // ---- tenth step «اسناد و آرشیو»: generate → approve → save (only the Center head; each part needs the previous one)
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/archive$/)) && method === "GET") {
    const pr = allP().find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژه یافت نشد.");
    return { ...(pr.archive ?? {}), snapshot: pr.archive?.snapshot ?? null };
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/archive$/)) && method === "POST") {
    const pr = allP().find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژه یافت نشد.");
    const head = people.find((x) => x.id === str(body.actorId) && x.isActive && x.roles.includes(CENTER_HEAD));
    if (!head) throw new DemoError("فقط مسئول مرکز تعالی می‌تواند این گام را انجام دهد.");
    if (pr.status === "cancelled") throw new DemoError("پروژهٔ لغوشده را نمی‌توان بایگانی کرد.");
    if (!assessmentOpen(pr.status)) throw new DemoError(NEED_ACCEPTED);
    const a = (pr.archive ??= {}); const action = str(body.action);
    if (action === "generate") {
      a.generatedAt = now(); a.checksum = hp(str(body.snapshot)); a.snapshot = str(body.snapshot); delete a.approvedAt; delete a.approvedBy; delete a.savedAt; delete a.savedTo;
      evalLogAdd(pr, head, "سند ارزیابی پروژه را تولید کرد (گام ۱۰).");
    } else if (action === "approve") {
      if (!a.generatedAt) throw new DemoError("نخست سند را تولید کنید.");
      a.approvedAt = now(); a.approvedBy = head.fullName; delete a.savedAt; delete a.savedTo;
      evalLogAdd(pr, head, "سند ارزیابی پروژه را تأیید کرد (گام ۱۰).");
    } else if (action === "save") {
      if (!a.approvedAt) throw new DemoError("نخست سند را تأیید کنید.");
      a.savedAt = now(); a.savedTo = str(body.savedTo) || "دانلودهای دستگاه";
      evalLogAdd(pr, head, `سند ارزیابی پروژه را ذخیره کرد: ${a.savedTo} (گام ۱۰).`);
    } else throw new DemoError("عملیات نامعتبر است.");
    return projOut(pr);
  }

  // delete the evaluation forms: the head clears the whole project's evaluation, a member only his own forms
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/eval360\/clear$/)) && method === "POST") {
    const pr = allP().find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژه یافت نشد.");
    const actor = people.find((x) => x.id === str(body.actorId) && x.isActive);
    if (!actor) throw new DemoError("کاربر یافت نشد.");
    if (actor.roles.includes(CENTER_HEAD)) {
      delete pr.peerEval; delete pr.survey; delete pr.assessorEval;
      evalLogAdd(pr, actor, "همهٔ فرم‌های ارزشیابی این پروژه را حذف کرد.");
    } else if (isMember(pr, actor.userId)) {
      if (pr.peerEval) delete pr.peerEval[actor.userId];
      if (pr.survey) delete pr.survey[actor.userId];
      if (isLeadOf(pr, actor.userId)) delete pr.assessorEval;
      evalLogAdd(pr, actor, "فرم‌های ارزشیابی خود را حذف کرد.");
    } else throw new DemoError("این پروژه جزو پروژه‌های ارزشیابی شما نیست.");
    return { ok: true };
  }

  // ---- center: evaluation reports that members send to the project's card
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/assessor-reports$/)) && method === "GET") {
    const pr = allP().find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژه یافت نشد.");
    return pr.team.map((t) => {
      const r = pr.reports?.[t.userId]; const lead = t.role === "lead_assessor";
      return { userId: t.userId, fullName: t.fullName, role: t.role, received: !!r, sentAt: r?.sentAt ?? null, summary: r?.summary ?? null, hasFeedbackDoc: !!r?.doc,
        evalApplies: lead, evalReceived: lead && !!pr.evaluationReport, evalSentAt: lead ? pr.evaluationReport?.sentAt ?? null : null };
    });
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/assessor-reports$/)) && method === "POST") {
    const pr = allP().find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژه یافت نشد.");
    const actor = people.find((x) => x.id === str(body.actorId) && x.isActive);
    if (!actor || !pr.team.some((t) => t.userId === actor.userId)) throw new DemoError("فقط اعضای تیم همین پروژه می‌توانند گزارش ارزیابی بفرستند.");
    if (pr.status === "cancelled") throw new DemoError("پروژهٔ لغوشده گزارش نمی‌پذیرد.");
    if (!assessmentOpen(pr.status)) throw new DemoError(NEED_ACCEPTED);
    const doc = asDoc(body.doc); if (!doc) throw new DemoError("محتوای گزارش معتبر نیست.");
    const sm = (body.summary && typeof body.summary === "object" ? body.summary : {}) as Json;
    const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    (pr.reports ??= {})[actor.userId] = { sentAt: now(), summary: { evalName: str(sm.evalName) || pr.title, level: str(sm.level) || "m", score: num(sm.score), completion: Math.max(0, Math.min(100, num(sm.completion))), award: str(sm.award) }, doc };
    evalLogAdd(pr, actor, "گزارش ارزیابی خود را برای مرکز ارسال کرد.");
    return { ok: true, sentAt: pr.reports[actor.userId]!.sentAt };
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/assessor-reports\/([^/]+)\/feedback$/)) && method === "GET") {
    const doc = allP().find((x) => x.id === m![1])?.reports?.[m![2]!]?.doc;
    if (!doc) throw new DemoError("گزارش بازخورد هنوز دریافت نشده است.");
    return { doc };
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/evaluation-report$/)) && method === "GET") {
    const doc = allP().find((x) => x.id === m![1])?.evaluationReport?.doc;
    if (!doc) throw new DemoError("گزارش ارزشیابی هنوز دریافت نشده است.");
    return { doc };
  }
  if ((m = path.match(/^\/center\/projects\/([^/]+)\/evaluation-report$/)) && method === "POST") {
    const pr = allP().find((x) => x.id === m![1]); if (!pr) throw new DemoError("پروژه یافت نشد.");
    const { login, subject: actor } = actingAs(body);
    if (!login || !actor || !isLeadOf(pr, actor.userId)) throw new DemoError("فقط سرارزیاب همین پروژه می‌تواند گزارش ارزشیابی بفرستد.");
    if (!assessmentOpen(pr.status)) throw new DemoError(NEED_ACCEPTED);
    if (!pr.assessorEval?.submitted) throw new DemoError("ابتدا ارزشیابی ارزیابان را کامل و ثبت نهایی کنید.");
    const doc = asDoc(body.doc); if (!doc) throw new DemoError("محتوای گزارش معتبر نیست.");
    pr.evaluationReport = { sentAt: now(), doc };
    logAs(pr, login, actor, "گزارش ارزشیابی ارزیابان را برای کارت پروژه ارسال کرد.");
    return { ok: true, sentAt: pr.evaluationReport.sentAt };
  }

  // ---- the organization's excellence officer works inside the Center: own projects, and uploading the declaration file
  if (path === "/center/officer/projects" && method === "GET") {
    const actor = people.find((x) => x.id === query.get("actorId") && x.isActive);
    if (!actor || !isOfficer(actor)) return [];
    const mine = new Set(orgs.filter((o) => o.excellenceOfficerId === actor.userId).map((o) => o.id));
    return projects.filter((p) => mine.has(p.organizationId) && p.status !== "cancelled").map(projOut);
  }
  if (path === "/center/submissions/upload" && method === "POST") {
    const actor = people.find((x) => x.id === str(body.actorId) && x.isActive);
    const project = projects.find((p) => p.id === str(body.projectId)); if (!project) throw new DemoError("پروژه یافت نشد.");
    const org = orgOf(project.organizationId);
    if (!actor || !org || !(actor.roles.includes(CENTER_HEAD) || (isOfficer(actor) && org.excellenceOfficerId === actor.userId))) throw new DemoError("آپلود اظهارنامه فقط با مسئول تعالی همان سازمان یا مسئول مرکز تعالی ممکن است.");
    const kind = checkKind(body.kind, project.status, project.id);
    const f = (body.file && typeof body.file === "object" ? body.file : {}) as Json;
    const name = str(f.name), dataUrl = str(f.dataUrl);
    if (!UPLOAD_EXT.test(name)) throw new DemoError("فقط فایل PDF یا Word (‎.pdf، ‎.doc، ‎.docx) پذیرفته می‌شود.");
    const comma = dataUrl.indexOf(",");
    if (!dataUrl.startsWith("data:") || comma < 0) throw new DemoError("فایل معتبر نیست.");
    const size = Math.floor(((dataUrl.length - comma - 1) * 3) / 4);
    if (size <= 0) throw new DemoError("فایل خالی است.");
    if (size > UPLOAD_MAX) throw new DemoError("حجم فایل نباید بیشتر از ۱ مگابایت باشد.");
    const s: Submission = { id: uid("sub"), kind, title: str(body.title) || name, status: "pending", organizationId: org.id, organizationName: org.displayName, projectId: project.id, projectCode: project.code, projectTitle: project.title, submittedAt: now(), submittedByName: actor.fullName, payloadSha256: "u".repeat(64), reviewNote: null, source: "upload", file: { name, type: str(f.type) || "application/octet-stream", size, dataUrl } };
    submissions.unshift(s);
    if (kind === "statement") project.status = "submitted";
    return subOut(s);
  }

  // ---- organization portal
  if (path === "/organizations") return orgs;
  if (path === "/org/projects") { const id = scopeOrg(init); return projects.filter((p) => p.organizationId === id && p.status !== "cancelled").map(projOut); }
  if (path === "/org/submissions" && method === "GET") { const id = scopeOrg(init); return submissions.filter((s) => s.organizationId === id).map(subOut); }
  if (path === "/org/submissions" && method === "POST") {
    const id = scopeOrg(init);
    const project = projects.find((p) => p.id === str(body.projectId) && p.organizationId === id);
    if (!project) throw new DemoError("پروژه‌ی انتخاب‌شده متعلق به این سازمان نیست.");
    const kind = checkKind(body.kind, project.status, project.id);
    const s: Submission = { id: uid("sub"), kind, title: str(body.title) || "سند", status: "pending", organizationId: id, organizationName: orgOf(id)!.displayName, projectId: project.id, projectCode: project.code, projectTitle: project.title, submittedAt: now(), submittedByName: "کاربر نمایشی", payloadSha256: "d".repeat(64), reviewNote: null, source: "club", ...(JSON.stringify(body.payload ?? null).length <= 1_500_000 && body.payload !== undefined ? { payload: body.payload } : {}) };
    submissions.unshift(s);
    if (kind === "statement") project.status = "submitted";
    return subOut(s);
  }
  if (path === "/org/users" && method === "GET") { const id = scopeOrg(init); return orgUsers.filter((u) => u.organizationId === id); }
  if (path === "/org/users" && method === "POST") {
    const id = scopeOrg(init); const email = str(body.email).toLowerCase(); const fullName = str(body.fullName);
    if (!fullName || !email) throw new DemoError("نام و ایمیل الزامی است.");
    if ([...orgUsers, ...people].some((u) => u.email === email)) throw new DemoError("این ایمیل قبلاً ثبت شده است.");
    const u: OrgUser = { userId: uid("ou"), organizationId: id, directoryCode: `OU-${String(orgUsers.length + 1).padStart(3, "0")}`, fullName, email, phone: str(body.phone) || null, isActive: true, roles: [str(body.roleCode) || "viewer"], credentialStatus: "none" };
    orgUsers.push(u); return u;
  }
  if ((m = path.match(/^\/org\/users\/([^/]+)\/credentials\/issue$/)) && method === "POST") {
    const id = scopeOrg(init); const u = orgUsers.find((x) => x.userId === m![1] && x.organizationId === id); if (!u) throw new DemoError("کاربر یافت نشد.");
    u.credentialStatus = "temporary"; return { sent: true };
  }
  if ((m = path.match(/^\/org\/users\/([^/]+)$/)) && method === "PATCH") {
    const id = scopeOrg(init); const u = orgUsers.find((x) => x.userId === m![1] && x.organizationId === id); if (!u) throw new DemoError("کاربر یافت نشد.");
    if (str(body.fullName)) u.fullName = str(body.fullName);
    if (str(body.email)) {
      const em = str(body.email).toLowerCase();
      if ([...orgUsers, ...people].some((x) => x.email === em && x !== u)) throw new DemoError("این ایمیل قبلاً ثبت شده است.");
      u.email = em;
    }
    u.phone = str(body.phone) || null;
    if (str(body.roleCode)) u.roles = [str(body.roleCode)];
    if (typeof body.isActive === "boolean") u.isActive = body.isActive;
    return u;
  }

  throw new DemoError("این بخش در نسخه‌ی نمایشی در دسترس نیست.");
}

let persistPaused = false;
/** Long sample runs pause saving to the browser and save once per cycle through `savePaused()` (see batchStorage). */
export function pauseDemoPersist(on: boolean): void { persistPaused = on; if (!on) persist(); }
export function saveDemoNow(): void { persist(); }
export const DEMO_STORE_KEY = STORE_KEY;

export async function demoRequest<T>(path: string, init: Init = {}): Promise<T> {
  const [pathname = "", search = ""] = path.split("?");
  const method = (init.method ?? "GET").toUpperCase();
  await new Promise((resolve) => setTimeout(resolve, 60));
  const result = route(method, pathname, new URLSearchParams(search), init);
  if (method !== "GET" && !persistPaused) persist();
  return JSON.parse(JSON.stringify(result)) as T;
}
