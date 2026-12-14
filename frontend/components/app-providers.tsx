"use client";

import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configureBoneyard } from "boneyard-js/react";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { useAppStore, type Language, type Role } from "@/store/useAppStore";

configureBoneyard({
  color: "#e6edf2",
  shimmerColor: "#f6f9fb",
  animate: "shimmer",
  transition: 200,
});

export function AppProviders({ children }: { children: React.ReactNode }) {
  const hydrateSession = useAppStore((s) => s.hydrateSession);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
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
  return language === "BN" && fallback?.trim() ? fallback : primary || "";
}
