import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";

interface Cycle { id: string; name: string; year: number; projectCount: number }
const rejects = async (p: Promise<unknown>, text: string) => { try { await p; } catch (e) { return (e as Error).message.includes(text); } return false; };

describe("award cycles (دوره جایزه تعالی سازمانی)", () => {
  it("names a card after each assessment year, and lets a cycle be created, renamed and deleted", async () => {
    const list = await demoRequest<Cycle[]>("/center/cycles");
    const y1405 = list.find((c) => c.year === 1405)!;
    expect(y1405.name).toBe("جایزه تعالی سازمانی - ۱۴۰۵");
    expect(y1405.projectCount > 0).toBe(true);
    expect(await rejects(demoRequest(`/center/cycles/${y1405.id}`, { method: "DELETE" }), "پروژه دارد")).toBe(true);
    expect(await rejects(demoRequest("/center/cycles", { method: "POST", body: { year: 1405 } }), "از قبل")).toBe(true);

    const made = await demoRequest<Cycle>("/center/cycles", { method: "POST", body: { year: 1406 } });
    expect(made.name).toBe("جایزه تعالی سازمانی - ۱۴۰۶");
    const renamed = await demoRequest<Cycle>(`/center/cycles/${made.id}`, { method: "PATCH", body: { name: "دورهٔ آزمایشی" } });
    expect(renamed.name).toBe("دورهٔ آزمایشی");
    // a project created for the new year lands in it, and the cycle then keeps its year
    const proj = await demoRequest<{ id: string; year: number }>("/center/projects", { method: "POST", body: { organizationId: "org-4", title: "پروژهٔ ۱۴۰۶", year: 1406, leadAssessorId: "u-1", assessorIds: ["u-3", "u-4", "u-5"] } });
    expect(proj.year).toBe(1406);
    expect((await demoRequest<Cycle[]>("/center/cycles")).find((c) => c.id === made.id)!.projectCount).toBe(1);
    expect(await rejects(demoRequest(`/center/cycles/${made.id}`, { method: "PATCH", body: { year: 1407 } }), "تغییر نمی‌کند")).toBe(true);
    await demoRequest(`/center/projects/${proj.id}/cancel`, { method: "POST", body: {} });
    await demoRequest(`/center/cycles/${made.id}`, { method: "DELETE" });
    expect((await demoRequest<Cycle[]>("/center/cycles")).some((c) => c.id === made.id)).toBe(false);
  });

  it("lets the head clear every evaluation form of a project, and a member only his own", async () => {
    const cards = await demoRequest<{ projectId: string; open: boolean }[]>("/center/eval360/cards/p-2");
    const open = cards.find((c) => c.open)!;
    const body = { actorId: "p-2", s: [7, 7, 7, 7, 7, 7, 7, 7, 7, 7], submitted: true };
    await demoRequest(`/center/projects/${open.projectId}/eval360/survey`, { method: "POST", body });
    await demoRequest(`/center/projects/${open.projectId}/eval360/clear`, { method: "POST", body: { actorId: "p-2" } });
    const mine = await demoRequest<{ survey: unknown }>(`/center/projects/${open.projectId}/eval360?actorId=p-2`);
    expect(mine.survey).toBe(null);
    expect(await rejects(demoRequest(`/center/projects/${open.projectId}/eval360/clear`, { method: "POST", body: { actorId: "p-6" } }), "جزو پروژه")).toBe(true);
    const log = await demoRequest<{ text: string }[]>(`/center/projects/${open.projectId}/eval360/log`);
    expect(log[0]!.text.includes("حذف")).toBe(true);
  });
});
