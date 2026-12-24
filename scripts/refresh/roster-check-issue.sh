#!/usr/bin/env bash
# The weekly roster check's last word (.github/workflows/update-club-rosters-volleyball.yml): ONE GitHub issue, open
# while the check has something for a person, edited in place on every run that still has it, closed with a comment when
# a run finds nothing, and reopened (the same issue, never a second one) by the next run that has something again. The
# pattern of scripts/refresh/held-back-issues.sh (an edit sends no notification, so a finding that stays for a month
# mails once; the close comment mails once more), for the two reports of the check:
#
#   scripts/refresh/roster-check-issue.sh <sport>
#
# The title is "Club roster check: <sport>", found by that exact title in any state among the issues the workflow's own
# identity opened; the most recent such issue is the one.
# From the workflow's step outputs, through env:
#   HELD=true         the run did not refresh the copy (the fetch failed, the stale citations could not be written, the
#                     full suite or the sanity check refused it): the committed copy was put back and nothing was
#                     committed
#   PUSH              what became of a refreshed copy the run committed: `pushed`; `held` (the branch moved during the
#                     run, and after the rebase the suite refused the result: nothing pushed); `failed` (three pushes
#                     failed: the run is red); empty when nothing was committed
#   COMMIT            the commit step's outcome: `failure` (git commit failed after the copy passed: the run is red) is
#                     said like a failed push and never closes the issue; `success`, `skipped` or empty otherwise
#   ALREADY=true      the rebase dropped the run's commit: upstream already held the refresh (PUSH is then `pushed`)
#   RESTORED=false    the committed copy could not be put back: the reports are of the refetched copy, not the committed
#                     one
#   HELD_REASON       a file saying why the copy was held (HELD, or PUSH=held)
#   *_ROWS_REBASED    the counts below again, of the tree pushed, when the push step ran the reports after a rebase;
#                     they win
#   MOVED_ROWS        the current ties' findings of the moved-ties report (pnpm moved-club-ties:volleyball), a number;
#                     empty when the report did not run
#   PAST_ROWS, CARRIED_ROWS
#                     the findings of ties that are not current (stored, nothing to do), and the ties resting on a
#                     carried-forward roster (owner decision, 2026-12-12): in the report text, never a reason to open
#                     the issue or keep it open; a number, or empty
#   COMPARE_ROWS      the comparison's matches clubs.json does not cite yet, a number; empty when the report did not run
#   MOVED_REPORT, COMPARE_REPORT   files holding the two reports' text
#   CHANGE            the one line saying what the refresh changed
#   RUN_URL           the run
#
#   something to read   (HELD, PUSH held or failed, or a report has rows)
#                       opens the issue, reopens the closed one, or edits it
#   all clear           (not held, commit not failed, pushed or unchanged, both reports ran, no rows)
#                       closes the open one
#   a report did not run, nothing held
#                       leaves the issue as it is: an unknown is not a clear
#
# A report's text comes from a public site, so it is fenced by scripts/refresh/fenced-block.sh (a fence no name in it
# can close, control characters stripped). An issue's body is capped at 65,536 characters, so each report is cut on a
# line boundary at 25,000 bytes, saying so; the run's summary holds the whole of both. Bookkeeping only: the workflow
# runs it with continue-on-error. Exit 1 only on a usage error or a failed gh call.
set -euo pipefail
MOVED_ROWS="${MOVED_ROWS_REBASED:-${MOVED_ROWS:-}}"
PAST_ROWS="${PAST_ROWS_REBASED:-${PAST_ROWS:-}}"
CARRIED_ROWS="${CARRIED_ROWS_REBASED:-${CARRIED_ROWS:-}}"
COMPARE_ROWS="${COMPARE_ROWS_REBASED:-${COMPARE_ROWS:-}}"

sport="${1:?usage: scripts/refresh/roster-check-issue.sh <sport>}"
title="Club roster check: $sport"
run="${RUN_URL:-this run}"
now="$(date -u +'%Y-%m-%d %H:%M UTC')"
fenced="$(dirname "$0")/fenced-block.sh"

# "<number> <state> <open issues of the title>" of the issue of exactly this title that the workflow's own identity
# opened (the Actions bot: gh gives its login as `app/github-actions`; `github-actions` and `github-actions[bot]` are
# taken too): the newest open one, else the most recent closed one; empty when there is none. An issue a person opened
# under the title is never written. Two open ones of the bot's: the newest is the one, and the log says so.
found="$(gh issue list --state all --limit 100 --search "in:title \"$title\"" --json number,title,state,author \
  --jq "map(select(.title == \"$title\" and ((.author.login // \"\") | test(\"^(app/)?github-actions(\\\\[bot\\\\])?$\")))) | sort_by(.number) | map(select(.state == \"OPEN\")) as \$opened | (\$opened | last) // last | select(. != null) | \"\(.number) \(.state) \(\$opened | length)\"")"
read -r number state open <<< "$found" || true
if [ "${open:-0}" -gt 1 ]; then echo "club roster check: $sport ($open open issues carry the title; #$number, the newest, is the one this run writes)"; fi

