import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import * as store from "../lib/legacyPeople";
import { forgetRemembered, getRemembered, saveRemembered } from "../lib/rememberDevice";

interface Ctx {
  me: store.Person | null;
  level: number;
  /** Bumps after every change so components re-read the people list. */
  version: number;
  refresh: () => void;
  login: (id: string, password: string, remember?: boolean) => store.LoginResult;
  /** «ورود خودکار» with the token remembered on this device */
  resume: () => boolean;
  logout: () => void;
  createFirstHead: (name: string, email: string, password: string, org?: string) => void;
}
const C = createContext<Ctx | null>(null);

export function PortalUserProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(() => { store.ensureDefaultClubHead(); return 0; });
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const value = useMemo<Ctx>(() => {
    const me = store.currentUser();
    return {
      me, level: store.levelOf(me), version, refresh,
      login: (id, pw, remember) => {
        const r = store.login(id, pw);
        if (r.ok) { if (remember) saveRemembered("club", { personId: id, token: store.issueDeviceToken(id) }); else forgetRemembered("club"); }
        refresh(); return r;
      },
      resume: () => {
        const d = getRemembered("club");
        if (!d) return false;
        if (store.loginWithToken(d.personId, d.token)) { refresh(); return true; }
        forgetRemembered("club"); return false;
      },
      logout: () => {
        const d = getRemembered("club");
        if (d) store.revokeDeviceToken(d.personId, d.token);
        forgetRemembered("club"); store.logout(); refresh();
      },
      createFirstHead: (n, e, p, o) => { store.createFirstHead(n, e, p, o); refresh(); },
    };
  }, [version, refresh]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function usePortalUser(): Ctx {
  const v = useContext(C);
  if (!v) throw new Error("usePortalUser must be used inside PortalUserProvider");
  return v;
}
