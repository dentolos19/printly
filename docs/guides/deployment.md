# Deployment

A push to `main` deploys production once the [Quality Gate](../../.github/workflows/test.yml) passes. [Alchemy](https://alchemy.run) then builds the services and updates every [Railway](https://railway.com) resource declared in [`alchemy.run.ts`](../../alchemy.run.ts). Preview a deployment with `just plan`. A second push waits for the running deployment, and Infisical trusts only `main`.

Only the edge is public. It passes the visitor's address from Railway's `X-Real-IP` to the server, whose rate limits depend on it.

## Stages

`just environment=staging deploy` creates a separate Railway project on an `*.up.railway.app` address, and `just environment=staging destroy` deletes it with its data.

Production's project, database, bucket, and app are protected: a plan that would replace or delete them fails before anything changes.

With a workspace token, `just destroy` reports `[Project] fail — RailwayForbidden: Not Authorized` after Railway has deleted the project. Once the project is gone from the Railway dashboard, drop its record with `bun x alchemy state rm Printly/<stage>/Project`.

## Credentials

- Set `ALCHEMY_PASSWORD`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, and `RAILWAY_API_TOKEN` in the shell. The Cloudflare token needs Workers Scripts, Realtime edit, and DNS edit on `dennise.me`. The Railway token is a workspace token.
- `ALCHEMY_PASSWORD` encrypts the secrets in the deployment state. Losing it loses them. The state is in the `denizen-state` Worker, which every project shares.
- The server's keys are in the `printly` Infisical project: `prod` for production, which never reads `.env`, and `dev` for every other stage. Connect once with `bunx alchemy profile edit --add Infisical`, or export an `INFISICAL_TOKEN`.
- `CLOUDFLARE_APP_TOKEN` is the server's own token and holds only the account's Realtime edit permission. Never use the deployment token here. A deployed stage fails to plan without it.

## Calls

Production owns the `printly` RealtimeKit app and its presets. Every other stage shares it, so production must be deployed first. Cloudflare has no API to delete an app, so `just destroy` only forgets it; delete it in the dashboard. See [0007](../decisions/0007-realtimekit-calls.md).

## Drift Check

The [Alchemy Drift workflow](../../.github/workflows/drift.yml) fails, and GitHub emails the owner, when a resource was changed outside Alchemy (exit code 2) or could not be checked (3). Read the printed plan, then undo the change by hand or run `just deploy --detect-drift`, since a plain `just deploy` does not notice it. Passing `--yes` or `--repair` to `just drift` changes production.

Railway verifies a custom domain after Alchemy has saved it. If the check reports `[Domain] update` after a new domain or a certificate renewal, with nothing changed in Railway, refresh the saved status once with `bun x alchemy drift --stage production --repair --yes`.

## Data

Migrations run when the new server starts, before it takes traffic, so each one must work with the version already running.

Before a risky migration, take a dump: set `public: true` on the database in `alchemy.run.ts`, deploy, run `pg_dump` against its `publicConnectionUri`, then set it back to `false` and deploy. See [0006](../decisions/0006-railway-data.md).
