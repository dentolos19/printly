import { expect, test } from "bun:test";

import { isFresh, readSession, shouldRefresh } from "#/lib/session";

const DAY = 24 * 60 * 60;
const session = {
  email: "ada@example.com",
  expiresAt: 7 * DAY,
  id: "1",
  issuedAt: 0,
  role: "User",
  version: "a",
};
const cookie = `printly.session=${encodeURIComponent(JSON.stringify(session))}`;

test("the session is read from its own cookie", () => {
  expect(readSession(`other=1; ${cookie}; theme=dark`)).toEqual(session);
  expect(readSession("old.printly.session=1")).toBeNull();
  expect(readSession("printly.session=broken")).toBeNull();
  expect(readSession("")).toBeNull();
});

test("a session is renewed halfway, and stops being used shortly before it expires", () => {
  expect(shouldRefresh(session, 3 * DAY * 1000)).toBe(false);
  expect(shouldRefresh(session, 4 * DAY * 1000)).toBe(true);
  expect(isFresh(session, 4 * DAY * 1000)).toBe(true);
  expect(isFresh(session, (7 * DAY - 60) * 1000)).toBe(false);
});
