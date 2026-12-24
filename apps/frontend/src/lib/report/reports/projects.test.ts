import { describe, expect, it } from "vitest";
import { centerProjectsReport } from "./projects";

const row = { code: "PRJ-1", title: "پروژه یک", organizationName: "سازمان الف", status: "آماده شروع", officerName: "رضا مرادی", leadName: "سرارزیاب یک", assessorNames: ["ارزیاب دو", "ارزیاب سه"] };

describe("center projects report", () => {
  it("builds one table row per project with the team and officer", () => {
    const doc = centerProjectsReport([row, { ...row, code: "PRJ-2", officerName: "", leadName: "" }], "همه سازمان‌ها");
    const table = doc.blocks.find((b) => b.k === "table") as { rows: string[][] };
    expect(table.rows).toHaveLength(2);
    expect(table.rows[0]).toContain("رضا مرادی");
    expect(table.rows[0]).toContain("ارزیاب دو، ارزیاب سه");
    expect(table.rows[1]![5]).toBe("—");
    expect(table.rows[1]![7]).toBe("—");
  });

  it("names the scope and the count in the subtitle", () => {
    const doc = centerProjectsReport([row], "سازمان: الف");
    const p = doc.blocks.find((b) => b.k === "p") as { text: string };
    expect(p.text).toContain("سازمان: الف");
    expect(p.text).toContain("۱");
  });
});
