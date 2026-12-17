import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  GoogleAuthProvider,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { getFirebaseAuth, setFirebasePersistence } from "./firebase";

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
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  accessToken: string | null;
}
const AuthContext = createContext<AuthContextValue | null>(null);
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const API = `${API_BASE}/api/v1`;

async function fetchProfile(idToken: string): Promise<UserProfile> {
  if (!API_BASE) throw new Error("نشانی API نرم‌افزار تنظیم نشده است.");
  const response = await fetch(`${API}/me`, {
    headers: { authorization: `Bearer ${idToken}` },
  });
  if (!response.ok) {
    throw new Error(response.status === 401 || response.status === 403
      ? "این حساب به یک کاربر فعال در نجات متصل نیست."
      : "ارتباط با سرویس نجات برقرار نشد.");
  }
  const result = await response.json() as { data: UserProfile };
  return result.data;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const testMode = import.meta.env.MODE === "test";
  const [profile, setProfile] = useState<UserProfile | null>(testMode ? {
    id: "test-user", username: "NZ-TEST01", fullName: "کارشناس تعالی", subject: "test-subject", emailVerified: true,
  } : null);
  const [accessToken, setAccessToken] = useState<string | null>(testMode ? "test-token" : null);
  const [loading, setLoading] = useState(!testMode);

  useEffect(() => {
    if (testMode) return;
    let active = true;
    let generation = 0;
    const auth = getFirebaseAuth();
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      const currentGeneration = ++generation;
      if (!user) {
        if (active) {
          setProfile(null);
          setAccessToken(null);
          setLoading(false);
        }
        return;
      }
      try {
        const token = await user.getIdToken();
        const nextProfile = await fetchProfile(token);
        if (active && currentGeneration === generation) {
          setAccessToken(token);
          setProfile(nextProfile);
          setLoading(false);
        }
      } catch {
        if (active && currentGeneration === generation) {
          setProfile(null);
          setAccessToken(null);
          setLoading(false);
        }
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [testMode]);

  const login = useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    await setFirebasePersistence();
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    try {
      await fetchProfile(await credential.user.getIdToken());
    } catch (error) {
      await signOut(auth);
      throw error;
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    await setFirebasePersistence();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const credential = await signInWithPopup(auth, provider);
    try {
      await fetchProfile(await credential.user.getIdToken());
    } catch (error) {
      await signOut(auth);
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    if (!testMode) await signOut(getFirebaseAuth());
    setAccessToken(null);
    setProfile(null);
  }, [testMode]);

  const value = useMemo(() => ({
    profile, loading, login, loginWithGoogle, logout, accessToken,
  }), [profile, loading, login, loginWithGoogle, logout, accessToken]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
