import type { ServerFetch } from "#/lib/types";

import type { ProductSize } from "./product";

// Enums matching backend
export enum OrderStatus {
  PendingPayment = 0,
  Paid = 1,
  Processing = 2,
  Shipped = 3,
  Delivered = 4,
  Cancelled = 5,
  // Refund-related statuses
  RefundRequested = 6,
  RefundApproved = 7,
  Refunded = 8,
}

export const OrderStatusLabels: Record<OrderStatus, string> = {
  [OrderStatus.PendingPayment]: "Pending Payment",
  [OrderStatus.Paid]: "Paid",
  [OrderStatus.Processing]: "Processing",
  [OrderStatus.Shipped]: "Shipped",
  [OrderStatus.Delivered]: "Delivered",
  [OrderStatus.Cancelled]: "Cancelled",
  [OrderStatus.RefundRequested]: "Refund Requested",
  [OrderStatus.RefundApproved]: "Refund Approved",
  [OrderStatus.Refunded]: "Refunded",
};

export const OrderStatusColors: Record<OrderStatus, string> = {
  [OrderStatus.PendingPayment]: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300",
  [OrderStatus.Paid]: "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300",
  [OrderStatus.Processing]: "bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300",
  [OrderStatus.Shipped]: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300",
  [OrderStatus.Delivered]: "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300",
  [OrderStatus.Cancelled]: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300",
  [OrderStatus.RefundRequested]: "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300",
  [OrderStatus.RefundApproved]: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
  [OrderStatus.Refunded]: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300",
};

/** The statuses staff can move an order to. The server checks these again. */
export const OrderStatusTransitions: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PendingPayment]: [OrderStatus.Paid, OrderStatus.Cancelled],
  [OrderStatus.Paid]: [OrderStatus.Processing, OrderStatus.Shipped, OrderStatus.Cancelled],
  [OrderStatus.Processing]: [OrderStatus.Shipped, OrderStatus.Cancelled],
  [OrderStatus.Shipped]: [OrderStatus.Delivered],
  [OrderStatus.Delivered]: [],
  [OrderStatus.Cancelled]: [],
  // Only for orders whose refund request was withdrawn. An open request decides the status itself.
  [OrderStatus.RefundRequested]: [OrderStatus.Paid, OrderStatus.Cancelled],
  [OrderStatus.RefundApproved]: [],
  [OrderStatus.Refunded]: [],
};

// Types
export type OrderItemResponse = {
  id: string;
  orderId: string;
  variantId: string;
  requestId: string | null;
  imprintId: string | null;
  imprintName: string | null;
  productName: string;
  productImageUrl: string | null;
  size: ProductSize;
  color: string;
  quantity: number;
  unitPrice: number;
  customizationPrice: number;
  subtotal: number;
  createdAt: string;
  updatedAt: string;
};

export type OrderResponse = {
  id: string;
  userId: string;
  userEmail: string;
  status: OrderStatus;
  totalAmount: number;
  createdAt: string;
  updatedAt: string;
  items: OrderItemResponse[];
};

