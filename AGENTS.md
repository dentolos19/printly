# Agent Instructions

Printly is a custom merchandise printing platform. Customers design artwork, place it on 3D product models, and order prints, with a community, messaging, and support around the store. A TanStack Start app and an ASP.NET Core server run on Railway behind a Caddy proxy.

## Commands

- `just check`: Lints, formats, type checks, builds the server, and validates the Caddyfile. It can rewrite files and needs Docker.
- `just test`: Starts PostgreSQL and the S3 mock with Docker Compose, then runs every test. Stop them with `just decompose`.
- `bun test tests/<topic>.test.ts`: Runs one app test file, from `apps/app`.
- `dotnet test --project tests/PrintlyServer.Tests --filter-class "*<Topic>Tests"`: Runs one server test class, from `apps/server` with Compose running.
- `just secure`: Runs the [security checks](docs/guides/security-checks.md). It needs Docker and uv.

## Rules

- Pushing to `main` deploys production.
- Declare a new server secret in `serverSecrets` in [`alchemy.run.ts`](alchemy.run.ts), and add it to [`.env.template`](.env.template) and to both Infisical environments. Never read database or storage settings from secrets in development. See [0005](docs/decisions/0005-alchemy-on-railway.md).
- Never pass the deployment's `CLOUDFLARE_API_TOKEN` to the server. It calls RealtimeKit with its own `CLOUDFLARE_APP_TOKEN`. See [0007](docs/decisions/0007-realtimekit-calls.md).
- Route a new public path in both [`apps/edge/Caddyfile`](apps/edge/Caddyfile) and the Vite `server.proxy` in [`apps/app/vite.config.ts`](apps/app/vite.config.ts), so development and deployed stages match. Set security headers only in the Caddyfile.
- Load a record by its ID and its owner in every server endpoint, take prices and roles from the database and never from the request, and give each new endpoint that costs money a policy from [`RateLimits.cs`](apps/server/src/PrintlyServer/Extensions/RateLimits.cs).
- Keep API and asset URLs relative (`/api`, `/assets/{id}/view`), since the edge serves the app and the server on one origin.

## Documentation

- [Product Specifications](PRODUCT.md)
- [Design System](DESIGN.md)
- [Documentation Guidelines](docs/README.md)
- [Local Development](docs/guides/development.md)
- [Deployment](docs/guides/deployment.md)
- [Security Checks](docs/guides/security-checks.md)
