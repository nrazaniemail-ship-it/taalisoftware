import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { usePortalUser } from "./PortalUser";

export interface OrgSummary { id: string; code?: string; legalName: string; displayName?: string }
interface OrgContextValue {
  /** Organizations defined in the Center (used to pick a person's organization). */
  orgs: OrgSummary[] | null;
  /** The signed-in person's organization (set in their profile), or null when not set yet. */
  orgId: string | null;
  org: OrgSummary | null;
  error: string;
}
const Ctx = createContext<OrgContextValue | null>(null);

/** The list comes from the Center's registry (GET /organizations); the active organization comes from the person's profile. */
export function OrgProvider({ children }: { children: ReactNode }) {
  const { accessToken } = useAuth();
  const { me } = usePortalUser();
  const [orgs, setOrgs] = useState<OrgSummary[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<OrgSummary[]>("/organizations", accessToken)
      .then((rows) => { if (active) setOrgs(rows); })
      .catch((reason: unknown) => { if (active) { setOrgs([]); setError(reason instanceof Error ? reason.message : "بارگذاری سازمان‌ها انجام نشد."); } });
    return () => { active = false; };
  }, [accessToken]);

  const profileOrg = me?.org && orgs?.some((o) => o.id === me.org) ? me.org : null;
  const value = useMemo<OrgContextValue>(() => ({
    orgs, orgId: profileOrg, org: orgs?.find((o) => o.id === profileOrg) ?? null, error,
  }), [orgs, profileOrg, error]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useOrg(): OrgContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useOrg must be used within OrgProvider");
  return v;
}
