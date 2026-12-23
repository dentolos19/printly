import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import {
  BoxIcon,
  FlagIcon,
  HomeIcon,
  LayersIcon,
  LayoutDashboardIcon,
  MessageCircleIcon,
  PackageIcon,
  RefreshCcwIcon,
  ShoppingCartIcon,
  UserIcon,
} from "lucide-react";

import AccessDenied from "#/components/access-denied";
import { AppShell, type NavigationItem } from "#/components/app-shell";
import Loading from "#/components/loading";
import { useAuth } from "#/lib/providers/auth";

const items: NavigationItem[] = [
  { href: "/admin", label: "Dashboard", icon: HomeIcon },
  { href: "/admin/products", label: "Products", icon: PackageIcon },
  { href: "/admin/variants", label: "Variants", icon: LayersIcon },
  { href: "/admin/inventory", label: "Inventory", icon: BoxIcon },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCartIcon },
  { href: "/admin/refunds", label: "Refunds", icon: RefreshCcwIcon },
  { href: "/admin/reports", label: "Reports", icon: FlagIcon },
  { href: "/admin/chat", label: "Chat", icon: MessageCircleIcon },
  { href: "/admin/community", label: "Community", icon: UserIcon },
];

export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: () => {
    if (typeof window !== "undefined") {
      const accessToken = localStorage.getItem("accessToken");
      if (!accessToken) {
        throw redirect({ to: "/auth" });
      }
    }
  },
  component: AdminLayout,
});

function AdminLayout() {
  const { claims, isInitialized } = useAuth();

  if (!isInitialized) return <Loading />;
  if (claims?.role?.toLowerCase() !== "admin") return <AccessDenied className="h-dvh" />;

  return (
    <AppShell
      items={items}
      label="Administration"
      switchTo={{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboardIcon }}
    >
      <Outlet />
    </AppShell>
  );
}
