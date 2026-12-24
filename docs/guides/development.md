# Local Development

`just start` runs the app, the server, PostgreSQL, and an S3 mock on this machine and creates nothing remote. The database and storage addresses are fixed to the Compose services, so no secret can point development at a remote one.

Third-party keys come from Infisical's `dev` environment, or from `.env` when one exists. Without a key, only the feature that uses it fails.

- Calls have no local emulation. They use production's RealtimeKit app, and need `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in the shell and `CLOUDFLARE_APP_TOKEN` from Infisical or `.env`.
- The server needs the .NET 10 runtime. With only a newer one installed, run `DOTNET_ROLL_FORWARD=Major just start`.

## Database

- After changing an entity, run `dotnet ef migrations add <Change>` from `apps/server/src/PrintlyServer`. It uses the Compose database unless `DATABASE_URL` is set. Never edit a migration that has been deployed.
- The server applies pending migrations when it starts and, in development, seeds products and orders into an empty database. Run `docker compose down --volumes` to start again with an empty database and bucket.
- The server tests create and drop their own database, and call no outside service.
