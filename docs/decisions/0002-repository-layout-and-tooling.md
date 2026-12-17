# 0002. One repository with a .NET backend and an npm workspace front end

- Status: Accepted
- Date: 2026-12-17

## Context

Pinmark has an ASP.NET Core API and a React single-page app that change together: a new field touches the database, the API contract and the UI in one change. The project is small and has one contributor, and it needs one CI pipeline, one issue tracker and one-command local setup.

## Decision

- Keep both applications in one repository: `backend/` (a .NET solution) and `frontend/` (an npm package).
- Make the repository root an npm workspace that contains `frontend/`. The root owns repository-wide tooling (Prettier for Markdown, YAML, JSON and TypeScript) and the single `package-lock.json`.
- Track work in GitHub Issues with a milestone, and run CI in GitHub Actions. Every CI step is a plain `npm`, `dotnet` or `docker` command, so the pipeline can be moved to another CI system (Azure Pipelines, for example) by re-wrapping the same commands.
- Pin Node.js through `.nvmrc` (Node 26, the current LTS line) and the .NET SDK through `backend/global.json`.
- Pin third-party GitHub Actions to commit SHAs with the version in a comment; Dependabot keeps them current.

## Consequences

- A cross-cutting change is one pull request with one CI run.
- Front-end and back-end dependency updates arrive as separate Dependabot PRs, per ecosystem.
- If the applications ever need separate release cadences, they can be split; nothing in the layout prevents it.
