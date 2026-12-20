import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  GoogleAuthProvider,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { getFirebaseAuth, setFirebasePersistence } from "./firebase";

export type PortalKey = "center" | "organization";
export interface PortalAccess { center: boolean; organization: boolean }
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
  profile: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  loginWithGoogle: () => Promise<void>;
  loginWithFirebaseEmail: (email: string, password: string) => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  passwordChangeRequired: boolean;
  logout: () => Promise<void>;
  accessToken: string | null;
  portal: PortalKey | null;
  previewMode: boolean;
  selectPortal: (portal: PortalKey | null) => void;
}
const AuthContext = createContext<AuthContextValue | null>(null);
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const API = `${API_BASE}/api/v1`;
const NATIVE_TOKEN_KEY = "nejat.native.session";
const NATIVE_SESSION_TYPE_KEY = "nejat.native.session-type";

interface NativeAuthResponse {
  token: string;
  tokenType: "Bearer";
  sessionType: "standard" | "password_change";
  mustChangePassword: boolean;
  expiresAt: string;
}

async function responseData<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({})) as {
    data?: T;
    message?: string | string[];
  };
  if (!response.ok || !payload.data) {
    const message = Array.isArray(payload.message)
      ? payload.message.join(" ")
      : payload.message;
    throw new Error(message || "درخواست احراز هویت انجام نشد.");
  }
  return payload.data;
}

async function fetchProfile(token: string): Promise<UserProfile> {
  if (!API_BASE) throw new Error("نشانی API نرم‌افزار تنظیم نشده است.");
  const response = await fetch(`${API}/me`, {
    headers: { authorization: `Bearer ${token}` },
  });
  return responseData<UserProfile>(response);
}

