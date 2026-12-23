import type { ServerFetch } from "#/lib/types";

// Enums matching backend
export enum PaymentStatus {
  Pending = 0,
  Paid = 1,
  Failed = 2,
  Refunded = 3,
  Cancelled = 4,
}

// Types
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
    // ==================== User Endpoints ====================

    // Complete checkout for an order
    createCheckout: async (orderId: string): Promise<CheckoutResponse> => {
      const response = await fetch("/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to complete checkout" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to complete checkout",
        );
      }

      return response.json();
    },

    // Complete a payment from the in-app checkout
    completePayment: async (paymentId: string): Promise<PaymentResponse> => {
      const response = await fetch(`/payments/${paymentId}/complete`, {
        method: "POST",
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to complete payment" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to complete payment",
        );
      }

      return response.json();
    },

    // Verify payment after redirect
    verifyPayment: async (paymentId: string): Promise<PaymentResponse> => {
      const response = await fetch(`/payments/verify?paymentId=${encodeURIComponent(paymentId)}`, {
        method: "POST",
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to verify payment" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to verify payment",
        );
      }

      return response.json();
    },

    // ==================== Admin Endpoints ====================
  };
}
