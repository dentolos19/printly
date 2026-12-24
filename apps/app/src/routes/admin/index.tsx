import { createFileRoute } from "@tanstack/react-router";
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  DollarSign,
  Layers,
  Package,
  PackageX,
  ShoppingCart,
  Sparkles,
  Truck,
  XCircle,
} from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { Page, PageHeader } from "#/components/page";
import { StatGroup } from "#/components/stat-card";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog";
import { ScrollArea } from "#/components/ui/scroll-area";
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import { formatCurrency } from "#/lib/currency";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import type { AiSalesAnalysisResponse } from "#/lib/server/analysis";
import type { AdminOrderStatsResponse, MonthlyRevenueData, OrderStatusData } from "#/lib/server/order";
import { cn } from "#/lib/utils";

type DashboardStats = {
  totalProducts: number;
  activeProducts: number;
  totalVariants: number;
  totalStock: number;
  lowStockCount: number;
  outOfStockCount: number;
};

const axis = { axisLine: false, tick: { fill: "var(--muted-foreground)", fontSize: 12 }, tickLine: false };

const tooltip = {
  contentStyle: {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-md)",
    color: "var(--popover-foreground)",
    fontSize: 12,
  },
  itemStyle: { color: "var(--popover-foreground)" },
};

const labelMonths = (data: MonthlyRevenueData[]) =>
  data.map((d) => ({
    ...d,
    monthLabel: new Date(`${d.month}-01T00:00`).toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
  }));

function ChartCard({
  children,
  className,
  description,
  loading,
  title,
}: {
  children: ReactNode;
  className?: string;
  description: string;
  loading: boolean;
  title: string;
}) {
  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{loading ? <Skeleton className="h-64 w-full" /> : children}</CardContent>
    </Card>
  );
}

