import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";
import { ARCHIVE_STEP } from "./projectSteps";

interface Proj { steps: string[]; archive: { generatedAt?: string; approvedAt?: string; savedAt?: string; savedTo?: string; checksum?: string; hasSnapshot?: boolean } | null }
const post = (id: string, body: Record<string, unknown>) => demoRequest<Proj>(`/center/projects/${id}/archive`, { method: "POST", body });

describe("tenth project step «اسناد و آرشیو»", () => {
  it("runs generate → approve → save in order, only for the Center head, and only after the declaration was accepted", async () => {
    expect((await demoRequest<Proj>("/center/projects/prj-1")).steps[ARCHIVE_STEP]).toBe("wait");
    await expect(post("prj-1", { actorId: "p-5", action: "generate", snapshot: "{}" })).rejects.toThrow("مسئول مرکز");
    await expect(post("prj-1", { actorId: "p-head", action: "approve" })).rejects.toThrow("تولید");
    await expect(post("prj-1", { actorId: "p-head", action: "save" })).rejects.toThrow("تأیید");
    await expect(post("prj-3", { actorId: "p-head", action: "generate", snapshot: "{}" })).rejects.toThrow("پس از پذیرش");

    const gen = await post("prj-1", { actorId: "p-head", action: "generate", snapshot: '{"x":1}' });
    expect(gen.steps[ARCHIVE_STEP]).toBe("process");
    expect(gen.archive?.generatedAt).toBeTruthy(); expect(gen.archive?.checksum).toBeTruthy(); expect(gen.archive?.hasSnapshot).toBe(true);
    const snap = await demoRequest<{ snapshot: string | null }>("/center/projects/prj-1/archive");
    expect(snap.snapshot).toBe('{"x":1}');

    const ok = await post("prj-1", { actorId: "p-head", action: "approve" });
    expect(ok.archive?.approvedAt).toBeTruthy(); expect(ok.steps[ARCHIVE_STEP]).toBe("process");
    const saved = await post("prj-1", { actorId: "p-head", action: "save", savedTo: "پوشهٔ انتخاب‌شده" });
    expect(saved.steps[ARCHIVE_STEP]).toBe("finish"); expect(saved.archive?.savedTo).toBe("پوشهٔ انتخاب‌شده");

    // generating again starts over: approval and saving are void
    const again = await post("prj-1", { actorId: "p-head", action: "generate", snapshot: '{"x":2}' });
    expect(again.steps[ARCHIVE_STEP]).toBe("process"); expect(again.archive?.approvedAt).toBe(undefined); expect(again.archive?.savedAt).toBe(undefined);
    const log = await demoRequest<{ text: string }[]>("/center/projects/prj-1/eval360/log");
    expect(log.some((l) => l.text.includes("گام ۱۰"))).toBe(true);
  });
});

describe("«ارزشیابی» of a member: the card stays until all his forms are submitted", () => {
  it("leaves the member's pending list (and the head still sees it) after the final submission", async () => {
    const dir = await demoRequest<{ id: string; userId: string }[]>("/center/directory");
    const before = await demoRequest<{ projectId: string; myRole: string; open: boolean }[]>("/center/eval360/cards/p-2?pending=1");
    expect(before.length > 0).toBe(true); expect(before.every((c) => c.open)).toBe(true);
    const target = before.find((c) => c.myRole === "lead_assessor")!;
    const d = await demoRequest<{ targets: { userId: string }[]; axes: unknown[] }>(`/center/projects/${target.projectId}/eval360?actorId=p-2`);
    const mate = dir.find((x) => x.userId === d.targets[0]!.userId)!;
    const md = await demoRequest<{ targets: { userId: string }[]; axes: unknown[]; isLead: boolean }>(`/center/projects/${target.projectId}/eval360?actorId=${mate.id}`);
    expect(md.isLead).toBe(false);
    const mateCards = (id: string) => demoRequest<{ projectId: string }[]>(`/center/eval360/cards/${id}?pending=1`);
    expect((await mateCards(mate.id)).some((c) => c.projectId === target.projectId)).toBe(true);
    const full = Object.fromEntries(md.targets.map((t) => [t.userId, { s: md.axes.map(() => 8), ov: 8, sr: 7, note: "" }]));
    await demoRequest(`/center/projects/${target.projectId}/eval360/peer`, { method: "POST", body: { actorId: mate.id, sc: full, cm: [], gen: "x", eth: "", submitted: true } });
    expect((await mateCards(mate.id)).some((c) => c.projectId === target.projectId)).toBe(true); // survey still open
    await demoRequest(`/center/projects/${target.projectId}/eval360/survey`, { method: "POST", body: { actorId: mate.id, s: [7, 8, 9, 6, 7, 8, 9, 6, 7, 8], t11: "", y12: "yes", y13: "yes", y14: "yes", t15: "", nt: "", submitted: true } });
    expect((await mateCards(mate.id)).some((c) => c.projectId === target.projectId)).toBe(false);
    // without the filter (task guide, head) the card is still listed
    expect((await demoRequest<{ projectId: string }[]>(`/center/eval360/cards/${mate.id}`)).some((c) => c.projectId === target.projectId)).toBe(true);
    expect((await demoRequest<{ projectId: string }[]>("/center/eval360/cards/p-head?pending=1")).some((c) => c.projectId === target.projectId)).toBe(true);
  });
});
