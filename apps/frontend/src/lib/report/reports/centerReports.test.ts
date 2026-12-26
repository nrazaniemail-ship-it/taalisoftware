import { describe, expect, it } from "vitest";
import { assessorEvaluationReport, payloadReport } from "./centerReports";

describe("center reports", () => {
  it("flattens a declaration file into readable rows", () => {
    const doc = payloadReport("اظهارنامه", { سازمان: "آرمان", بخش: { الف: 1, ب: ["x", "y"] }, خالی: "" });
    const t = doc.blocks.find((b) => b.k === "table");
    expect(t && t.k === "table" ? t.rows.length : 0).toBe(3);
  });
  it("builds the lead's evaluation report with one column per assessor", () => {
    const doc = assessorEvaluationReport({
      title: "پروژه", code: "PRJ-1", organizationName: "سازمان", leadName: "سرارزیاب", updatedAt: null,
      axes: [{ t: "محور ۱", i: [] }, { t: "محور ۲", i: [] }],
      assessors: [{ userId: "a", fullName: "ارزیاب الف" }, { userId: "b", fullName: "ارزیاب ب" }],
      eval: { byAssessor: { a: { s: [8, 9], ov: 9, note: "" }, b: { s: [7, null], ov: null, note: "" } }, strengths: "" },
    });
    const tables = doc.blocks.filter((b) => b.k === "table");
    const scores = tables[1];
    expect(scores && scores.k === "table" ? scores.head : []).toEqual(["محور", "ارزیاب الف", "ارزیاب ب"]);
    expect(scores && scores.k === "table" ? scores.rows.length : 0).toBe(3);
  });
});
