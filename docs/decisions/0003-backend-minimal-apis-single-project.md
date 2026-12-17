# 0003. Build the API with .NET 11 minimal APIs in a single project

- Status: Accepted
- Date: 2026-12-17

## Context

The API has one bounded context (assets and their annotations), about six endpoints and one database. The usual options are MVC controllers or minimal APIs, and a single project or a layered solution (API, application, domain and infrastructure projects).

.NET 10 is the LTS release and .NET 11 is the current release. Both are supported until 2028-11-14, so choosing the newer one costs nothing in support window, and the libraries this project needs (EF Core, Npgsql, Testcontainers, xUnit) already ship versions for it.

## Decision

- Target **.NET 11**, pinned through `backend/global.json`.
- Use **minimal APIs** with route groups and `TypedResults`, so each endpoint's possible responses are visible in its signature and in the OpenAPI document.
- Keep **one API project**, organised by feature folders. Endpoints use the EF Core `DbContext` directly; it is already a unit of work, and a repository layer over it would add indirection without adding behaviour.
- Use the **built-in minimal API validation** (`AddValidation` with DataAnnotations and `IValidatableObject`) in place of a third-party validation library.
- Return **RFC 9457 problem details** for every error, including 404s from unknown routes and unhandled exceptions.
- Log through `Microsoft.Extensions.Logging` with the **JSON console formatter** outside Development, configured in `appsettings.json` so log shape can change without a rebuild.
- Test with **xUnit v3 on Microsoft.Testing.Platform** and plain xUnit assertions.
- Build with nullable reference types, recommended analyzers, code style enforced at build, and warnings treated as errors.

## Consequences

- The codebase is small enough to read in one sitting; there is one place to look for each feature.
- If domain rules grow beyond simple validation, they move into domain types or services inside the same project first. Splitting into more projects is a later option, not a starting cost.
- .NET 11 is a standard-term release; moving to the next LTS (.NET 12) is a planned upgrade, not an emergency.
