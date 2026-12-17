import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export interface UserProfile {
  id: string;
  username: string | null;
  fullName: string;
  subject: string;
  email?: string;
  emailVerified: boolean;
}
interface FirebaseTokens {
  idToken: string;
  refreshToken: string;
  expiresIn: string;
  uid: string;
}
interface AuthContextValue {
  profile: UserProfile | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  accessToken: string | null;
}
const AuthContext = createContext<AuthContextValue | null>(null);
const REFRESH_KEY = "nejat.firebase.refreshToken";
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const API = `${API_BASE}/api/v1`;

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!API_BASE) throw new Error("نشانی API نرم‌افزار تنظیم نشده است.");
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { "content-type": "application/json", ...options.headers },
  });
  if (!response.ok) throw new Error(response.status === 401 ? "نام کاربری یا گذرواژه معتبر نیست." : "ارتباط با نرم‌افزار برقرار نشد.");
  return response.json() as Promise<T>;
}

async function fetchProfile(idToken: string): Promise<UserProfile> {
  const result = await request<{ data: UserProfile }>("/me", {
    headers: { authorization: `Bearer ${idToken}` },
  });
  return result.data;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const testMode = import.meta.env.MODE === "test";
  const [profile, setProfile] = useState<UserProfile | null>(testMode ? {
    id: "test-user", username: "NZ-TEST01", fullName: "کارشناس تعالی", subject: "test-subject", emailVerified: true,
  } : null);
  const [accessToken, setAccessToken] = useState<string | null>(testMode ? "test-token" : null);
  const [loading, setLoading] = useState(!testMode);

  const acceptTokens = useCallback(async (tokens: FirebaseTokens) => {
    sessionStorage.setItem(REFRESH_KEY, tokens.refreshToken);
    setAccessToken(tokens.idToken);
    const nextProfile = await fetchProfile(tokens.idToken);
    setProfile(nextProfile);
  }, []);

  useEffect(() => {
    if (testMode) return;
    let active = true;
    const restore = async () => {
      const refreshToken = sessionStorage.getItem(REFRESH_KEY);
      if (!refreshToken) {
        if (active) setLoading(false);
        return;
      }
      try {
        const result = await request<{ data: FirebaseTokens }>("/auth/refresh", {
          method: "POST",
          body: JSON.stringify({ refreshToken }),
        });
        if (active) {
          await acceptTokens(result.data);
        }
      } catch {
        sessionStorage.removeItem(REFRESH_KEY);
        if (active) {
          setProfile(null);
          setAccessToken(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void restore();
    return () => { active = false; };
  }, [acceptTokens, testMode]);

  const login = useCallback(async (username: string, password: string) => {
    const result = await request<{ data: FirebaseTokens }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    await acceptTokens(result.data);
  }, [acceptTokens]);

  const logout = useCallback(async () => {
    const refreshToken = sessionStorage.getItem(REFRESH_KEY);
    if (refreshToken) {
      try {
        await request("/auth/logout", { method: "POST", body: JSON.stringify({}) });
      } catch { /* local session is still cleared */ }
    }
    sessionStorage.removeItem(REFRESH_KEY);
    setAccessToken(null);
    setProfile(null);
  }, []);

  const value = useMemo(() => ({ profile, loading, login, logout, accessToken }), [profile, loading, login, logout, accessToken]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
