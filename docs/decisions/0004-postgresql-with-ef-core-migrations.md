# 0004. Store data in PostgreSQL through EF Core migrations

- Status: Accepted
- Date: 2026-12-17

## Context

Annotations are shared between reviewers and must survive restarts, so they need a server-side store. The data is relational and small: assets, and annotations that belong to an asset. Reviewers may edit the same annotation at the same time. The project should run locally with one command and map cleanly to a managed cloud database.

## Decision

- Use **PostgreSQL 18** through **EF Core 11** and the Npgsql provider. PostgreSQL runs in a container locally and maps to Amazon RDS or Aurora PostgreSQL in the cloud.
- Manage the schema with **EF Core migrations** checked into `Data/Migrations`. CI runs `dotnet ef migrations has-pending-model-changes`, so a model change without a migration fails the build.
- Treat the **asset catalogue as reference data** inserted by the migration (`HasData`). Changing it is a schema-level change that goes through review.
- Insert **synthetic sample annotations** with EF Core's `UseSeeding`/`UseAsyncSeeding`, only when `Database:SeedSampleData` is enabled and the table is empty. Because it re-seeds an empty table, the option is for local and demo environments only.
- Apply migrations on startup only when `Database:MigrateOnStartup` is enabled (local and container use). A production pipeline would run an EF Core migration bundle as a separate deployment step, so several app instances never race to migrate.
- Store enums as strings, 3D vectors as EF Core **complex types** (`Position_X`, `Position_Y`, ...), and use PostgreSQL's `xmin` system column as the **optimistic concurrency token**, so no extra version column or trigger is needed.
- Run integration tests against **real PostgreSQL with Testcontainers**, with a fresh database per test. The EF Core in-memory provider and SQLite behave differently (no `xmin`, different SQL), so they would hide exactly the bugs these tests exist to catch.
- The Development connection string in `appsettings.Development.json` points at the local container with its documented local-only default credentials. Every other environment supplies `ConnectionStrings__Pinmark` through an environment variable or a secret store.

## Consequences

- Tests need Docker. CI runners have it; locally, Docker is already required for the one-command setup.
- `xmin` ties the concurrency mechanism to PostgreSQL. Moving to another database would mean adding an explicit version column.
- Health is split: `/health/live` checks only the process, `/health` also checks the database, so an orchestrator can restart a dead process without restarting healthy ones during a database outage.
