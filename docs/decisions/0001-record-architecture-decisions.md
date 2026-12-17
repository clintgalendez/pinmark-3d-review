# 0001. Record architecture decisions

- Status: Accepted
- Date: 2026-12-17

## Context

Decisions about stack, structure and trade-offs are easy to make and easy to forget. Without a record, a later reader sees the result but not the reasoning, and cannot tell a deliberate constraint from an accident.

## Decision

Record each significant or hard-to-reverse decision as a short Markdown file in `docs/decisions/`, numbered in sequence, using the format in [`0000-template.md`](0000-template.md) (a lightweight version of Michael Nygard's ADR format). An ADR is added in the same pull request as the change it explains. Superseded ADRs are kept and marked, not deleted.

## Consequences

- Reviewers can check a change against its stated reasoning.
- Writing an ADR takes a few minutes per decision; small, easily reversed choices do not need one.
