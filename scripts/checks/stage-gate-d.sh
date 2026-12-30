#!/usr/bin/env bash
#
# ci.yml's `site` job on one machine: field hockey's site, or SCVAL_SPORT's, on every server it can run on.
#
#   pnpm typecheck && pnpm lint && pnpm test   # first: the gate assumes them
#   pnpm gate:d
#
# For each server in turn: build, read the pages, serve, smoke, axe, stop (scripts/checks/site.sh). A build, a reading or
# a server that fails ends the gate. A smoke or axe failure is noted and the gate goes on, so one run reports them all;
# it still exits 1. A sport other than field hockey ships only as a Worker, and is checked as one.
#
# Ports 3117 to 3119 must be free. Every server started here is stopped on the way out.

set -euo pipefail
cd "$(dirname "$0")/../.."

servers=(workers)
[ "${SCVAL_SPORT:-field-hockey}" != field-hockey ] || servers=(next node workers)
# One instant for the builds, as in ci: the pages measure their data's age against it.
export SCVAL_BUILD_AT=${SCVAL_BUILD_AT:-$(date -u +%Y-%m-%dT%H:%M:%S.000Z)}

group='' failed=()

stop() {
  [ -n "$group" ] || return 0
  kill -TERM -- "-$group" 2>/dev/null || true
  for _ in {1..10}; do kill -0 -- "-$group" 2>/dev/null || break; sleep 0.5; done
  kill -KILL -- "-$group" 2>/dev/null || true
  group=''
}
trap stop EXIT
trap 'exit 130' INT TERM

site() { printf '\n=== %s on %s\n' "$1" "$2"; scripts/checks/site.sh "$1" "$2"; }

pnpm exec playwright install chromium
for server in "${servers[@]}"; do
  site build "$server"
  site read "$server"
  # In a process group of its own, so that stopping it stops all it started.
  setsid scripts/checks/site.sh serve "$server" &
  group=$!
  wait "$group"
  for check in smoke axe; do site "$check" "$server" || failed+=("$check on $server"); done
  stop
done

[ "${#failed[@]}" = 0 ] || { printf '\nfailed: %s\n' "${failed[@]}" >&2; exit 1; }
printf '\nstage-gate-d: PASS\n'
