"use client";

import { useEffect } from "react";
import { useAppStore, type Language, type Role } from "@/store/useAppStore";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const hydrateSession = useAppStore((s) => s.hydrateSession);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  return <>{children}</>;
}

export function useAuth() {
  const username = useAppStore((s) => s.username);
  const role = useAppStore((s) => s.role);
  const hydrated = useAppStore((s) => s.hydrated);
  const setSession = useAppStore((s) => s.setSession);
  const clearSession = useAppStore((s) => s.clearSession);

  return {
    username,
    role,
    hydrated,
    isAuthenticated: Boolean(username),
    signIn: (v: { username: string; role: Role }) => setSession(v.username, v.role),
    signOut: () => void clearSession(),
  };
}

export function useLanguage() {
  const language = useAppStore((s) => s.language);
  const toggle = useAppStore((s) => s.toggleLanguage);
  return { language, toggle };
}

export function localized(
  primary: string | null | undefined,
  fallback: string | null | undefined,
  language: Language
) {
  return language === "HI" && fallback?.trim() ? fallback : primary || "";
}
