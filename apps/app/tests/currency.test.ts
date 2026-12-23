import { expect, test } from "bun:test";

import { formatCurrency } from "#/lib/currency";

test("formats amounts in Singapore dollars", () => {
  expect(formatCurrency(14.99)).toBe("$14.99");
  expect(formatCurrency(0)).toBe("$0.00");
  expect(formatCurrency(32, 0)).toBe("$32");
});
