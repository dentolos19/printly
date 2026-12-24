import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router";
import {
  BookIcon,
  LayoutDashboardIcon,
  MessageCircleIcon,
  PackageIcon,
  SearchIcon,
  ShieldIcon,
  UsersIcon,
} from "lucide-react";

import AccessDenied from "#/components/access-denied";
import { AppShell, type NavigationItem } from "#/components/app-shell";
import Loading from "#/components/loading";
import { useAuth } from "#/lib/providers/auth";
import { ChatbotWidget } from "#/routes/(platform)/-components/chatbot-widget";

const items: NavigationItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/library", label: "Library", icon: BookIcon },
  { href: "/orders", label: "Orders", icon: PackageIcon },
  { href: "/community", label: "Community", icon: UsersIcon },
  { href: "/community/search", label: "Find Users", icon: SearchIcon },
  { href: "/chat", label: "Chat", icon: MessageCircleIcon },
];

export const Route = createFileRoute("/(platform)")({
  ssr: false,
  beforeLoad: () => {
    if (typeof window !== "undefined") {
      const accessToken = localStorage.getItem("accessToken");
      if (!accessToken) {
        throw redirect({ to: "/auth" });
      }
    }
  },
  component: PlatformLayout,
});

function PlatformLayout() {
  const { claims, isInitialized } = useAuth();
  const { pathname } = useLocation();

  if (!isInitialized) return <Loading />;
  if (!claims) return <AccessDenied className="h-dvh" />;

  return (
    <>
      <AppShell
        items={items}
        label="Customer"
        switchTo={
          claims.role.toLowerCase() === "admin"
            ? { href: "/admin", label: "Administration", icon: ShieldIcon }
            : undefined
        }
      >
        <Outlet />
      </AppShell>
      {/* The button would cover the message box of the support chat. */}
      {pathname !== "/chat" && <ChatbotWidget />}
    </>
  );
}
