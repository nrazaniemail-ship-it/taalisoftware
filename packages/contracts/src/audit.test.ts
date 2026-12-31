import { describe, expect, it } from "vitest";
import { auditProblems, type AuditEvent } from "./audit";

const ev = (over: Partial<AuditEvent>): AuditEvent => ({ id: "a1", actor: "p1", at: "2026-12-30T10:00:00Z", action: "auth.login", target: { type: "person", id: "p1" }, context: {}, result: "success", ...over });

describe("audit event contract", () => {
  it("accepts a complete event", () => { expect(auditProblems(ev({}))).toEqual([]); });
  it("requires actor, target and a valid time", () => {
    expect(auditProblems(ev({ actor: "", target: { type: "", id: "" }, at: "x" })).length).toBe(3);
  });
  it("requires a reason for finalize, reopen and score changes", () => {
    for (const action of ["assessment.finalize", "assessment.reopen", "score.revise", "score.accept"]) {
      expect(auditProblems(ev({ action }))).toEqual(["reason required"]);
      expect(auditProblems(ev({ action, reason: "اصلاح امتیاز پس از اجماع" }))).toEqual([]);
    }
  });
});
