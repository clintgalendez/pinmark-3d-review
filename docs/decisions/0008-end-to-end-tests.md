# 0008. Run end-to-end tests against the container stack in Chromium with software WebGL

- Status: Accepted
- Date: 2026-12-17

## Context

Component tests replace the 3D viewer with a stand-in because jsdom has no WebGL, and the API's integration tests never run a browser. Neither proves that a click on a rendered model becomes a stored annotation. That path crosses the raycast, the React state, the HTTP API and PostgreSQL, and it can only be tested in a real browser against the real stack.

## Decision

- **Target:** Playwright runs against the Docker Compose stack, that is, the same image that would be deployed, not the Vite dev server. In CI the `E2E` job builds that image once, smoke-tests the container, then runs the browser tests.
- **Browser:** Chromium only. WebGL is rendered in software by SwiftShader, so the tests also run on CI machines without a GPU. Firefox and WebKit would triple the run time without testing any code path the app owns. Cross-browser rendering is three.js's concern.
- **Readiness:** the 3D region carries `aria-busy` until the model is loaded and framed. Tests wait for that rather than for timeouts, and screen readers get the same signal.
- **Clicking the model:** one test clicks a fixed spot on the motor housing in the default framing at 1280×720 and asserts which part was hit. This ties the test to the camera framing and the sample model on purpose: if either changes, the test says so. The other tests use "Place pin at view centre", which works at any framing.
- **Isolation:** every test creates its own annotations with a unique title, and a fixture deletes them afterwards through the API. Tests never assert totals, so they pass in parallel and in any order; the seed data is only read.
- **Accessibility:** axe-core scans the main view, the form with a field error, and a selected annotation with the delete confirmation open. Serious and critical violations fail the test. Automated scanning finds only part of WCAG, so keyboard-only use is a separate scenario.
- **Failure evidence:** traces and screenshots are kept for failed tests and uploaded with the HTML report from CI. CI retries a failed test once, and Playwright reports it as flaky rather than hiding it.

## Consequences

- The suite proves the deployable image works, not just the source code, at the cost of an image build per CI run (a cold build took 75 s locally).
- Software rendering is slower than a GPU, but the scenes are small; the eight tests took 11–18 s on a development laptop.
- A change to the default camera framing or the pump skid model can break the click test. Its comment explains why the point was chosen.
