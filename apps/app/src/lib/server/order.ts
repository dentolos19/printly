import type { ServerFetch } from "#/lib/types";

import type { ProductSize } from "./product";
import { jsonRequest, send, sendForJson } from "./request";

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
    getMyOrderStats: (): Promise<UserOrderStatsResponse> =>
      sendForJson(fetch("/orders/my/stats"), "Failed to fetch order stats"),

    getMyOrders: (): Promise<OrderSummaryResponse[]> => sendForJson(fetch("/orders/my"), "Failed to fetch orders"),

    getMyOrder: (id: string): Promise<OrderResponse> => sendForJson(fetch(`/orders/my/${id}`), "Failed to fetch order"),

    createOrder: (data: CreateOrderDto): Promise<OrderResponse> =>
      sendForJson(fetch("/orders", jsonRequest("POST", data)), "Failed to create order"),

    cancelMyOrder: (id: string): Promise<OrderResponse> =>
      sendForJson(fetch(`/orders/my/${id}/cancel`, { method: "POST" }), "Failed to cancel order"),

    getAdminOrderStats: (): Promise<AdminOrderStatsResponse> =>
      sendForJson(fetch("/orders/stats"), "Failed to fetch admin stats"),

    getAllOrders: (): Promise<OrderSummaryResponse[]> => sendForJson(fetch("/orders"), "Failed to fetch orders"),

    getOrder: (id: string): Promise<OrderResponse> => sendForJson(fetch(`/orders/${id}`), "Failed to fetch order"),

    updateOrderStatus: (id: string, data: UpdateOrderStatusDto): Promise<OrderResponse> =>
      sendForJson(fetch(`/orders/${id}/status`, jsonRequest("PUT", data)), "Failed to update order status"),

    updateOrder: (id: string, data: AdminUpdateOrderDto): Promise<OrderResponse> =>
      sendForJson(fetch(`/orders/${id}`, jsonRequest("PUT", data)), "Failed to update order"),

    deleteOrder: async (id: string): Promise<void> => {
      await send(fetch(`/orders/${id}`, { method: "DELETE" }), "Failed to delete order");
    },
  };
}
