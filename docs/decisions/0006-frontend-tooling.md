# 0006. Front-end tooling: Vite, React, strict TypeScript, Tailwind CSS, ESLint and Vitest

- Status: Accepted
- Date: 2026-12-17

## Context

The client is a single-page app with a 3D viewer and a form-heavy side panel. It needs fast local feedback, strict typing, consistent styling without a separate design system, and tests that run in CI in seconds.

## Decision

Use the current stable releases at the time of writing:

| Concern        | Choice                                                               | Notes                                                                                                                                                                                                    |
| -------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Build and dev  | Vite 8 with `@vitejs/plugin-react`                                   | The dev server proxies `/api` to the local API, so the browser sees one origin and no CORS configuration is needed.                                                                                      |
| UI             | React 19                                                             |                                                                                                                                                                                                          |
| Language       | TypeScript 6, `strict` plus `noUncheckedIndexedAccess`               | Type-checked with `tsc -b` in CI, separately from the Vite build, which only strips types.                                                                                                               |
| Styling        | Tailwind CSS 4 through `@tailwindcss/vite`                           | Utility classes keep styles next to the markup they affect; no CSS-in-JS runtime.                                                                                                                        |
| Linting        | ESLint 10 flat config, `typescript-eslint` strict type-checked rules | Plus React Hooks rules, React Refresh rules, and JSX accessibility rules from `eslint-plugin-jsx-a11y-x`, the community-maintained fork; the original `eslint-plugin-jsx-a11y` declares ESLint ≤ 9 only. |
| Formatting     | Prettier, run from the repository root                               | ESLint checks correctness; Prettier owns layout. Neither overrides the other.                                                                                                                            |
| Unit/component | Vitest 5, jsdom, Testing Library                                     | Tests query by role and accessible name, so they double as a check on semantic markup.                                                                                                                   |

The front end is an npm workspace (`frontend/`) with a single lockfile at the root, so `npm ci` from the root installs everything CI and Docker need.

## Consequences

- One `npm ci` and four scripts (`lint`, `typecheck`, `test`, `build`) define front-end CI.
- jsdom has no WebGL, so the 3D canvas cannot be exercised in Vitest. Scene logic is kept in pure functions with unit tests, and the rendered scene is covered by Playwright in a real browser.
- Major-version upgrades arrive through grouped Dependabot pull requests and must pass the same checks.
