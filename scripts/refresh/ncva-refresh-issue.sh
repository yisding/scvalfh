#!/usr/bin/env bash
# The NCVA league refresh's last word (.github/workflows/update-data-ncva.yml): ONE GitHub issue, "NCVA league refresh",
# open while the refresh has something for a person, closed with a comment by the first run that has nothing, reopened,
# never opened twice, by a later run that has something new (the pattern of scripts/refresh/roster-check-issue.sh).
#
#   scripts/refresh/ncva-refresh-issue.sh
#
# From the workflow's step outputs, through env:
#   STATE     scripts/refresh/ncva-refresh.sh's verdict: failed, refused, private, no-age-groups, unchanged, written, flag-off,
#             withdrawn, held; empty when that step did not run to its end
#   GATE      the gate's result on the whole read: passed, failed, timed out, not run
#   WGATE     the gate's result on the withdrawal alone (STATE withdrawn): the same words
#   REGATE    the push step's gate after a rebase that moved the base: the same words; empty when the push did not run
#   COMMIT    the commit step's outcome (`failure`: the run is red, nothing was pushed)
#   PUSH      scripts/refresh/ncva-push.sh's state: pushed, withdrawn, already, held, conflict, failed; empty when nothing was
#             committed
#   HIDDEN    every public flag off in the files as read, by id; empty when none (shown in the body, never a reason alone)
#   CHANGE    what the refresh changed, one line (ids and counts)
#   REASON    a file saying why the run held or failed (its text holds the source's names: fenced)
#   RUN_URL   the run
#
# What the run found is one KIND, the first that applies:
#   commit-failed, push-failed, push-conflict, push-held     the commit or the push did not reach the branch
#   withdrawn-ungated    a withdrawal reached the branch past a gate that failed or did not finish (WGATE on the
#                        withdrawal alone, unless a re-gate after the rebase passed on the tree pushed; or REGATE after
#                        the rebase), or on a base no gate ran on (PUSH withdrawn): the withdrawn results leave the site;
#                        the branch's suite or build may be red
#   withdrawn            a withdrawal was committed alone and its gate passed: the rest of the read waits (why: below)
#   failed, refused, held, no-age-groups, flag-off           the refresh's own verdict (flag-off: the whole read, gated)
#   clear                private, unchanged, or written and pushed (a round that was never public is not a reason:
#                        it is in the run's summary only)
#   (none)               no verdict (STATE empty): the issue is left as it is, an unknown is not a clear
#
# The issue is the newest open one of exactly this title, else the newest closed one, among those the workflow's own
# identity opened (the Actions bot: `gh` gives its login as `app/github-actions`, and the filter takes `github-actions`
# and `github-actions[bot]` too); an issue a person opened under the title is never written. Its body ends with the kind
# as a hidden marker (`<!-- ncva-kind: held -->`), and the LAST marker in the body is the one read (the fenced reason
# comes before it, and `<!--` in the reason is broken before it is fenced), so each run knows what the issue last said:
#   no issue                      a kind that is not clear opens it
#   open, same kind               the body is edited (no notification: nothing new happened)
#   open, another kind            a comment says what changed (a comment notifies), then the body is edited
#   open, clear                   the marker becomes `clear`, then the issue is closed with a comment
#   closed, clear, marker not clear   the body is rewritten with the marker `clear` (no comment, not reopened), so the
#                                 next finding of any kind reopens it and notifies (item 8's second review)
#   closed, marker == the kind    left closed: a person closed it while this kind stood, and the same state is no news
#                                 (run after run, with no clear run between)
#   closed, another kind          reopened, a comment added, its body rewritten
#
# The body, which carries the new kind's marker, is written LAST, after the reopen and the comment (the pull request's
# review): a reopen or a comment that fails leaves the old marker, so the next run sees the kind as new again and
# retries the reopen and the comment. Written first, a failed reopen would leave a closed issue marked with the new kind
# (read next time as a person's close of that kind: silence), and a failed comment would leave a marker that makes
# every later run edit only (no notification ever sent). The cost: a comment can be posted twice, when the comment
# succeeded and the body edit after it failed.
#
# The reason's text comes from the fetch's log, which holds team and club names from a public site: it is fenced by
# scripts/refresh/fenced-block.sh (a fence no name in it can close, control characters stripped), cut at 20,000 bytes; no comment
# carries it. Bookkeeping only: the workflow runs it with continue-on-error, from the default branch only. Exit 1 only on a
# failed gh call.
set -euo pipefail

