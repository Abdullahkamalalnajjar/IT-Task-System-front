"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSWRConfig } from "swr";
import { api, ApiError, onSessionEvent } from "./api";
import { useI18n } from "./i18n";
import { useTheme } from "./theme";
import type { CurrentUser, Lang, Theme } from "./types";

type Status = "loading" | "authenticated" | "anonymous";

interface AuthState {
  status: Status;
  user: CurrentUser | null;
  /** Managers and administrators hold every permission; employees hold none. */
  can: (permission: string) => boolean;
  isManager: boolean;
  login: (identifier: string, password: string) => Promise<CurrentUser>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
  setUser: (user: CurrentUser) => void;
  savePreferences: (preferences: { language?: Lang; theme?: Theme; isUnavailable?: boolean }) => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

// Remembers only that a session existed, so a vanished session can be reported as "expired"
// rather than treated as a first visit. No credential is ever stored in the browser.
const sessionFlag = "its.session";

function hadSession(): boolean {
  try {
    return localStorage.getItem(sessionFlag) === "1";
  } catch {
    return false;
  }
}

function markSession(active: boolean) {
  try {
    if (active) localStorage.setItem(sessionFlag, "1");
    else localStorage.removeItem(sessionFlag);
  } catch {
    // Ignore: only the wording of the sign-in notice depends on it.
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const { setLang } = useI18n();
  const { setTheme } = useTheme();
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUserState] = useState<CurrentUser | null>(null);
  const userRef = useRef<CurrentUser | null>(null);

  // Cached data belongs to one user: drop it whenever the signed-in user changes.
  const clearCache = useCallback(() => mutate(() => true, undefined, { revalidate: false }), [mutate]);

  const adopt = useCallback(
    (next: CurrentUser) => {
      userRef.current = next;
      setUserState(next);
      setStatus("authenticated");
      markSession(true);
      // Preferences saved on the account follow the user to any browser.
      if (next.language) setLang(next.language);
      if (next.theme) setTheme(next.theme);
    },
    [setLang, setTheme],
  );

  const becomeAnonymous = useCallback(() => {
    userRef.current = null;
    setUserState(null);
    setStatus("anonymous");
  }, []);

  const reload = useCallback(async () => {
    try {
      adopt(await api.get<CurrentUser>("/auth/me"));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        becomeAnonymous();
      } else if (!userRef.current) {
        // The API is unreachable: without a known user the only safe place is the sign-in page.
        becomeAnonymous();
      }
    }
  }, [adopt, becomeAnonymous]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring the session from the server on first load
    void reload();
  }, [reload]);

  useEffect(() => {
    onSessionEvent((reason) => {
      if (reason === "password-change") {
        router.replace("/change-password");
        return;
      }
      if (!userRef.current) return;
      // The session ended on the server (sign-out elsewhere, deactivation, expiry).
      // The session flag is left set: the sign-in page reads it to explain what happened, then clears it.
      becomeAnonymous();
      void clearCache();
      router.replace("/login?expired=1");
    });
    return () => onSessionEvent(null);
  }, [router, becomeAnonymous, clearCache]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const next = await api.post<CurrentUser>("/auth/login", { identifier, password });
      await clearCache();
      adopt(next);
      return next;
    },
    [adopt, clearCache],
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      markSession(false);
      becomeAnonymous();
      await clearCache();
      router.replace("/login?signedout=1");
    }
  }, [becomeAnonymous, clearCache, router]);

  const savePreferences = useCallback(
    async (preferences: { language?: Lang; theme?: Theme; isUnavailable?: boolean }) => {
      if (!userRef.current) return;
      adopt(await api.put<CurrentUser>("/auth/preferences", preferences));
    },
    [adopt],
  );

  const value = useMemo<AuthState>(() => {
    const permissions = new Set(user?.permissions ?? []);
    return {
      status,
      user,
      can: (permission: string) => permissions.has(permission),
      isManager: user?.role === "Administrator" || user?.role === "Manager",
      login,
      logout,
      reload,
      setUser: adopt,
      savePreferences,
    };
  }, [status, user, login, logout, reload, adopt, savePreferences]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

/** Called by the sign-in page once it has told the user their session ended. */
function forgetSession() {
  markSession(false);
}

export { forgetSession, hadSession };
