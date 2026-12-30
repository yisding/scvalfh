#!/usr/bin/env bash
#
# One site on one server, step by step. ci.yml's `site` job runs these steps for each site; `pnpm gate:d` runs them all
# on one machine; and each works alone:
#
#   SCVAL_SPORT=soccer scripts/checks/site.sh build workers
#   scripts/checks/site.sh <build|read|serve|smoke|axe> <next|node|workers>
#
#   build  makes the build the server serves
#   read   reads what was built: every route there, the weights, the copy
#   serve  starts the server in the background, and returns once it answers
#   smoke  holds the running server to the response contract (smoke-server.sh)
#   axe    puts the running server's pages through axe (a11y-axe.mjs); needs `pnpm exec playwright install chromium`
#
# The servers: `next start`; vinext's own on `node`; and `workers`, the Worker that ships, in workerd. SCVAL_SPORT names
# the site (field hockey's without it). Test: tests/operations/server-scripts.test.ts.

set -euo pipefail
cd "$(dirname "$0")/../.."

step=${1:-} server=${2:-}
case "$server" in
  next) port=3117 ;;
  node) port=3118 ;;
  workers) port=3119 ;;
  *) step=usage ;;
esac
url="http://127.0.0.1:${port:-}"

build() {
  case "$server" in
    # The type check is a step of its own, over the whole tree.
    next) SCVAL_SKIP_BUILD_TYPECHECK=1 pnpm build ;;
    node) pnpm build:vinext ;;
    # An origin that is not the default, and never resolves: every page must name the one it was built for.
    workers) SITE_URL=${SITE_URL:-https://scvalfh.example.invalid} pnpm build:cloudflare ;;
  esac
}

read_pages() {
  local pages=()
  case "$server" in
    next) pnpm assert:prerender ;;
    node)
      pnpm assert:vinext
      # The same pages as the Worker's, whose own run reads them.
      return
      ;;
    workers)
      pages=(--vinext)
      pnpm assert:vinext --cloudflare
      scripts/checks/assert-worker-output.sh
      ;;
  esac
  pnpm assert:budgets "${pages[@]}"
  pnpm assert:copy "${pages[@]}"
  pnpm assert:text-runs "${pages[@]}"
}

serve() {
  local log command
  # A server left over from an earlier build would answer in place of this one's.
  if (exec 3<> "/dev/tcp/127.0.0.1/$port") 2> /dev/null; then
    echo "port $port is taken: stop what listens there, then try again" >&2
    exit 1
  fi
  log=${RUNNER_TEMP:-${TMPDIR:-/tmp}}/site-$server.log
  case "$server" in
    next) command=(next start -p "$port") ;;
    node) command=(vinext start --port "$port") ;;
    workers) command=(vite preview --mode cloudflare --port "$port" --strictPort --host 127.0.0.1) ;;
  esac
  pnpm exec "${command[@]}" > "$log" 2>&1 &
  scripts/checks/wait-for-server.sh "$server" "$port" $! "$log"
}

case "$step" in
  build) build ;;
  read) read_pages ;;
  serve) serve ;;
  smoke) scripts/checks/smoke-server.sh "$url" "$server" ;;
  axe) SCVAL_BASE_URL=$url pnpm exec tsx scripts/checks/a11y-axe.mjs ;;
  *)
    echo "usage: $0 <build|read|serve|smoke|axe> <next|node|workers>" >&2
    exit 2
    ;;
esac
