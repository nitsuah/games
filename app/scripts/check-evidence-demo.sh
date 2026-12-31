#!/usr/bin/env bash
# Runs the deliberately failing test and fails unless its trace, video and screenshot exist.
# Needs the app on localhost:3000 in CI; locally Playwright starts the dev server itself.
set -uo pipefail
cd "$(dirname "$0")/.."
out=test-results-demo
# Files left by an earlier run must not count as this run's evidence.
rm -rf "$out" || exit 1

# Its own output folder and reporter, so the real run's report and results are left alone.
if EVIDENCE_DEMO=1 npx playwright test evidence-demo --project=chromium --retries=0 --reporter=line --output="$out" "$@"; then
  echo "The evidence demo passed, but it must fail." >&2
  exit 1
fi
for pattern in 'trace.zip' '*.webm' '*.png'; do
  if [ -z "$(find "$out" -name "$pattern" -size +0)" ]; then
    echo "No $pattern was kept for the failed test." >&2
    exit 1
  fi
done
echo "Failure evidence was kept:"
find "$out" -type f
