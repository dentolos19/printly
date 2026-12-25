import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";

import ConceptNotice from "#/components/concept-notice";
import { Toaster } from "#/components/ui/sonner";
import AuthProvider from "#/lib/providers/auth";
import CartProvider from "#/lib/providers/cart";
import ServerProvider from "#/lib/providers/server";
import { siteLinks, siteMeta } from "#/lib/seo";

import appCss from "../styles.css?url";

export const Route = createRootRoute({
  // The server only answers with the head of a page: components need the visitor's browser storage to render.
  ssr: "data-only",
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      ...siteMeta,
    ],
    links: [
      ...siteLinks,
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
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      disableTransitionOnChange
      enableSystem
      storageKey="printly.theme"
    >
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