async function nativeRequest<T>(
  path: string,
  body: unknown,
  token?: string,
): Promise<T> {
  if (!API_BASE) throw new Error("نشانی API نرم‌افزار تنظیم نشده است.");
  const response = await fetch(`${API}/auth/native/${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return responseData<T>(response);
}

function storeNativeSession(result: NativeAuthResponse): void {
  // Read by the embedded legacy workspace (same origin) to send documents to the Center.
  try { sessionStorage.setItem("nejat.apiBase", API_BASE); } catch { /* ignore */ }
  sessionStorage.setItem(NATIVE_TOKEN_KEY, result.token);
  sessionStorage.setItem(NATIVE_SESSION_TYPE_KEY, result.sessionType);
}

function clearNativeSession(): void {
  sessionStorage.removeItem(NATIVE_TOKEN_KEY);
  sessionStorage.removeItem(NATIVE_SESSION_TYPE_KEY);
}

/** Reads the portals the signed-in native user may enter (server-side permission check). */
export async function fetchPortalAccess(): Promise<PortalAccess> {
  const token = sessionStorage.getItem(NATIVE_TOKEN_KEY);
  if (!token || !API_BASE) throw new Error("نشست معتبر نیست؛ دوباره وارد شوید.");
  const response = await fetch(`${API}/me/portals`, { headers: { authorization: `Bearer ${token}` } });
  return responseData<PortalAccess>(response);
}

/** Always resolves identically for the caller; the server never reveals whether the e-mail exists. */
export async function requestPasswordRecovery(email: string): Promise<void> {
  await nativeRequest<{ requested: boolean }>("forgot-password", { email: email.trim() });
}

export async function completePasswordRecovery(token: string, newPassword: string): Promise<void> {
  await nativeRequest<unknown>("reset-password", { token, newPassword });
}

export function readStoredPortal(): PortalKey | null {
  try {
    const value = sessionStorage.getItem(PORTAL_KEY);
    return value === "center" || value === "organization" ? value : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const testMode = import.meta.env.MODE === "test";
  const previewMode = import.meta.env.VITE_PREVIEW_MODE === "true";
  const [profile, setProfile] = useState<UserProfile | null>(testMode || previewMode ? {
    id: "test-user", username: "NZ-TEST01", fullName: "کارشناس تعالی", subject: "test-subject", emailVerified: true,
  } : null);
  const [firebaseAccessToken, setFirebaseAccessToken] = useState<string | null>(testMode ? "test-token" : null);
  const [nativeToken, setNativeToken] = useState<string | null>(
    testMode || previewMode ? null : sessionStorage.getItem(NATIVE_TOKEN_KEY),
  );
  const [nativeSessionType, setNativeSessionType] = useState<"standard" | "password_change" | null>(
    testMode || previewMode ? null : sessionStorage.getItem(NATIVE_SESSION_TYPE_KEY) as "standard" | "password_change" | null,
  );
  const [passwordChangeRequired, setPasswordChangeRequired] = useState(
    !testMode && !previewMode && sessionStorage.getItem(NATIVE_SESSION_TYPE_KEY) === "password_change",
  );
  const [loading, setLoading] = useState(!testMode && !previewMode);
  const [portal, setPortal] = useState<PortalKey | null>(testMode ? "center" : previewMode ? null : readStoredPortal());
  const selectPortal = useCallback((next: PortalKey | null) => {
    try {
      if (next) sessionStorage.setItem(PORTAL_KEY, next); else sessionStorage.removeItem(PORTAL_KEY);
    } catch { /* storage unavailable */ }
    setPortal(next);
  }, []);

  useEffect(() => {
    if (previewMode) {
      try {
        clearNativeSession();
        sessionStorage.removeItem("nejat.apiBase");
      } catch { /* ignore */ }
      return;
    }
    if (testMode) return;
    if (nativeToken) {
      if (nativeSessionType === "password_change") {
        setPasswordChangeRequired(true);
        setLoading(false);
        return;
      }
      let active = true;
      fetchProfile(nativeToken).then((nextProfile) => {
        if (active) {
          setProfile(nextProfile);
          setPasswordChangeRequired(false);
          setLoading(false);
        }
      }).catch(() => {
        if (active) {
          clearNativeSession();
          setNativeToken(null);
          setNativeSessionType(null);
          setProfile(null);
          setLoading(false);
        }
      });
      return () => { active = false; };
    }

    let active = true;
    let generation = 0;
    const auth = getFirebaseAuth();
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      const currentGeneration = ++generation;
      if (!user) {
        if (active) {
          setProfile(null);
          setFirebaseAccessToken(null);
          setLoading(false);
        }
        return;
      }
      try {
        const token = await user.getIdToken();
        const nextProfile = await fetchProfile(token);
        if (active && currentGeneration === generation) {
          setFirebaseAccessToken(token);
          setProfile(nextProfile);
          setLoading(false);
        }
      } catch {
        if (active && currentGeneration === generation) {
          setProfile(null);
          setFirebaseAccessToken(null);
          setLoading(false);
        }
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [testMode, previewMode, nativeToken, nativeSessionType]);

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    const result = await nativeRequest<NativeAuthResponse>("login", {
      email: email.trim(),
      password,
    });
    storeNativeSession(result);
    setNativeToken(result.token);
    setNativeSessionType(result.sessionType);
    setFirebaseAccessToken(null);
    if (result.sessionType === "password_change" || result.mustChangePassword) {
      setProfile(null);
      setPasswordChangeRequired(true);
      return true;
    }
    const nextProfile = await fetchProfile(result.token);
    setProfile(nextProfile);
    setPasswordChangeRequired(false);
    return false;
  }, []);

  const loginWithFirebaseEmail = useCallback(async (email: string, password: string) => {
    clearNativeSession();
    setNativeToken(null);
    setNativeSessionType(null);
    setPasswordChangeRequired(false);
    const auth = getFirebaseAuth();
    await setFirebasePersistence();
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    try {
      const token = await credential.user.getIdToken();
      const nextProfile = await fetchProfile(token);
      setFirebaseAccessToken(token);
      setProfile(nextProfile);
    } catch (error) {
      await signOut(auth);
      throw error;
    }
  }, []);

  const changePassword = useCallback(async (newPassword: string) => {
    if (!nativeToken || nativeSessionType !== "password_change") {
      throw new Error("نشست تغییر گذرواژه معتبر نیست؛ دوباره وارد شوید.");
    }
    const result = await nativeRequest<NativeAuthResponse>(
      "change-password",
      { newPassword },
      nativeToken,
    );
    storeNativeSession(result);
    setNativeToken(result.token);
    setNativeSessionType("standard");
    const nextProfile = await fetchProfile(result.token);
    setProfile(nextProfile);
    setPasswordChangeRequired(false);
  }, [nativeToken, nativeSessionType]);

  const loginWithGoogle = useCallback(async () => {
    clearNativeSession();
    setNativeToken(null);
    setNativeSessionType(null);
    setPasswordChangeRequired(false);
    const auth = getFirebaseAuth();
    await setFirebasePersistence();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const credential = await signInWithPopup(auth, provider);
    try {
      const token = await credential.user.getIdToken();
      const nextProfile = await fetchProfile(token);
      setFirebaseAccessToken(token);
      setProfile(nextProfile);
    } catch (error) {
      await signOut(auth);
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    if (previewMode) {
      selectPortal(null);
      try { sessionStorage.removeItem("nejat.org"); } catch { /* ignore */ }
      return;
    }
    if (nativeToken) {
      try {
        await nativeRequest("logout", {}, nativeToken);
      } catch {
        // Local sign-out must still complete if the session has expired.
      }
    }
    clearNativeSession();
    selectPortal(null);
    try { sessionStorage.removeItem("nejat.org"); } catch { /* ignore */ }
    if (!testMode) await signOut(getFirebaseAuth()).catch(() => undefined);
    setNativeToken(null);
    setNativeSessionType(null);
    setPasswordChangeRequired(false);
    setFirebaseAccessToken(null);
    setProfile(null);
  }, [nativeToken, testMode, previewMode, selectPortal]);

  const accessToken = nativeToken ?? firebaseAccessToken;
  const value = useMemo(() => ({
    profile,
    loading,
    login,
    loginWithGoogle,
    loginWithFirebaseEmail,
    changePassword,
    passwordChangeRequired,
    logout,
    accessToken,
    portal,
    selectPortal,
    previewMode,
  }), [profile, loading, login, loginWithGoogle, loginWithFirebaseEmail, changePassword, passwordChangeRequired, logout, accessToken, portal, selectPortal, previewMode]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
