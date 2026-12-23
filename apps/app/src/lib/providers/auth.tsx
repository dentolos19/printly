import { jwtDecode } from "jwt-decode";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { API_URL } from "#/environment";
import type { UserClaims } from "#/lib/types";

type Tokens = {
  accessToken: string;
  refreshToken: string;
};

type AuthContextValue = {
  claims: UserClaims | null;
  tokens: Tokens | null;
  isInitialized: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithToken: (accessToken: string, refreshToken: string) => void;
  logout: () => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  refreshAccess: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  claims: null,
  tokens: null,
  isInitialized: false,
  login: async () => {},
  loginWithToken: () => {},
  logout: async () => {},
  register: async () => {},
  refreshAccess: async () => {},
});

const ROLE_CLAIM = "http://schemas.microsoft.com/ws/2008/06/identity/claims/role";
const VALIDATION_INTERVAL = 5 * 60 * 1000;
const REFRESH_AGE = 3.5 * 24 * 60 * 60; // Half of an access token's lifetime

function decodeAccess(token: string): UserClaims & { exp: number; iat?: number } {
  const data = jwtDecode<{ sub: string; email: string; exp: number; iat?: number; [ROLE_CLAIM]?: string }>(token);
  return { id: data.sub, email: data.email, role: data[ROLE_CLAIM] ?? "User", exp: data.exp, iat: data.iat };
}

function isValid(token: string) {
  try {
    return decodeAccess(token).exp > Date.now() / 1000 + 10 * 60;
  } catch {
    return false;
  }
}

function shouldRefresh(token: string) {
  const { iat } = decodeAccess(token);
  return iat !== undefined && Date.now() / 1000 - iat >= REFRESH_AGE;
}

function readStoredTokens(): Tokens | null {
  const accessToken = localStorage.getItem("accessToken");
  const refreshToken = localStorage.getItem("refreshToken");
  return accessToken && refreshToken ? { accessToken, refreshToken } : null;
}

function post(endpoint: string, body: object) {
  return fetch(`${API_URL}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function useAuth() {
  return useContext(AuthContext);
}

export function LoggedIn({ children }: { children: React.ReactNode }) {
  const { tokens } = useAuth();
  return tokens ? children : null;
}

export function LoggedOut({ children }: { children: React.ReactNode }) {
  const { tokens } = useAuth();
  return !tokens ? children : null;
}

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [tokens, setTokens] = useState<Tokens | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  const claims = useMemo<UserClaims | null>(() => {
    if (!tokens) return null;
    const { id, email, role } = decodeAccess(tokens.accessToken);
    return { id, email, role };
  }, [tokens]);

  const startSession = useCallback(({ accessToken, refreshToken }: Tokens) => {
    localStorage.setItem("accessToken", accessToken);
    localStorage.setItem("refreshToken", refreshToken);
    setTokens({ accessToken, refreshToken });
  }, []);

  const endSession = useCallback(() => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    setTokens(null);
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
      startSession(await response.json());
    },
    [startSession],
  );

  const loginWithToken = useCallback(
    (accessToken: string, refreshToken: string) => startSession({ accessToken, refreshToken }),
    [startSession],
  );

  const logout = useCallback(async () => {
    const stored = readStoredTokens();
    endSession();
    if (stored) {
      await post("/auth/revoke", { refreshToken: stored.refreshToken }).catch((error) => {
        console.error("Failed to revoke the refresh token:", error);
      });
    }
  }, [endSession]);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const response = await post("/auth/register", { name, email, password });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new Error(body?.message ?? "Failed to create your account. Please try again.");
    }
  }, []);

  // A refresh token works once, so only one tab may use it. The others take the tokens that tab stored.
  const refreshAccess = useCallback(
    () =>
      navigator.locks.request("printly-refresh", async () => {
        const stored = readStoredTokens();
        if (!stored) {
          setTokens(null);
          throw new Error("No refresh token available.");
        }

        if (tokens && stored.accessToken !== tokens.accessToken && isValid(stored.accessToken)) {
          setTokens(stored);
          return;
        }

        const response = await post("/auth/refresh", { refreshToken: stored.refreshToken });
        if (response.status === 401) {
          endSession();
        }
        if (!response.ok) {
          throw new Error("Failed to refresh the session.");
        }
        startSession(await response.json());
      }),
    [tokens, startSession, endSession],
  );

  useEffect(() => {
    const stored = readStoredTokens();
    if (stored && isValid(stored.accessToken)) {
      setTokens(stored);
      setIsInitialized(true);
    } else if (stored) {
      refreshAccess()
        .catch((error) => console.error("Failed to restore the session:", error))
        .finally(() => setIsInitialized(true));
    } else {
      setIsInitialized(true);
    }
    // Restores the session once; later refreshes have their own triggers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ends the session soon after the account is deleted or banned, and renews the tokens before they expire.
  useEffect(() => {
    if (!tokens) return;

    const validate = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/verify`, {
          headers: { Authorization: `Bearer ${tokens.accessToken}` },
        });
        // Other failures mean the server is unreachable, so the next interval tries again.
        if (response.status === 401 || (response.ok && shouldRefresh(tokens.accessToken))) {
          await refreshAccess();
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
  }, [tokens, refreshAccess]);

  return (
    <AuthContext.Provider
      value={{ claims, tokens, isInitialized, login, loginWithToken, logout, register, refreshAccess }}
    >
      {children}
    </AuthContext.Provider>
  );
}
