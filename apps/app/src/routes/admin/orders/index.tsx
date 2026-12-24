import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Eye, MoreHorizontal, RefreshCw, Trash2, Truck } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { EmptyRow, SearchField, TablePanel, TableSkeleton } from "#/components/data-table";
import { Page, PageHeader } from "#/components/page";
import { Button } from "#/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import { OrderStatus, OrderStatusLabels, OrderStatusTransitions, type OrderSummaryResponse } from "#/lib/server/order";
import { OrderStatusBadge, OrderStatusDialog } from "#/routes/admin/-components/order-status-dialog";

type Filter = { label: string; statuses: OrderStatus[] };

const filters: Record<string, Filter> = {
  "to-ship": { label: "To Ship", statuses: [OrderStatus.Paid, OrderStatus.Processing] },
  ...Object.fromEntries(
    Object.entries(OrderStatusLabels).map(([status, label]) => [
      label.toLowerCase().replaceAll(" ", "-"),
      { label, statuses: [Number(status) as OrderStatus] },
    ]),
  ),
};

export const Route = createFileRoute("/admin/orders/")({
  validateSearch: (search: Record<string, unknown>): { status?: string } => ({
    status: typeof search.status === "string" && Object.hasOwn(filters, search.status) ? search.status : undefined,
  }),
  component: AdminOrdersPage,
  head: () => pageHead("Manage Orders"),
});

function AdminOrdersPage() {
  const { api } = useServer();
  const navigate = Route.useNavigate();
  const { status: filter } = Route.useSearch();
  const [orders, setOrders] = useState<OrderSummaryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<OrderSummaryResponse | null>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      setOrders(await api.order.getAllOrders());
    } catch (error) {
      console.error("Failed to fetch orders:", error);
      toast.error("Failed to load orders", { description: "Please try again." });
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const filteredOrders = useMemo(() => {
    const query = searchQuery.trim().replace(/^#/, "").toLowerCase();

    return orders.filter(
      (order) =>
        (!filter || filters[filter].statuses.includes(order.status)) &&
        [order.id, order.userId, order.userEmail].some((value) => value.toLowerCase().includes(query)),
    );
  }, [filter, orders, searchQuery]);

  const updateStatus = async (order: OrderSummaryResponse, status: OrderStatus) => {
    setIsUpdating(true);
    try {
      await api.order.updateOrderStatus(order.id, { status });
      toast.success("Status updated", {
        description: `Order #${order.id.slice(0, 8)} is now ${OrderStatusLabels[status]}.`,
      });
      setStatusOpen(false);
      fetchOrders();
    } catch (error) {
      console.error("Failed to update status:", error);
      toast.error("Failed to update status", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedOrder) return;

    try {
      await api.order.deleteOrder(selectedOrder.id);
      toast.success("Order deleted", { description: `Order #${selectedOrder.id.slice(0, 8)} has been deleted.` });
      fetchOrders();
    } catch (error) {
      console.error("Failed to delete order:", error);
      toast.error("Failed to delete order", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    }
  };

  return (
    <Page>
      <PageHeader
        actions={
          <Button onClick={fetchOrders} variant="outline">
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>
        }
        description={
          loading ? "Loading…" : `${filteredOrders.length} ${filteredOrders.length === 1 ? "order" : "orders"}`
        }
        title="Orders"
      />

      <TablePanel
        toolbar={
          <>
            <SearchField label="Search by order or customer" onChange={setSearchQuery} value={searchQuery} />
            <Select
              onValueChange={(value) =>
                navigate({ replace: true, search: { status: value === "all" ? undefined : value } })
              }
              value={filter ?? "all"}
            >
              <SelectTrigger aria-label="Status" className="sm:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">All Statuses</SelectItem>
                  {Object.entries(filters).map(([value, { label }]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </>
        }
      >
        {loading ? (
          <TableSkeleton columns={6} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead className="max-md:hidden">Customer</TableHead>
                <TableHead className="max-sm:hidden">Status</TableHead>
                <TableHead className="text-right max-lg:hidden">Items</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="max-lg:hidden">Placed</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.length === 0 && (
                <EmptyRow columns={7}>
                  {orders.length === 0 ? "No orders yet." : "No orders match these filters."}
                </EmptyRow>
              )}
              {filteredOrders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <Link
                        className="w-fit rounded-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                        params={{ id: order.id }}
                        to="/admin/orders/$id"
                      >
                        #{order.id.slice(0, 8)}
                      </Link>
                      <span className="max-w-40 truncate text-xs text-muted-foreground md:hidden">
                        {order.userEmail}
                      </span>
                      <span className="mt-1 sm:hidden">
                        <OrderStatusBadge status={order.status} />
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-56 truncate text-muted-foreground max-md:hidden">
                    {order.userEmail}
                  </TableCell>
                  <TableCell className="max-sm:hidden">
                    <OrderStatusBadge status={order.status} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums max-lg:hidden">{order.itemCount}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">${order.totalAmount.toFixed(2)}</TableCell>
                  <TableCell className="text-muted-foreground max-lg:hidden">
                    {new Date(order.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button aria-label={`Actions for order ${order.id.slice(0, 8)}`} size="icon" variant="ghost">
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuGroup>
                          <DropdownMenuItem asChild>
                            <Link params={{ id: order.id }} to="/admin/orders/$id">
                              <Eye />
                              View Details
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={OrderStatusTransitions[order.status].length === 0}
                            onClick={() => {
                              setSelectedOrder(order);
                              setStatusOpen(true);
                            }}
                          >
                            <RefreshCw />
                            Update Status
                          </DropdownMenuItem>
                          {(order.status === OrderStatus.Paid || order.status === OrderStatus.Processing) && (
                            <DropdownMenuItem onClick={() => updateStatus(order, OrderStatus.Shipped)}>
                              <Truck />
                              Mark as Shipped
                            </DropdownMenuItem>
                          )}
                          {order.status === OrderStatus.Shipped && (
                            <DropdownMenuItem onClick={() => updateStatus(order, OrderStatus.Delivered)}>
                              <CheckCircle2 />
                              Mark as Delivered
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuGroup>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                          <DropdownMenuItem
                            onClick={() => {
                              setSelectedOrder(order);
                              setDeleteOpen(true);
                            }}
                            variant="destructive"
                          >
                            <Trash2 />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TablePanel>

      <OrderStatusDialog
        loading={isUpdating}
        onConfirm={(status) => selectedOrder && updateStatus(selectedOrder, status)}
        onOpenChange={setStatusOpen}
        open={statusOpen}
        order={selectedOrder}
      />
      <ConfirmDialog
        action="Delete Order"
        description={`This deletes order #${selectedOrder?.id.slice(0, 8)} for good. Orders with a payment can only be cancelled.`}
        onConfirm={handleDelete}
        onOpenChange={setDeleteOpen}
        open={deleteOpen}
        title="Delete This Order?"
      />
    </Page>
  );
}
