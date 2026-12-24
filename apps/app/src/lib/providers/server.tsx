import { createContext, useCallback, useContext, useMemo, useRef } from "react";

import { useAuth } from "#/lib/providers/auth";
import generateServerFunctions from "#/lib/server";
import { API_URL } from "#/lib/server/request";
import type { ServerFetch, ServerFunctions } from "#/lib/types";

const RETRYABLE_BACKEND_STATUS = new Set([502, 503, 504, 520, 521, 522, 523, 524, 525, 526]);

const ServerContext = createContext<{
  fetch: ServerFetch;
  api: ServerFunctions;
}>({
  fetch: async () => new Response(),
  api: generateServerFunctions(async () => new Response()),
});

export function useServer() {
  return useContext(ServerContext);
}

export default function ServerProvider({ children }: { children: React.ReactNode }) {
  const { tokens, refreshAccess } = useAuth();
  const refreshPromise = useRef<Promise<void> | null>(null);

  const normalizeHeaders = (headers?: HeadersInit): [string, string][] => {
    if (!headers) {
      return [];
    }

    if (headers instanceof Headers) {
      return Array.from(headers.entries());
    }

    if (Array.isArray(headers)) {
      return headers;
    }

    return Object.entries(headers);
  };

  const requestWithAuth = useCallback(
    async (
      endpoint: string,
      init?: RequestInit,
      retryAuth = true,
      accessTokenOverride?: string,
      // Only reads are repeated: the server may have handled a write whose response was lost
      retryWhenBackendReady = ["GET", "HEAD"].includes(init?.method?.toUpperCase() ?? "GET"),
    ): Promise<Response> => {
      const headers = normalizeHeaders(init?.headers);
      const accessToken = accessTokenOverride ?? tokens?.accessToken;
      const authHeaders = accessToken ? [["Authorization", `Bearer ${accessToken}`] as [string, string]] : [];
      let response: Response;

      try {
        response = await globalThis.fetch(`${API_URL}${endpoint}`, {
          ...init,
          headers: [...headers, ...authHeaders],
        });
      } catch (error) {
        if (retryWhenBackendReady) {
          return requestWithAuth(endpoint, init, retryAuth, accessTokenOverride, false);
        }

        throw error;
      }

      if (RETRYABLE_BACKEND_STATUS.has(response.status) && retryWhenBackendReady) {
        return requestWithAuth(endpoint, init, retryAuth, accessTokenOverride, false);
      }

      // Handle 401 Unauthorized - attempt token refresh and retry
      if (response.status === 401 && retryAuth && tokens?.refreshToken) {
        try {
          // Requests that fail together share one refresh
          refreshPromise.current ??= refreshAccess().finally(() => {
            refreshPromise.current = null;
          });
          await refreshPromise.current;

          // Retry the original request with new token (retry=false to prevent infinite loop)
          const refreshedAccessToken = localStorage.getItem("accessToken") || undefined;
          return requestWithAuth(endpoint, init, false, refreshedAccessToken, retryWhenBackendReady);
        } catch (error) {
          throw new Error("Session expired", { cause: error });
        }
      }

      return response;
    },
    [refreshAccess, tokens?.accessToken, tokens?.refreshToken],
  );

  const fetch = useCallback<ServerFetch>(
    (endpoint: string, init?: RequestInit) => {
      return requestWithAuth(endpoint, init);
    },
    [requestWithAuth],
  );

  const api = useMemo(() => generateServerFunctions(fetch), [fetch]);
  const value = useMemo(() => ({ fetch, api }), [fetch, api]);

  return <ServerContext.Provider value={value}>{children}</ServerContext.Provider>;
}
