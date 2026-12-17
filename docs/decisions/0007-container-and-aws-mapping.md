# 0007. Ship one container image; run locally with Docker Compose; map to AWS without deploying

- Status: Accepted
- Date: 2026-12-17

## Context

Someone who clones the repository should be able to run the whole app, with sample data, in one command and without installing .NET or Node. The same artefact should be what a cloud deployment runs, so "works locally" means something. The project has no cloud account, so nothing is deployed.

## Decision

**One image** built by a multi-stage `Dockerfile`:

1. `node:26-alpine` builds the web app (`npm ci` from the lockfile, then `vite build`);
2. `mcr.microsoft.com/dotnet/sdk:11.0` restores with `--locked-mode` and publishes the API;
3. `mcr.microsoft.com/dotnet/aspnet:11.0-alpine` runs it as the image's non-root `app` user, with the web app in `wwwroot`.

The API serves the web app, so the browser sees one origin and no CORS configuration exists. The app uses query strings rather than client-side routes, so there is no SPA fallback, and unknown paths still return `404` problem details. `.glb` is added to the static-file content types; the default map omits it and would answer `404`.

**Local run:** `compose.yaml` adds PostgreSQL 18 with a health check and a named volume. The app waits for a healthy database, migrates and seeds on startup, and reports its own health through `/health/live`. Both ports bind to `127.0.0.1` only. Every setting has a default, so `docker compose up` works without a `.env` file; `.env.example` documents the overrides. The `Makefile` wraps the common workflows (`up`, `down`, `reset-db`, `dev`, `test`, `lint`).

**CI** builds the image and starts the Compose stack on every pull request. It then checks that the page, a model (with its content type), the API with seed data and the health endpoint all respond, and that the process is not running as root.

**AWS mapping** (not deployed; this is how the image would run in production):

| Concern           | Local (Compose)                        | AWS                                                                                       |
| ----------------- | -------------------------------------- | ----------------------------------------------------------------------------------------- |
| App container     | `app` service                          | ECS on Fargate service behind an Application Load Balancer (TLS terminated at the ALB)    |
| Image registry    | Local build                            | Amazon ECR, pushed by CI on merge to `main`                                               |
| Database          | `postgres:18-alpine` container         | Amazon RDS for PostgreSQL 18, private subnets, automated backups                          |
| Connection string | Environment variable from Compose      | `ConnectionStrings__Pinmark` injected from AWS Secrets Manager by the ECS task definition |
| Migrations        | `Database__MigrateOnStartup=true`      | An EF Core migration bundle run as a one-off ECS task before the service update           |
| Sample data       | `Database__SeedSampleData=true`        | Off                                                                                       |
| Health checks     | Docker `HEALTHCHECK` on `/health/live` | ALB target health on `/health/live`; `/health` (includes the database) for alarms         |
| Logs              | JSON to stdout                         | JSON to stdout, collected by CloudWatch Logs through the `awslogs` driver                 |
| Static web app    | Served by the API from `wwwroot`       | Same; a CloudFront distribution in front could cache `/assets` and `/models`              |

## Consequences

- One `docker compose up` gives a working app; the image tested in CI is the deployable unit.
- Migrating on startup is convenient locally but unsafe with several instances; the mapping above moves it to a separate step for that reason.
- Alpine images run .NET in globalization-invariant mode. The app formats dates in the browser, not on the server, so nothing is lost; a server-side need for culture data would mean switching to the Debian-based runtime image.
- The AWS mapping is a design, not tested infrastructure. Turning it into Terraform or CDK is listed as follow-up work.
