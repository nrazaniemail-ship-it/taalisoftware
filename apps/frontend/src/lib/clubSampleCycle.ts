/**
 * Sample work for the Club (باشگاه تعالی سازمان‌ها): one organization's whole cycle done by its lead assessor
 * «نبی‌اله رازانی» — declaration, evaluation (with the previous year for comparison), evaluator report cards,
 * improvement projects and the analysis that follows from them — then the declaration (the Club's only output) is sent to the Center.
 * It only uses the Club's own functions, so every screen reads the result like data typed by hand.
 */
import { CRITERIA, RESULT_SECTIONS } from "./legacyModel";
import { issuePassword, listPeople, mutateState, readState, savePerson, type Person } from "./legacyPeople";
import { createDeclaration } from "./legacyDecl";
import { addApproach, addResult, listApproaches, setAssignee, setLevelText, setPoint, updateApproach, updateResult } from "./legacyDeclData";
import { projectSetAxisScore, projectSetOverall, projectSetQuestion, projectTargets, submitPeer, submitSurvey } from "./legacyProjEv360";
import { EV_QUESTIONS, axes, setForm2Field } from "./legacyEv360";
import { CONSENSUS, setEvalAssignee, addFeedback, addScoreSet, createEvaluation, evaluationCompletion, evaluationScore, getEvaluation, getFeedback, listScoreSets, awardText, setActiveScoreSet, setAnswer, setLevel, setNote, setSourceDeclaration, setSourceMode, updateFeedback } from "./legacyEval";
import { addManager, addProject, createBasket, saveProject, subLabel } from "./legacyBasket";
import { setPerfMark } from "./legacyPerf";
import { buildDoc } from "./legacyDocs";
import { SAMPLE_LEAD, SAMPLE_ORG, type Caller } from "./sampleCycle";

export interface ClubSampleResult {
  created: boolean; declarationId?: string; evaluationId?: string; score?: number; previousScore?: number; award?: string; completion?: number;
  improvementProjects?: number; sent?: boolean; sentNote?: string; logins: { name: string; role: string; code: string }[];
}

const T = (n: number) => String(n);
const last = <X,>(a: X[]): X => a[a.length - 1]!;
const textFor = (orgName: string) => (what: string, i = 0) => `${what} — ${["برنامه‌ریزی و نظام‌مند", "با مسئولیت‌های روشن و جلسات دوره‌ای", "همراه با شاخص‌های پایش و بازنگری سالانه", "با مشارکت واحدهای عملیاتی و مستندسازی"][i % 4]} در ${orgName}.`;

/** Person by name (created once with the given role). */
export function ensurePerson(n: string, r: Person["r"], em: string, org: string, de: number, ee: number): Person {
  const found = listPeople().find((x) => x.n === n);
  if (found) return found;
  savePerson({ n, r, em, de, ee, org });
  return listPeople().find((x) => x.n === n)!;
}

export interface CycleArgs { orgName: string; year: number; lead: Person; writer: Person; e1: Person; e2: Person; base: number; prevBase?: number }
export interface CycleOut { declId: string; evId: string; score: number; prevScore: number; award: string; completion: number; improve: number }
const fa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);

