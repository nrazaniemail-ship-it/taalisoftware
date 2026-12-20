import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";

export interface OrgSummary { id: string; code?: string; legalName: string; displayName?: string }
interface OrgContextValue {
  orgs: OrgSummary[] | null;
  orgId: string | null;
  org: OrgSummary | null;
  selectOrg: (id: string | null) => void;
  error: string;
}
const Ctx = createContext<OrgContextValue | null>(null);
const ORG_KEY = "nejat.org";

function readOrg(): string | null {
  try { return sessionStorage.getItem(ORG_KEY); } catch { return null; }
}

/** The organization list comes from the Center's registry (GET /organizations). */
export function OrgProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, previewMode } = useAuth();
  const [orgs, setOrgs] = useState<OrgSummary[] | null>(null);
  const [orgId, setOrgId] = useState<string | null>(previewMode ? null : readOrg());
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<OrgSummary[]>("/organizations", accessToken)
      .then((rows) => {
        if (!active) return;
        setOrgs(rows);
        setOrgId((current) => {
          const next = current && rows.some((o) => o.id === current) ? current : rows.length === 1 ? rows[0]!.id : null;
          try { if (next) sessionStorage.setItem(ORG_KEY, next); else sessionStorage.removeItem(ORG_KEY); } catch { /* ignore */ }
          return next;
        });
      })
      .catch((reason: unknown) => { if (active) { setOrgs([]); setError(reason instanceof Error ? reason.message : "بارگذاری سازمان‌ها انجام نشد."); } });
    return () => { active = false; };
  }, [accessToken, previewMode]);

  const value = useMemo<OrgContextValue>(() => ({
    orgs,
    orgId,
    org: orgs?.find((o) => o.id === orgId) ?? null,
    error,
    selectOrg: (id) => {
      try { if (id) sessionStorage.setItem(ORG_KEY, id); else sessionStorage.removeItem(ORG_KEY); } catch { /* ignore */ }
      setOrgId(id);
    },
  }), [orgs, orgId, error]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useOrg(): OrgContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useOrg must be used within OrgProvider");
  return v;
}
