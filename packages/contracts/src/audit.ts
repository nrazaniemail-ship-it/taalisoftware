/**
 * Audit event contract (skill §10.3). TYPE-ONLY and additive: it describes what the server must record;
 * it does not change any workflow, permission or scoring rule. Status: proposed (not yet a ratified DR).
 */
export type AuditResult = "success" | "denied" | "failure";

export interface AuditEvent {
  id: string;
  /** who acted (person id) or "system" */
  actor: string;
  /** ISO-8601 time */
  at: string;
  /** dotted verb, e.g. "auth.login", "auth.device.remember", "score.revise", "assessment.finalize", "assessment.reopen" */
  action: string;
  target: { type: string; id: string };
  /** organization / cycle / case the action happened in (tenant isolation) */
  context: { tenantId?: string; cycleId?: string; caseId?: string; runId?: string };
  result: AuditResult;
  /** required for Finalize, Reopen and score changes (DR-006, DR-007) */
  reason?: string;
  /** state before / after for transitions (DR-007) */
  before?: string;
  after?: string;
  correlationId?: string;
}

/** Actions that must always carry a `reason` (checked by `auditProblems`). */
export const AUDIT_REASON_REQUIRED: readonly string[] = ["assessment.finalize", "assessment.reopen", "score.revise", "score.accept"];

/** Pure validation: returns the list of problems (empty = acceptable). Never contains confidential payloads. */
export function auditProblems(e: AuditEvent): string[] {
  const out: string[] = [];
  if (!e.actor) out.push("actor missing");
  if (!e.action) out.push("action missing");
  if (!e.target?.type || !e.target?.id) out.push("target missing");
  if (Number.isNaN(Date.parse(e.at))) out.push("time invalid");
  if (AUDIT_REASON_REQUIRED.includes(e.action) && !e.reason?.trim()) out.push("reason required");
  return out;
}
