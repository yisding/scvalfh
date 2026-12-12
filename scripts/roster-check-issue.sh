#!/usr/bin/env bash
# The weekly roster check's last word (.github/workflows/update-club-rosters-volleyball.yml): ONE open GitHub issue
# while the check has something for a person, edited in place on every run that still has it, closed with a comment
# when a run finds nothing. The pattern of scripts/held-back-issues.sh (an edit sends no notification, so a finding that
# stays for a month mails once; the close comment mails once more), for the two reports of the check:
#
#   scripts/roster-check-issue.sh <sport>
#
# The title is "Club roster check: <sport>". From the workflow's step outputs, through env:
#   HELD=true         the run did not refresh the copy (the fetch failed, the tests or the sanity check refused it): the
#                     committed copy was put back and nothing was committed. HELD_REASON is a file saying why
#   CARRIED_ROWS      the ties resting on a carried-forward roster (owner decision, 2026-12-12): in the report text, never a reason to
#                     open the issue or keep it open; a number, or empty
#   MOVED_ROWS        the moved-ties report's findings (pnpm moved-club-ties:volleyball), a number; empty when the report did not run
#   COMPARE_ROWS      the comparison's matches clubs.json does not cite yet, a number; empty when the report did not run
#   MOVED_REPORT, COMPARE_REPORT   files holding the two reports' text
#   COMMITTED=true    this run committed and pushed the refreshed copy
#   CHANGE            the one line saying what the refresh changed
#   RUN_URL           the run
#
#   something to read   (HELD, or either report has rows)    opens the issue, or edits the open one's body
#   all clear           (not HELD, both reports ran, no rows)  closes the open one with a comment
#   a report did not run, nothing held                        leaves an open issue as it is: an unknown is not a clear
#
# An issue's body is capped at 65,536 characters, so each report is cut at 25,000 bytes here; the run's summary holds
# the whole of both. Bookkeeping only: the workflow runs it with continue-on-error. Exit 1 only on a usage error or a
# failed gh call.
set -euo pipefail

sport="${1:?usage: scripts/roster-check-issue.sh <sport>}"
title="Club roster check: $sport"
run="${RUN_URL:-this run}"
now="$(date -u +'%Y-%m-%d %H:%M UTC')"

number="$(gh issue list --state open --limit 100 --search "in:title \"$title\"" --json number,title \
  --jq "map(select(.title == \"$title\")) | first | .number // empty")"

rows() { [[ "${1:-}" =~ ^[0-9]+$ ]] && echo "$1" || echo 0; }
moved="$(rows "${MOVED_ROWS:-}")"
compared="$(rows "${COMPARE_ROWS:-}")"
ran=true
[[ "${MOVED_ROWS:-}" =~ ^[0-9]+$ && "${COMPARE_ROWS:-}" =~ ^[0-9]+$ ]] || ran=false

section() { # <heading> <file>
  echo "**$1**"
  echo
  echo '```'
  if [ -s "${2:-/dev/null}" ]; then head -c 25000 "$2"; else echo "(the report did not run: see the run's log)"; fi
  echo '```'
  echo
}

if [ "${HELD:-}" = true ] || [ "$moved" -gt 0 ] || [ "$compared" -gt 0 ]; then
  body="$(mktemp)"
  {
    echo "The weekly check of the $sport club rosters (data/$sport/club-rosters.json, DATA-SOURCES §1.17) has something for a person."
    echo "It writes no tie: each row below is for someone to read and, where it is right, to change in data/$sport/clubs.json."
    echo "A tie named under the first heading is recorded in the copy's staleCitations, so the test suite stays green; moving or"
    echo "removing the tie in clubs.json is what clears it (the next weekly run drops the record)."
    echo
    echo "**Latest run:** $run ($now)"
    echo
    if [ "${HELD:-}" = true ]; then
      echo "**The copy was not refreshed.** The committed copy was put back and nothing was committed; the reports below read the committed copy."
      echo
      echo '```'
      if [ -n "${HELD_REASON:-}" ] && [ -s "$HELD_REASON" ]; then head -c 6000 "$HELD_REASON"; else echo "(no reason recorded: see the run's log)"; fi
      echo '```'
      echo
    elif [ "${COMMITTED:-}" = true ]; then
      echo "**The copy was refreshed and committed:** ${CHANGE:-see the run}."
      echo
    else
      echo "**The copy was read and had not changed** (${CHANGE:-nothing committed})."
      echo
    fi
    section "Ties whose cited league roster no longer lists the player ($moved); ties resting on a carried-forward roster: ${CARRIED_ROWS:-not known} (owner decision: they stand, and are no reason to keep this open)" "${MOVED_REPORT:-}"
    section "Matches clubs.json does not cite yet ($compared; pnpm compare-club-rosters:$sport)" "${COMPARE_REPORT:-}"
    echo "This issue is edited in place by each weekly run and closed by the first run that finds both reports empty (scripts/roster-check-issue.sh)."
  } > "$body"
  if [ -n "$number" ]; then
    gh issue edit "$number" --body-file "$body" >/dev/null
    echo "club roster check: $sport (issue #$number updated)"
  else
    gh issue create --title "$title" --body-file "$body" >/dev/null
    echo "club roster check: $sport (issue opened)"
  fi
elif [ "$ran" = true ] && [ -n "$number" ]; then
  gh issue close "$number" --comment "Clear: $run ($now) read the copy and both reports are empty (no tie cites a roster that dropped its player, and no roster match waits for a tie)." >/dev/null
  echo "club roster check: $sport (issue #$number closed)"
else
  echo "club roster check: $sport (nothing to report${number:+; issue #$number left as it is})"
fi
