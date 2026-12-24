#!/usr/bin/env bash
#
# Waits until a server just started in the background answers 200 on /, for ci.yml's jobs and stage-gate-d.sh.
#
#   pnpm exec next start -p 3117 > next.log 2>&1 &
#   bash scripts/checks/wait-for-server.sh next 3117 $! next.log [SECONDS]
#
# The caller starts the server itself, so it is the caller's to stop: a CI step's server outlives the step and dies with
# the job, and the gate kills its own. Waits up to SECONDS (90), and stops early when the process is gone. A server that
# never answers is exit 1, with its log on stderr. Test: tests/operations/server-scripts.test.ts.

set -uo pipefail

name=$1 port=$2 pid=$3 log=$4 seconds=${5:-90}

for _ in $(seq 1 "$seconds"); do
  if curl -fsS -o /dev/null --max-time 5 "http://127.0.0.1:$port/"; then echo "$name up on :$port"; exit 0; fi
  if ! kill -0 "$pid" 2>/dev/null; then break; fi
  sleep 1
done
echo "$name did not come up on :$port; its log:" >&2
cat "$log" >&2
exit 1
