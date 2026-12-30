#!/usr/bin/env bash
#
# Opens an issue when a site nears the 20,000 files Cloudflare takes: past that an upload is refused, and the site stops
# updating. A refresh adds games, and no pull request counts those. One issue for each thousand passed from 18,000 on
# (file-count.mjs), and none for a month after a person closed it.
#
#   SCVAL_SPORT=soccer scripts/deploy/warn-of-file-limit.sh     after `pnpm build:cloudflare`
#
# Test: tests/operations/file-count.test.ts.

set -euo pipefail

read -r count passed < <(node scripts/deploy/file-count.mjs)
[ -n "$passed" ] || exit 0

title="The $SCVAL_SPORT site has over $passed of its 20000 files"
since=$(date -u -d '30 days ago' +%Y-%m-%dT%H:%M:%SZ)
told=$(gh issue list --state all --limit 100 --search "in:title \"$title\"" --json title,state,closedAt \
  --jq "map(select(.title == \"$title\" and (.state == \"OPEN\" or .closedAt > \"$since\"))) | length")
[ "$told" = 0 ] || exit 0

gh issue create --title "$title" ${GITHUB_REPOSITORY_OWNER:+--assignee "$GITHUB_REPOSITORY_OWNER"} --body "This deploy shipped $count files. At 20,000 Cloudflare refuses the upload, and the site stops updating. What the files are, and how to have fewer: docs/deployment.md, \"The file limit\"."
