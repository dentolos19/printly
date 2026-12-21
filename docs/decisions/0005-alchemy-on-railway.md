# 0005. Deploy With Alchemy on Railway

- Status: Accepted
- Date: 2026-12-21

## Context

Printly deployed with the beta `cf` CLI: a Worker ran TanStack Start, and a Durable Object fronted a Cloudflare Container that ran the .NET server, which slept after 10 minutes and cold-started on the next request. Data lived on Neon, and CI rebuilt a dotenv file from the GitHub `Production` environment. The user's other apps deploy with Alchemy and read their secrets from Infisical, and the user asked on December 21, 2026 to move Printly to Alchemy on Railway, which suits a long-running .NET server, and to keep local development fully local.

## Decision

[`alchemy.run.ts`](../../alchemy.run.ts) declares one Railway project per stage with Alchemy 2.0.0-beta.88:

- **App**: `Website.TanStackStart` builds the app into a Node server, listening on IPv6 for the private network. The custom `src/server.ts` and its Cloudflare dependencies are gone.
- **Server**: A `Service` built by Railway from [`apps/server/Dockerfile`](../../apps/server/Dockerfile), with no public domain. It applies migrations when it starts, as before, and reads forwarded headers so redirects such as Google sign-in keep the public `https` URL.
- **Edge**: A Caddy `Service` from [`apps/edge`](../../apps/edge) owns the public domain. It sends `/api/*`, WebSockets included, to the server, rewrites `/assets/{id}/view` to the server's `/api/asset/{id}/file`, and sends everything else to the app, all over the private network.
- **Data**: Railway Postgres and a Railway Bucket. See [0006](0006-railway-data.md).
- **Region**: Singapore, next to the old Neon region, and the workspace's default region. The edge, server, and bucket set it; the app and Postgres take the default, since `Website.TanStackStart` cannot set a region and Alchemy reads back an empty region for Postgres, which would replace the database on every deploy.
- **Domain**: In production, a `CustomDomain` on the edge for `printly.dennise.me`, whose records Alchemy publishes in Cloudflare as DNS-only.

The edge keeps one origin, so the relative `/api` and `/assets` URLs, the Google callback, and SignalR need no changes. The generated Node server of `Website.TanStackStart` cannot proxy WebSocket upgrades, and Railway cannot route by path, so a proxy in front was needed.

Secrets come from the `printly` Infisical project, `prod` for production and `dev` for other stages, or a local `.env` outside production. The old `/app` and `/server` folders are flattened into the root path, which holds only the third-party keys; Alchemy derives the database, storage, site URL, and OpenRouter attribution, and the sender address is a constant. Deployed state lives in the `printly-state` Cloudflare Worker, encrypted with `ALCHEMY_PASSWORD`. CI signs in to Infisical through the shared `github-actions` identity and authenticates to Railway with the `RAILWAY_API_TOKEN` repository secret, a workspace token.

`alchemy dev` declares no Railway or Cloudflare resource. The server runs with `dotnet run` and the app with Vite on this machine, against the PostgreSQL and S3 mock from [`compose.yml`](../../compose.yml), whose URLs are fixed in the stack rather than read from secrets. Vite proxies the same routes as the edge.

### Alternatives Considered

- **Stay on Cloudflare Containers.** The container cold-starts, and the Worker must proxy every request to it.
- **Route WebSockets from the app's Node server.** The generated server has no upgrade handling, and a custom server would replace Alchemy's build.
- **Give the server its own public domain.** The app would need a second origin, CORS with credentials, and absolute API and asset URLs.
- **Keep the GitHub environment.** Printly would be the only app whose secrets are split between GitHub and dotenv files.

## Consequences

- The app's three services and two data stores cost a Railway Hobby plan instead of Workers usage.
- A new stage is one command away, and `just environment=<name> destroy` removes it.
- A weekly [drift check](../../.github/workflows/drift.yml) reports changes made outside Alchemy, such as dashboard edits, and never repairs them. See [Deployment](../guides/deployment.md#drift-check).
- Losing `ALCHEMY_PASSWORD` loses access to the secrets stored in state.
- There is no rollback to Cloudflare: the old Worker, its container, and Neon were deleted after the cutover on December 21, 2026.
