import { beforeEach, describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";
import { createEvaluation, listEvaluations, setEvalAssignee } from "./legacyEval";
import * as P from "./legacyProjEv360";
import * as V from "./legacyEv360";
import * as store from "./legacyPeople";
import { evTitle } from "../components/evaluation/evTitle";

interface Card { projectId: string; kind: string; title: string }
interface Detail { isHead: boolean; memberList: { personId: string; userId: string; role: string }[]; targets: { userId: string }[]; axes: unknown[]; peer: { submitted: boolean } | null }
const rejects = async (p: Promise<unknown>, t: string) => { try { await p; } catch (e) { return (e as Error).message.includes(t); } return false; };

describe("Center: hand-made evaluation projects and the head filling for a member", () => {
  it("creates, renames, fills on behalf of a member, logs «به نام» and deletes", async () => {
    expect(evTitle("ارزیابی تعالی ۱۴۰۵")).toBe("ارزشیابی تعالی ۱۴۰۵");
    expect(await rejects(demoRequest("/center/eval-projects", { method: "POST", body: { actorId: "p-2", title: "x" } }), "مسئول مرکز")).toBe(true);
    const dir = await demoRequest<{ id: string; userId: string; roles: string[] }[]>("/center/directory");
    const lead = dir.find((d) => d.roles.includes("lead_assessor"))!;
    const as = dir.filter((d) => d.roles.includes("assessor") && d.userId !== lead.userId).slice(0, 2);
    const card = await demoRequest<Card>("/center/eval-projects", { method: "POST", body: { actorId: "p-head", title: "ارزیابی آزمایشی", leadAssessorId: lead.userId, assessorIds: as.map((a) => a.userId) } });
    expect(card.kind).toBe("evaluation");
    const cards = await demoRequest<Card[]>("/center/eval360/cards/p-head");
    expect(cards.some((c) => c.projectId === card.projectId)).toBe(true);
    const d = await demoRequest<Detail>(`/center/projects/${card.projectId}/eval360?actorId=p-head&asId=${as[0]!.id}`);
    expect(d.isHead).toBe(true);
    const full = Object.fromEntries(d.targets.map((t) => [t.userId, { s: d.axes.map(() => 7), ov: 7, sr: 7, note: "" }]));
    expect(await rejects(demoRequest(`/center/projects/${card.projectId}/eval360/peer`, { method: "POST", body: { actorId: "p-6", asId: as[0]!.id, sc: full, cm: [], gen: "", eth: "", submitted: false } }), "")).toBe(true);
    const r = await demoRequest<Detail>(`/center/projects/${card.projectId}/eval360/peer`, { method: "POST", body: { actorId: "p-head", asId: as[0]!.id, sc: full, cm: [], gen: "", eth: "", submitted: true } });
    expect(r.peer?.submitted).toBe(true);
    const log = await demoRequest<{ text: string }[]>(`/center/projects/${card.projectId}/eval360/log`);
    expect(log.some((x) => x.text.includes("به نام"))).toBe(true);
    await demoRequest(`/center/eval-projects/${card.projectId}`, { method: "PATCH", body: { actorId: "p-head", title: "نام جدید" } });
    expect((await demoRequest<Card[]>("/center/eval360/cards/p-head")).find((c) => c.projectId === card.projectId)?.title).toBe("نام جدید");
    expect(await rejects(demoRequest(`/center/eval-projects/${card.projectId}`, { method: "DELETE", body: { actorId: "p-2" } }), "مسئول")).toBe(true);
    await demoRequest(`/center/eval-projects/${card.projectId}`, { method: "DELETE", body: { actorId: "p-head" } });
    expect((await demoRequest<Card[]>("/center/eval360/cards/p-head")).some((c) => c.projectId === card.projectId)).toBe(false);
  });
});

describe("Club: head fills for a member", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it("logs the head's name with «(به نام …)»", () => {
    store.createFirstHead("سرارزیاب یک", "h@example.test", "1567");
    store.savePerson({ n: "ارزیاب الف", r: "e", em: "a@example.test", de: 0, ee: 0 });
    store.savePerson({ n: "مسئول باشگاه", r: "m", em: "m@example.test", de: 0, ee: 0 });
    const g = (n: string) => store.listPeople().find((x) => x.n === n)!;
    store.mutateState((s) => { s.p.me = g("مسئول باشگاه").id; });
    const pid = createEvaluation({ name: "ارزیابی نمونه", by: "" });
    setEvalAssignee(pid, "asg4", 0, g("سرارزیاب یک").id); setEvalAssignee(pid, "asg4", 1, g("ارزیاب الف").id);
    const project = listEvaluations().find((x) => x.id === pid)!;
    P.setActingFor("مسئول باشگاه");
    P.projectSetQuestion(pid, g("ارزیاب الف"), 0, "8");
    P.setActingFor(null);
    const log = V.getLog(pid);
    expect(log.some((x) => x.name === "مسئول باشگاه" && x.text.includes("(به نام ارزیاب الف)"))).toBe(true);
    expect(P.projectTeam(project).length).toBe(2);
  });
});