isnum() { [[ "${1:-}" =~ ^[0-9]+$ ]]; }
# A count as the heading shows it: a number, or "did not run".
shown() { if isnum "${1:-}"; then echo "$1"; else echo "did not run"; fi; }
rows() { if isnum "${1:-}"; then echo "$1"; else echo 0; fi; }
moved="$(rows "${MOVED_ROWS:-}")"
compared="$(rows "${COMPARE_ROWS:-}")"
ran=true
isnum "${MOVED_ROWS:-}" && isnum "${COMPARE_ROWS:-}" || ran=false
push="${PUSH:-}"
commit="${COMMIT:-}"

reason() { bash "$fenced" "${HELD_REASON:-}" 6000 "(no reason recorded: see the run's log)"; }
# A report's text: a report that ran (its row count is a number) and printed nothing is not one that did not run.
report() { # <file> <rows>
  if isnum "${2:-}"; then bash "$fenced" "${1:-}" 25000 "(the report ran and printed nothing)"; else bash "$fenced" "${1:-}" 25000; fi
}

if [ "${HELD:-}" = true ] || [ "$commit" = failure ] || [ "$push" = held ] || [ "$push" = failed ] || [ "$moved" -gt 0 ] || [ "$compared" -gt 0 ]; then
  body="$(mktemp)"
  trap 'rm -f "$body"' EXIT
  {
    echo "The weekly check of the $sport club rosters (data/$sport/club-rosters.json, DATA-SOURCES §1.17) has something for a person."
    echo "It writes no tie: each row below is for someone to read and, where it is right, to change in data/$sport/clubs.json."
    echo "A tie named under the first heading is recorded in the copy's staleCitations, so the test suite stays green; moving or"
    echo "removing the tie in clubs.json is what clears it (the next weekly run drops the record)."
    echo
    echo "**Latest run:** $run ($now)"
    echo
    if [ "${HELD:-}" = true ] && [ "${RESTORED:-}" = false ]; then
      echo "**The copy was not refreshed, and the committed copy could not be put back.** Nothing was committed; the reports below read the REFETCHED copy, which the working tree still held."
      echo
      reason
      echo
    elif [ "${HELD:-}" = true ]; then
      echo "**The copy was not refreshed.** The committed copy was put back and nothing was committed; the reports below read the committed copy."
      echo
      reason
      echo
    elif [ "$commit" = failure ]; then
      echo "**The refreshed copy passed the suite but could not be committed** (git commit failed; the run is red: see its log). Nothing was"
      echo "pushed; the reports below are of that uncommitted copy (${CHANGE:-see the run}). The next weekly run reads the source again."
      echo
    elif [ "$push" = held ]; then
      echo "**The refreshed copy was committed in this run but not pushed.** The branch moved during the run, and the copy rebased onto it was"
      echo "refused, so nothing was pushed; the reports below are of that unpushed copy (${CHANGE:-see the run}). The next weekly run reads the source again."
      echo
      reason
      echo
    elif [ "$push" = failed ]; then
      echo "**The refreshed copy was committed in this run but could not be pushed** (three tries; the run is red: see its log). The reports"
      echo "below are of that unpushed copy (${CHANGE:-see the run}); the committed copy on the branch is the one before it."
      echo
    elif [ "$push" = pushed ] && [ "${ALREADY:-}" = true ]; then
      echo "**The branch already held this refresh** (the rebase dropped the run's commit as already applied): ${CHANGE:-see the run}."
      echo
    elif [ "$push" = pushed ]; then
      echo "**The copy was refreshed and committed:** ${CHANGE:-see the run}."
      echo
    else
      echo "**The copy was read and had not changed** (${CHANGE:-nothing committed})."
      echo
    fi
    echo "**Current ties whose cited league roster no longer backs them ($(shown "${MOVED_ROWS:-}")); past ties stored in the copy: $(shown "${PAST_ROWS:-}"); ties resting on a carried-forward roster: $(shown "${CARRIED_ROWS:-}") (neither of the last two is a reason to keep this open)**"
    echo
    report "${MOVED_REPORT:-}" "${MOVED_ROWS:-}"
    echo
    echo "**Matches clubs.json does not cite yet ($(shown "${COMPARE_ROWS:-}"); pnpm compare-club-rosters:$sport)**"
    echo
    report "${COMPARE_REPORT:-}" "${COMPARE_ROWS:-}"
    echo
    echo "This issue is edited in place by each weekly run, closed by the first run that finds both reports empty, and reopened by the next run that finds something (scripts/refresh/roster-check-issue.sh)."
  } > "$body"
  if [ -n "$number" ]; then
    # The body first: a failure between the two never leaves a reopened issue showing an old body.
    gh issue edit "$number" --body-file "$body" >/dev/null
    if [ "$state" != OPEN ]; then
      gh issue reopen "$number" >/dev/null
      verb=reopened
    else
      verb=updated
    fi
    echo "club roster check: $sport (issue #$number $verb)"
  else
    gh issue create --title "$title" --body-file "$body" >/dev/null
    echo "club roster check: $sport (issue opened)"
  fi
elif [ "$ran" = true ] && [ -n "$number" ] && [ "$state" = OPEN ]; then
  gh issue close "$number" --comment "Clear: $run ($now) read the copy and both reports are empty (no current tie cites a roster that no longer backs it, and no roster match waits for a tie)." >/dev/null
  echo "club roster check: $sport (issue #$number closed)"
else
  echo "club roster check: $sport (nothing to report${number:+; issue #$number left as it is})"
fi