function RevenueChart({ data, loading }: { data: MonthlyRevenueData[]; loading: boolean }) {
  return (
    <ChartCard className="lg:col-span-2" description="Last 6 months" loading={loading} title="Monthly Revenue">
      <ResponsiveContainer height={256} width="100%">
        <BarChart data={labelMonths(data)} margin={{ bottom: 0, left: 0, right: 0, top: 8 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="monthLabel" {...axis} />
          <YAxis tickFormatter={(value) => formatCurrency(value, 0)} width={56} {...axis} />
          <Tooltip
            {...tooltip}
            cursor={{ fill: "var(--muted)" }}
            formatter={(value) => [formatCurrency(Number(value)), "Revenue"]}
          />
          <Bar
            dataKey="revenue"
            fill="var(--primary)"
            isAnimationActive={false}
            maxBarSize={48}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

function OrdersChart({ data, loading }: { data: MonthlyRevenueData[]; loading: boolean }) {
  return (
    <ChartCard description="Last 6 months" loading={loading} title="Monthly Orders">
      <ResponsiveContainer height={256} width="100%">
        <BarChart data={labelMonths(data)} margin={{ bottom: 0, left: 0, right: 8, top: 8 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="monthLabel" {...axis} />
          <YAxis allowDecimals={false} width={32} {...axis} />
          <Tooltip {...tooltip} cursor={{ fill: "var(--muted)" }} formatter={(value) => [Number(value), "Orders"]} />
          <Bar
            dataKey="orderCount"
            fill="var(--primary)"
            isAnimationActive={false}
            maxBarSize={48}
            name="Orders"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

function StatusDistribution({ data, loading }: { data: OrderStatusData[]; loading: boolean }) {
  const statuses = data.filter((d) => d.count > 0);
  const total = statuses.reduce((sum, d) => sum + d.count, 0);

  return (
    <ChartCard description="Every order, by its current status" loading={loading} title="Order Statuses">
      {statuses.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">No orders yet.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {statuses.map(({ count, status }) => (
            <li className="flex flex-col gap-1.5" key={status}>
              <div className="flex justify-between gap-4">
                <span>{status}</span>
                <span className="font-medium tabular-nums">{count}</span>
              </div>
              <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${(count / total) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

export const Route = createFileRoute("/admin/")({
  component: AdminDashboardPage,
  head: () => pageHead("Admin"),
});

function AdminDashboardPage() {
  const { api } = useServer();
  const [inventoryStats, setInventoryStats] = useState<DashboardStats | null>(null);
  const [orderStats, setOrderStats] = useState<AdminOrderStatsResponse | null>(null);
  const [loadingInventory, setLoadingInventory] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [aiAnalysis, setAiAnalysis] = useState<AiSalesAnalysisResponse | null>(null);
  const [loadingAiAnalysis, setLoadingAiAnalysis] = useState(false);
  const [aiDialogOpen, setAiDialogOpen] = useState(false);

  const loadStats = useCallback(async () => {
    setLoadingInventory(true);
    setLoadingOrders(true);

    try {
      const [products, stockInfo] = await Promise.all([api.product.getProducts(), api.inventory.getTotalStock()]);

      setInventoryStats({
        totalProducts: products.length,
        activeProducts: products.filter((p) => p.isActive).length,
        totalVariants: stockInfo.totalVariants,
        totalStock: stockInfo.totalStock,
        lowStockCount: stockInfo.lowStockCount,
        outOfStockCount: stockInfo.outOfStockCount,
      });
    } catch (error) {
      toast.error("Failed to load inventory statistics");
      console.error(error);
    } finally {
      setLoadingInventory(false);
    }

    try {
      const stats = await api.order.getAdminOrderStats();
      setOrderStats(stats);
    } catch (error) {
      toast.error("Failed to load order statistics");
      console.error(error);
    } finally {
      setLoadingOrders(false);
    }
  }, [api]);

  const handleGetAiAnalysis = useCallback(async () => {
    setLoadingAiAnalysis(true);
    setAiDialogOpen(true);
    try {
      const analysis = await api.analysis.getAiSalesAnalysis();
      setAiAnalysis(analysis);
    } catch (error) {
      toast.error("Failed to generate AI analysis");
      console.error(error);
      setAiDialogOpen(false);
    } finally {
      setLoadingAiAnalysis(false);
    }
  }, [api]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const inventory = [
    {
      label: "Total Products",
      value: (inventoryStats?.totalProducts ?? 0).toLocaleString(),
      note: `${inventoryStats?.activeProducts ?? 0} active`,
      icon: Package,
      href: "/admin/products",
    },
    {
      label: "Total Variants",
      value: (inventoryStats?.totalVariants ?? 0).toLocaleString(),
      note: "Sizes and colors",
      icon: Layers,
      href: "/admin/variants",
    },
    {
      label: "Total Stock",
      value: (inventoryStats?.totalStock ?? 0).toLocaleString(),
      note: "Items in inventory",
      icon: Box,
      href: "/admin/inventory",
    },
    {
      label: "Low Stock",
      value: (inventoryStats?.lowStockCount ?? 0).toLocaleString(),
      note: "At or below reorder level",
      icon: AlertTriangle,
      href: "/admin/inventory?filter=low-stock",
    },
    {
      label: "Out of Stock",
      value: (inventoryStats?.outOfStockCount ?? 0).toLocaleString(),
      note: "None left",
      icon: PackageX,
      href: "/admin/inventory?filter=out-of-stock",
    },
  ];

  const orders = [
    {
      label: "Total Orders",
      value: (orderStats?.totalOrders ?? 0).toLocaleString(),
      note: "All time",
      icon: ShoppingCart,
      href: "/admin/orders",
    },
    {
      label: "Total Revenue",
      value: formatCurrency(orderStats?.totalRevenue ?? 0),
      note: "All time sales",
      icon: DollarSign,
      href: "/admin/orders",
    },
    {
      label: "Pending",
      value: (orderStats?.pendingOrders ?? 0).toLocaleString(),
      note: "Awaiting payment",
      icon: AlertTriangle,
      href: "/admin/orders?status=pending-payment",
    },
    {
      label: "Processing",
      value: (orderStats?.processingOrders ?? 0).toLocaleString(),
      note: "Paid or being prepared",
      icon: Package,
      href: "/admin/orders?status=to-ship",
    },
    {
      label: "Shipped",
      value: (orderStats?.shippedOrders ?? 0).toLocaleString(),
      note: "In transit",
      icon: Truck,
      href: "/admin/orders?status=shipped",
    },
    {
      label: "Completed",
      value: (orderStats?.completedOrders ?? 0).toLocaleString(),
      note: "Delivered",
      icon: CheckCircle2,
      href: "/admin/orders?status=delivered",
    },
    {
      label: "Cancelled",
      value: (orderStats?.cancelledOrders ?? 0).toLocaleString(),
      note: "Before shipping",
      icon: XCircle,
      href: "/admin/orders?status=cancelled",
    },
  ];

  return (
    <Page>
      <PageHeader
        actions={
          <Dialog onOpenChange={setAiDialogOpen} open={aiDialogOpen}>
            <DialogTrigger asChild>
              <Button disabled={loadingAiAnalysis} onClick={handleGetAiAnalysis} variant="outline">
                {loadingAiAnalysis ? <Spinner data-icon="inline-start" /> : <Sparkles data-icon="inline-start" />}
                Get AI Analysis
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] sm:max-w-3xl">
              <DialogHeader>
                <DialogTitle>AI Sales Analysis</DialogTitle>
                <DialogDescription>
                  {aiAnalysis
                    ? `Generated at ${new Date(aiAnalysis.generatedAt).toLocaleString()}`
                    : "Reading sales, orders, and inventory. This can take a minute."}
                </DialogDescription>
              </DialogHeader>
              <ScrollArea className="max-h-[60vh] pr-4">
                {loadingAiAnalysis ? (
                  <div aria-busy className="flex flex-col gap-4">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-4 w-4/5" />
                    <Skeleton className="h-4 w-full" />
                  </div>
                ) : aiAnalysis ? (
                  <div className="leading-relaxed [&>h1]:mb-4 [&>h1]:text-2xl [&>h1]:font-bold [&>h2]:mt-6 [&>h2]:mb-3 [&>h2]:text-lg [&>h2]:font-semibold [&>p]:mb-4 [&>p]:leading-relaxed [&>ul]:mb-4 [&>ul]:list-disc [&>ul]:pl-6 [&>ul>li]:mb-1">
                    <ReactMarkdown>{aiAnalysis.analysis}</ReactMarkdown>
                  </div>
                ) : null}
              </ScrollArea>
            </DialogContent>
          </Dialog>
        }
        description="How the store is doing."
        title="Admin Dashboard"
      />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Orders</h2>
        <StatGroup loading={loadingOrders} stats={orders.slice(0, 4)} />
        <StatGroup loading={loadingOrders} stats={orders.slice(4)} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Inventory</h2>
        <StatGroup loading={loadingInventory} stats={inventory} />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <RevenueChart data={orderStats?.monthlyRevenue ?? []} loading={loadingOrders} />
        <OrdersChart data={orderStats?.monthlyRevenue ?? []} loading={loadingOrders} />
        <div className="lg:col-span-3">
          <StatusDistribution data={orderStats?.statusDistribution ?? []} loading={loadingOrders} />
        </div>
      </div>
    </Page>
  );
}
