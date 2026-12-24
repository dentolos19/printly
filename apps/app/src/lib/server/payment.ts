import type { ServerFetch } from "#/lib/types";

import { jsonRequest, sendForJson, toQuery } from "./request";

export enum PaymentStatus {
  Pending = 0,
  Paid = 1,
  Failed = 2,
  Refunded = 3,
  Cancelled = 4,
}

export type PaymentResponse = {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
};

export type CheckoutResponse = {
  checkoutUrl: string;
};

export default function initPaymentController(fetch: ServerFetch) {
  return {
    createCheckout: (orderId: string): Promise<CheckoutResponse> =>
      sendForJson(fetch("/payments/checkout", jsonRequest("POST", { orderId })), "Failed to complete checkout"),

    completePayment: (paymentId: string): Promise<PaymentResponse> =>
      sendForJson(fetch(`/payments/${paymentId}/complete`, { method: "POST" }), "Failed to complete payment"),

    verifyPayment: (paymentId: string): Promise<PaymentResponse> =>
      sendForJson(fetch(`/payments/verify${toQuery({ paymentId })}`, { method: "POST" }), "Failed to verify payment"),
  };
}
