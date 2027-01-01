import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "../../auth/AuthProvider";
import { CENTER_DEFAULT, CENTER_LOCKED, CENTER_SECTIONS, canOpen, mergeMatrix, type AccessMatrix } from "../../lib/accessMatrix";
import { identityService } from "../../modules/identity";
import { permissionsService } from "../../modules/permissions";
import { rankingsService } from "../../modules/directory";
import { forgetRemembered, getRemembered } from "../../lib/rememberDevice";

export interface CenterOrg { id: string; code?: string; legalName: string; displayName?: string }
/** roles come from the sign-in answer; sessions saved before roles existed are refreshed on load. */
export interface CenterUser { id: string; fullName: string; roles?: string[] }
/** Role code of the Center head («مسئول مرکز تعالی»), the only person who may open «کاربران». */
export const CENTER_HEAD_ROLE = "center_head";
interface Ctx {
  user: CenterUser | null;
  /** true for the Center head («مسئول مرکز تعالی»). */
  isHead: boolean;
  /** May the signed-in person open this section (per the access table)? */
  allowed: (section: string) => boolean;
  access: AccessMatrix;
  reloadAccess: () => Promise<void>;
  orgs: CenterOrg[];
  /** "" = all organizations. */
  activeOrgId: string;
  setActiveOrgId: (id: string) => void;
  signIn: (u: CenterUser) => void;
  signOut: () => void;
  reloadOrgs: () => Promise<void>;
  /** Latest ranking of each assessor / lead assessor (userId → rank); people without one are shown as 0. */
  ranks: Record<string, number>;
  reloadRanks: () => Promise<void>;
}
const C = createContext<Ctx | null>(null);
const USER_KEY = "nejat.centerUser";
const ORG_KEY = "nejat.center.org";
const read = (k: string, store: Storage) => { try { return store.getItem(k); } catch { return null; } };

export function CenterProvider({ children }: { children: ReactNode }) {
  const { accessToken } = useAuth();
  const [user, setUser] = useState<CenterUser | null>(() => { try { return JSON.parse(read(USER_KEY, sessionStorage) || "null") as CenterUser | null; } catch { return null; } });
  const [orgs, setOrgs] = useState<CenterOrg[]>([]);
  const [activeOrgId, setActive] = useState<string>(() => read(ORG_KEY, localStorage) ?? "");

  const reloadOrgs = useCallback(async () => {
    try { setOrgs(await identityService.organizations<CenterOrg>(accessToken)); } catch { setOrgs([]); }
  }, [accessToken]);
  useEffect(() => { void reloadOrgs(); }, [reloadOrgs]);
  // keep the signed-in person's roles current (also fills them in for sessions saved before roles existed)
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let live = true;
    identityService.me<CenterUser>(accessToken, userId).then((u) => {
      if (!live) return;
      setUser((cur) => (cur && cur.id === u.id ? { ...cur, roles: u.roles ?? [] } : cur));
    }).catch(() => undefined);
    return () => { live = false; };
  }, [userId, accessToken]);

  const [ranks, setRanks] = useState<Record<string, number>>({});
  const reloadRanks = useCallback(async () => {
    try { const r = await rankingsService.latest<Record<string, { rank: number }>>(accessToken); setRanks(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.rank]))); } catch { setRanks({}); }
  }, [accessToken]);
  useEffect(() => { if (userId) void reloadRanks(); }, [userId, reloadRanks]);

  const [access, setAccess] = useState<AccessMatrix>(() => mergeMatrix(null, CENTER_DEFAULT, CENTER_SECTIONS, CENTER_LOCKED));
  const reloadAccess = useCallback(async () => {
    try { const r = await permissionsService.getMatrix<AccessMatrix>(accessToken); setAccess(r.matrix); } catch { /* keep the defaults */ }
  }, [accessToken]);
  useEffect(() => { if (userId) void reloadAccess(); }, [userId, reloadAccess]);

  const value = useMemo<Ctx>(() => ({
    user, orgs, isHead: !!user?.roles?.includes(CENTER_HEAD_ROLE),
    access, reloadAccess,
    allowed: (section) => { if (ALWAYS_OPEN.includes(section)) return true; const r = user?.roles ?? []; return canOpen(access, r.length ? r : ["staff"], section) || (r.includes(CENTER_HEAD_ROLE)); },
    activeOrgId: orgs.some((o) => o.id === activeOrgId) ? activeOrgId : "",
    setActiveOrgId: (id) => { setActive(id); try { localStorage.setItem(ORG_KEY, id); } catch { /* ignore */ } },
    signIn: (u) => { setUser(u); try { sessionStorage.setItem(USER_KEY, JSON.stringify(u)); } catch { /* ignore */ } },
    signOut: () => { if (user) void identityService.logout(accessToken, user.id, getRemembered("center")?.token).catch(() => undefined); forgetRemembered("center"); setUser(null); try { sessionStorage.removeItem(USER_KEY); } catch { /* ignore */ } },
    reloadOrgs, ranks, reloadRanks,
  }), [user, orgs, activeOrgId, reloadOrgs, accessToken, access, reloadAccess, ranks, reloadRanks]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

/** Informational sections every signed-in person may open (not part of the access table). */
const ALWAYS_OPEN = ["/path"];
const FALLBACK: Ctx = { user: null, isHead: false, allowed: () => true, access: {}, reloadAccess: async () => undefined, ranks: {}, reloadRanks: async () => undefined, orgs: [], activeOrgId: "", setActiveOrgId: () => undefined, signIn: () => undefined, signOut: () => undefined, reloadOrgs: async () => undefined };
/** Outside the provider (e.g. in isolated tests) every organization is shown. */
export function useCenter(): Ctx { return useContext(C) ?? FALLBACK; }
export const orgLabel = (o: CenterOrg) => o.displayName ?? o.legalName;
