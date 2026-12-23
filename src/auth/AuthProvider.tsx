import { createContext, useCallback, useContext, useMemo, useState } from "react";

/**
 * The application currently has NO authentication: opening it shows the portal chooser, and picking a
 * portal enters its workspace directly. The only state kept here is which portal was chosen.
 * (The earlier sign-in implementation lives in git history, tag/commit "v8".)
 */
export type PortalKey = "center" | "organization";
const PORTAL_KEY = "nejat.portal";

export interface UserProfile {
  id: string;
  username: string | null;
  fullName: string;
  subject: string;
  email?: string;
  emailVerified: boolean;
}

interface AuthContextValue {
  profile: UserProfile;
  loading: boolean;
  accessToken: string | null;
  portal: PortalKey | null;
  selectPortal: (portal: PortalKey | null) => void;
  /** Leaves the current portal and returns to the portal chooser. */
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const testMode = import.meta.env.MODE === "test";
const LOCAL_PROFILE: UserProfile = {
  id: "local-user",
  username: null,
  fullName: testMode ? "کارشناس تعالی" : "کاربر",
  subject: "local",
  emailVerified: true,
};

function readStoredPortal(): PortalKey | null {
  try {
    const value = sessionStorage.getItem(PORTAL_KEY);
    return value === "center" || value === "organization" ? value : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [portal, setPortal] = useState<PortalKey | null>(testMode ? "center" : readStoredPortal());
  const selectPortal = useCallback((next: PortalKey | null) => {
    try {
      if (next) sessionStorage.setItem(PORTAL_KEY, next); else sessionStorage.removeItem(PORTAL_KEY);
    } catch { /* storage unavailable */ }
    setPortal(next);
  }, []);
  const logout = useCallback(async () => {
    selectPortal(null);
    try { sessionStorage.removeItem("nejat.org"); } catch { /* ignore */ }
  }, [selectPortal]);
  const value = useMemo<AuthContextValue>(() => ({
    profile: LOCAL_PROFILE,
    loading: false,
    accessToken: "local",
    portal,
    selectPortal,
    logout,
  }), [portal, selectPortal, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
