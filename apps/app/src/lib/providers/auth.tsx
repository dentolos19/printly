import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { API_URL } from "#/lib/server/request";
import { isFresh, readSession, type Session, shouldRefresh } from "#/lib/session";
import type { UserClaims } from "#/lib/types";

type AuthContextValue = {
  claims: UserClaims | null;
  isInitialized: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  refreshAccess: (version?: string) => Promise<void>;
  syncSession: () => void;
};

const AuthContext = createContext<AuthContextValue>({
  claims: null,
  isInitialized: false,
  login: async () => {},
  logout: async () => {},
  register: async () => {},
  refreshAccess: async () => {},
  syncSession: () => {},
});

const VALIDATION_INTERVAL = 5 * 60 * 1000;

function post(endpoint: string, body?: object) {
  return fetch(`${API_URL}${endpoint}`, {
    method: "POST",
    headers: body && { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
}

/** Lets one tab at a time change the session, because a refresh token works once. */
function withSessionLock(action: () => Promise<void>) {
  return navigator.locks.request("printly-refresh", action);
}

export function useAuth() {
  return useContext(AuthContext);
}

export function LoggedIn({ children }: { children: React.ReactNode }) {
  const { claims } = useAuth();
  return claims ? children : null;
}

export function LoggedOut({ children }: { children: React.ReactNode }) {
  const { claims } = useAuth();
  return !claims ? children : null;
}

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  const { email, id, role } = session ?? {};
  const claims = useMemo<UserClaims | null>(
    () => (id && email && role ? { email, id, role } : null),
    [email, id, role],
  );

  /** Takes over the session that the server last gave this browser, in this tab or another one. */
  const syncSession = useCallback(() => {
    const latest = readSession();
    setSession((current) => (current?.version === latest?.version ? current : latest));
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await post("/auth/login", { email, password });
      if (response.status === 429) {
        throw new Error("Too many attempts. Please wait a minute and try again.");
      }
      if (!response.ok) {
        throw new Error("Invalid email or password. Please try again.");
      }
      if (!readSession()) {
        throw new Error("Your browser blocked the sign-in. Allow cookies for this site and try again.");
      }
      syncSession();
    },
    [syncSession],
  );

  // Only the server can remove the tokens, so the session stays until it has.
  const logout = useCallback(
    () =>
      withSessionLock(async () => {
        const response = await post("/auth/revoke");
        if (!response.ok) throw new Error("Failed to sign out.");
        syncSession();
      }),
    [syncSession],
  );

  const register = useCallback(async (name: string, email: string, password: string) => {
    const response = await post("/auth/register", { name, email, password });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new Error(body?.message ?? "Failed to create your account. Please try again.");
    }
  }, []);

  /** Renews the session, unless another tab already replaced the one with this version. */
  const refreshAccess = useCallback(
    (version = readSession()?.version) =>
      withSessionLock(async () => {
        const latest = readSession();
        if (latest && latest.version !== version && isFresh(latest)) {
          setSession(latest);
          return;
        }

        const response = latest && (await post("/auth/refresh"));
        syncSession();
        if (!response?.ok) {
          throw new Error("Failed to refresh the session.");
        }
      }),
    [syncSession],
  );

  useEffect(() => {
    const stored = readSession();
    if (stored && !isFresh(stored)) {
      refreshAccess()
        .catch((error) => console.error("Failed to restore the session:", error))
        .finally(() => setIsInitialized(true));
    } else {
      setSession(stored);
      setIsInitialized(true);
    }
  }, [refreshAccess]);

  // Every tab sends the same cookies, so each one has to show whoever signed in last.
  useEffect(() => {
    window.addEventListener("focus", syncSession);
    return () => window.removeEventListener("focus", syncSession);
  }, [syncSession]);

  // Ends the session soon after the account is deleted or banned, and renews the tokens before they expire.
  useEffect(() => {
    if (!session) return;

    const validate = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/verify`);
        // Other failures mean the server is unreachable, so the next interval tries again.
        if (response.status === 401 || (response.ok && shouldRefresh(session))) {
          await refreshAccess(session.version);
        }
      } catch (error) {
        console.error("Failed to validate the session:", error);
      }
    };

    const timeout = setTimeout(validate, 1000);
    const interval = setInterval(validate, VALIDATION_INTERVAL);
    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, [session, refreshAccess]);

  return (
    <AuthContext.Provider value={{ claims, isInitialized, login, logout, register, refreshAccess, syncSession }}>
      {children}
    </AuthContext.Provider>
  );
}
