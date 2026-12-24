#!/usr/bin/env bash
# The refreshes' last word on what they held back (update-data.yml, update-data-val-soccer.yml and
# update-data-sport.yml, the other sports' job): one open GitHub issue per file group a run held back, so a refresh that
# keeps serving an old copy is never silent.
#
#   scripts/refresh/held-back-issues.sh <sport> <group>...
#
# A refresh never fails over a group it holds back: a failed run pushes nothing, so nothing deploys (Workers Builds
# builds only what reaches main), and failing it would hold back the snapshot it did commit as well. The tests refusing
# a group put back the committed copy of it (scripts/refresh/restore-refused-files.sh,
# scripts/refresh/refresh-player-registry.sh, the Push step), and that committed copy is the known-good one the site
# keeps serving; git history holds every older one. What used to be missing was anyone hearing of it: the run went green
# with a warning annotation, and the rosters waited for a week (2026-11-24 to 12-01) before anyone looked. Now:
#
#   held back      opens "Data refresh held back: <sport> <group words>", or edits the open one's body (an edit
#                  sends no notification, so a group held back twice a day mails once), with this run's reason
#   accepted       closes the open one with a comment (which notifies: the refresh is flowing again) when this run
#                  committed the group, or fetched it and the tests accepted it unchanged
#   neither        (the group was not fetched this run: rosters outside the Monday morning run, a fetch that failed
#                  upstream) leaves an open issue as it is
#
# Per group G (its name upper-cased), from the workflow's step outputs:
#   HELD_G=true       this run put back the committed copy of the group
#   COMMITTED_G=true  this run committed and pushed the group
#   TRIED_G=true      this run fetched the whole group and it came out unchanged from the committed copy (a changed
#                     group clears the issue only through COMMITTED_G, which needs the push to have succeeded)
# and, when set, $HELD_BACK_DIR/<group>.txt is why (the scripts that hold a group back write it), and $RUN_URL the run.
#
# Bookkeeping only: the workflows run it with continue-on-error. Exit 1 only on a usage error or a failed gh call.
set -euo pipefail

sport="${1:?usage: scripts/refresh/held-back-issues.sh <sport> <group>...}"
shift
[ "$#" -gt 0 ] || { echo "usage: scripts/refresh/held-back-issues.sh <sport> <group>..." >&2; exit 1; }

words() {
  case "$1" in
    jv) echo "JV games" ;;
    freshman) echo "freshman games" ;;
    stats) echo "player stats" ;;
    rosters) echo "rosters" ;;
    *) echo "$1" ;;
  esac
}

flag() {
  local name="$1_$(echo "$2" | tr '[:lower:]-' '[:upper:]_')"
  [ "${!name:-}" = true ]
}

open_issue() {
  local title="$1"
  gh issue list --state open --limit 100 --search "in:title \"$title\"" --json number,title \
    --jq "map(select(.title == \"$title\")) | first | .number // empty"
}

run="${RUN_URL:-this run}"
now="$(date -u +'%Y-%m-%d %H:%M UTC')"

for group in "$@"; do
  what="$(words "$group")"
  title="Data refresh held back: $sport $what"
  number="$(open_issue "$title")"
  if flag HELD "$group"; then
    reason=''
    if [ -n "${HELD_BACK_DIR:-}" ] && [ -s "$HELD_BACK_DIR/$group.txt" ]; then
      reason="$(head -c 6000 "$HELD_BACK_DIR/$group.txt")"
    fi
    body="$(mktemp)"
    {
      echo "The $sport refresh held back the $what it fetched: the tests or the player registry refused them, so the"
      echo "site keeps serving the last committed copy, and the rest of the refresh was committed as usual."
      echo
      echo "**Latest run that held them back:** $run ($now)"
      echo
      echo "**Why**"
      echo
      echo '```'
      if [ -n "$reason" ]; then echo "$reason"; else echo "(no reason recorded: see the run's annotations)"; fi
      echo '```'
      echo
      echo "Fix the data or the test that refuses it. The next refresh that commits the $what closes this issue"
      echo "(scripts/refresh/held-back-issues.sh); a manual run of the workflow is the quickest way to get there."
    } > "$body"
    if [ -n "$number" ]; then
      gh issue edit "$number" --body-file "$body" >/dev/null
      echo "held back: $sport $what (issue #$number updated)"
    else
      gh issue create --title "$title" --body-file "$body" >/dev/null
      echo "held back: $sport $what (issue opened)"
    fi
    echo "::error title=Data refresh held back::the $sport $what were held back; the site keeps the committed copy (see the open issue \"$title\")"
  elif [ -n "$number" ] && { flag COMMITTED "$group" || flag TRIED "$group"; }; then
    if flag COMMITTED "$group"; then how="committed them"; else how="fetched them and the tests accepted them (unchanged from the committed copy)"; fi
    gh issue close "$number" --comment "Flowing again: $run ($now) $how." >/dev/null
    echo "accepted: $sport $what (issue #$number closed)"
  fi
done