/** One organization-year of Club work: declaration, evaluation (+ two evaluators' score sets), feedback, improvement projects and report cards. The caller must already be signed in as the lead assessor. */
export function buildClubCycle(a: CycleArgs): CycleOut {
  const { orgName, year, lead, writer, e1, e2, base } = a;
  const text = textFor(orgName);
  const declName = `اظهارنامه ${orgName} ${fa(year)}`;
  const keyInfo = KEYINFO;
  let declId = "", evId = "", score = 0, prevScore = 0, award = "", completion = 0, improve = 0;
  // 1. declaration (اظهارنامه): level «تقدیرنامه», all seven criteria, key information and results
  declId = createDeclaration({ name: declName, by: lead.n, lv: "a" });
  for (let c = 0; c < 7; c++) setAssignee(declId, c, c < 3 ? writer.id : c < 6 ? e1.id : lead.id);
  CRITERIA.slice(0, 6).forEach((x, c) => x.s.forEach(([title], i) => {
    addApproach(declId, c, i);
    const a = last(listApproaches(declId, c, i));
    updateApproach(declId, c, i, a.id, { t: `رویکرد «${title}»` });
    ["شرح رویکرد و جاری‌سازی", "ارزیابی و اصلاح", "شواهد تکمیلی", "ارتباطات و نتایج کلیدی"].forEach((part, j) => updateApproach(declId, c, i, a.id, { part: { j, v: text(`${part} ${title}`, c + i + j) } }));
  }));
  RESULT_SECTIONS.forEach(([sectionName, parts], si) => parts.forEach((partName, pi) => {
    const rid = addResult(declId, si, pi);
    updateResult(declId, rid, { name: `${partName} (${sectionName})`, unit: pi % 2 ? "درصد" : "امتیاز", key: pi === 0 ? 1 : 0 });
    [0, 1, 2, 3].forEach((k) => { setPoint(declId, rid, k, "a", T(62 + si * 2 + pi + k * 4)); setPoint(declId, rid, k, "t", T(75 + k)); });
  }));
  [`${orgName} از دهه ۱۳۷۰ در اهواز فعال است و دو کارخانه و چهار دفتر فروش دارد؛ نزدیک به ۱۸۰۰ نفر کارکنان دارد.`,
    "چشم‌انداز: پیشرو در تولید فولاد سبز در خاورمیانه؛ نقاط قوت: دسترسی به مواد اولیه؛ تهدیدها: نوسان انرژی و بازار.",
    "بازارهای داخلی و صادراتی؛ مشتریان صنعتی عمده؛ رقبای کلیدی داخلی و منطقه‌ای.",
    "تأمین‌کنندگان سنگ‌آهن و انرژی، شرکای لجستیک، و جامعه محلی با انتظار اشتغال و حفظ محیط‌زیست.",
    "ساختار فرایندمحور، جلسات هفتگی مدیریت، نظام‌های مدیریت کیفیت و انرژی و رویکرد بهبود مستمر.",
    "برنامه‌های بهبود حاصل از خودارزیابی سال قبل: کاهش مصرف انرژی، رضایت مشتریان، چابکی تأمین."].forEach((v, i) => setLevelText(declId, { key: "k", i }, v));
  setLevelText(declId, { key: "gl" }, "واژه‌نامه: فولاد سبز، شاخص کلیدی عملکرد، سبد بهبود.");

  // 2. previous year's evaluation (for the trend in «تحلیل») and this year's evaluation
  const level = (c: number, i: number, j: number, base: number) => Math.max(0, Math.min(4, base + ((c + i + j) % 3 === 0 ? 1 : 0) - ((c + i + j) % 5 < 3 ? 1 : 0)));
  const fill = (id: string, set: string, base: number, shift = 0) => CRITERIA.forEach((x, c) => x.s.forEach((_, i) => {
    for (let j = 0; j < (c === 6 ? 2 : 3); j++) setLevel(id, set, c, i, j, Math.max(0, Math.min(4, level(c, i, j, base) + shift)));
  }));
  const fillTexts = (evId: string) => {
    CRITERIA.forEach((x, c) => x.s.forEach(([title], i) => {
      setNote(evId, `${c}.${i}`, `شواهد: مستندات و مصاحبه‌ها دربارهٔ «${title}» بررسی شد.`);
      setAnswer(evId, `su.${c}.${i}.s`, `رویکرد «${title}» نظام‌مند و همسو با استراتژی است.`);
      setAnswer(evId, `su.${c}.${i}.a`, `جاری‌سازی «${title}» در همهٔ واحدها یکسان نیست.`);
      setAnswer(evId, `su.${c}.${i}.v`, `بازدید از محل برای تأیید شواهد «${title}».`);
    }));
    keyInfo.forEach((v, i) => setAnswer(evId, `ki.${i}.s`, v));
    [0, 1, 2].forEach((i) => { setAnswer(evId, `fp.${i}.t`, FOCUS[i]!); setAnswer(evId, `fp.${i}.w`, `به‌دلیل اثر مستقیم بر استراتژی: ${FOCUS[i]}`); setAnswer(evId, `fp.${i}.f`, "یافته‌های ارزیابی: رویکرد مناسب، جاری‌سازی نیازمند تقویت."); });
    for (let i = 0; i < 10; i++) setAnswer(evId, `kp.${i}`, `نکتهٔ کلیدی مفهوم بنیادین ${i + 1}: وضعیت نسبتاً مطلوب با فرصت بهبود.`);
    [0, 1].forEach((i) => { setAnswer(evId, `cn.${i}.n`, ["رهبری آینده‌نگر و الهام‌بخش", "مشتری‌مداری و ارزش‌آفرینی"][i]!); setAnswer(evId, `cn.${i}.d`, "رهبران جهت‌گیری روشنی دارند و اثر آن در نتایج دیده می‌شود."); });
    setAnswer(evId, "ms", `خلاصهٔ مدیریتی: ${orgName} نظام مدیریتی بالغ دارد؛ بیشترین فرصت بهبود در جاری‌سازی یکنواخت و نتایج شرکا است.`);
  };
  if (a.prevBase !== undefined) {
    const oldId = createEvaluation({ name: `ارزیابی ${fa(year - 1)} ${orgName} (خودارزیابی قبلی)`, by: lead.n });
    fill(oldId, CONSENSUS, a.prevBase);
    fillTexts(oldId);
    prevScore = evaluationScore(getEvaluation(oldId)!);
  }
  evId = createEvaluation({ name: `ارزیابی ${orgName} ${fa(year)}`, by: lead.n });
  setSourceMode(evId, "d"); setSourceDeclaration(evId, declId);
  fill(evId, CONSENSUS, base);
  for (const e of [e1, e2]) {
    addScoreSet(evId, e.n);
    const key = last(listScoreSets(evId)).key;
    fill(evId, key, base, e === e1 ? 0 : 1);
  }
  setActiveScoreSet(evId, CONSENSUS);
  fillTexts(evId);
  ["اهتمام رهبران به فرهنگ بهبود", "نظام فرایندی و پایش شاخص‌ها", "ارتباط مؤثر با مشتریان کلیدی"].forEach((t, i) => { addFeedback(evId, "s"); const f = last(getFeedback(evId).s); updateFeedback(evId, "s", f.id, { t, k: ["0.0", "3.0", "4.2"][i]! }); });
  GAPS.forEach(([t, k]) => { addFeedback(evId, "a"); const f = last(getFeedback(evId).a); updateFeedback(evId, "a", f.id, { t, k }); });
  score = evaluationScore(getEvaluation(evId)!); award = awardText(getEvaluation(evId)!); completion = evaluationCompletion(getEvaluation(evId)!);

  // the evaluation of the project: the team (lead + assessors) hands in form 1 and the award survey
  [lead, e1, e2].forEach((m, i) => setEvalAssignee(evId, "asg4", i, m.id));
  const project = getEvaluation(evId)!;
  [lead, e1, e2].forEach((m, i) => {
    projectTargets(project, m).forEach((t, j) => {
      axes().forEach((_, k) => projectSetAxisScore(evId, m, t.n, k, String(6 + ((i + j + k) % 4))));
      projectSetOverall(evId, m, t.n, String(7 + ((i + j) % 3)));
    });
    if (projectTargets(project, m).length) submitPeer(project, m);
    EV_QUESTIONS.forEach((_, k) => projectSetQuestion(evId, m, k, String(6 + ((i + k) % 5))));
    setForm2Field(evId, m.n, "t11", "کوتاه‌تر شدن چرخهٔ بازخورد به سازمان‌ها"); setForm2Field(evId, m.n, "y12", "بله"); setForm2Field(evId, m.n, "y13", "بله");
    submitSurvey(evId, m);
  });

  // 3. improvement projects (سبد بهبود) born from the evaluation's improvement areas
  const mgr = addManager("مدیریت برنامه‌ریزی و بهبود", "PI"), bid = createBasket(evId);
  getFeedback(evId).a.forEach((fb, n) => {
    const pid = addProject(bid, { sub: fb.k, goal: fb.t, fbid: fb.id });
    saveProject(bid, pid, { name: `بهبود: ${fb.t}`, sub: fb.k, mgr, pp: 20 + n * 15, pf: 60 + n * 10, unit: "مدیریت برنامه‌ریزی و بهبود", goal: fb.t, own: lead.n, start: `${fa(year)}/۰۳/۰۱`, end: `${fa(year + 1)}/۰۱/۳۰`, est: "۱۲ ماه", rial: T(900 + n * 250), fx: "", src: "بودجهٔ بهبود سازمان", prep: `مرتبط با ${subLabel(fb.k)}`, appr: "اجرای پایلوت، اندازه‌گیری و سپس استقرار در همهٔ واحدها", acts: [{ t: "تحلیل وضع موجود", w: "20", s: `${fa(year)}/۰۳/۰۱`, e: `${fa(year)}/۰۴/۳۱` }, { t: "اجرای پایلوت", w: "40", s: `${fa(year)}/۰۵/۰۱`, e: `${fa(year)}/۰۹/۳۰` }, { t: "استقرار و پایش", w: "40", s: `${fa(year)}/۱۰/۰۱`, e: `${fa(year + 1)}/۰۱/۳۰` }] });
    improve++;
  });

  // 4. the lead assessor's report cards («سرارزیاب»)
  for (const [e, s, n] of [[lead, 92, "مدیریت مؤثر تیم و ثبت دقیق شواهد"], [e1, 88, "همسو با اجماع و مستندسازی کامل"], [e2, 79, "گرایش به امتیاز بالاتر در برخی زیرمعیارها"]] as const) setPerfMark("ev", e.n, { score: s, note: n });
  for (const [w, s, n] of [[writer, 85, "اظهارنامه کامل و به‌موقع"], [e1, 81, "تکمیل معیارهای واگذارشده"], [lead, 90, "تدوین نتایج و جمع‌بندی"]] as const) setPerfMark("dz", w.n, { score: s, note: n });
  return { declId, evId, score, prevScore, award, completion, improve };
}

