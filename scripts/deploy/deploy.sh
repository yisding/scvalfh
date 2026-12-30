#!/usr/bin/env bash
#
# Uploads the Worker `pnpm build:cloudflare` made, and moves all traffic to it. The version's tag is the commit it was
# built from, which the next plan compares with (plan.mjs).
#
# Cloudflare is sent the files it does not have yet, eight batches at once where cf alone sends three
# (patches/cf@1.0.0-beta.6.patch). If that fails, once more at three, which sends only what is still missing.
#
# Test: tests/operations/deploy-scripts.test.ts.

set -euo pipefail

commit=$(git rev-parse HEAD)
deploy() { pnpm exec cf deploy --prebuilt --mode cloudflare --tag "$commit"; }
SCVAL_UPLOADS_AT_ONCE=8 deploy || deploy
