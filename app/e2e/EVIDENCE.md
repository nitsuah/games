# E2E evidence bundle

One CI run of the Playwright suite, in Chromium (plus WebKit for the iPhone standalone tests).

- `playwright-report/`: HTML report. Open with `npx playwright show-report playwright-report`.
  Each test is named for its game; the gameplay journeys and layout checks are grouped by
  viewport and orientation, and the report shows the browser project.
- `test-results/junit.xml`: machine-readable results.
- `test-results/<test>/`: trace, video and screenshot of failed attempts, plus the gameplay
  journeys' video whether they passed or not. Open a trace with `npx playwright show-trace trace.zip`.
- `test-results-demo/`: from a test that **fails on purpose**, to show that failure evidence is
  kept. It is not a real failure.

See `docs/TESTING.md` in the repository for the test matrix and coverage gaps.