export async function runClubSample(call: Caller): Promise<ClubSampleResult> {
  const orgs = await call<{ id: string; displayName?: string; legalName: string }[]>("/organizations");
  const org = orgs.find((o) => (o.displayName ?? o.legalName) === SAMPLE_ORG || o.legalName === SAMPLE_ORG);
  if (!org) throw new Error(`ابتدا در محیط مرکز تعالی «تنظیمات ← نمونه‌کار» را اجرا کنید تا سازمان «${SAMPLE_ORG}» ساخته شود.`);
  const declName = `اظهارنامه ${SAMPLE_ORG} ۱۴۰۵`;
  const before = readState() as { decl?: { id: string; name: string }[]; projects?: { id: string; name: string }[] };
  const old = (before.decl ?? []).find((d) => d.name === declName);
  if (old) return { created: false, declarationId: old.id, logins: [] };

  // ---- people: the lead assessor and the team he works with
  const hadHead = listPeople().some((x) => x.r === "h");
  const lead = ensurePerson(SAMPLE_LEAD, "h", "nabiollah.razani@example.test", org.id, 12, 6);
  const writer = ensurePerson("کامبیز نیک‌زاد", "z", "nisc.writer@example.test", org.id, 3, 3);
  const e1 = ensurePerson("آزاده سلطانی", "e", "nisc.evaluator1@example.test", org.id, 6, 4);
  const e2 = ensurePerson("رضا بیات", "e", "nisc.evaluator2@example.test", org.id, 5, 4);
  const logins: ClubSampleResult["logins"] = [];
  if (!hadHead) logins.push({ name: lead.n, role: "سرارزیاب", code: issuePassword(lead.id) });
  else logins.push({ name: lead.n, role: "سرارزیاب", code: "همان رمز مشترک سرارزیابان" });
  for (const [x, role] of [[writer, "تدوینگر اظهارنامه"], [e1, "ارزیاب"], [e2, "ارزیاب"]] as const) logins.push({ name: x.n, role, code: issuePassword(x.id) });

  // ---- everything below is done as the lead assessor
  const prev = readState().p as { me?: string; role?: string; ev?: string } | undefined;
  const keep = { me: prev?.me ?? "", role: prev?.role ?? "", ev: prev?.ev ?? "" };
  mutateState((s) => { s.p.me = lead.id; s.p.role = "h"; s.p.ev = lead.n; });
  let declId = "", evId = "", score = 0, prevScore = 0, award = "", completion = 0, improve = 0;
  try {
    const c = buildClubCycle({ orgName: SAMPLE_ORG, year: 1405, lead, writer, e1, e2, base: 3, prevBase: 2 });
    ({ declId, evId, score, prevScore, award, completion, improve } = c);
  } finally {
    mutateState((s) => { s.p.me = keep.me; s.p.role = keep.role; s.p.ev = keep.ev; });
  }

  // 5. the Club's only output: the compiled declaration goes to the Center
  let sent = false, sentNote = "";
  try {
    const projects = await call<{ id: string }[]>("/org/projects", { orgId: org.id });
    const project = projects[0];
    const doc = buildDoc("statement", declId);
    if (!project || !doc) sentNote = "پروژهٔ سازمان در مرکز یافت نشد.";
    else { await call("/org/submissions", { method: "POST", orgId: org.id, body: { projectId: project.id, kind: "statement", title: declName, payload: doc.payload } }); sent = true; }
  } catch (reason) { sentNote = reason instanceof Error ? reason.message : "ارسال به مرکز انجام نشد."; }
  return { created: true, declarationId: declId, evaluationId: evId, score, previousScore: prevScore, award, completion, improvementProjects: improve, sent, sentNote, logins };
}

const KEYINFO = ["تاریخچه و پراکندگی: دو کارخانه و چهار دفتر فروش؛ حدود ۱۸۰۰ نفر کارکنان.", "چشم‌انداز و استراتژی‌ها روشن و در سطوح مختلف ابلاغ شده است.", "بازارهای صادراتی در حال رشد و مشتریان صنعتی عمده.", "شرکای کلیدی در تأمین مواد اولیه و انرژی.", "نظام‌های مدیریت کیفیت، انرژی و ایمنی استقرار یافته است.", "برنامه‌های بهبود سال قبل در دست اجرا است."];
const FOCUS = ["اثربخشی استراتژی و همسوسازی", "مدیریت انرژی و محیط‌زیست", "تجربهٔ مشتریان صنعتی"];
const GAPS: [string, string][] = [["جاری‌سازی یکنواخت استراتژی در واحدهای تولیدی", "1.1"], ["نظام مدیریت دانش و یادگیری سازمانی", "3.2"], ["سنجش رضایت و تجربهٔ مشتریان صنعتی", "4.2"]];