title="NCVA league refresh"
run="${RUN_URL:-this run}"
now="$(date -u +'%Y-%m-%d %H:%M UTC')"
fenced="$(dirname "$0")/fenced-block.sh"
state="${STATE:-}"
gate="${GATE:-}"
wgate="${WGATE:-}"
regate="${REGATE:-}"
push="${PUSH:-}"
commit="${COMMIT:-}"
hidden="${HIDDEN:-}"

# "<number> <state> <kind>" of the issue of exactly this title: the newest open one, else the most recent closed one;
# <kind> is its body's marker, `none` when it has none.
found="$(gh issue list --state all --limit 100 --search "in:title \"$title\"" --json number,title,state,body,author \
  --jq "map(select(.title == \"$title\" and ((.author.login // \"\") | test(\"^(app/)?github-actions(\\\\[bot\\\\])?$\")))) | sort_by(.number) | (map(select(.state == \"OPEN\")) | last) // last | select(. != null) | \"\(.number) \(.state) \(([(.body // \"\") | scan(\"<!-- ncva-kind: ([a-z-]+) -->\")] | last | .[0]?) // \"none\")\"")"
number='' issue_state='' marked=''
read -r number issue_state marked <<< "$found" || true

kind=''
if [ "$commit" = failure ]; then kind='commit-failed'
elif [ "$push" = failed ]; then kind='push-failed'
elif [ "$push" = conflict ]; then kind='push-conflict'
elif [ "$push" = held ]; then kind='push-held'
elif [ "$push" = withdrawn ]; then kind='withdrawn-ungated'
elif { [ "$regate" = failed ] || [ "$regate" = 'timed out' ]; } && [ "$push" = pushed ]; then kind='withdrawn-ungated'
# A withdrawal alone whose own gate failed, then rebased, gated again and passed: the tree pushed passed (the pull
# request's review). Without a re-gate after it, a failed first gate stands.
elif [ "$state" = withdrawn ] && [ "$wgate" != passed ] && ! { [ "$push" = pushed ] && [ "$regate" = passed ]; }; then kind='withdrawn-ungated'
else
  case "$state" in
    failed | refused | held | no-age-groups | flag-off | withdrawn) kind="$state" ;;
    private | unchanged) kind=clear ;;
    written) case "$push" in pushed | already) kind=clear ;; *) kind='' ;; esac ;;
    *) kind='' ;;
  esac
fi

headline() {
  case "$1" in
    commit-failed) echo "**The commit failed** (git commit; the run is red): nothing was pushed, and the site keeps the committed file." ;;
    push-failed) echo "**The commit could not be pushed** (the run is red): the branch keeps the file before it." ;;
    push-conflict) echo "**The commit was not pushed: a commit to the same event file reached the branch during the run** (a person's, most likely). The branch's file stands; the next run reads the source again on top of it." ;;
    push-held) echo "**The commit was not pushed:** the branch moved during the run, and the push was held (why: below; the gate or the install before it failed on the rebased tree, the branch moved again after the run's one gate, or a withdrawal alone could not go out on the new base). The branch keeps the file before it; the next run reads the source again." ;;
    withdrawn-ungated) echo "**A public flag that was on is now off, and its withdrawal went out past a gate that did not pass** (the gate on the whole read: \`${gate:-not run}\`; on the withdrawal alone: \`${wgate:-not run}\`; after the rebase: \`${regate:-not run}\`). Only the withdrawal reached the branch, so the withdrawn results leave the site, and the branch's suite or build may now be red: a person fixes it. The rest of the read waits for the next run's gate. If the build itself fails, the deploy fails too and the site still shows them (the Workers Builds check on the commit says so)." ;;
    withdrawn) echo "**A public flag that was on is now off: its withdrawal was committed alone** (${CHANGE:-see the run}). The gate passed on it; the rest of the read was not committed and waits for the next run's gate (why: below)." ;;
    failed) echo "**The fetch failed.** Nothing was committed; the site keeps the committed file." ;;
    refused) echo "**The fetch refused the read.** Nothing was committed; the site keeps the committed file." ;;
    held) echo "**The refreshed file was held back:** the gate (the whole suite, then the volleyball Worker and its checks) failed on it, so it was not committed." ;;
    no-age-groups) echo "**The event's public flag is on, but it lists no age group the site keeps yet.** Nothing was written." ;;
    flag-off) echo "**A public flag that was on is now off.** The file was committed with that flag's results left out (${CHANGE:-see the run}); the pages stop showing them on the next build. When the NCVA turns it back on, the next refresh restores them." ;;
    *) echo "**The refresh ended as: ${state:-unknown}.**" ;;
  esac
}

