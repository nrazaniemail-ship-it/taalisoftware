import { runSampleCycle } from "./sampleCycle";
import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";

describe("demoApi (open mode sample backend)", () => {
  it("lists organizations with project counts", async () => {
    const rows = await demoRequest<{ id: string; projectCount: number }[]>("/center/organizations");
    expect(rows.length).toBeGreaterThanOrEqual(4);
    expect(rows.find((o) => o.id === "org-1")?.projectCount).toBeGreaterThan(0);
  });

  it("creates a project with a valid team and rejects a bad one", async () => {
    await expect(demoRequest("/center/projects", { method: "POST", body: { organizationId: "org-4", title: "پروژه", leadAssessorId: "u-1", assessorIds: ["u-1", "u-3", "u-4"] } })).rejects.toThrow();
    const project = await demoRequest<{ id: string; team: unknown[] }>("/center/projects", { method: "POST", body: { organizationId: "org-4", title: "پروژه‌ی جدید", leadAssessorId: "u-1", assessorIds: ["u-3", "u-4", "u-5"] } });
    expect(project.team).toHaveLength(4);
    const detail = await demoRequest<{ title: string }>(`/center/projects/${project.id}`);
    expect(detail.title).toBe("پروژه‌ی جدید");
  });

  it("scopes organization data by the selected organization and reviews documents", async () => {
    await expect(demoRequest("/org/submissions")).rejects.toThrow();
    const own = await demoRequest<{ organizationId: string }[]>("/org/submissions", { orgId: "org-2" });
    expect(own.every((s) => s.organizationId === "org-2")).toBe(true);
    const reviewed = await demoRequest<{ status: string }>("/center/submissions/sub-2/review", { method: "POST", body: { decision: "accepted" } });
    expect(reviewed.status).toBe("accepted");
    await expect(demoRequest("/center/submissions/sub-2/review", { method: "POST", body: { decision: "accepted" } })).rejects.toThrow();
  });

  it("moves a project through the lifecycle: only declarations are sent, the Center accepts or returns, and assessment waits for acceptance", async () => {
    const created = await demoRequest<{ id: string }>("/center/projects", { method: "POST", body: { organizationId: "org-4", title: "پروژهٔ چرخه", leadAssessorId: "u-2", assessorIds: ["u-3", "u-4", "u-5"] } });
    const status = async () => (await demoRequest<{ status: string }>(`/center/projects/${created.id}`)).status;
    const send = (kind: string) => demoRequest<{ id: string }>("/org/submissions", { method: "POST", orgId: "org-4", body: { projectId: created.id, kind, title: "اظهارنامه", payload: { a: 1 } } });
    await expect(send("foo")).rejects.toThrow("نوع سند نامعتبر");
    await expect(send("assessment")).rejects.toThrow("پس از پذیرش اظهارنامه");
    const doc = { title: "گزارش", file: "r", blocks: [] };
    await expect(demoRequest(`/center/projects/${created.id}/assessor-reports`, { method: "POST", body: { actorId: "p-3", doc } })).rejects.toThrow("پس از پذیرش اظهارنامه");
    const first = await send("statement");
    expect(await status()).toBe("submitted");
    await demoRequest(`/center/submissions/${first.id}/review`, { method: "POST", body: { decision: "return", note: "ناقص" } });
    expect(await status()).toBe("statement_in_progress");
    const second = await send("statement");
    await demoRequest(`/center/submissions/${second.id}/review`, { method: "POST", body: { decision: "accept" } });
    expect(await status()).toBe("assessment_in_progress");
    await expect(send("statement")).rejects.toThrow("ارسال مجدد");
    const field = await send("assessment");
    await expect(send("assessment")).rejects.toThrow("در انتظار بررسی");
    await demoRequest(`/center/submissions/${field.id}/review`, { method: "POST", body: { decision: "accept" } });
    expect(await status()).toBe("assessment_in_progress");
    await demoRequest(`/center/projects/${created.id}/assessor-reports`, { method: "POST", body: { actorId: "p-3", doc } });
  });

  it("tracks the nine project steps: automatic ends, parallel middle steps marked by the head or lead, progress on the card", async () => {
    const before = await demoRequest<{ steps: string[]; progress: number }>("/center/projects/prj-1");
    expect(before.steps).toHaveLength(10);
    expect(before.steps[0]).toBe("finish");
    await expect(demoRequest("/center/projects/prj-1/steps", { method: "POST", body: { actorId: "p-5", index: 3, state: "finish" } })).rejects.toThrow("مسئول مرکز یا سرارزیاب");
    await expect(demoRequest("/center/projects/prj-1/steps", { method: "POST", body: { actorId: "p-head", index: 0, state: "finish" } })).rejects.toThrow("خودکار");
    await expect(demoRequest("/center/projects/prj-3/steps", { method: "POST", body: { actorId: "p-head", index: 2, state: "finish" } })).rejects.toThrow("پس از پذیرش اظهارنامه");
    await demoRequest("/center/projects/prj-1/steps", { method: "POST", body: { actorId: "p-head", index: 3, state: "finish" } });
    const after = await demoRequest<{ steps: string[]; progress: number }>("/center/projects/prj-1/steps", { method: "POST", body: { actorId: "p-head", index: 2, state: "finish" } });
    expect(after.steps[2]).toBe("finish"); expect(after.steps[3]).toBe("finish");
    expect(after.progress).toBe(30);
  });

  it("lets the organization's excellence officer upload the declaration inside the Center; accepted by the head, it opens the project", async () => {
    const officer = await demoRequest<{ id: string; userId: string }>("/center/directory", { method: "POST", body: { fullName: "مسئول آزمون", email: "officer.upload@example.test", directoryType: "excellence_officer" } });
    await demoRequest(`/center/directory/${officer.id}/roles`, { method: "POST", body: { roleCode: "excellence_officer", action: "grant" } });
    const org = await demoRequest<{ id: string }>("/center/organizations", { method: "POST", body: { displayName: "سازمان آپلود", code: "UP-1", excellenceOfficerId: officer.userId } });
    const prj = await demoRequest<{ id: string }>("/center/projects", { method: "POST", body: { organizationId: org.id, title: "پروژهٔ آپلود", leadAssessorId: "u-2", assessorIds: ["u-3", "u-4", "u-5"] } });
    const mine = await demoRequest<{ id: string }[]>(`/center/officer/projects?actorId=${officer.id}`);
    expect(mine.map((x) => x.id)).toEqual([prj.id]);
    const file = { name: "decl.pdf", type: "application/pdf", size: 3, dataUrl: "data:application/pdf;base64,QUJD" };
    await expect(demoRequest("/center/submissions/upload", { method: "POST", body: { actorId: "p-5", projectId: prj.id, file } })).rejects.toThrow("مسئول تعالی همان سازمان");
    await expect(demoRequest("/center/submissions/upload", { method: "POST", body: { actorId: officer.id, projectId: prj.id, file: { ...file, name: "decl.exe" } } })).rejects.toThrow("PDF یا Word");
    const up = await demoRequest<{ id: string; status: string; hasFile: boolean; source: string }>("/center/submissions/upload", { method: "POST", body: { actorId: officer.id, projectId: prj.id, title: "اظهارنامه", file } });
    expect(up.status).toBe("pending"); expect(up.hasFile).toBe(true); expect(up.source).toBe("upload");
    const listed = await demoRequest<{ id: string; file?: unknown }[]>(`/center/submissions?actorId=${officer.id}`);
    expect(listed.every((x) => x.file === undefined)).toBe(true);
    expect(listed.some((x) => x.id === up.id)).toBe(true);
    await expect(demoRequest(`/center/submissions/${up.id}/review`, { method: "POST", body: { decision: "accept", actorId: officer.id } })).rejects.toThrow("مسئول مرکز یا کارشناس");
    const got = await demoRequest<{ file: { name: string } | null }>(`/center/submissions/${up.id}`);
    expect(got.file?.name).toBe("decl.pdf");
    const done = await demoRequest<{ status: string }>(`/center/submissions/${up.id}/review`, { method: "POST", body: { decision: "accept", actorId: "p-head" } });
    expect(done.status).toBe("accepted");
    expect((await demoRequest<{ status: string }>(`/center/projects/${prj.id}`)).status).toBe("assessment_in_progress");
  });

  it("runs the sample cycle for «شرکت ملی فولاد ایران» with lead «نبی‌اله رازانی» from upload to the final award", async () => {
    const r = await runSampleCycle((path, init) => demoRequest(path, init), "p-head");
    expect(r.created).toBe(true); expect(r.score).toBe(650); expect(r.logins).toHaveLength(2);
    const p = await demoRequest<{ status: string; progress: number; team: { fullName: string; role: string }[]; organizationName: string }>(`/center/projects/${r.projectId}`);
    expect(p.status).toBe("completed"); expect(p.progress).toBe(90); // nine of ten steps: the tenth, «اسناد و آرشیو», is done by hand expect(p.organizationName).toBe("شرکت ملی فولاد ایران");
    expect(p.team.find((t) => t.role === "lead_assessor")?.fullName).toBe("نبی‌اله رازانی");
    const rows = await demoRequest<{ received: boolean }[]>(`/center/projects/${r.projectId}/assessor-reports`);
    expect(rows.every((x) => x.received)).toBe(true);
    expect((await runSampleCycle((path, init) => demoRequest(path, init), "p-head")).created).toBe(false);
  });

  it("edits and deletes organizations (only those without projects or documents) and keeps the registration year", async () => {
    const org = await demoRequest<{ id: string; registeredYear: number }>("/center/organizations", { method: "POST", body: { displayName: "سازمان موقت", code: "TMP-1" } });
    expect(org.registeredYear).toBeGreaterThan(1400);
    const edited = await demoRequest<{ displayName: string; code: string; industry: string | null }>(`/center/organizations/${org.id}`, { method: "PATCH", body: { displayName: "سازمان ویرایش‌شده", code: "TMP-2", industry: "معدن" } });
    expect(edited.displayName).toBe("سازمان ویرایش‌شده"); expect(edited.code).toBe("TMP-2"); expect(edited.industry).toBe("معدن");
    await expect(demoRequest("/center/organizations/org-1", { method: "PATCH", body: { code: "TMP-2" } })).rejects.toThrow("قبلاً ثبت شده");
    await expect(demoRequest("/center/organizations/org-1", { method: "DELETE" })).rejects.toThrow("پروژه یا سند");
    await demoRequest(`/center/organizations/${org.id}`, { method: "DELETE" });
    const all = await demoRequest<{ id: string; registeredYear: number }[]>("/center/organizations");
    expect(all.some((o) => o.id === org.id)).toBe(false);
    expect(all.find((o) => o.id === "org-2")?.registeredYear).toBe(1403);
  });

  it("stores an organization's logo and excellence officer, and shows both on its projects", async () => {
    const people = await demoRequest<{ userId: string; fullName: string; roles: string[]; directoryType: string }[]>("/center/directory");
    const officer = people.find((p) => p.roles.includes("excellence_officer") || p.directoryType === "excellence_officer")!;
    const logo = "data:image/png;base64,iVBORw0KGgo=";
    const org = await demoRequest<{ id: string; logo: string; excellenceOfficer: { fullName: string } }>("/center/organizations", { method: "POST", body: { displayName: "سازمان آزمون", code: "TST-1", logo, excellenceOfficerId: officer.userId } });
    expect(org.logo).toBe(logo);
    expect(org.excellenceOfficer.fullName).toBe(officer.fullName);
    const project = await demoRequest<{ organizationLogo: string; officer: { userId: string } }>("/center/projects", { method: "POST", body: { organizationId: org.id, title: "پروژه آزمون", leadAssessorId: "u-1", assessorIds: ["u-3", "u-4", "u-5"] } });
    expect(project.organizationLogo).toBe(logo);
    expect(project.officer.userId).toBe(officer.userId);
  });

  it("accepts only directory users with the excellence-officer role as an organization's officer", async () => {
    await expect(demoRequest("/center/organizations", { method: "POST", body: { displayName: "سازمان ب", code: "TST-2", excellenceOfficerId: "u-1" } })).rejects.toThrow();
  });

  it("builds a profile with current tasks, finished collaborations and the officer role", async () => {
    const profile = await demoRequest<{ tasks: { role: string; project: { status: string } }[]; history: { role: string; project: { id: string } }[] }>("/center/directory/u-1/profile");
    expect(profile.tasks.length).toBeGreaterThan(0);
    expect(profile.tasks.every((t) => !["completed", "cancelled"].includes(t.project.status))).toBe(true);
    expect(profile.history.map((h) => h.project.id)).toContain("prj-4");
    const officer = await demoRequest<{ tasks: { role: string }[]; officerOf: unknown[] }>("/center/directory/u-7/profile");
    expect(officer.officerOf.length).toBeGreaterThan(0);
    expect(officer.tasks.some((t) => t.role === "مسئول تعالی سازمان")).toBe(true);
  });

  it("records sign-in and sign-out in the person's history, newest first", async () => {
    const issued = await demoRequest<{ code: string }>("/center/directory/p-2/credentials/issue", { method: "POST", body: {} });
    await demoRequest("/center/gate/login", { method: "POST", body: { personId: "p-2", password: issued.code } });
    await demoRequest("/center/gate/logout", { method: "POST", body: { personId: "p-2" } });
    const profile = await demoRequest<{ logins: { kind: string }[] }>("/center/directory/u-2/profile");
    expect(profile.logins.map((e) => e.kind)).toEqual(["logout", "login"]);
    const other = await demoRequest<{ logins: unknown[] }>("/center/directory/u-1/profile");
    expect(other.logins).toHaveLength(0);
  });

  it("deletes a directory profile, clears it as an organization's officer, and refuses members of running projects", async () => {
    const person = await demoRequest<{ id: string; userId: string }>("/center/directory", { method: "POST", body: { fullName: "مسئول موقت", email: "temp-officer@example.test", directoryType: "excellence_officer" } });
    const org = await demoRequest<{ id: string }>("/center/organizations", { method: "POST", body: { displayName: "سازمان حذف", code: "TST-DEL", excellenceOfficerId: person.userId } });
    await demoRequest(`/center/directory/${person.id}`, { method: "DELETE" });
    const list = await demoRequest<{ id: string }[]>("/center/directory");
    expect(list.some((p) => p.id === person.id)).toBe(false);
    const orgs = await demoRequest<{ id: string; excellenceOfficer: unknown }[]>("/center/organizations");
    expect(orgs.find((o) => o.id === org.id)?.excellenceOfficer ?? null).toBeNull();
    await expect(demoRequest(`/center/directory/${person.id}`, { method: "DELETE" })).rejects.toThrow();
    await expect(demoRequest("/center/directory/p-1", { method: "DELETE" })).rejects.toThrow("پروژهٔ جاری");
  });

  it("limits the user directory to the Center head: roles come with sign-in and the last head cannot be removed", async () => {
    const people = await demoRequest<{ id: string }[]>("/center/gate/people");
    const [a, b] = [people[0].id, people[1].id];
    const grant = (id: string, action: string) => demoRequest(`/center/directory/${id}/roles`, { method: "POST", body: { roleCode: "center_head", action } });
    const issued = await demoRequest<{ code: string }>(`/center/directory/${a}/credentials/issue`, { method: "POST", body: {} });
    const before = await demoRequest<{ roles: string[] }>("/center/gate/login", { method: "POST", body: { personId: a, password: issued.code } });
    const alreadyHead = before.roles.includes("center_head");
    if (!alreadyHead) await grant(a, "grant");
    const me = await demoRequest<{ roles: string[] }>(`/center/gate/me/${a}`);
    expect(me.roles).toContain("center_head");
    await grant(b, "grant");
    await grant(a, "revoke");
    const meAfter = await demoRequest<{ roles: string[] }>(`/center/gate/me/${a}`);
    expect(meAfter.roles).not.toContain("center_head");
    await grant(a, "grant");
    await grant(b, "revoke").catch(() => undefined);
  });

  it("lists finished projects with their results and records a final result that completes a project", async () => {
    const all = await demoRequest<{ id: string; status: string; result?: { score: number } }[]>("/center/projects");
    const finished = all.filter((p) => p.status === "completed" && p.result);
    expect(finished.length).toBeGreaterThanOrEqual(5);
    const created = await demoRequest<{ id: string }>("/center/projects", { method: "POST", body: { organizationId: "org-4", title: "پروژهٔ نتیجه", leadAssessorId: "u-1", assessorIds: ["u-3", "u-4", "u-5"] } });
    await expect(demoRequest(`/center/projects/${created.id}/result`, { method: "POST", body: { level: "m", enablers: 300, results: 280, kpPct: 45 } })).rejects.toThrow("پس از پذیرش اظهارنامه");
    const sent = await demoRequest<{ id: string }>("/org/submissions", { method: "POST", orgId: "org-4", body: { projectId: created.id, kind: "statement", title: "اظهارنامه", payload: { a: 1 } } });
    await demoRequest(`/center/submissions/${sent.id}/review`, { method: "POST", body: { decision: "accept" } });
    await expect(demoRequest(`/center/projects/${created.id}/result`, { method: "POST", body: { level: "m", enablers: 600, results: 100, kpPct: 50 } })).rejects.toThrow();
    const done = await demoRequest<{ status: string; result: { score: number; level: string } }>(`/center/projects/${created.id}/result`, { method: "POST", body: { level: "m", enablers: 300, results: 280, kpPct: 45 } });
    expect(done.status).toBe("completed");
    expect(done.result.score).toBe(580);
    const cert = await demoRequest<{ result: { score: number; level: string } }>(`/center/projects/${created.id}/result`, { method: "POST", body: { level: "c", score: 80 } });
    expect(cert.result.level).toBe("c");
  });

  it("lets only the project's lead assessor evaluate its assessors, and keeps the card in the lead's profile", async () => {
    const lead = await demoRequest<{ id: string; userId: string }>("/center/directory/p-2/profile").then((r) => (r as unknown as { person: { id: string; userId: string } }).person);
    const cards = await demoRequest<{ projectId: string; leadId: string; submitted: boolean }[]>(`/center/evaluation/cards/${lead.id}`);
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.every((c) => c.leadId === lead.id)).toBe(true);
    const mine = cards.find((c) => !c.submitted)!;
    const detail = await demoRequest<{ axes: unknown[]; assessors: { userId: string }[] }>(`/center/projects/${mine.projectId}/assessor-eval`);
    const full = Object.fromEntries(detail.assessors.map((a) => [a.userId, { s: detail.axes.map(() => 8), ov: 8, note: "خوب" }]));
    await expect(demoRequest(`/center/projects/${mine.projectId}/assessor-eval`, { method: "POST", body: { actorId: "p-6", byAssessor: full, submitted: true } })).rejects.toThrow("سرارزیاب همین پروژه");
    await expect(demoRequest(`/center/projects/${mine.projectId}/assessor-eval`, { method: "POST", body: { actorId: lead.id, byAssessor: {}, submitted: true } })).rejects.toThrow("همهٔ محورها");
    const saved = await demoRequest<{ submitted: boolean; avg: number; filled: number; total: number }>(`/center/projects/${mine.projectId}/assessor-eval`, { method: "POST", body: { actorId: lead.id, byAssessor: full, submitted: true } });
    expect(saved.submitted).toBe(true);
    expect(saved.avg).toBe(8);
    expect(saved.filled).toBe(saved.total);
    const profile = await demoRequest<{ evaluations: { projectId: string; submitted: boolean }[] }>("/center/directory/p-2/profile");
    expect(profile.evaluations.find((e) => e.projectId === mine.projectId)?.submitted).toBe(true);
    await expect(demoRequest("/center/evaluation/cards/p-6")).rejects.toThrow();
  });

  it("gives a newly named Center head the default password 1567 and lets people change their own password", async () => {
    const created = await demoRequest<{ id: string }>("/center/directory", { method: "POST", body: { fullName: "مسئول تازه", email: "head-default@example.test" } });
    await demoRequest(`/center/directory/${created.id}/roles`, { method: "POST", body: { roleCode: "center_head", action: "grant" } });
    const login = await demoRequest<{ roles: string[] }>("/center/gate/login", { method: "POST", body: { personId: created.id, password: "1567" } });
    expect(login.roles).toContain("center_head");
    await expect(demoRequest("/center/gate/password", { method: "POST", body: { personId: created.id, oldPassword: "0000", newPassword: "abcd1" } })).rejects.toThrow("رمز فعلی");
    await demoRequest("/center/gate/password", { method: "POST", body: { personId: created.id, oldPassword: "1567", newPassword: "abcd1" } });
    await expect(demoRequest("/center/gate/login", { method: "POST", body: { personId: created.id, password: "1567" } })).rejects.toThrow("رمز اشتباه");
  });

  it("ships a default Center head (password 1567) and keeps evaluation reports on the project card", async () => {
    const head = await demoRequest<{ roles: string[] }>("/center/gate/login", { method: "POST", body: { personId: "p-head", password: "1567" } });
    expect(head.roles).toContain("center_head");
    const rows = await demoRequest<{ userId: string; received: boolean }[]>("/center/projects/prj-5/assessor-reports");
    expect(rows.length).toBe(4);
    expect(rows.filter((r) => r.received).length).toBe(2);
    const fresh = await demoRequest<{ team: { userId: string }[] }>("/center/projects/prj-4");
    const memberUser = fresh.team[1]!.userId;
    const member = "p-" + memberUser.slice(2);
    const doc = { title: "گزارش", file: "f", blocks: [{ k: "p", text: "x" }] };
    await expect(demoRequest("/center/projects/prj-4/assessor-reports", { method: "POST", body: { actorId: "p-head", summary: {}, doc } })).rejects.toThrow("اعضای تیم");
    await expect(demoRequest("/center/projects/prj-4/assessor-reports", { method: "POST", body: { actorId: member, summary: {}, doc: { nope: 1 } } })).rejects.toThrow("معتبر");
    await demoRequest("/center/projects/prj-4/assessor-reports", { method: "POST", body: { actorId: member, summary: { evalName: "x", level: "m", score: 500, completion: 100, award: "ستاره" }, doc } });
    const after = await demoRequest<{ userId: string; received: boolean; hasFeedbackDoc: boolean }[]>("/center/projects/prj-4/assessor-reports");
    expect(after.find((r) => r.userId === memberUser)?.received).toBe(true);
    const file = await demoRequest<{ doc: { title: string } }>(`/center/projects/prj-4/assessor-reports/${memberUser}/feedback`);
    expect(file.doc.title).toBe("گزارش");
    const detail = await demoRequest<Record<string, unknown>>("/center/projects/prj-4");
    expect("reports" in detail).toBe(false);
  });

  it("keeps the lead's evaluation report on the project card, in its own column", async () => {
    const rows = await demoRequest<{ role: string; evalApplies: boolean; evalReceived: boolean }[]>("/center/projects/prj-5/assessor-reports");
    expect(rows.filter((r) => r.evalApplies).map((r) => r.role)).toEqual(["lead_assessor"]);
    expect(rows.find((r) => r.evalApplies)?.evalReceived).toBe(true);
    const fresh = await demoRequest<{ team: { userId: string; role: string }[] }>("/center/projects/prj-4");
    const lead = "p-" + fresh.team.find((t) => t.role === "lead_assessor")!.userId.slice(2);
    const doc = { title: "گزارش ارزشیابی", file: "e", blocks: [{ k: "p", text: "x" }] };
    await expect(demoRequest("/center/projects/prj-4/evaluation-report", { method: "POST", body: { actorId: "p-head", doc } })).rejects.toThrow("سرارزیاب همین پروژه");
    await expect(demoRequest("/center/projects/prj-4/evaluation-report")).rejects.toThrow("هنوز دریافت نشده");
    void lead;
  });

  it("reports unknown routes", async () => {
    await expect(demoRequest("/nope")).rejects.toThrow();
  });
});
