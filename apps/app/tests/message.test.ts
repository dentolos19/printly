import { expect, test } from "bun:test";

import { formatCallDuration } from "#/components/chat/call-message";
import { formatMessageDay, formatRelativeTime, toPlainText } from "#/lib/message";

const NOW = new Date(2026, 11, 23, 0, 30);
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString();

test("days follow the calendar, not the last 24 hours", () => {
  expect(formatMessageDay(ago(10), NOW)).toBe("Today");
  expect(formatMessageDay(ago(60), NOW)).toBe("Yesterday");
  expect(formatMessageDay(ago(60 * 24 * 3), NOW)).toBe("Sunday");
});

test("relative times stay short", () => {
  expect(formatRelativeTime(ago(0), NOW)).toBe("now");
  expect(formatRelativeTime(ago(59), NOW)).toBe("59m");
  expect(formatRelativeTime(ago(60 * 23), NOW)).toBe("23h");
  expect(formatRelativeTime(ago(60 * 24 * 6), NOW)).toBe("6d");
});

test("previews have no Markdown", () => {
  expect(toPlainText("**Refund Approved**\n\nApproved amount: $5.00")).toBe("Refund Approved Approved amount: $5.00");
  expect(toPlainText("# Title\n- one\n- [two](https://example.com)")).toBe("Title one two");
  expect(toPlainText("📎 photo.png")).toBe("photo.png");
});

test("call durations are readable", () => {
  expect(formatCallDuration(45)).toBe("45s");
  expect(formatCallDuration(125)).toBe("2m 5s");
  expect(formatCallDuration(0)).toBeNull();
  expect(formatCallDuration(null)).toBeNull();
});
