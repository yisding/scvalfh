#!/usr/bin/env bash
# The gate a refreshed NCVA event file passes before .github/workflows/update-data-ncva.yml commits it, and again after
# a rebase that moved the branch under the commit (scripts/refresh/ncva-refresh.sh, scripts/refresh/ncva-push.sh). A
# push made with the workflow's token starts no CI run, and deploy.yml deploys the volleyball Worker from that push,
# so what CI would have caught must be caught here:
#
#   1. the whole suite, `pnpm test`, bounded by SUITE_TIMEOUT (ci's test job runs it in two halves, each a 20-minute
#      job; its check job runs the typecheck and lint). A test that fails holds the file only when it passes without it
#      (scripts/refresh/blame.ts);
#   2. the volleyball Worker, the build deploy.yml uploads, and the four checks ci's volleyball job runs on it, with
#      ci's env (SCVAL_SPORT=volleyball, SCVAL_BUILD_AT): `pnpm build:cloudflare`, `pnpm assert:vinext --cloudflare`
#      (every route prerendered and packaged), then `pnpm assert:budgets --vinext`, `pnpm assert:copy --vinext` and
#      `pnpm assert:text-runs --vinext` on the Worker's prerender, together bounded by BUILD_TIMEOUT. The budgets only
#      warn: a build grows with the season, and a size never holds the league's results back. SCVAL_BUILD_AT is the
#      run's own start when the caller gives none (ci pins the repository's last update; the deploy builds at its own
#      time).
#   Not gated: the smoke and axe passes (docs/operations/runbook.md, "The NCVA league refresh", says where a failed
#   deploy shows).
#
#   scripts/refresh/ncva-gate.sh <failure-file>
#
# Every log is printed between `::stop-commands::<token>` and `::<token>::` (a random token per run), so no line of a
# test's or a build's output, which can quote the event file's names, is read by the runner as a workflow command.
# Exit 0 when both parts pass. Otherwise exit 1 (failed) or 124 (a bound was reached), with <failure-file> naming the
# part that failed and its failing lines (test names, the build's last lines: fenced wherever they are shown).
set -uo pipefail

failure="${1:?usage: scripts/refresh/ncva-gate.sh <failure-file>}"
tmp="${RUNNER_TEMP:?RUNNER_TEMP is required}"
suite_timeout="${SUITE_TIMEOUT:-25m}"
build_timeout="${BUILD_TIMEOUT:-25m}"
build_at="${SCVAL_BUILD_AT:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}"
: > "$failure"

# A log printed with workflow commands off: the token is random, so no text in the log can turn them back on.
show() {
  local token
  token="$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')"
  echo "::stop-commands::${token}"
  cat "$1" 2> /dev/null || true
  echo "::${token}::"
}

status=0
timeout -k 30s "$suite_timeout" pnpm test > "$tmp/ncva-test.log" 2>&1 || status=$?
show "$tmp/ncva-test.log"

# A test that fails without this read too was broken by a merge, and holds nothing back.
failed="$(sed 's/\x1b\[[0-9;]*m//g' "$tmp/ncva-test.log" | awk '$1 == "FAIL" { print $2 }' | sort -u)"
if [ "$status" = 1 ] && [ -n "$failed" ]; then
  before=HEAD~1
  [ -z "$(git status --porcelain -- data)" ] || before=HEAD
  # shellcheck disable=SC2086 # a list of test files
  if pnpm exec tsx scripts/refresh/blame.ts "$before" $failed > "$tmp/ncva-blame.log" 2>&1; then status=0; fi
  show "$tmp/ncva-blame.log"
fi

if [ "$status" != 0 ]; then
  {
    if [ "$status" = 124 ] || [ "$status" = 137 ]; then
      echo "The whole suite (pnpm test) did not finish within ${suite_timeout}."
    else
      echo "The whole suite (pnpm test) failed. The tests that failed:"
      sed 's/\x1b\[[0-9;]*m//g' "$tmp/ncva-test.log" | grep -E '^ *(FAIL|×) |^ *(Test Files|Tests) ' | head -n 40 || true
    fi
  } > "$failure"
  if [ "$status" = 124 ] || [ "$status" = 137 ]; then exit 124; fi
  exit 1
fi

# The volleyball Worker and its four checks, each command announced in the log so a failure names its step.
status=0
over="$tmp/ncva-over-budget"
rm -f "$over"
# shellcheck disable=SC2016 # the chain is expanded by the inner bash, step by step
SCVAL_SPORT=volleyball SCVAL_BUILD_AT="$build_at" OVER="$over" timeout -k 30s "$build_timeout" bash -c '
  set -euo pipefail
  for step in build:cloudflare "assert:vinext --cloudflare" "assert:budgets --vinext" "assert:copy --vinext" "assert:text-runs --vinext"; do
    echo "== pnpm ${step}"
    # shellcheck disable=SC2086 # a step is a script and its flag, split on the space
    if ! pnpm $step; then
      [ "$step" = "assert:budgets --vinext" ] || exit 1
      touch "$OVER"
    fi
  done
' > "$tmp/ncva-build.log" 2>&1 || status=$?
show "$tmp/ncva-build.log"
if [ -e "$over" ]; then
  echo "::warning title=NCVA gate::The volleyball Worker is over a budget (pnpm assert:budgets --vinext, in the log above). The results are not held for it."
fi
if [ "$status" != 0 ]; then
  step="$(grep -E '^== pnpm ' "$tmp/ncva-build.log" | tail -n 1 | sed 's/^== //')"
  {
    if [ "$status" = 124 ] || [ "$status" = 137 ]; then
      echo "The volleyball Worker and its checks did not finish within ${build_timeout} (at: ${step:-the start})."
    else
      echo "The volleyball Worker or one of its checks failed: ${step:-the build} (SCVAL_SPORT=volleyball, as ci's volleyball job). Its last lines:"
      sed 's/\x1b\[[0-9;]*m//g' "$tmp/ncva-build.log" | tail -n 30
    fi
  } > "$failure"
  if [ "$status" = 124 ] || [ "$status" = 137 ]; then exit 124; fi
  exit 1
fi
exit 0
