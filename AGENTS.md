# Agent Instructions

Printly is a custom merchandise printing platform. Customers design artwork, place it on 3D product models, and order prints, while community, messaging, and support features surround the store.

## Commands

Run every command from the repository root. Local commands start PostgreSQL and an S3 mock with Docker Compose.

- `just setup`: Install dependencies, start Compose, and apply migrations.
- `just install`: Install dependencies for the app with Bun and restore the server with `dotnet restore`.
- `just start`: Start Compose, run the app and the server together, then stop Compose when they exit.
- `just compose`: Start PostgreSQL and the S3 mock with Docker Compose, unless `CI=true`.
- `just decompose`: Stop the Compose services, unless `CI=true`.
- `just build`: Build the app and a Release build of the server.
- `just check`: Lint, format, and type check the app with Bun, and format and build the server with `dotnet format` and `dotnet build`.
- `just test`: Run the app tests with Bun.
- `just migrate`: Start Compose, restore .NET tools, and apply Entity Framework Core migrations.
- `just deploy`: Build, migrate, and deploy the Worker with secrets from `apps/app/.env`. Use `just environment=production deploy` to select `apps/app/.env.production`.

## Stack

TanStack Start on Cloudflare Workers with a Durable Object that fronts a server container in [`apps/app`](apps/app); ASP.NET Core with Entity Framework Core, PostgreSQL, S3-compatible storage, SignalR, LiveKit, OpenRouter, and Resend in [`apps/server`](apps/server).

## Rules

- Define entities in [`apps/server/src/PrintlyServer/Data/Entities`](apps/server/src/PrintlyServer/Data/Entities), register them in [`apps/server/src/PrintlyServer/Data/DatabaseContext.cs`](apps/server/src/PrintlyServer/Data/DatabaseContext.cs), and add migrations to `apps/server/src/PrintlyServer/Migrations/` with `dotnet ef migrations add`.
- Declare Worker bindings and secrets in [`apps/app/cloudflare.config.ts`](apps/app/cloudflare.config.ts), list each secret in the matching `.env.template`, and add it to the `Download Secrets` step in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

## Documentation

- [Product Specifications](PRODUCT.md)
- [Design System](DESIGN.md)
- [Documentation Guidelines](docs/README.md)
- [Cloudflare Development](docs/guides/cloudflare.md)
