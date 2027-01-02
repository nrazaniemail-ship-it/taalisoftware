import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";
import { centerPrefix } from "./personCode";

interface Proj { id: string; status: string; team: { userId: string; role: string }[]; jury?: { userId: string }[]; scientific?: { userId: string }[] }

const grant = (id: string) => demoRequest(`/center/directory/${id}/roles`, { method: "POST", body: { roleCode: "juror", action: "grant" } });

describe("project team editing, jury and scientific committee (demo backend)", () => {
  it("codes a juror with JU", () => {
    expect(centerPrefix(["juror"], "center_staff")).toBe("JU");
    expect(centerPrefix(["assessor", "juror"], "assessor")).toBe("AS");
  });

  it("creates a project with committees, edits the team and validates each group", async () => {
    await grant("p-6"); await grant("p-5"); await grant("p-7");
    const created = await demoRequest<Proj>("/center/projects", { method: "POST", body: { organizationId: "org-2", title: "پروژهٔ آزمون تیم", leadAssessorId: "u-1", assessorIds: ["u-3", "u-4", "u-5"], juryIds: ["u-6", "u-5", "u-7"], scientificIds: ["u-1", "u-2", "u-6"] } });
    expect(created.jury?.map((x) => x.userId)).toEqual(["u-6", "u-5", "u-7"]);
    expect(created.scientific).toHaveLength(3);

    const edited = await demoRequest<Proj>(`/center/projects/${created.id}`, { method: "PATCH", body: { leadAssessorId: "u-2", assessorIds: ["u-1", "u-3", "u-4"], actorId: "p-head" } });
    expect(edited.team.find((x) => x.role === "lead_assessor")?.userId).toBe("u-2");
    expect(edited.team.filter((x) => x.role === "assessor").map((x) => x.userId)).toEqual(["u-1", "u-3", "u-4"]);
    expect(edited.jury).toHaveLength(3);

    await expect(demoRequest(`/center/projects/${created.id}`, { method: "PATCH", body: { leadAssessorId: "u-2", assessorIds: ["u-2", "u-3", "u-4"] } })).rejects.toThrow();
    await expect(demoRequest(`/center/projects/${created.id}`, { method: "PATCH", body: { juryIds: ["u-6", "u-5"] } })).rejects.toThrow();
    await expect(demoRequest(`/center/projects/${created.id}`, { method: "PATCH", body: { juryIds: ["u-1", "u-2", "u-3"] } })).rejects.toThrow();
    const again = await demoRequest<Proj>(`/center/projects/${created.id}`);
    expect(again.team.find((x) => x.role === "lead_assessor")?.userId).toBe("u-2");
    expect(again.jury?.map((x) => x.userId)).toEqual(["u-6", "u-5", "u-7"]);
  });

  it("does not change the team of a completed project", async () => {
    const all = await demoRequest<Proj[]>("/center/projects");
    const done = all.find((x) => x.status === "completed");
    if (!done) return;
    await expect(demoRequest(`/center/projects/${done.id}`, { method: "PATCH", body: { leadAssessorId: "u-1", assessorIds: ["u-3", "u-4", "u-5"] } })).rejects.toThrow();
  });
});
