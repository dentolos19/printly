import { createContext, useCallback, useContext, useMemo, useRef } from "react";

import { useAuth } from "#/lib/providers/auth";
import generateServerFunctions from "#/lib/server";
import { API_URL } from "#/lib/server/request";
import { readSession } from "#/lib/session";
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
  const { claims, refreshAccess } = useAuth();
  const isSignedIn = claims !== null;
  const refreshPromise = useRef<Promise<void> | null>(null);

  const requestWithAuth = useCallback(
    async (
      endpoint: string,
      init?: RequestInit,
      retryAuth = true,
      // Only reads are repeated: the server may have handled a write whose response was lost
      retryWhenBackendReady = ["GET", "HEAD"].includes(init?.method?.toUpperCase() ?? "GET"),
    ): Promise<Response> => {
      const version = readSession()?.version;
      let response: Response;

      try {
        // The browser adds the session's cookies
        response = await globalThis.fetch(`${API_URL}${endpoint}`, init);
      } catch (error) {
        if (retryWhenBackendReady) {
          return requestWithAuth(endpoint, init, retryAuth, false);
        }

        throw error;
      }

      if (RETRYABLE_BACKEND_STATUS.has(response.status) && retryWhenBackendReady) {
        return requestWithAuth(endpoint, init, retryAuth, false);
      }

      // Handle 401 Unauthorized - attempt token refresh and retry
      if (response.status === 401 && retryAuth && isSignedIn) {
        try {
          // Requests that fail together share one refresh
          refreshPromise.current ??= refreshAccess(version).finally(() => {
            refreshPromise.current = null;
          });
          await refreshPromise.current;

          // Retry the original request with the new session (retryAuth=false to prevent an infinite loop)
          return requestWithAuth(endpoint, init, false, retryWhenBackendReady);
        } catch (error) {
          throw new Error("Session expired", { cause: error });
        }
      }

      return response;
    },
    [refreshAccess, isSignedIn],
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
