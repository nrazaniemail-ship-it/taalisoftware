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

  it("reports unknown routes", async () => {
    await expect(demoRequest("/nope")).rejects.toThrow();
  });
});
