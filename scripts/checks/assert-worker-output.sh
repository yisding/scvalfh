#!/usr/bin/env bash
#
# After `pnpm build:cloudflare`: what is about to be uploaded is this site's Worker, and holds no secret.
#
# The name is the site's own: a sport uploaded under field hockey's name would replace that site. And the Cloudflare
# plugin reads .dev.vars and .env* for local runs only, while everything under .cloudflare/output is uploaded.
#
# Run from the repository's root (scripts/checks/site.sh). Test: tests/operations/server-scripts.test.ts.

set -euo pipefail

output=.cloudflare/output
test -f "$output/v0/config.json" || { echo "no Build Output config in $output" >&2; exit 1; }

sport=${SCVAL_SPORT:-field-hockey}
expected=scvalfh
[ "$sport" = field-hockey ] || expected=scvalfh-$sport
name=$(jq -r .name "$output/v0/workers/default/worker.config.json")
[ "$name" = "$expected" ] || { echo "the Worker is named '$name'; $sport's is $expected" >&2; exit 1; }

leaked=$(find "$output" \( -name '.dev.vars*' -o -name '.env*' \) -print)
if [ -n "$leaked" ]; then echo "env files in the Worker output:" >&2; echo "$leaked" >&2; exit 1; fi
