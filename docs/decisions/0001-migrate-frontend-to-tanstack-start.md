# 0001. Migrate the Frontend to TanStack Start

- Status: Accepted
- Date: 2026-04-25

## Context

The frontend in `src/app` was a Next.js App Router application deployed to Cloudflare through the OpenNext Cloudflare adapter (`@opennextjs/cloudflare`), configured by `next.config.ts` and `open-next.config.ts`.

## Decision

Replace Next.js and OpenNext with TanStack Start on Vite, chosen for its first-class support for Cloudflare Workers. Pages moved from `app/**/page.tsx` files to TanStack Router file routes in [`src/app/src/routes`](../../src/app/src/routes).

## Consequences

- The app builds and deploys with the `cf` CLI and Cloudflare Vite plugin, as described in [Cloudflare Development](../guides/cloudflare.md).
- Next.js-specific APIs and configuration are no longer available in the frontend.
