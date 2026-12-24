import type { ServerFetch } from "#/lib/types";

import { OrderStatus } from "./order";
import { jsonRequest, sendForJson } from "./request";

export enum RefundStatus {
  Requested = 0,
  UnderReview = 1,
  Approved = 2,
  Rejected = 3,
  Processing = 4,
  Completed = 5,
  Failed = 6,
}

export enum RefundReason {
  // Pre-shipping reasons (available for Paid, Processing)
  ChangedMind = 0,
  OrderedByMistake = 1,
  FoundBetterPrice = 2,
  TooLongToProcess = 3,

  // Post-shipping reasons (available for Shipped, Delivered)
  DamagedInShipping = 4,
  WrongItemReceived = 5,
  ItemNotAsDescribed = 6,
  DefectiveProduct = 7,
  WrongSize = 8,
  QualityNotAsExpected = 9,
  NeverReceived = 10,

  // Always available
  Other = 11,
}

export const RefundStatusLabels: Record<RefundStatus, string> = {
  [RefundStatus.Requested]: "Requested",
  [RefundStatus.UnderReview]: "Under Review",
  [RefundStatus.Approved]: "Approved",
  [RefundStatus.Rejected]: "Rejected",
  [RefundStatus.Processing]: "Processing",
  [RefundStatus.Completed]: "Completed",
  [RefundStatus.Failed]: "Failed",
};

export const RefundStatusColors: Record<RefundStatus, string> = {
  [RefundStatus.Requested]: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300",
  [RefundStatus.UnderReview]: "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300",
  [RefundStatus.Approved]: "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300",
  [RefundStatus.Rejected]: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300",
  [RefundStatus.Processing]: "bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300",
  [RefundStatus.Completed]: "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300",
  [RefundStatus.Failed]: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300",
};

export const RefundReasonLabels: Record<RefundReason, string> = {
  // Pre-shipping
  [RefundReason.ChangedMind]: "Changed My Mind",
  [RefundReason.OrderedByMistake]: "Ordered by Mistake",
  [RefundReason.FoundBetterPrice]: "Found Better Price",
  [RefundReason.TooLongToProcess]: "Taking Too Long to Process",

  // Post-shipping
  [RefundReason.DamagedInShipping]: "Damaged in Shipping",
  [RefundReason.WrongItemReceived]: "Wrong Item Received",
  [RefundReason.ItemNotAsDescribed]: "Item Not as Described",
  [RefundReason.DefectiveProduct]: "Defective Product",
  [RefundReason.WrongSize]: "Wrong Size",
  [RefundReason.QualityNotAsExpected]: "Quality Not as Expected",
  [RefundReason.NeverReceived]: "Never Received",

  // Always available
  [RefundReason.Other]: "Other",
};

// Helper to get available refund reasons based on order status
export function getAvailableRefundReasons(orderStatus: OrderStatus): RefundReason[] {
  const preShippingReasons = [
    RefundReason.ChangedMind,
    RefundReason.OrderedByMistake,
    RefundReason.FoundBetterPrice,
    RefundReason.TooLongToProcess,
  ];

  const postShippingReasons = [
    RefundReason.DamagedInShipping,
    RefundReason.WrongItemReceived,
    RefundReason.ItemNotAsDescribed,
    RefundReason.DefectiveProduct,
    RefundReason.WrongSize,
    RefundReason.QualityNotAsExpected,
    RefundReason.NeverReceived,
  ];

  const alwaysAvailable = [RefundReason.Other];

  // Pre-shipping (Paid, Processing)
  if (orderStatus === OrderStatus.Paid || orderStatus === OrderStatus.Processing) {
    return [...preShippingReasons, ...alwaysAvailable];
  }

  // Post-shipping (Shipped, Delivered)
  if (orderStatus === OrderStatus.Shipped || orderStatus === OrderStatus.Delivered) {
    return [...postShippingReasons, ...alwaysAvailable];
  }

  // Default - all reasons
  return [...preShippingReasons, ...postShippingReasons, ...alwaysAvailable];
}

export type RefundResponse = {
  id: string;
  paymentId: string;
  orderId: string;
  requestedByUserId: string;
  requestedByUserName: string;
  processedByUserId: string | null;
  processedByUserName: string | null;
  requestedAmount: number;
  approvedAmount: number | null;
  reason: RefundReason;
  customerNotes: string | null;
  adminNotes: string | null;
  status: RefundStatus;
  requestedAt: string;
  processedAt: string | null;
  conversationId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type RefundWithOrderResponse = RefundResponse & {
  orderTotalAmount: number;
  orderStatus: OrderStatus;
  orderItemCount: number;
};

export type CreateRefundRequest = {
  orderId: string;
  requestedAmount: number;
  reason: RefundReason;
  customerNotes?: string;
};

export type ApproveRefundRequest = {
  approvedAmount?: number;
  adminNotes?: string;
};

export type RejectRefundRequest = {
  adminNotes?: string;
};

export default function initRefundController(fetch: ServerFetch) {
  return {
    createRefundRequest: (request: CreateRefundRequest): Promise<RefundResponse> =>
      sendForJson(fetch("/refunds", jsonRequest("POST", request)), "Failed to create refund request"),

    getRefundByOrder: (orderId: string): Promise<RefundResponse> =>
      sendForJson(fetch(`/refunds/order/${orderId}`), "Failed to fetch refund"),

    getAllRefunds: (): Promise<RefundWithOrderResponse[]> => sendForJson(fetch("/refunds"), "Failed to fetch refunds"),

    approveRefund: (id: string, request: ApproveRefundRequest): Promise<RefundResponse> =>
      sendForJson(fetch(`/refunds/${id}/approve`, jsonRequest("PUT", request)), "Failed to approve refund"),

    rejectRefund: (id: string, request: RejectRefundRequest): Promise<RefundResponse> =>
      sendForJson(fetch(`/refunds/${id}/reject`, jsonRequest("PUT", request)), "Failed to reject refund"),

    processRefund: (id: string): Promise<RefundResponse> =>
      sendForJson(fetch(`/refunds/${id}/process`, { method: "POST" }), "Failed to process refund"),
  };
}

/**
 * Whether the server takes a refund request for an order. A rejected or failed one can be made again.
 */
export function canRequestRefund(orderStatus: OrderStatus, refund: Pick<RefundResponse, "status"> | null) {
  return (
    [OrderStatus.Paid, OrderStatus.Shipped, OrderStatus.Delivered].includes(orderStatus) &&
    (!refund || [RefundStatus.Rejected, RefundStatus.Failed].includes(refund.status))
  );
}
