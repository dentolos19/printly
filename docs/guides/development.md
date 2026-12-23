# Local Development

This guide covers what goes beyond the [README Setup](../../README.md#setup): the local stage, the database, and checks. Product behavior is in [`PRODUCT.md`](../../PRODUCT.md).

## Local Stage

- `just start` starts PostgreSQL and the S3 mock from [`compose.yml`](../../compose.yml), then runs `alchemy dev` from [`alchemy.run.ts`](../../alchemy.run.ts). It runs the .NET server with `dotnet run` on port 3001 and the app with Vite on port 3000, and stops Compose when it exits.
- Everything runs on this machine. The local stage creates no Railway, Cloudflare, or other remote resource, and its state stays in `.alchemy/`. The database and storage URLs are fixed to the Compose services in `alchemy.run.ts`, so no secret can point development at a remote resource.
- The local stage is named after the user, such as `dev_dennise`. It reads Infisical's `dev` environment for the third-party keys, or `.env` when one exists. Without a key, only the feature that uses it fails. Without `SECRET_KEY`, sessions are signed with a fixed key in development, and the server refuses to start in production.
- Calls have no local emulation. They use production's RealtimeKit app, which the stack looks up when `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` are in the shell, and need `CLOUDFLARE_APP_TOKEN` from Infisical or `.env`. Without them, everything else runs and a call reports that calls are not available.
- Vite proxies `/api`, WebSockets included, and `/assets/{id}/view` to the server, as the edge does in deployed stages.
- The server needs the .NET 10 runtime. With only a newer one installed, run `DOTNET_ROLL_FORWARD=Major just start`.

## Database

- Define entities in [`apps/server/src/PrintlyServer/Data/Entities`](../../apps/server/src/PrintlyServer/Data/Entities) and register them in [`DatabaseContext.cs`](../../apps/server/src/PrintlyServer/Data/DatabaseContext.cs).
- Add a migration from `apps/server/src/PrintlyServer` with `dotnet ef migrations add <Change>`. Design-time commands use the Compose database unless `DATABASE_URL` is set.
- The server applies pending migrations when it starts and, in development, seeds products and orders into an empty database. Run `docker compose down --volumes` to start again with an empty database and bucket.

## Checks

- `just check` runs lint fixes, formatting, and type checks with Bun, formats and builds the server, and validates the Caddyfile with Docker. It can rewrite files.
- `just test` starts Compose, then runs the app's suites in `apps/app/tests` and the server's in [`apps/server/tests`](../../apps/server/tests). The server tests create and drop their own database, and call no outside service.
- `just secure` runs the [security checks](security-checks.md).
- The [Quality Gate](../../.github/workflows/test.yml) runs `just check` and `just test` on pull requests and before every deployment.
