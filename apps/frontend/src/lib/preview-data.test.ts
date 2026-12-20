import { describe, expect, it } from "vitest";
import { previewApiRequest } from "./preview-data";

describe("preview API adapter", () => {
  it("returns sample organizations without requiring an API token", async () => {
    const rows = await previewApiRequest<Array<{ id: string; displayName: string }>>("/center/organizations");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "demo-org-01", displayName: "شرکت نمونه پیشرو" });
  });

  it("returns sample submissions for the organization workspace", async () => {
    const rows = await previewApiRequest<Array<{ kind: string; status: string }>>("/org/submissions");
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]).toHaveProperty("kind");
    expect(rows[0]).toHaveProperty("status");
  });

  it("rejects every write operation before any network request can occur", async () => {
    await expect(previewApiRequest("/center/organizations", "POST"))
      .rejects.toThrow("این عملیات در حالت پیش‌نمایش غیرفعال است");
    await expect(previewApiRequest("/org/submissions", "PATCH"))
      .rejects.toThrow("هیچ تغییری در سامانه واقعی ثبت نمی‌شود");
  });
});
