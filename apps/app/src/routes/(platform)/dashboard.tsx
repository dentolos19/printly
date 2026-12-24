import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Box,
  ChevronRight,
  CircleCheck,
  CreditCard,
  FileImage,
  type LucideIcon,
  Package,
  Palette,
  Plus,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { cloneElement, type ReactElement, type ReactNode, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Page, PageHeader } from "#/components/page";
import { StatGroup } from "#/components/stat-card";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { Skeleton } from "#/components/ui/skeleton";
import { formatCurrency } from "#/lib/currency";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import type { Design } from "#/lib/server/design";
import type { OrderSummaryResponse, UserOrderStatsResponse } from "#/lib/server/order";
import { describeOrder, OrderStatusColors, OrderStatusLabels } from "#/lib/server/order";

type DesignWithPreview = Design & {
  preview?: string;
};

function DashboardPage() {
  const { api } = useServer();

  const [stats, setStats] = useState<UserOrderStatsResponse | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const [recentOrders, setRecentOrders] = useState<OrderSummaryResponse[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  const [recentDesigns, setRecentDesigns] = useState<DesignWithPreview[]>([]);
  const [designsLoading, setDesignsLoading] = useState(true);

  // Load stats
  const loadStats = useCallback(async () => {
    try {
      setStatsLoading(true);
      const data = await api.order.getMyOrderStats();
      setStats(data);
    } catch (error) {
      toast.error("Failed to load order statistics");
      console.error(error);
    } finally {
      setStatsLoading(false);
    }
  }, [api.order]);

  // Load recent orders
  const loadRecentOrders = useCallback(async () => {
    try {
      setOrdersLoading(true);
      const data = await api.order.getMyOrders();
      setRecentOrders(data.slice(0, 5));
    } catch (error) {
      toast.error("Failed to load recent orders");
      console.error(error);
    } finally {
      setOrdersLoading(false);
    }
  }, [api.order]);

  // Load recent designs
  const loadRecentDesigns = useCallback(
    async (signal: AbortSignal, previewUrls: string[]) => {
      try {
        setDesignsLoading(true);
        const data = await api.design.getDesigns();

        const designsWithPreviews = await Promise.all(
          data.slice(0, 4).map(async (design) => {
            let preview: string | undefined;

            if (design.coverId) {
              try {
                const blob = await api.design.getDesignCover(design.id);
                if (!signal.aborted) {
                  preview = URL.createObjectURL(blob);
                  previewUrls.push(preview);
                }
              } catch (error) {
                if (!signal.aborted) console.error("Failed to load cover:", error);
              }
            }

            return { ...design, preview };
          }),
        );

        if (!signal.aborted) setRecentDesigns(designsWithPreviews);
      } catch (error) {
        if (!signal.aborted) {
          toast.error("Failed to load recent designs");
          console.error(error);
        }
      } finally {
        if (!signal.aborted) setDesignsLoading(false);
      }
    },
    [api.design],
  );

  useEffect(() => {
    const controller = new AbortController();
    const previewUrls: string[] = [];
    loadStats();
    loadRecentOrders();
    loadRecentDesigns(controller.signal, previewUrls);
    return () => {
      controller.abort();
      previewUrls.forEach(URL.revokeObjectURL);
    };
  }, [loadStats, loadRecentOrders, loadRecentDesigns]);

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  return (
    <Page>
      <PageHeader description="Your orders and designs at a glance." title="Dashboard" />

      <StatGroup
        loading={statsLoading}
        stats={[
          { icon: Package, label: "Active Orders", value: stats?.activeOrders ?? 0 },
          { icon: CreditCard, label: "Awaiting Payment", value: stats?.pendingPayment ?? 0 },
          { icon: CircleCheck, label: "Delivered Orders", value: stats?.completedOrders ?? 0 },
          { icon: Wallet, label: "Total Spent", value: formatCurrency(stats?.totalSpent ?? 0) },
        ]}
      />

      <nav aria-label="Quick Actions" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <QuickAction icon={Palette} label="Create Design" note="Draw your artwork">
          <Link params={{ id: "new" }} to="/designer/$id" />
        </QuickAction>
        <QuickAction icon={Box} label="Create Imprint" note="Place it on a 3D product">
          <Link params={{ id: "new" }} to="/imprinter/$id" />
        </QuickAction>
        <QuickAction icon={ShoppingBag} label="Browse Products" note="See the catalog">
          <Link hash="products" to="/" />
        </QuickAction>
        <QuickAction icon={Package} label="View Orders" note="Track what is on its way">
          <Link to="/orders" />
        </QuickAction>
      </nav>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Recent Designs</h2>
            </CardTitle>
            <CardAction>
              <Button asChild className="-my-1.5 -mr-2" size="sm" variant="ghost">
                <Link to="/library">
                  View All
                  <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {designsLoading ? (
              <RowsSkeleton count={4} hasImage />
            ) : recentDesigns.length === 0 ? (
              <Empty className="p-6">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <FileImage />
                  </EmptyMedia>
                  <EmptyTitle>No Designs Yet</EmptyTitle>
                  <EmptyDescription>Designs you create are saved here.</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button asChild size="sm">
                    <Link params={{ id: "new" }} to="/designer/$id">
                      <Plus data-icon="inline-start" />
                      Create Design
                    </Link>
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <ul className="-mx-2 flex flex-col">
                {recentDesigns.map((design) => (
                  <li key={design.id}>
                    <Link className={rowStyle} params={{ id: design.id }} to="/designer/$id">
                      <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground">
                        {design.preview ? (
                          <img alt="" className="size-full object-cover" src={design.preview} />
                        ) : (
                          <FileImage aria-hidden className="size-5" />
                        )}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">{design.name}</span>
                        <span className="text-muted-foreground">Updated {formatDate(design.updatedAt)}</span>
                      </span>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Recent Orders</h2>
            </CardTitle>
            <CardAction>
              <Button asChild className="-my-1.5 -mr-2" size="sm" variant="ghost">
                <Link to="/orders">
                  View All
                  <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {ordersLoading ? (
              <RowsSkeleton count={5} />
            ) : recentOrders.length === 0 ? (
              <Empty className="p-6">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ShoppingBag />
                  </EmptyMedia>
                  <EmptyTitle>No Orders Yet</EmptyTitle>
                  <EmptyDescription>Orders you place are tracked here.</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button asChild size="sm">
                    <Link hash="products" to="/">
                      Browse Products
                    </Link>
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <ul className="-mx-2 flex flex-col">
                {recentOrders.map((order) => (
                  <li key={order.id}>
                    <Link className={rowStyle} params={{ id: order.id }} to="/orders/$id">
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-medium">Order #{order.id.slice(0, 8)}</span>
                          <Badge className={OrderStatusColors[order.status]}>{OrderStatusLabels[order.status]}</Badge>
                        </span>
                        <span className="text-muted-foreground">
                          {describeOrder(order)}, {order.itemCount} {order.itemCount === 1 ? "item" : "items"},{" "}
                          {formatDate(order.createdAt).toLowerCase()}
                        </span>
                      </span>
                      <span className="font-medium tabular-nums">{formatCurrency(order.totalAmount)}</span>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}

const rowStyle =
  "flex min-h-14 items-center gap-3 rounded-lg px-2 py-2 text-sm outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50";

/** Takes the link as its child, so each one keeps its typed route. */
function QuickAction({
  children,
  icon: Icon,
  label,
  note,
}: {
  children: ReactElement<{ children?: ReactNode }>;
  icon: LucideIcon;
  label: string;
  note: string;
}) {
  return (
    <Button
      asChild
      className="h-auto flex-col items-start justify-start gap-3 rounded-xl p-4 text-left whitespace-normal"
      variant="outline"
    >
      {cloneElement(
        children,
        undefined,
        <>
          <Icon aria-hidden className="size-5" />
          <span className="flex flex-col gap-0.5">
            <span className="font-semibold">{label}</span>
            <span className="font-normal text-muted-foreground">{note}</span>
          </span>
        </>,
      )}
    </Button>
  );
}

function RowsSkeleton({ count, hasImage = false }: { count: number; hasImage?: boolean }) {
  return (
    <div aria-busy className="flex flex-col">
      {Array.from({ length: count }, (_, index) => (
        <div className="flex min-h-14 items-center gap-3 py-2" key={index}>
          {hasImage && <Skeleton className="size-12 rounded-md" />}
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

export const Route = createFileRoute("/(platform)/dashboard")({
  component: DashboardPage,
  head: () => pageHead("Dashboard"),
});
