# 0006. Move Data to Railway

- Status: Accepted
- Date: 2026-12-21

## Context

Production data lived on Neon: PostgreSQL and its S3-compatible storage in `ap-southeast-1`. With the services on Railway (see [0005](0005-alchemy-on-railway.md)), keeping Neon would add a second provider and cross-provider latency to every query.

## Decision

Use a Railway Postgres (`postgres-ssl:17`) and a Railway Bucket in Singapore, declared in [`alchemy.run.ts`](../../alchemy.run.ts) and named `database` and `storage` in each stage's project:

- **Database**: The server connects over the private network with `DATABASE_URL` set to the Postgres `connectionUri`. The database exposes a public TCP proxy only while the data is copied, then turns it off.
- **Storage**: The bucket's name has a hash suffix, so the server reads it from `AWS_S3_BUCKET`, and `AWS_S3_FORCE_PATH_STYLE` follows the bucket's URL style. Both default to the S3 mock's values.
- **Copy**: `pg_dump` and `pg_restore` copy the database, verified by per-table row counts, and every object is copied and verified by its SHA-256 hash against `Asset.Hash`. The copy runs once to verify the new stack and again at the cutover.

Neon is retired after the cutover is verified. Both copies matched on December 21, 2026: all 44 tables by row count and content hash, and all 7 objects by SHA-256. The Neon project and its storage were then deleted.

## Consequences

- Railway Postgres has no branching or point-in-time restore on the Hobby plan, so take a `pg_dump` before a risky migration. The database has no public TCP proxy, so turn on `public` for the dump and off again afterwards.
- Destroying a stage deletes its database and bucket.
