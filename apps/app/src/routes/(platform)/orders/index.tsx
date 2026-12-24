import { createFileRoute, Link } from "@tanstack/react-router";
import { CreditCard, Package, ShoppingBag } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { OrderItemRow } from "#/components/order-item-row";
import { OrderProgressTracker } from "#/components/order-progress-tracker";
import { OrderTotals, RefundSummary } from "#/components/order-summary";
import { Page, PageHeader } from "#/components/page";
import { ProductImage } from "#/components/product-image";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "#/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import {
  describeOrder,
  type OrderResponse,
  OrderStatus,
  OrderStatusColors,
  OrderStatusLabels,
  type OrderSummaryResponse,
} from "#/lib/server/order";
import { canRequestRefund, type RefundResponse } from "#/lib/server/refund";
import { RefundRequestDialog } from "#/routes/(platform)/orders/-components/refund-request-dialog";

const ORDER_TABS = ["all", "active", "completed", "cancelled"] as const;

type OrderTab = (typeof ORDER_TABS)[number];

const FINISHED_STATUSES: Partial<Record<OrderStatus, OrderTab>> = {
  [OrderStatus.Cancelled]: "cancelled",
  [OrderStatus.Delivered]: "completed",
  [OrderStatus.Refunded]: "completed",
};

function isInTab(order: OrderSummaryResponse, tab: OrderTab) {
  return tab === "all" || (FINISHED_STATUSES[order.status] ?? "active") === tab;
}

function OrdersSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-6">
      <Skeleton className="h-9 w-full max-w-md" />
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton className="h-44 rounded-xl" key={i} />
        ))}
      </div>
    </div>
  );
}

