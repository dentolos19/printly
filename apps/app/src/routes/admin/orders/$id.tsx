import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ExternalLink, Package, RefreshCcw, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { OrderItemRow } from "#/components/order-item-row";
import { OrderProgressTracker } from "#/components/order-progress-tracker";
import { OrderTotals, RefundSummary } from "#/components/order-summary";
import { Page, PageHeader } from "#/components/page";
import { StatusPage } from "#/components/status-page";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import { type OrderResponse, OrderStatus, OrderStatusLabels, OrderStatusTransitions } from "#/lib/server/order";
import type { RefundResponse } from "#/lib/server/refund";
import { formatDateTime } from "#/lib/utils";
import { OrderStatusBadge, OrderStatusDialog } from "#/routes/admin/-components/order-status-dialog";

function Detail({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  );
}

export const Route = createFileRoute("/admin/orders/$id")({
  component: AdminOrderDetailsPage,
  head: () => pageHead("Manage Order"),
});

function AdminOrderDetailsPage() {
  const navigate = useNavigate();
  const { api } = useServer();
  const orderId = Route.useParams().id;

  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [refund, setRefund] = useState<RefundResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    async function loadOrder() {
      setLoading(true);
      setRefund(null);
      try {
        setOrder(await api.order.getOrder(orderId));
        // Most orders have no refund, which the server reports as an error
        setRefund(await api.refund.getRefundByOrder(orderId).catch(() => null));
      } catch (error) {
        console.error("Failed to load order:", error);
        setOrder(null);
      } finally {
        setLoading(false);
      }
    }

    loadOrder();
  }, [api, orderId]);

  const handleUpdateStatus = async (status: OrderStatus) => {
    setIsUpdating(true);
    try {
      setOrder(await api.order.updateOrder(orderId, { status }));
      setStatusDialogOpen(false);
      toast.success("Status updated", { description: `The order is now ${OrderStatusLabels[status]}.` });
    } catch (error) {
      console.error("Failed to update order:", error);
      toast.error("Failed to update status", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async () => {
    try {
      await api.order.deleteOrder(orderId);
      toast.success("Order deleted", { description: `Order #${orderId.slice(0, 8)} has been deleted.` });
      navigate({ to: "/admin/orders" });
    } catch (error) {
      console.error("Failed to delete order:", error);
      toast.error("Failed to delete order", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    }
  };

  if (loading) {
    return (
      <Page aria-busy>
        <Skeleton className="h-14 w-64" />
        <Skeleton className="h-28 rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-72 rounded-xl lg:col-span-2" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
      </Page>
    );
  }

  if (!order) {
    return (
      <StatusPage description="It doesn't exist or has been deleted." icon={Package} title="Order Not Found">
        <Button asChild>
          <Link to="/admin/orders">Back to Orders</Link>
        </Button>
      </StatusPage>
    );
  }

  return (
    <Page>
      <PageHeader
        actions={
          <>
            {/* An open refund request decides the status itself */}
            {OrderStatusTransitions[order.status].length > 0 &&
              !(refund && order.status === OrderStatus.RefundRequested) && (
                <Button onClick={() => setStatusDialogOpen(true)}>
                  <RefreshCcw data-icon="inline-start" />
                  Update Status
                </Button>
              )}
            <Button onClick={() => setDeleteDialogOpen(true)} variant="outline">
              <Trash2 data-icon="inline-start" />
              Delete
            </Button>
          </>
        }
        badge={<OrderStatusBadge status={order.status} />}
        description={`Placed by ${order.userEmail}`}
        onBack={() => navigate({ to: "/admin/orders" })}
        title={`Order #${order.id.slice(0, 8)}`}
      />

      <Card>
        <CardContent>
          <OrderProgressTracker status={order.status} />
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Items</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col divide-y">
                {order.items.map((item) => (
                  <OrderItemRow item={item} key={item.id} showIds />
                ))}
              </ul>
            </CardContent>
          </Card>
          {refund && (
            <div className="flex flex-col gap-3">
              <RefundSummary refund={refund} staff />
              <Button asChild className="w-fit" variant="outline">
                <Link to="/admin/refunds">
                  <ExternalLink data-icon="inline-start" />
                  Manage in Refunds
                </Link>
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Summary</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <OrderTotals order={order} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Details</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-4">
                <Detail label="Placed">{formatDateTime(order.createdAt)}</Detail>
                <Detail label="Last Updated">{formatDateTime(order.updatedAt)}</Detail>
                <Detail label="Customer">
                  <Link
                    className="rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    params={{ userId: order.userId }}
                    to="/user/$userId"
                  >
                    {order.userEmail}
                  </Link>
                </Detail>
                <Detail label="Customer ID">
                  <span className="font-mono text-xs">{order.userId}</span>
                </Detail>
                <Detail label="Order ID">
                  <span className="font-mono text-xs">{order.id}</span>
                </Detail>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>

      <OrderStatusDialog
        loading={isUpdating}
        onConfirm={handleUpdateStatus}
        onOpenChange={setStatusDialogOpen}
        open={statusDialogOpen}
        order={order}
      />
      <ConfirmDialog
        action="Delete Order"
        description={`This deletes order #${order.id.slice(0, 8)} for good. Orders with a payment can only be cancelled.`}
        onConfirm={handleDelete}
        onOpenChange={setDeleteDialogOpen}
        open={deleteDialogOpen}
        title="Delete This Order?"
      />
    </Page>
  );
}
