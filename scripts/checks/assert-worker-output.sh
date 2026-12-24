#!/usr/bin/env bash
#
# After `pnpm build:cloudflare`: the Build Output config is in .cloudflare/output, and no file that can hold a secret
# is. The Cloudflare plugin reads .dev.vars and .env* for local runs only, and everything under .cloudflare/output is
# uploaded with the Worker. Run from the repository's root by ci.yml's cloudflare job and stage-gate-d.sh.
# Test: tests/operations/server-scripts.test.ts.

set -euo pipefail

test -f .cloudflare/output/v0/config.json || { echo "no Build Output config in .cloudflare/output" >&2; exit 1; }
leaked=$(find .cloudflare/output \( -name '.dev.vars*' -o -name '.env*' \) -print)
if [ -n "$leaked" ]; then echo "env files in the Worker output:" >&2; echo "$leaked" >&2; exit 1; fi
