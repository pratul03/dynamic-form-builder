"use client";

import { create } from "zustand";
import { apiClient } from "@/lib/api";

export type Role = "ADMIN" | "USER";
export type Language = "EN" | "HI";

interface AppState {
  username: string | null;
  role: Role | null;
  hydrated: boolean;
  language: Language;
  setSession: (username: string, role: Role) => void;
  clearSession: () => Promise<void>;
  hydrateSession: () => Promise<void>;
  toggleLanguage: () => void;
  setLanguage: (lang: Language) => void;
}

export const useAppStore = create<AppState>((set) => ({
  username: null,
  role: null,
  hydrated: false,
  language: "EN",

  setSession: (username, role) => set({ username, role, hydrated: true }),

  clearSession: async () => {
    try {
      await apiClient.logout();
    } catch {
      // Ignore network errors on logout
    }
    set({ username: null, role: null, hydrated: true });
  },

  hydrateSession: async () => {
    try {
      const savedLang = typeof window !== "undefined" ? localStorage.getItem("form-builder-language") : null;
      if (savedLang === "HI" || savedLang === "EN") {
        set({ language: savedLang });
      }
      // Clean up legacy localStorage auth if present
      if (typeof window !== "undefined") {
        localStorage.removeItem("form-builder-auth");
      }
    } catch {}

    try {
      const me = await apiClient.me();
      set({ username: me.username, role: me.role, hydrated: true });
    } catch {
      set({ username: null, role: null, hydrated: true });
    }
  },

  toggleLanguage: () =>
    set((state) => {
      const next: Language = state.language === "EN" ? "HI" : "EN";
      try {
        localStorage.setItem("form-builder-language", next);
      } catch {}
      return { language: next };
    }),

  setLanguage: (lang) => {
    try {
      localStorage.setItem("form-builder-language", lang);
    } catch {}
    set({ language: lang });
  },
}));
