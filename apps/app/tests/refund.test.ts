import { expect, test } from "bun:test";

import { OrderStatus } from "#/lib/server/order";
import { canRequestRefund, RefundStatus } from "#/lib/server/refund";

test("refunds can be requested for the orders the server accepts", () => {
  const accepted = [OrderStatus.Paid, OrderStatus.Shipped, OrderStatus.Delivered];
  const statuses = Object.values(OrderStatus).filter((status) => typeof status === "number");
  expect(statuses.filter((status) => canRequestRefund(status, null))).toEqual(accepted);
});

test("a refund can be requested again only after it was turned down", () => {
  expect(canRequestRefund(OrderStatus.Delivered, { status: RefundStatus.Rejected })).toBe(true);
  expect(canRequestRefund(OrderStatus.Delivered, { status: RefundStatus.Requested })).toBe(false);
  expect(canRequestRefund(OrderStatus.Delivered, { status: RefundStatus.Completed })).toBe(false);
});
