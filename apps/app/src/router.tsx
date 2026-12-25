import { createRouter } from "@tanstack/react-router";

import ErrorPage from "#/components/error";
import Loading from "#/components/loading";
import NotFound from "#/components/not-found";
import { renameStorage } from "#/lib/rename-storage";

import { routeTree } from "./routeTree.gen";

if (typeof window !== "undefined") renameStorage();

export function getRouter() {
  const router = createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    // Only moving to another page animates, not a changed filter or a link within the page.
    defaultViewTransition: {
      types: ({ fromLocation, pathChanged }) => (fromLocation && pathChanged ? [] : false),
    },
    defaultPendingComponent: Loading,
    defaultPendingMs: 150,
    defaultPendingMinMs: 300,
    defaultErrorComponent: ErrorPage,
    defaultNotFoundComponent: NotFound,
  });

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
