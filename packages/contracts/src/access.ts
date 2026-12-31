/**
 * Access context contract (skill §6.5, §10.2; DR-005). TYPE-ONLY and additive.
 * Membership, Assignment and Scope are three separate facts; a server-side decision must check all three in context.
 * Status: proposed. The Frontend only adapts the display; the decision is always made on the server.
 */
export interface Membership { personId: string; tenantId: string; status: "active" | "suspended" | "ended" }
export interface Assignment { personId: string; target: { type: "case" | "run" | "project"; id: string }; role: string }
export interface Scope { personId: string; allows: string[] /* e.g. criterion codes or operations */ }

export interface AccessContext {
  accountActive: boolean;
  roles: string[];
  memberships: Membership[];
  assignments: Assignment[];
  scopes: Scope[];
  /** workflow state of the target entity */
  entityState?: string;
  /** data classification of the target */
  sensitivity?: "public" | "internal" | "confidential";
}

export type AccessDecision = { allow: true } | { allow: false; reason: "inactive" | "no_role" | "no_membership" | "no_assignment" | "out_of_scope" | "state" };
