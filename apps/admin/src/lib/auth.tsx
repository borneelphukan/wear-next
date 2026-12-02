"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { loginAdmin } from "./api";
import type { AdminUser } from "./types";

const STORAGE_KEY = "admin_session";

interface Session {
  token: string;
  user: AdminUser;
}

interface AuthContextValue {
  session: Session | null;
  user: AdminUser | null;
  token: string | null;
  ready: boolean;
  isAuthenticated: boolean;
  isCEO: boolean;
  login: (email: string, password: string) => Promise<AdminUser>;
  logout: () => void;
  updateUser: (patch: Partial<AdminUser>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function applyDarkMode(enabled: boolean) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", enabled);
}

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = loadSession();
    setSession(stored);
    applyDarkMode(stored?.user?.darkMode ?? false);
    setReady(true);
  }, []);

  useEffect(() => {
    applyDarkMode(session?.user?.darkMode ?? false);
  }, [session?.user?.darkMode]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await loginAdmin({ email, password });
    const next: Session = {
      token: response.accessToken,
      user: response.user,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSession(next);
    return response.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setSession(null);
    applyDarkMode(false);
    router.replace("/login");
  }, [router]);

  const updateUser = useCallback((patch: Partial<AdminUser>) => {
    setSession((current) => {
      if (!current) return current;
      const next: Session = {
        ...current,
        user: { ...current.user, ...patch },
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      token: session?.token ?? null,
      ready,
      isAuthenticated: session !== null,
      isCEO: session?.user?.role === "CEO",
      login,
      logout,
      updateUser,
    }),
    [session, ready, login, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
