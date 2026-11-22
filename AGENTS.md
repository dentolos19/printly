# Agent Instructions

Printly is a custom merchandise printing platform. Customers design artwork, place it on 3D product models, and order prints, while a community, messaging, and support features surround the store.

## Commands

Run every command from the repository root. Local commands start PostgreSQL and an S3 mock with Docker Compose.

- `just setup`: Install dependencies, start Compose, and apply migrations. Use `just setup prerun` to leave Compose running.
- `just install`: Install dependencies for the app with Bun and restore the server with `dotnet restore`.
- `just start`: Start Compose, then run the app and the server together.
- `just build`: Build the app and a Release build of the server.
- `just check`: Lint, format, and type check the app with Bun, and format the server with `dotnet format`.
- `just test`: Run the app tests with Bun.
- `just migrate`: Restore .NET tools and apply Entity Framework Core migrations.
- `just deploy`: Build, migrate, and deploy the Worker with secrets from `src/app/.env`. Use `just environment=production deploy` to select `src/app/.env.production`.

## Stack

TanStack Start on Cloudflare Workers with a Durable Object that fronts a server container in [`src/app`](src/app); ASP.NET Core with Entity Framework Core, PostgreSQL, S3-compatible storage, SignalR, LiveKit, ElevenLabs, OpenRouter, and Resend in [`src/server`](src/server).

## Rules

- Define entities in [`src/server/Data/Entities`](src/server/Data/Entities), register them in [`src/server/Data/DatabaseContext.cs`](src/server/Data/DatabaseContext.cs), and add migrations to `src/server/Migrations/` with `dotnet ef migrations add`.
- Declare Worker bindings and secrets in [`src/app/cloudflare.config.ts`](src/app/cloudflare.config.ts), and list each secret in the matching `.env.template`.

## Documentation

- [Product Specifications](PRODUCT.md).
- [Design System](DESIGN.md).
- [Documentation Guidelines](docs/README.md).
- [Cloudflare Development](docs/guides/cloudflare.md).