if [ -z "$kind" ]; then
  echo "ncva refresh: no verdict${number:+; issue #$number left as it is}"
  exit 0
fi

if [ "$kind" = clear ]; then
  body="$(mktemp)"
  trap 'rm -f "$body"' EXIT
  {
    echo "Closed: $run ($now) found nothing for a person."
    echo
    echo "<!-- ncva-kind: clear -->"
  } > "$body"
  if [ -n "$number" ] && [ "$issue_state" = OPEN ]; then
    gh issue edit "$number" --body-file "$body" > /dev/null
    gh issue close "$number" --comment "Clear: $run ($now) ended ${state}${CHANGE:+ (${CHANGE})}." > /dev/null
    echo "ncva refresh: issue #$number closed"
  elif [ -n "$number" ] && [ "$marked" != clear ]; then
    # A person closed it on a kind: a clear run ends that kind, so the next finding of any kind reopens it (an edit
    # sends no notification).
    gh issue edit "$number" --body-file "$body" > /dev/null
    echo "ncva refresh: nothing for a person; closed issue #$number marked clear"
  else
    echo "ncva refresh: nothing for a person${number:+; issue #$number left as it is}"
  fi
  exit 0
fi

if [ -n "$number" ] && [ "$issue_state" != OPEN ] && [ "$marked" = "$kind" ]; then
  echo "ncva refresh: ${kind} again; issue #$number was closed by a person while it said so, and stays closed"
  exit 0
fi

body="$(mktemp)"
comment="$(mktemp)"
safe="$(mktemp)"
trap 'rm -f "$body" "$comment" "$safe"' EXIT
{
  echo "The twice-daily refresh of the NCVA league's event file (data/volleyball/ncva-*.json; README, \"The NCVA league refresh\") has something for a person."
  echo
  echo "**Latest run:** $run ($now)"
  echo
  headline "$kind"
  if [ -n "$hidden" ]; then
    echo
    echo "**Public flags off in the file as read:** ${hidden}. The read withheld their results (the schedule and the teams stay); the headline above says whether that reached the branch, and so the pages."
  fi
  if [ -s "${REASON:-}" ]; then
    echo
    echo "**Why**"
    echo
    # `<!--` broken first, so no name in the reason can open a comment or forge the kind's marker.
    sed 's/<!--/<!- -/g' "$REASON" > "$safe"
    bash "$fenced" "$safe" 20000
  fi
  echo
  echo "Each run edits this issue; a run that finds something of another kind comments (which notifies), and the first run that finds nothing closes it (scripts/refresh/ncva-refresh-issue.sh)."
  echo
  echo "<!-- ncva-kind: ${kind} -->"
} > "$body"
{
  echo "Now: $(headline "$kind")"
  echo
  echo "$run ($now)"
} > "$comment"

if [ -z "$number" ]; then
  gh issue create --title "$title" --body-file "$body" > /dev/null
  echo "ncva refresh: issue opened (${kind})"
elif [ "$issue_state" != OPEN ]; then
  # The new kind's marker last (see the header): reopen, comment, then the body.
  gh issue reopen "$number" > /dev/null
  gh issue comment "$number" --body-file "$comment" > /dev/null
  gh issue edit "$number" --body-file "$body" > /dev/null
  echo "ncva refresh: issue #$number reopened (${kind})"
elif [ "$marked" != "$kind" ]; then
  gh issue comment "$number" --body-file "$comment" > /dev/null
  gh issue edit "$number" --body-file "$body" > /dev/null
  echo "ncva refresh: issue #$number updated, ${marked} to ${kind}, with a comment"
else
  gh issue edit "$number" --body-file "$body" > /dev/null
  echo "ncva refresh: issue #$number updated (${kind} again)"
fi