function OrderCard({
  order,
  onViewDetails,
  onCancel,
  onPay,
  isPaying,
}: {
  order: OrderSummaryResponse;
  onViewDetails: () => void;
  onCancel: () => void;
  onPay: () => void;
  isPaying: boolean;
}) {
  const isAwaitingPayment = order.status === OrderStatus.PendingPayment;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Order #{order.id.slice(0, 8)}</h2>
        </CardTitle>
        <CardDescription>
          {new Date(order.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </CardDescription>
        <CardAction>
          <Badge className={OrderStatusColors[order.status]}>{OrderStatusLabels[order.status]}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex items-center gap-4">
        <ProductImage
          className="size-14 rounded-lg"
          name={order.productNames[0] ?? "Order"}
          src={order.productImageUrl}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{describeOrder(order)}</span>
          <span className="text-sm text-muted-foreground tabular-nums">
            {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
          </span>
        </span>
        <span className="text-xl font-semibold tracking-tight tabular-nums">${order.totalAmount.toFixed(2)}</span>
      </CardContent>
      <CardFooter className="mt-auto flex-wrap gap-2">
        {isAwaitingPayment && (
          <Button className="flex-1 sm:flex-none" disabled={isPaying} onClick={onPay}>
            {isPaying ? <Spinner data-icon="inline-start" /> : <CreditCard data-icon="inline-start" />}
            {isPaying ? "Processing…" : "Pay Now"}
          </Button>
        )}
        <Button className="flex-1 sm:flex-none" onClick={onViewDetails} variant="outline">
          View Details
        </Button>
        {isAwaitingPayment && (
          <Button className="text-destructive hover:text-destructive sm:ml-auto" onClick={onCancel} variant="ghost">
            Cancel
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}

function OrderDetailsDialog({
  order,
  open,
  onOpenChange,
  isLoading,
  refund,
  onRequestRefund,
  isLoadingRefund,
}: {
  order: OrderResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isLoading?: boolean;
  refund?: RefundResponse | null;
  onRequestRefund?: () => void;
  isLoadingRefund?: boolean;
}) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        {isLoading ? (
          <div aria-busy className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Loading Order…</DialogTitle>
              <DialogDescription className="sr-only">The order's items and total are loading.</DialogDescription>
            </DialogHeader>
            <Skeleton className="h-16" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : !order ? (
          <DialogHeader>
            <DialogTitle>Order Unavailable</DialogTitle>
            <DialogDescription>Its details could not be loaded. Close this and try again.</DialogDescription>
          </DialogHeader>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Order #{order.id.slice(0, 8)}</DialogTitle>
              <DialogDescription>
                {new Date(order.createdAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-6">
              <OrderProgressTracker status={order.status} />
              {refund && <RefundSummary refund={refund} />}
              <section className="flex flex-col gap-3">
                <h3 className="font-medium">Items</h3>
                <ul className="flex flex-col divide-y">
                  {order.items.map((item) => (
                    <OrderItemRow item={item} key={item.id} />
                  ))}
                </ul>
              </section>
              <OrderTotals order={order} />
            </div>

            <DialogFooter>
              <Button onClick={() => onOpenChange(false)} variant="outline">
                Close
              </Button>
              {canRequestRefund(order.status, refund ?? null) && (
                <Button disabled={isLoadingRefund} onClick={onRequestRefund} variant="outline">
                  {isLoadingRefund ? "Loading…" : "Request Refund"}
                </Button>
              )}
              <Button asChild>
                <Link params={{ id: order.id }} to="/orders/$id">
                  View Full Details
                </Link>
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CancelConfirmDialog({
  order,
  open,
  onOpenChange,
  onConfirm,
  isLoading,
}: {
  order: OrderSummaryResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isLoading: boolean;
}) {
  if (!order) return null;

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel Order</DialogTitle>
          <DialogDescription>
            Are you sure you want to cancel order #{order.id.slice(0, 8)}? This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button disabled={isLoading} onClick={() => onOpenChange(false)} variant="outline">
            Keep Order
          </Button>
          <Button disabled={isLoading} onClick={onConfirm} variant="destructive">
            {isLoading ? "Cancelling…" : "Cancel Order"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EmptyOrders() {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ShoppingBag />
        </EmptyMedia>
        <EmptyTitle>No Orders Yet</EmptyTitle>
        <EmptyDescription>Orders you place are tracked here.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild>
          <Link hash="products" to="/">
            Browse Products
          </Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function OrdersPage() {
  const server = useServer();
  const [orders, setOrders] = useState<OrderSummaryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<OrderSummaryResponse | null>(null);
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<OrderResponse | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isPaying, setIsPaying] = useState<string | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [activeTab, setActiveTab] = useState<OrderTab>("all");

  // Refund state
  const [refundOpen, setRefundOpen] = useState(false);
  const [selectedOrderRefund, setSelectedOrderRefund] = useState<RefundResponse | null>(null);
  const [isLoadingRefund, setIsLoadingRefund] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      const data = await server.api.order.getMyOrders();
      setOrders(data);
    } catch (error) {
      console.error("Failed to fetch orders:", error);
      toast.error("Failed to load orders", {
        description: "Please try refreshing the page.",
      });
    } finally {
      setLoading(false);
    }
  }, [server]);

  useEffect(() => {
    fetchOrders();
  }, [server, fetchOrders]);

  const orderCounts = useMemo(() => {
    const count = (tab: OrderTab) => orders.filter((order) => isInTab(order, tab)).length;
    return {
      active: count("active"),
      all: orders.length,
      cancelled: count("cancelled"),
      completed: count("completed"),
    };
  }, [orders]);
  const filteredOrders = useMemo(() => orders.filter((order) => isInTab(order, activeTab)), [orders, activeTab]);

  const handleViewDetails = async (order: OrderSummaryResponse) => {
    setSelectedOrder(order);
    setIsLoadingDetails(true);
    setSelectedOrderRefund(null);
    setDetailsOpen(true);

    try {
      const details = await server.api.order.getMyOrder(order.id);
      setSelectedOrderDetails(details);

      // Only orders that were paid can have a refund
      if (![OrderStatus.PendingPayment, OrderStatus.Cancelled].includes(order.status)) {
        setIsLoadingRefund(true);
        try {
          const refund = await server.api.refund.getRefundByOrder(order.id);
          setSelectedOrderRefund(refund);
        } catch {
          // No refund exists for this order, which is fine
          setSelectedOrderRefund(null);
        } finally {
          setIsLoadingRefund(false);
        }
      }
    } catch (error) {
      console.error("Failed to fetch order details:", error);
      toast.error("Failed to load order details", {
        description: "Please try again.",
      });
      setDetailsOpen(false);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const handleCancelClick = (order: OrderSummaryResponse) => {
    setSelectedOrder(order);
    setCancelOpen(true);
  };

  const handleRequestRefund = () => {
    setRefundOpen(true);
  };

  const handlePayOrder = async (order: OrderSummaryResponse) => {
    setIsPaying(order.id);
    try {
      const { checkoutUrl } = await server.api.payment.createCheckout(order.id);
      window.location.href = checkoutUrl;
    } catch (error) {
      console.error("Failed to complete checkout:", error);
      toast.error("Payment failed", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
      setIsPaying(null);
    }
  };

  const handleCancelConfirm = async () => {
    if (!selectedOrder) return;

    setIsCancelling(true);
    try {
      await server.api.order.cancelMyOrder(selectedOrder.id);
      toast.success("Order cancelled", {
        description: `Order #${selectedOrder.id.slice(0, 8)} has been cancelled.`,
      });
      setCancelOpen(false);
      fetchOrders();
    } catch (error) {
      console.error("Failed to cancel order:", error);
      toast.error("Failed to cancel order", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <Page>
      <PageHeader description="Pay for, track, and manage your orders." title="My Orders" />

      {loading ? (
        <OrdersSkeleton />
      ) : orders.length === 0 ? (
        <EmptyOrders />
      ) : (
        <Tabs className="gap-4" onValueChange={(tab) => setActiveTab(tab as OrderTab)} value={activeTab}>
          <TabsList className="w-full sm:w-fit">
            {ORDER_TABS.map((tab) => (
              <TabsTrigger className="px-2 capitalize sm:px-4" key={tab} value={tab}>
                {tab}
                <span className="text-muted-foreground tabular-nums">{orderCounts[tab]}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value={activeTab}>
            {filteredOrders.length === 0 ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Package />
                  </EmptyMedia>
                  <EmptyTitle className="capitalize">No {activeTab} Orders</EmptyTitle>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredOrders.map((order) => (
                  <OrderCard
                    isPaying={isPaying === order.id}
                    key={order.id}
                    onCancel={() => handleCancelClick(order)}
                    onPay={() => handlePayOrder(order)}
                    onViewDetails={() => handleViewDetails(order)}
                    order={order}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      <OrderDetailsDialog
        isLoading={isLoadingDetails}
        isLoadingRefund={isLoadingRefund}
        onOpenChange={setDetailsOpen}
        onRequestRefund={handleRequestRefund}
        open={detailsOpen}
        order={selectedOrderDetails}
        refund={selectedOrderRefund}
      />

      <CancelConfirmDialog
        isLoading={isCancelling}
        onConfirm={handleCancelConfirm}
        onOpenChange={setCancelOpen}
        open={cancelOpen}
        order={selectedOrder}
      />

      {selectedOrderDetails && (
        <RefundRequestDialog
          onOpenChange={setRefundOpen}
          onRequested={(refund) => {
            setSelectedOrderRefund(refund);
            setSelectedOrderDetails({ ...selectedOrderDetails, status: OrderStatus.RefundRequested });
            setRefundOpen(false);
            void fetchOrders();
          }}
          open={refundOpen}
          order={selectedOrderDetails}
        />
      )}
    </Page>
  );
}

export const Route = createFileRoute("/(platform)/orders/")({
  component: OrdersPage,
  head: () => pageHead("My Orders"),
});
