# 0002. Use .NET Tooling for Server Checks

- Status: Accepted
- Date: 2026-11-28

## Context

The conventions define install and check commands for Bun and uv projects only. The server in `src/server` is an ASP.NET Core project, so those commands do not apply to it.

## Decision

Keep the server on .NET and use the closest .NET equivalents in the [`Justfile`](../../Justfile): `dotnet restore` for installs, and `dotnet format` followed by `dotnet build --no-restore` for checks. Migrating the server to Python was not considered, since the conventions apply to tooling and not to framework changes.

## Consequences

- Installs are not frozen, because the project has no NuGet lock file. Adding `RestorePackagesWithLockFile` would allow `dotnet restore --locked-mode`.
- `dotnet build` reports existing analyzer warnings without failing the check.
