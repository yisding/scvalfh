#!/usr/bin/env bash
# The gate a refreshed NCVA event file passes before .github/workflows/update-data-ncva.yml commits it, and again after
# a rebase that moved the branch under the commit (scripts/ncva-refresh.sh, scripts/ncva-push.sh). A push made with the
# workflow's token starts no CI run, and Workers Builds deploys the volleyball Worker from that push, so what CI would
# have caught must be caught here (item 8's review, S4):
#
#   1. the whole suite, `pnpm test`, bounded by SUITE_TIMEOUT (ci's test job runs it in two halves, each a 20-minute
#      job; its gates job runs the typecheck and lint);
#   2. the volleyball `next build` and the four checks ci runs on the volleyball build, with ci's env
#      (SCVAL_SPORT=volleyball, SCVAL_SKIP_BUILD_TYPECHECK=1, SCVAL_BUILD_AT): `pnpm build`, `pnpm assert:prerender`,
#      `pnpm assert:budgets`, `pnpm assert:copy`, `pnpm assert:text-runs`, together bounded by BUILD_TIMEOUT. (Since
#      2026-12-14 ci runs those checks on the volleyball Worker's prerender instead, `--vinext`, and makes no `next build`
#      of the sport; the Next build here renders the same app.) SCVAL_BUILD_AT is the run's own
#      start when the caller gives none (ci pins the repository's last update; the deploy builds at its own time).
#   Not gated: the Worker build (`pnpm build:cloudflare`), its packaging checks, the smoke and axe passes (README, "The
#   NCVA league refresh", says where a failed deploy shows).
#
#   scripts/ncva-gate.sh <failure-file>
#
# Every log is printed between `::stop-commands::<token>` and `::<token>::` (a random token per run), so no line of a
# test's or a build's output, which can quote the event file's names, is read by the runner as a workflow command.
# Exit 0 when both parts pass. Otherwise exit 1 (failed) or 124 (a bound was reached), with <failure-file> naming the
# part that failed and its failing lines (test names, the build's last lines: fenced wherever they are shown).
set -uo pipefail

failure="${1:?usage: scripts/ncva-gate.sh <failure-file>}"
tmp="${RUNNER_TEMP:?RUNNER_TEMP is required}"
suite_timeout="${SUITE_TIMEOUT:-25m}"
build_timeout="${BUILD_TIMEOUT:-20m}"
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

# The volleyball build and its four checks, each command announced in the log so a failure names its step.
status=0
# shellcheck disable=SC2016 # the chain is expanded by the inner bash, step by step
SCVAL_SPORT=volleyball SCVAL_SKIP_BUILD_TYPECHECK=1 SCVAL_BUILD_AT="$build_at" timeout -k 30s "$build_timeout" bash -c '
  set -euo pipefail
  for step in build assert:prerender assert:budgets assert:copy assert:text-runs; do
    echo "== pnpm ${step}"
    pnpm "$step"
  done
' > "$tmp/ncva-build.log" 2>&1 || status=$?
show "$tmp/ncva-build.log"
if [ "$status" != 0 ]; then
  step="$(grep -E '^== pnpm ' "$tmp/ncva-build.log" | tail -n 1 | sed 's/^== //')"
  {
    if [ "$status" = 124 ] || [ "$status" = 137 ]; then
      echo "The volleyball build and its checks did not finish within ${build_timeout} (at: ${step:-the start})."
    else
      echo "The volleyball build or one of its checks failed: ${step:-the build} (SCVAL_SPORT=volleyball, as ci's volleyball job). Its last lines:"
      sed 's/\x1b\[[0-9;]*m//g' "$tmp/ncva-build.log" | tail -n 30
    fi
  } > "$failure"
  if [ "$status" = 124 ] || [ "$status" = 137 ]; then exit 124; fi
  exit 1
fi
exit 0
