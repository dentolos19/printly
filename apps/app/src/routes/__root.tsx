import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";

import ConceptNotice from "#/components/concept-notice";
import { Toaster } from "#/components/ui/sonner";
import AuthProvider from "#/lib/providers/auth";
import CartProvider from "#/lib/providers/cart";
import ServerProvider from "#/lib/providers/server";

import appCss from "../styles.css?url";

export const Route = createRootRoute({
  ssr: false,
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "Printly",
      },
      {
        name: "description",
        content: "Design custom apparel, preview it in 3D, and order it from Printly.",
      },
    ],
    links: [
      {
        rel: "icon",
        type: "image/png",
        sizes: "64x64",
        href: "/favicon.png",
      },
      {
        rel: "apple-touch-icon",
        href: "/icon.png",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: ({ children }: { children: ReactNode }) => (
    <html className="scroll-smooth" lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="antialiased">
        {children}
        <ConceptNotice />
        <Scripts />
      </body>
    </html>
  ),
  component: () => (
    <ThemeProvider attribute="class" defaultTheme="system" disableTransitionOnChange enableSystem>
      <AuthProvider>
        <ServerProvider>
          <CartProvider>
            <Outlet />
            <Toaster />
          </CartProvider>
        </ServerProvider>
      </AuthProvider>
    </ThemeProvider>
  ),
});
