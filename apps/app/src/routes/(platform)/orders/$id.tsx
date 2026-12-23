import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { HelpCircle, Package } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { OrderItemRow } from "#/components/order-item-row";
import { OrderProgressTracker } from "#/components/order-progress-tracker";
import { OrderTotals, RefundSummary } from "#/components/order-summary";
import { Page, PageHeader } from "#/components/page";
import { RefundRequestDialog } from "#/components/refund-request-dialog";
import { StatusPage } from "#/components/status-page";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { useServer } from "#/lib/providers/server";
import { type OrderResponse, OrderStatus, OrderStatusColors, OrderStatusLabels } from "#/lib/server/order";
import { canRequestRefund, type RefundResponse } from "#/lib/server/refund";

function OrderDetailsPage() {
  const navigate = useNavigate();
  const { api } = useServer();
  const orderId = Route.useParams().id;

  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [refund, setRefund] = useState<RefundResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);

  useEffect(() => {
    async function loadOrder() {
      if (!orderId) return;

      setLoading(true);
      try {
        const orderData = await api.order.getMyOrder(orderId);
        setOrder(orderData);

        // Load refund if exists
        try {
          const refundData = await api.refund.getRefundByOrder(orderId);
          setRefund(refundData);
        } catch {
          // No refund exists
        }
      } catch (error) {
        console.error("Failed to load order:", error);
        toast.error("Failed to load order", {
          description: "The order could not be found or you don't have permission to view it.",
        });
        navigate({ to: "/orders" });
      } finally {
        setLoading(false);
      }
    }

    loadOrder();
  }, [orderId, api, navigate]);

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
      <StatusPage
        description="It doesn't exist, or you don't have permission to view it."
        icon={Package}
        title="Order Not Found"
      >
        <Button asChild>
          <Link to="/orders">Back to Orders</Link>
        </Button>
      </StatusPage>
    );
  }

  return (
    <Page>
      <PageHeader
        actions={
          <Button asChild variant="outline">
            <Link to="/support">
              <HelpCircle data-icon="inline-start" />
              Contact Support
            </Link>
          </Button>
        }
        badge={<Badge className={OrderStatusColors[order.status]}>{OrderStatusLabels[order.status]}</Badge>}
        description={`Placed on ${new Date(order.createdAt).toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })}`}
        onBack={() => navigate({ to: "/orders" })}
        title={`Order #${order.id.slice(0, 8)}`}
      />

      <Card>
        <CardContent>
          <OrderProgressTracker status={order.status} />
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>
              <h2>Items</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y">
              {order.items.map((item) => (
                <OrderItemRow item={item} key={item.id} />
              ))}
            </ul>
          </CardContent>
        </Card>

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

          {refund && <RefundSummary refund={refund} />}

          {canRequestRefund(order.status, refund) && (
            <Card>
              <CardHeader>
                <CardTitle>
                  <h2>Need Help?</h2>
                </CardTitle>
                <CardDescription>If something went wrong with your order, you can request a refund.</CardDescription>
              </CardHeader>
              <CardContent>
                <Button className="w-full" onClick={() => setRefundDialogOpen(true)} variant="outline">
                  Request Refund
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <RefundRequestDialog
        onOpenChange={setRefundDialogOpen}
        onRequested={(requested) => {
          setRefund(requested);
          setRefundDialogOpen(false);
          setOrder({ ...order, status: OrderStatus.RefundRequested });
        }}
        open={refundDialogOpen}
        order={order}
      />
    </Page>
  );
}

export const Route = createFileRoute("/(platform)/orders/$id")({
  component: OrderDetailsPage,
});
