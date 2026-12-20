import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import * as store from "../lib/legacyPeople";

interface Ctx {
  me: store.Person | null;
  level: number;
  /** Bumps after every change so components re-read the people list. */
  version: number;
  refresh: () => void;
  login: (id: string, password: string) => store.LoginResult;
  logout: () => void;
  createFirstHead: (name: string, email: string, password: string, org?: string) => void;
}
const C = createContext<Ctx | null>(null);

export function PortalUserProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const value = useMemo<Ctx>(() => {
    const me = store.currentUser();
    return {
      me, level: store.levelOf(me), version, refresh,
      login: (id, pw) => { const r = store.login(id, pw); refresh(); return r; },
      logout: () => { store.logout(); refresh(); },
      createFirstHead: (n, e, p, o) => { store.createFirstHead(n, e, p, o); refresh(); },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, refresh]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function usePortalUser(): Ctx {
  const v = useContext(C);
  if (!v) throw new Error("usePortalUser must be used inside PortalUserProvider");
  return v;
}
