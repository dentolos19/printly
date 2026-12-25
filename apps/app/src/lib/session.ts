import type { UserClaims } from "#/lib/types";

/** What the server says about the session. The tokens themselves stay in cookies that scripts cannot read. */
export type Session = UserClaims & { expiresAt: number; issuedAt: number; version: string };

const SESSION_COOKIE = "printly.session";
const EXPIRY_MARGIN = 10 * 60;

export function readSession(cookies = document.cookie): Session | null {
  const prefix = `${SESSION_COOKIE}=`;
  const cookie = cookies.split("; ").find((item) => item.startsWith(prefix));
  if (!cookie) return null;
  try {
    return JSON.parse(decodeURIComponent(cookie.slice(prefix.length)));
  } catch {
    return null;
  }
}

/** Whether the access token still works for a while. */
export function isFresh({ expiresAt }: Session, now = Date.now()) {
  return expiresAt > now / 1000 + EXPIRY_MARGIN;
}

/** Whether half of the access token's lifetime has passed, which is when to renew it. */
export function shouldRefresh({ expiresAt, issuedAt }: Session, now = Date.now()) {
  return now / 1000 >= (issuedAt + expiresAt) / 2;
}
