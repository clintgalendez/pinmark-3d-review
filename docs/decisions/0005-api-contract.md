# 0005. API contract: full updates with a version, names for enums, problem details for errors

- Status: Accepted
- Date: 2026-12-17

## Context

The API has two clients: the web app, and in future, other tools that file review notes. Reviewers can edit the same annotation at the same time. Error responses need to be machine-readable so the UI can show field errors and handle conflicts without parsing text.

## Decision

- **Updates are `PUT` with every editable field plus `version`.** The editor always sends the whole form, so `PUT` avoids `PATCH`'s ambiguity between "unchanged" and "cleared". Position, normal and part are fixed after creation; moving a pin would be a separate operation.
- **`version` is required** and must match the stored `xmin`. A mismatch returns `409 Conflict`. The client shows the conflict and keeps the user's input. Deletes do not take a version: deleting a note someone just edited is recoverable by re-creating it, and a version check on delete can be added later without breaking clients.
- **Enums travel by name** (`"High"`, `"Resolved"`), in both directions. Numeric values are rejected, so an undefined value can never reach the database. The `status` query filter takes the same names, case-insensitively (`?status=open`), and also rejects numbers. It is bound as a string and checked explicitly, because minimal API enum binding uses `Enum.TryParse`, which accepts numeric strings.
- **Every error is RFC 9457 problem details.** Validation failures return `400` with an `errors` object keyed by field. The keys are the C# property names (`Title`), which the client matches case-insensitively, because minimal API validation does not apply the JSON naming policy to error keys.
- **Server-side normalisation:** titles and bodies are trimmed, blank bodies become `null`, and the surface normal is stored as a unit vector. Position and normal components must lie within ±10 000 (the models are authored in metres). Bounding the normal also keeps its length calculation from overflowing.
- **Identifiers are UUIDv7**, so they sort by creation time and index well.
- The OpenAPI document at `/openapi/v1.json` describes every endpoint and is checked by an integration test.

## Consequences

- Clients must read before they write, which they do anyway to show the form.
- A client that sends a stale version learns about it immediately, instead of silently overwriting someone else's edit.