export type OrderSummaryResponse = {
  id: string;
  userId: string;
  userEmail: string;
  status: OrderStatus;
  totalAmount: number;
  itemCount: number;
  productNames: string[];
  productImageUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Names what an order holds in a few words, such as "Mug and 2 more". */
export function describeOrder({ productNames }: Pick<OrderSummaryResponse, "productNames">) {
  const [first = "Order", ...others] = new Set(productNames);
  if (others.length === 0) return first;
  return `${first} and ${others.length === 1 ? others[0] : `${others.length} more`}`;
}

export type CreateOrderItemDto = {
  variantId: string;
  requestId?: string | null;
  imprintId?: string | null;
  quantity: number;
};

export type CreateOrderDto = {
  items: CreateOrderItemDto[];
};

export type UpdateOrderStatusDto = {
  status: OrderStatus;
};

export type AdminUpdateOrderDto = {
  status?: OrderStatus;
  totalAmount?: number;
};

export type UserOrderStatsResponse = {
  activeOrders: number;
  pendingPayment: number;
  completedOrders: number;
  totalSpent: number;
};

export type MonthlyRevenueData = {
  month: string;
  revenue: number;
  orderCount: number;
};

export type OrderStatusData = {
  status: string;
  count: number;
};

export type AdminOrderStatsResponse = {
  totalOrders: number;
  totalRevenue: number;
  pendingOrders: number;
  processingOrders: number;
  shippedOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  monthlyRevenue: MonthlyRevenueData[];
  statusDistribution: OrderStatusData[];
};

export default function initOrderController(fetch: ServerFetch) {
  return {
    // ==================== User Endpoints ====================

    // Get order statistics for current user
    getMyOrderStats: async (): Promise<UserOrderStatsResponse> => {
      const response = await fetch("/orders/my/stats", { method: "GET" });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to fetch order stats" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to fetch order stats",
        );
      }

      return response.json();
    },

    // Get current user's orders
    getMyOrders: async (status?: OrderStatus): Promise<OrderSummaryResponse[]> => {
      const params = new URLSearchParams();
      if (status !== undefined) params.append("status", String(status));

      const url = `/orders/my${params.toString() ? `?${params}` : ""}`;
      const response = await fetch(url, { method: "GET" });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to fetch orders" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to fetch orders",
        );
      }

      return response.json();
    },

    // Get a specific order for current user
    getMyOrder: async (id: string): Promise<OrderResponse> => {
      const response = await fetch(`/orders/my/${id}`, { method: "GET" });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to fetch order" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to fetch order",
        );
      }

      return response.json();
    },

    // Create a new order
    createOrder: async (data: CreateOrderDto): Promise<OrderResponse> => {
      const response = await fetch("/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to create order" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to create order",
        );
      }

      return response.json();
    },

    // Cancel current user's order
    cancelMyOrder: async (id: string): Promise<OrderResponse> => {
      const response = await fetch(`/orders/my/${id}/cancel`, {
        method: "POST",
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to cancel order" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to cancel order",
        );
      }

      return response.json();
    },

    // ==================== Admin Endpoints ====================

    // Get admin order statistics
    getAdminOrderStats: async (): Promise<AdminOrderStatsResponse> => {
      const response = await fetch("/orders/stats", { method: "GET" });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to fetch admin stats" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to fetch admin stats",
        );
      }

      return response.json();
    },

    // Get all orders (admin only)
    getAllOrders: async (status?: OrderStatus, userId?: string): Promise<OrderSummaryResponse[]> => {
      const params = new URLSearchParams();
      if (status !== undefined) params.append("status", String(status));
      if (userId) params.append("userId", userId);

      const url = `/orders${params.toString() ? `?${params}` : ""}`;
      const response = await fetch(url, { method: "GET" });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to fetch orders" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to fetch orders",
        );
      }

      return response.json();
    },

    // Get a specific order (admin only)
    getOrder: async (id: string): Promise<OrderResponse> => {
      const response = await fetch(`/orders/${id}`, { method: "GET" });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to fetch order" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to fetch order",
        );
      }

      return response.json();
    },

    // Update order status (admin only)
    updateOrderStatus: async (id: string, data: UpdateOrderStatusDto): Promise<OrderResponse> => {
      const response = await fetch(`/orders/${id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to update order status" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to update order status",
        );
      }

      return response.json();
    },

    // Update order (admin only)
    updateOrder: async (id: string, data: AdminUpdateOrderDto): Promise<OrderResponse> => {
      const response = await fetch(`/orders/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to update order" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to update order",
        );
      }

      return response.json();
    },

    // Delete order (admin only)
    deleteOrder: async (id: string): Promise<void> => {
      const response = await fetch(`/orders/${id}`, { method: "DELETE" });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "Failed to delete order" }));
        throw new Error(
          typeof error === "object" && error !== null && "message" in error
            ? (error as { message: string }).message
            : "Failed to delete order",
        );
      }
    },
  };
}
