const STATE_KEY = "printly-google-state";

/**
 * The address that starts a Google sign-in. The state proves that this tab asked for the session it gets back, so a
 * link from someone else cannot sign a visitor in to an account that is not theirs.
 */
export function startGoogleSignIn(apiUrl: string, origin: string, storage: Pick<Storage, "setItem">) {
  // The server lowercases query strings, so the state must be lowercase
  const state = crypto.randomUUID();
  storage.setItem(STATE_KEY, state);
  const returnUrl = `${origin}/auth/callback?state=${state}`;
  return `${apiUrl}/auth/google?returnUrl=${encodeURIComponent(returnUrl)}`;
}

/**
 * Reads the session that a Google sign-in returned, or null when it failed or this tab did not start it.
 */
export function finishGoogleSignIn(url: URL, storage: Pick<Storage, "getItem" | "removeItem">) {
  const expected = storage.getItem(STATE_KEY);
  storage.removeItem(STATE_KEY);
  if (!expected || url.searchParams.get("state") !== expected) return null;

  const fragment = new URLSearchParams(url.hash.slice(1));
  const accessToken = fragment.get("accessToken");
  const refreshToken = fragment.get("refreshToken");
  return accessToken && refreshToken ? { accessToken, refreshToken } : null;
}
