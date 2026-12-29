import { beforeEach, describe, expect, it } from "vitest";
import { createEvaluation, listEvaluations, removeEvaluation, setEvalAssignee } from "./legacyEval";
import * as V from "./legacyEv360";
import * as P from "./legacyProjEv360";
import * as store from "./legacyPeople";

const as = (id: string) => store.mutateState((s) => { s.p.me = id; });
const throws = (f: () => void, text: string) => { try { f(); } catch (e) { return (e as Error).message.includes(text); } return false; };
const person = (n: string) => store.listPeople().find((x) => x.n === n)!;

describe("Club: evaluation (ارزشیابی) of one evaluation project", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it("splits parts by role, keeps results for the Club head, and logs the history", () => {
    store.createFirstHead("سرارزیاب یک", "h@example.test", "1567");
    store.savePerson({ n: "ارزیاب الف", r: "e", em: "a@example.test", de: 0, ee: 0 });
    store.savePerson({ n: "ارزیاب ب", r: "e", em: "b@example.test", de: 0, ee: 0 });
    store.savePerson({ n: "مسئول باشگاه", r: "m", em: "m@example.test", de: 0, ee: 0 });
    store.savePerson({ n: "ارزیاب بیرونی", r: "e", em: "o@example.test", de: 0, ee: 0 });
    const lead = person("سرارزیاب یک"), a = person("ارزیاب الف"), b = person("ارزیاب ب"), head = person("مسئول باشگاه"), out = person("ارزیاب بیرونی");
    as(head.id);
    const pid = createEvaluation({ name: "پروژه نمونه", by: "" });
    setEvalAssignee(pid, "asg4", 0, lead.id); setEvalAssignee(pid, "asg4", 1, a.id); setEvalAssignee(pid, "asg4", 2, b.id);
    const project = listEvaluations().find((x) => x.id === pid)!;

    expect(P.projectTeam(project).map((x) => x.n).includes("ارزیاب بیرونی")).toBe(false);
    expect(P.projectLead(project)?.n).toBe("سرارزیاب یک");
    expect(P.projectTargets(project, lead).map((x) => x.n).sort().join()).toBe(["ارزیاب الف", "ارزیاب ب"].sort().join());
    expect(P.projectTargets(project, a).map((x) => x.n).includes("سرارزیاب یک")).toBe(true);
    expect(P.canSeeProjectResults(lead)).toBe(false);
    expect(P.canSeeProjectResults(head)).toBe(true);

    as(out.id);
    expect(P.projectEvaluationCards(out).length).toBe(0);
    as(a.id);
    const mine = P.projectEvaluationCards(a);
    expect(mine.length).toBe(1);
    expect(mine[0]!.parts.peer).toBe("none");
    expect(mine[0]!.parts.lead).toBe(null);

    const T = V.axes().length;
    expect(throws(() => P.submitPeer(project, a), "ثبت نهایی")).toBe(true);
    for (const t of P.projectTargets(project, a)) {
      for (let k = 0; k < T; k++) P.projectSetAxisScore(pid, a, t.n, k, "8");
      P.projectSetOverall(pid, a, t.n, "8");
    }
    expect(P.peerState(project, a)).toBe("draft");
    P.submitPeer(project, a);
    expect(P.peerState(project, a)).toBe("done");
    expect(throws(() => P.submitSurvey(pid, a), "ده پرسش")).toBe(true);
    V.EV_QUESTIONS.forEach((_, i) => P.projectSetQuestion(pid, a, i, "9"));
    P.submitSurvey(pid, a);
    expect(P.surveyState(pid, a)).toBe("done");

    as(head.id);
    const res = P.projectResults(project);
    expect(res.rows.length).toBe(P.projectTargets(project, a).length);
    expect(res.form2.length).toBe(1);
    expect(V.getLog(pid).length >= 4).toBe(true);
    expect(P.projectEvaluationCards(head)[0]!.f1Done).toBe(1);

    // a member clears only his own forms; the Club head clears everything
    as(a.id);
    P.clearProjectEvaluation(project, a);
    expect(P.peerState(project, a)).toBe("none");
    expect(V.getLog(pid)[0]!.text.includes("حذف")).toBe(true);
    as(head.id);
    P.clearProjectEvaluation(project, head);
    expect(P.projectResults(project).rows.length).toBe(0);

    removeEvaluation(pid);
    expect(V.getLog(pid).length).toBe(0);
  });
});
