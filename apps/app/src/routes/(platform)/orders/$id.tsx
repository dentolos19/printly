import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CreditCard, HelpCircle, Package } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { OrderItemRow } from "#/components/order-item-row";
import { OrderProgressTracker } from "#/components/order-progress-tracker";
import { OrderTotals, RefundSummary } from "#/components/order-summary";
import { Page, PageHeader } from "#/components/page";
import { StatusPage } from "#/components/status-page";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import { type OrderResponse, OrderStatus, OrderStatusColors, OrderStatusLabels } from "#/lib/server/order";
import { canRequestRefund, type RefundResponse } from "#/lib/server/refund";
import { RefundRequestDialog } from "#/routes/(platform)/orders/-components/refund-request-dialog";

function OrderDetailsPage() {
  const navigate = useNavigate();
  const { api } = useServer();
  const orderId = Route.useParams().id;

  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [refund, setRefund] = useState<RefundResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [isPaying, setIsPaying] = useState(false);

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

  const handlePay = async () => {
    setIsPaying(true);
    try {
      const { checkoutUrl } = await api.payment.createCheckout(order.id);
      window.location.href = checkoutUrl;
    } catch (error) {
      toast.error("Failed to start payment", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
      setIsPaying(false);
    }
  };

  const handleCancel = async () => {
    setCancelOpen(false);
    try {
      const updated = await api.order.cancelMyOrder(order.id);
      setOrder(updated);
      toast.success("Order cancelled", {
        description: `Order #${order.id.slice(0, 8)} has been cancelled.`,
      });
    } catch (error) {
      toast.error("Failed to cancel order", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    }
  };

  const isAwaitingPayment = order.status === OrderStatus.PendingPayment;

  return (
    <Page>
      <PageHeader
        actions={
          <>
            {isAwaitingPayment && (
              <>
                <Button disabled={isPaying} onClick={handlePay}>
                  {isPaying ? <Spinner data-icon="inline-start" /> : <CreditCard data-icon="inline-start" />}
                  {isPaying ? "Processing…" : "Pay Now"}
                </Button>
                <Button onClick={() => setCancelOpen(true)} variant="outline">
                  Cancel Order
                </Button>
              </>
            )}
            <Button asChild variant="outline">
              <Link to="/chat">
                <HelpCircle data-icon="inline-start" />
                Contact Support
              </Link>
            </Button>
          </>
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

      <ConfirmDialog
        action="Cancel Order"
        description={`Are you sure you want to cancel order #${order.id.slice(0, 8)}? This action cannot be undone.`}
        onConfirm={handleCancel}
        onOpenChange={setCancelOpen}
        open={cancelOpen}
        title="Cancel This Order?"
      />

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
  head: () => pageHead("Order"),
});
