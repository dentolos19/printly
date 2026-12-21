# 0004. Adopt the Monorepo Layout

- Status: Accepted
- Date: 2026-12-21

## Context

The app and the server lived in `src/app` and `src/server`, each with its own ignore file and environment template, and the root `Justfile` changed into each folder. The conventions define a Monorepo Layout for repositories with several runnable apps, and the move to Railway adds a third, the edge proxy.

## Decision

Put each runnable app in `apps/<name>/` with its own `Justfile`, which the root `Justfile` calls (`just apps/server/check`):

- **`apps/app`**: The TanStack Start app, a Bun workspace of the root `package.json`, which holds the single `bun.lock` and the `overrides`.
- **`apps/server`**: The ASP.NET Core server in the .NET Application layout, with the project in `src/PrintlyServer/` and the Dockerfile at the app's root. It stays out of the Bun workspaces, and [`Printly.slnx`](../../Printly.slnx) at the root points to it. The project and namespace keep the `PrintlyServer` name so the C# code does not change.
- **`apps/edge`**: The Caddy proxy in front of both. See [0005](0005-alchemy-on-railway.md).

`.editorconfig`, `.gitignore`, `.vscode/`, `.github/`, `compose.yml`, `.env.template`, and the documentation live only at the root. The move used `git mv`, so history follows each file.

Keeping `src/` and adding the edge beside the other two was considered, but it would leave the repository outside the conventions with three apps.

## Consequences

- Commands still run from the root, and each app's recipes also run on their own.
- `packages/` is reserved for shared code and is no longer ignored.
