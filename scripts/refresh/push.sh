#!/usr/bin/env bash
#
# Pushes a refresh's one commit to the branch it runs on, over whatever was pushed meanwhile. Another refresh or a person
# can push between the pull and the push, so it tries three times.
#
#   scripts/refresh/push.sh [<command>...]
#
# <command> runs after a rebase that moved the commit, before the push, with the commit it stood on until then as its last
# argument. It may amend the commit; when it fails, nothing is pushed.
#
# Test: tests/operations/push.test.ts.

set -uo pipefail

branch=$GITHUB_REF_NAME
stood_on=$(git rev-parse HEAD~1)

for try in 1 2 3; do
  if git pull --rebase --autostash origin "$branch"; then
    if [ "$(git rev-parse HEAD)" = "$(git rev-parse FETCH_HEAD)" ]; then
      echo "$branch already has this change"
      exit 0
    fi

    stands_on=$(git rev-parse HEAD~1)
    if [ "$#" -gt 0 ] && [ "$stands_on" != "$stood_on" ]; then
      "$@" "$stood_on" || exit 1
      stood_on=$stands_on
    fi
    if git diff --quiet HEAD~1 HEAD; then
      echo "nothing is left to push"
      exit 0
    fi

    git push origin "HEAD:$branch" && exit 0
  fi
  git rebase --abort 2> /dev/null
  sleep $((try * ${PUSH_WAIT:-5}))
done

echo "::error::could not push after three tries"
exit 1
