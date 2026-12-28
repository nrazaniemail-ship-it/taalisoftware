import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";

interface Card { projectId: string; myRole: string; open: boolean; parts: { lead: string | null; peer: string | null; survey: string | null } }
interface Detail { isLead: boolean; isMember: boolean; isHead: boolean; axes: unknown[]; questions: unknown[]; targets: { userId: string; role: string }[]; peer: unknown; leadEval?: unknown; results: { rows: { fillerId: string }[]; targets: { avg: number }[]; surveys: unknown[] } | null }

describe("per-project evaluation (ارزشیابی)", () => {
  it("shows members only their own projects, keeps results for the head, and logs the operations", async () => {
    const cards = await demoRequest<Card[]>("/center/eval360/cards/p-2");
    expect(cards.length > 0).toBe(true);
    expect(cards.every((c) => c.myRole !== "head")).toBe(true);
    const open = cards.find((c) => c.open)!;
    const detail = await demoRequest<Detail>(`/center/projects/${open.projectId}/eval360?actorId=p-2`);
    expect(detail.isMember).toBe(true);
    expect(detail.results).toBe(null);

    const dir = await demoRequest<{ id: string; userId: string }[]>("/center/directory");
    const mates = detail.targets.map((t) => dir.find((d) => d.userId === t.userId)!.id);
    expect(mates.length > 1).toBe(true);
    // a non-member cannot open or fill the project
    await expect(demoRequest(`/center/projects/${open.projectId}/eval360?actorId=p-6`)).rejects.toThrow();
    await expect(demoRequest(`/center/projects/${open.projectId}/eval360/survey`, { method: "POST", body: { actorId: "p-6", s: [], submitted: false } })).rejects.toThrow();
    // the lead cannot post the peer form
    await expect(demoRequest(`/center/projects/${open.projectId}/eval360/peer`, { method: "POST", body: { actorId: "p-2", sc: {}, submitted: false } })).rejects.toThrow();
    // incomplete survey cannot be submitted, a full one can
    await expect(demoRequest(`/center/projects/${open.projectId}/eval360/survey`, { method: "POST", body: { actorId: "p-2", s: [5], submitted: true } })).rejects.toThrow("ده پرسش");
    const s = await demoRequest<Detail & { survey: { submitted: boolean } }>(`/center/projects/${open.projectId}/eval360/survey`, { method: "POST", body: { actorId: "p-2", s: [7, 8, 9, 6, 7, 8, 9, 6, 7, 8], t11: "پیشنهاد", y12: "yes", submitted: true } });
    expect(s.survey.submitted).toBe(true);
    // a team mate fills form 1: partial draft is saved, a partial final is refused, a full one is accepted
    const me = mates[0]!;
    const meUser = dir.find((d) => d.id === me)!.userId;
    const meDetail = await demoRequest<Detail>(`/center/projects/${open.projectId}/eval360?actorId=${me}`);
    const targets = meDetail.targets;
    await expect(demoRequest(`/center/projects/${open.projectId}/eval360/peer`, { method: "POST", body: { actorId: me, sc: {}, submitted: true } })).rejects.toThrow("امتیاز");
    const full = Object.fromEntries(targets.map((t) => [t.userId, { s: meDetail.axes.map(() => 8), ov: 8, sr: 7, note: "" }]));
    await demoRequest(`/center/projects/${open.projectId}/eval360/peer`, { method: "POST", body: { actorId: me, sc: full, cm: [], gen: "x", eth: "", submitted: true } });
    const head = await demoRequest<Detail>(`/center/projects/${open.projectId}/eval360?actorId=p-head`);
    expect(head.isHead).toBe(true);
    expect(head.results!.surveys.length).toBe(1);
    expect(head.results!.rows.filter((r) => r.fillerId === meUser).length).toBe(targets.length);
    expect(head.results!.targets.every((t) => t.avg > 0)).toBe(true);
    const log = await demoRequest<{ text: string }[]>(`/center/projects/${open.projectId}/eval360/log`);
    expect(log.some((x) => x.text.includes("نظرسنجی"))).toBe(true);
  });
});
