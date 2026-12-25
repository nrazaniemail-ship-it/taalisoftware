import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "../../auth/AuthProvider";
import { apiRequest } from "../../lib/api";

export interface CenterOrg { id: string; code?: string; legalName: string; displayName?: string }
/** roles come from the sign-in answer; sessions saved before roles existed are refreshed on load. */
export interface CenterUser { id: string; fullName: string; roles?: string[] }
/** Role code of the Center head («مسئول مرکز تعالی»), the only person who may open «کاربران». */
export const CENTER_HEAD_ROLE = "center_head";
interface Ctx {
  user: CenterUser | null;
  /** true for the Center head («مسئول مرکز تعالی»). */
  isHead: boolean;
  orgs: CenterOrg[];
  /** "" = all organizations. */
  activeOrgId: string;
  setActiveOrgId: (id: string) => void;
  signIn: (u: CenterUser) => void;
  signOut: () => void;
  reloadOrgs: () => Promise<void>;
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
    try { setOrgs(await apiRequest<CenterOrg[]>("/organizations", accessToken)); } catch { setOrgs([]); }
  }, [accessToken]);
  useEffect(() => { void reloadOrgs(); }, [reloadOrgs]);
  // keep the signed-in person's roles current (also fills them in for sessions saved before roles existed)
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let live = true;
    apiRequest<CenterUser>(`/center/gate/me/${userId}`, accessToken).then((u) => {
      if (!live) return;
      setUser((cur) => (cur && cur.id === u.id ? { ...cur, roles: u.roles ?? [] } : cur));
    }).catch(() => undefined);
    return () => { live = false; };
  }, [userId, accessToken]);

  const value = useMemo<Ctx>(() => ({
    user, orgs, isHead: !!user?.roles?.includes(CENTER_HEAD_ROLE),
    activeOrgId: orgs.some((o) => o.id === activeOrgId) ? activeOrgId : "",
    setActiveOrgId: (id) => { setActive(id); try { localStorage.setItem(ORG_KEY, id); } catch { /* ignore */ } },
    signIn: (u) => { setUser(u); try { sessionStorage.setItem(USER_KEY, JSON.stringify(u)); } catch { /* ignore */ } },
    signOut: () => { if (user) void apiRequest("/center/gate/logout", accessToken, { method: "POST", body: { personId: user.id } }).catch(() => undefined); setUser(null); try { sessionStorage.removeItem(USER_KEY); } catch { /* ignore */ } },
    reloadOrgs,
  }), [user, orgs, activeOrgId, reloadOrgs, accessToken]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

const FALLBACK: Ctx = { user: null, isHead: false, orgs: [], activeOrgId: "", setActiveOrgId: () => undefined, signIn: () => undefined, signOut: () => undefined, reloadOrgs: async () => undefined };
/** Outside the provider (e.g. in isolated tests) every organization is shown. */
export function useCenter(): Ctx { return useContext(C) ?? FALLBACK; }
export const orgLabel = (o: CenterOrg) => o.displayName ?? o.legalName;
