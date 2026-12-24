# Deployment

[Alchemy](https://alchemy.run) deploys Printly to [Railway](https://railway.com) from [`alchemy.run.ts`](../../alchemy.run.ts). Each stage is one Railway project with three services and two data stores. See [0005](../decisions/0005-alchemy-on-railway.md).

| Command                           | Action                                                               |
| --------------------------------- | -------------------------------------------------------------------- |
| `just plan`                       | Preview the changes `just deploy` would make, with the same options. |
| `just drift`                      | Report changes made outside Alchemy to the stage's resources.        |
| `just deploy`                     | Deploy the `production` stage with Infisical's `prod` secrets.       |
| `just environment=staging deploy` | Deploy a separate `staging` stage with Infisical's `dev` secrets.    |
| `just environment=<name> destroy` | Delete every resource of a stage. Without `environment`, it refuses. |

## Stages

`environment` selects the stage. An empty environment or `production` deploys the `production` stage; any other name deploys its own project.

| Resource | Production           | Other Stages, Such as `staging` |
| -------- | -------------------- | ------------------------------- |
| Project  | `printly`            | `printly-staging`               |
| Domain   | `printly.dennise.me` | The edge's `*.up.railway.app`   |

Every project holds the same services, reachable on the private network at `{name}.railway.internal`:

| Service    | Runs                                                                 |
| ---------- | -------------------------------------------------------------------- |
| `edge`     | Caddy from [`apps/edge`](../../apps/edge), the only public service.  |
| `app`      | The TanStack Start Node server, built by `Website.TanStackStart`.    |
| `server`   | The .NET server from [`apps/server/Dockerfile`](../../apps/server/Dockerfile). |
| `database` | Railway Postgres 17.                                                 |
| `storage`  | A Railway Bucket, named `storage-<hash>`.                            |

The edge sends `/api/*`, WebSockets included, to `server`, rewrites `/assets/{id}/view` to `/api/asset/{id}/file`, and sends the rest to `app`. It is also the only place that sets security headers, for every response, and it passes the visitor's address from Railway's `X-Real-IP` to the server, whose rate limits depend on it. To add a route, change [`apps/edge/Caddyfile`](../../apps/edge/Caddyfile) and the matching `server.proxy` in [`apps/app/vite.config.ts`](../../apps/app/vite.config.ts), so local development keeps the same paths.

In production, Alchemy attaches `printly.dennise.me` to the edge and publishes Railway's `CNAME` and `TXT` records in the `dennise.me` Cloudflare zone as DNS-only, so Railway issues the certificate.

Deployed stages keep their state in Cloudflare, in the `denizen-state` Worker at `state.dennise.me` that every project shares, so CI and every machine with the credentials share it. Secrets in state are encrypted with `ALCHEMY_PASSWORD`; keep it in a password manager. Supply `ALCHEMY_PASSWORD`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, and `RAILWAY_API_TOKEN` through the process environment. The Cloudflare token needs Workers Scripts for the state store, Realtime edit for the calls app, and DNS edit on `dennise.me`; the Railway token is a workspace token.

## Secrets

The server's third-party keys live in the `printly` project in [Infisical](https://infisical.com): `production` reads `prod`, and every other stage reads `dev` unless a local `.env` exists. `production` never reads `.env`. The keys are listed in [`.env.template`](../../.env.template). Add a new key to `serverSecrets` in `alchemy.run.ts`, to `.env.template`, and to both Infisical environments.

`CLOUDFLARE_APP_TOKEN` is the server's own Cloudflare API token, which creates meetings and participant tokens for calls. It holds only the account's Realtime edit permission. Never use the deployment token here. A deployed stage fails to plan without it.

Alchemy sets the rest: `CLOUDFLARE_ACCOUNT_ID` and `REALTIMEKIT_APP_ID`, from the `printly` RealtimeKit app, `DATABASE_URL`, the `AWS_*` storage keys, `APP_URL` and `OPENROUTER_REFERER`, the stage's public URL, and `OPENROUTER_TITLE`, which is `Printly` in production, `Printly (Preview)` in other stages, and `Printly (Development)` locally. The sender address, `apps@dennise.me`, is a constant in the server. Locally, connect Alchemy to Infisical once with `bunx alchemy profile edit --add Infisical`, or export an `INFISICAL_TOKEN`.

## Calls

The `production` stage owns the `printly` RealtimeKit app and its `video_call` and `voice_call` presets. Every other stage looks the app up by name and shares it, so `production` must be deployed first. Cloudflare has no API to delete an app: `just destroy` only forgets it, and it is deleted in the dashboard. See [0007](../decisions/0007-realtimekit-calls.md).

## Automatic Deployment

A push to `main` runs the [Alchemy Deployment workflow](../../.github/workflows/deploy.yml) after the [Quality Gate](../../.github/workflows/test.yml) passes. It uses the GitHub `Production` environment, sets the credentials from repository secrets, logs into Infisical with its OIDC token through the identity in `INFISICAL_IDENTITY_ID`, and runs `just deploy --yes`. Deployments queue instead of cancelling a running one. The Infisical identity trusts only `main`.

## Drift Check

The [Alchemy Drift workflow](../../.github/workflows/drift.yml) runs `just drift` for `production` every Saturday at 00:00 UTC and on demand. It never repairs: the job fails with exit code 2 when someone changed a resource outside Alchemy, and with 3 when an interrupted deploy left one unchecked, so GitHub emails the owner. Review the printed plan, then fix the dashboard edit or run `just deploy`. Do not pass `--yes` or `--repair` to `just drift`, since both repair what they find.

Railway reports a custom domain's verification and certificate status as attributes, and Alchemy saves them when it creates the domain, before Railway has verified it. If the check reports `[Domain] update` after a new domain or a certificate renewal, with nothing changed in Railway, refresh the saved status once with `bun x alchemy drift --stage production --repair --yes`.

## Data

- The server applies Entity Framework Core migrations when it starts, and Railway's health check on `/api/health` waits for them before the new deployment takes traffic. Keep each migration compatible with the running version.
- Before a risky migration, take a dump: set `public: true` on the database in `alchemy.run.ts`, deploy, run `pg_dump` against its `publicConnectionUri`, then set it back to `false` and deploy. See [0006](../decisions/0006-railway-data.md).
- Destroying a stage deletes its database and bucket. The production project, database, bucket, and app are protected in `alchemy.run.ts`: a change that would replace one, or `just environment=production destroy`, fails at plan time.
- With a workspace token, `just destroy` reports `[Project] fail — RailwayForbidden: Not Authorized` after Railway has deleted the project, because Railway answers a deleted project's lookup with that error. Once the project is gone from the Railway dashboard, drop its record with `bun x alchemy state rm Printly/<stage>/Project`.
