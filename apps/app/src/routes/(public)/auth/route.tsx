import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";

import { readSession } from "#/lib/session";

export const Route = createFileRoute("/(public)/auth")({
  ssr: false,
  beforeLoad: ({ location }) => {
    // The callback confirms the sign-in before it opens the dashboard itself
    if (typeof window !== "undefined" && location.pathname !== "/auth/callback" && readSession()) {
      throw redirect({ to: "/dashboard" });
    }
  },
  component: AuthLayout,
});

function AuthLayout() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-8 [view-transition-name:content]">
      <Link
        className="flex items-center gap-2 rounded-md px-2 py-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        to="/"
      >
        <img alt="" className="size-8" height={32} src="/icon.png" width={32} />
        <span className="text-2xl font-extrabold tracking-tight">Printly</span>
      </Link>
      <Outlet />
    </main>
  );
}
