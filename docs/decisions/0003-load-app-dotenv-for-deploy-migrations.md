# 0003. Load the App Dotenv File for Deploy Migrations

- Status: Superseded by 0005
- Date: 2026-11-28

## Context

The conventions require the exact `Justfile` header, which loads the dotenv file from the repository root. In this multi-project layout, the deploy secrets live in `src/app/.env` or `src/app/.env.<environment>`, and the root has no dotenv file. The previous header loaded `src/app/<dotenv file>` through a `dotenv_path` variable so that `just deploy` could migrate the selected database.

## Decision

Use the exact header, and have the `deploy` recipe pass the selected file to the nested migration with `just --dotenv-path`. Keeping the `dotenv_path` variable in the header was considered, but it deviates from the conventions and loads the app's secrets into every recipe.

## Consequences

- Only the deploy migration reads `src/app/<dotenv file>`; other recipes rely on each project loading its own `.env`.
- CI no longer needs to pass `DATABASE_URL` to the deploy step, since the generated `src/app/.env` holds it.
