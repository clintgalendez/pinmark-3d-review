# Architecture decision records

| #                                                   | Decision                                                                                | Status   |
| --------------------------------------------------- | --------------------------------------------------------------------------------------- | -------- |
| [0001](0001-record-architecture-decisions.md)       | Record architecture decisions                                                           | Accepted |
| [0002](0002-repository-layout-and-tooling.md)       | One repository with a .NET backend and an npm workspace front end                       | Accepted |
| [0003](0003-backend-minimal-apis-single-project.md) | Build the API with .NET 11 minimal APIs in a single project                             | Accepted |
| [0004](0004-postgresql-with-ef-core-migrations.md)  | Store data in PostgreSQL through EF Core migrations                                     | Accepted |
| [0005](0005-api-contract.md)                        | API contract: full updates with a version, names for enums, problem details for errors  | Accepted |
| [0006](0006-frontend-tooling.md)                    | Front-end tooling: Vite, React, strict TypeScript, Tailwind CSS, ESLint and Vitest      | Accepted |
| [0007](0007-container-and-aws-mapping.md)           | Ship one container image; run locally with Docker Compose; map to AWS without deploying | Accepted |
| [0008](0008-end-to-end-tests.md)                    | Run end-to-end tests against the container stack in Chromium with software WebGL        | Accepted |

New ADRs start from [`0000-template.md`](0000-template.md).
