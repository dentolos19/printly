# Agent Instructions

Printly is a custom merchandise printing platform. Customers design artwork, place it on 3D product models, and order prints, while community, messaging, and support features surround the store. It runs on Railway at [printly.dennise.me](https://printly.dennise.me), deployed with Alchemy.

## Commands

Run every command from the repository root. Each app in `apps/` has its own `Justfile`, which these recipes call.

- `just setup`: Install dependencies and start PostgreSQL and the S3 mock with Docker Compose.
- `just install`: Install the Bun workspace from the frozen lockfile, generate the route tree, and restore the server and its .NET tools.
- `just start`: Start Compose, run the server and the app on this machine through `alchemy dev` on port 3000, then stop Compose when it exits. It creates no remote resources.
- `just compose`: Start PostgreSQL and the S3 mock with Docker Compose, unless `CI=true`.
- `just decompose`: Stop the Compose services, unless `CI=true`.
- `just build`: Build the app with Vite and a Release build of the server.
- `just check`: Lint, format, and type check with Bun, format and build the server and its tests with `dotnet format` and `dotnet build`, and validate the Caddyfile.
- `just test`: Start Compose, then run the app tests with Bun and the server tests with xUnit. The server tests create and drop their own database.
- `just secure`: Scan for leaked secrets, vulnerable dependencies, unsafe workflows, and risky code. See [Security Checks](docs/guides/security-checks.md).
- `just plan`: Preview what `just deploy` would create or change.
- `just drift`: Check whether production differs from the stack, without repairing it. Exits 2 when it does.
- `just deploy`: Deploy every Railway service and data store with Alchemy, using secrets from Infisical. Set `environment=<name>` to deploy another stage.
- `just destroy`: Delete every resource of a stage. Refuses to run without an explicit `environment`.

## Stack

TanStack Start with React 19 in [`apps/app`](apps/app); ASP.NET Core with Entity Framework Core, PostgreSQL, S3-compatible storage, SignalR, Cloudflare RealtimeKit, OpenRouter, and Resend in [`apps/server`](apps/server); and a Caddy proxy in [`apps/edge`](apps/edge), all deployed to Railway with Alchemy and Infisical, with Bun and Just.

## Rules

- Define entities in [`apps/server/src/PrintlyServer/Data/Entities`](apps/server/src/PrintlyServer/Data/Entities), register them in [`DatabaseContext.cs`](apps/server/src/PrintlyServer/Data/DatabaseContext.cs), and add migrations with `dotnet ef migrations add` from `apps/server/src/PrintlyServer`. The server applies them when it starts.
- Declare the server's secrets in `serverSecrets` in [`alchemy.run.ts`](alchemy.run.ts), list each in [`.env.template`](.env.template), and add it to the `dev` and `prod` environments of the `printly` Infisical project. Never read database or storage settings from secrets in development. See [0005](docs/decisions/0005-alchemy-on-railway.md).
- Never pass the deployment's `CLOUDFLARE_API_TOKEN` to the server. It calls RealtimeKit with its own `CLOUDFLARE_APP_TOKEN`. See [0007](docs/decisions/0007-realtimekit-calls.md).
- Route a new public path in both [`apps/edge/Caddyfile`](apps/edge/Caddyfile) and the Vite `server.proxy` in [`apps/app/vite.config.ts`](apps/app/vite.config.ts), so development and deployed stages match. Set security headers only in the Caddyfile.
- Load a record by its ID and its owner in every server endpoint, take prices and roles from the database and never from the request, and give each new endpoint that costs money a policy from [`RateLimits.cs`](apps/server/src/PrintlyServer/Extensions/RateLimits.cs).
- Keep API and asset URLs relative (`/api`, `/assets/{id}/view`); the edge serves the app and the server on one origin.

## Documentation

- [Product Specifications](PRODUCT.md)
- [Design System](DESIGN.md)
- [Documentation Guidelines](docs/README.md)
- [Local Development](docs/guides/development.md)
- [Deployment](docs/guides/deployment.md)
- [Security Checks](docs/guides/security-checks.md)
