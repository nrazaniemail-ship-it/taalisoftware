import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";
import * as store from "./legacyPeople";
import { clubHistoryOf, noteClubEdit, sectionOf } from "./clubHistory";

interface Prof { tasks: { role: string; project: { id: string } }[]; evalTasks: string[]; edits: { projectId: string; step: number | null; text: string }[] }
interface Proj { id: string; status: string; team: { userId: string; role: string }[] }

describe("profile tasks and edit history (Center)", () => {
  it("lists evaluation work next to the assessment task and records step edits of the person", async () => {
    const projects = await demoRequest<Proj[]>("/center/projects");
    const open = projects.find((p) => p.status === "assessment_in_progress" && p.team.some((t) => t.role === "lead_assessor"))!;
    expect(open).toBeTruthy();
    const lead = open.team.find((t) => t.role === "lead_assessor")!;
    const people = await demoRequest<{ id: string; userId: string }[]>("/center/directory");
    const leadPerson = people.find((x) => x.userId === lead.userId)!;
    const before = await demoRequest<Prof>(`/center/directory/${lead.userId}/profile`);
    expect(before.tasks.some((t) => t.project.id === open.id)).toBe(true);
    expect(before.evalTasks).toContain(open.id);
    await demoRequest(`/center/projects/${open.id}/steps`, { method: "POST", body: { actorId: leadPerson.id, index: 2, state: "process" } });
    const after = await demoRequest<Prof>(`/center/directory/${lead.userId}/profile`);
    const edit = after.edits.find((e) => e.projectId === open.id && e.step === 2);
    expect(edit).toBeTruthy();
    expect(edit!.text).toContain("ویرایش");
  });
});

describe("Club history", () => {
  it("records sign-ins, sign-outs and at most one edit a minute per section", () => {
    localStorage.removeItem("taali2"); localStorage.removeItem("nejat.clubhist");
    store.createFirstHead("سرارزیاب باشگاه", "h@example.test", "9999");
    const head = store.listPeople()[0]!;
    expect(store.login(head.id, "9999").ok).toBe(true);
    const t0 = new Date(2026, 11, 24, 9, 0);
    noteClubEdit(head.id, "/portal/legacy/decl/new", t0);
    noteClubEdit(head.id, "/portal/legacy/decl/other", new Date(t0.getTime() + 30_000));
    noteClubEdit(head.id, "/portal/legacy/eval/x", new Date(t0.getTime() + 40_000));
    store.logout();
    const h = clubHistoryOf(head.id);
    expect(h.events.map((e) => e.kind)).toEqual(["logout", "login"]);
    expect(h.edits.map((e) => e.section).sort()).toEqual(["ارزیابی", "اظهارنامه"]);
    expect(sectionOf("/portal/legacy/decl").href).toBe("/portal/legacy/decl");
    expect(sectionOf("/portal").section).toBe("باشگاه تعالی");
  });
});
