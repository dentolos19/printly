import { expect, test } from "bun:test";

import { finishGoogleSignIn, startGoogleSignIn } from "#/lib/google";

const ORIGIN = "https://printly.test";
const TOKENS = "#accessToken=access&refreshToken=refresh";

function createStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    removeItem: (key: string) => void values.delete(key),
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

test("a sign-in this tab started is accepted once", () => {
  const storage = createStorage();
  const start = new URL(startGoogleSignIn(`${ORIGIN}/api`, ORIGIN, storage));
  const callback = new URL(start.searchParams.get("returnUrl") + TOKENS);

  expect(callback.pathname).toBe("/auth/callback");
  expect(callback.search).toBe(callback.search.toLowerCase());
  expect(finishGoogleSignIn(callback, storage)).toEqual({ accessToken: "access", refreshToken: "refresh" });
  expect(finishGoogleSignIn(callback, storage)).toBeNull();
});

test("a link with someone else's session is refused", () => {
  const storage = createStorage();
  expect(finishGoogleSignIn(new URL(`${ORIGIN}/auth/callback${TOKENS}`), storage)).toBeNull();

  startGoogleSignIn(`${ORIGIN}/api`, ORIGIN, storage);
  expect(finishGoogleSignIn(new URL(`${ORIGIN}/auth/callback?state=guess${TOKENS}`), storage)).toBeNull();
});
