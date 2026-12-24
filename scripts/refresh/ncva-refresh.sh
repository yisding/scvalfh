#!/usr/bin/env bash
# The NCVA league refresh's one decision (.github/workflows/update-data-ncva.yml; docs/MULTI-SPORT.md, "Club volleyball
# on the volleyball build", item 8): read the registry's current events (`pnpm fetch-ncva`, scripts/refresh/fetch-ncva.ts),
# decide what the run commits, gate it, and put back whatever it does not commit. It commits nothing itself: it says
# what to commit in the step's outputs, and the workflow's next steps commit, push and report.
#
#   scripts/refresh/ncva-refresh.sh            (from the repository's root, in a checkout of the branch's tip)
#
# What it does:
#   1. `pnpm --silent fetch-ncva --status <file> --withdrawals <dir>`, bounded by FETCH_TIMEOUT. With no --event the fetch
#      reads the registry's `current` entries only (the 2027 league), never the archive. It writes an event file only
#      when a shown fact changed (its content key: everything but the read's time, `fetchedAt`), whole or not at all, and
#      nothing while an event's public flag has never been on. A file written with a flag that was on now off also has
#      its withdrawal alone in <dir> (src/ingest/ncva/ncva-event.ts `withdrawalOnly`: the committed file with only the newly
#      withheld results and standings taken out). Its log holds the source's names: it goes to a file, and only ever
#      into a summary or an issue through scripts/refresh/fenced-block.sh. The status file holds ids and counts.
#   2. The verdict, from the fetch's status, its exit code and git. Each event file is decided from the status: a
#      WITHDRAWAL is an event `written` with `flagsTurnedOff` > 0, never read from the exit code alone.
#        failed          the fetch did not finish (exit 124/137 at the bound, an exit but 0, 1 or 3, no status,
#                        `completed` false); its status names no event, or an outcome this script does not know; its exit
#                        is not the one the status calls for (1 with a refusal, else 3 with a withdrawal, else 0); what
#                        changed in the work tree is not what the status says was written; or a withdrawal alone is
#                        missing, or could not be put in place (an event file not put back, a copy that failed: never
#                        a withdrawal committed half made)
#        refused         the fetch refused an event's read (exit 1, the status names it `refused`) and no other event
#                        withdrew anything: nothing committed
#        private         nothing written: every current event's public flag has never been on (the state before launch)
#        no-age-groups   nothing written: the flag is on and no age group the registry keeps is listed yet
#        unchanged       nothing written: no fact of the file changed since the committed one
#        written         a file changed, and the gate passed on the tree to be committed
#        flag-off        as written, with a withdrawal among the files: the whole read passed the gate and is committed
#        withdrawn       a withdrawal, and the gate failed or did not finish on the whole read (or another event's read
#                        was refused): each withdrawal is committed ALONE, whatever the gate says on it; the rest waits
#        held            a file changed, no withdrawal, and the gate failed or did not finish on it
#   3. The gate, for a file that changed: scripts/refresh/ncva-gate.sh, the WHOLE suite (`pnpm test`) and then the volleyball
#      Worker with its four checks, on exactly the tree to be committed, so a commit of this run never turns the branch
#      red but for a withdrawal: the schema test, the registry's, the join check of item 4 (tests/domain/clubs/club-teams.test.ts:
#      every tie citing a row of the new file must find a team of the tie's club), every page test that reads the file,
#      and the built pages. A failed gate holds the file (a person settles a join the new data breaks: README, "The NCVA
#      league refresh"). Only the withdrawal itself is exempt (item 8's review, B1, narrowed by its second review): the
#      other event files are put back, each withdrawal is replaced by its withdrawal alone, the gate runs on that tree
#      and is reported (`wgate`), and it is committed whatever that says; the issue says the branch is red when it failed.
#   4. Anything not to be committed is put back: a tracked event file by `git checkout`, a new one removed, so the
#      work tree holds no event file the run did not decide to commit.
#
# Every log (the fetch's, the suite's, the build's) is printed between `::stop-commands::<token>` and `::<token>::`, a
# random token per run, so no name from the source is read by the runner as a workflow command (review S3). The one
# annotation is printed after the fetch's log, outside it: a `::warning` naming each event with a flag turned off by its
# id and count only, each checked as digits.
#
# Outputs (one `key=value` line each, appended to $GITHUB_OUTPUT; no value is the source's text):
#   state        the verdict above
#   commit       true when the files below are to be committed
#   files        the event files to commit, repository paths, space-separated
#   change       one line for the commit message and the summary: `<key> <season>: <scored> of <matches> matches
#                scored` for each event committed (the withdrawal alone's counts for `withdrawn`), `; `-separated
#   hidden       every public flag off in the files as read, by id (`event 2585, round 12345`); empty when none
#   fetch        the fetch's exit code
#   gate         the gate on the whole read: `passed`, `failed`, `timed out` or `not run`
#   wgate        the gate on the withdrawal alone, the same words (`not run` but for `withdrawn`)
#   withdrawals  the committed event files that withdraw results (flag-off, withdrawn): scripts/refresh/ncva-push.sh falls back
#                to their withdrawal alone, $RUNNER_TEMP/ncva-withdrawal/<name>, when the gate fails after a rebase
#   wchange      the withdrawal alone's counts, as `change`; empty with no withdrawal
#   restored     false when a file could not be put back (the work tree then holds what the fetch wrote)
# and $RUNNER_TEMP/ncva-reason.txt (why the run held, withdrew alone or failed, with the fetch log's last lines) and
# $RUNNER_TEMP/ncva-fetch.log (the whole log). Exit 0 always but for a usage error: the verdict is in the outputs.
#
# Env: GITHUB_OUTPUT, RUNNER_TEMP (required); FETCH_TIMEOUT (default 20m); SUITE_TIMEOUT and BUILD_TIMEOUT (the gate's).
set -uo pipefail

out="${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"
tmp="${RUNNER_TEMP:?RUNNER_TEMP is required}"
fetch_timeout="${FETCH_TIMEOUT:-20m}"
log="$tmp/ncva-fetch.log"
status="$tmp/ncva-status.json"
wdir="$tmp/ncva-withdrawal"
reason="$tmp/ncva-reason.txt"
dir=data/volleyball
: > "$reason"
rm -f "$status"

# The event files that differ from HEAD in the work tree (changed, or new and untracked), sorted.
changed_files() {
  git status --porcelain --untracked-files=all -- "$dir" | sed -n 's/^.. //p' | grep -E '^data/volleyball/ncva-[^/]*\.json$' | LC_ALL=C sort || true
}

# Put back every event file that differs from HEAD, a withdrawal's included, and remove any copy a withdrawal alone
# left beside its file; prints true when the work tree then holds none.
restore() {
  local f
  rm -f -- "$dir"/.ncva-*.withdrawal.tmp
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    if git ls-files --error-unmatch -- "$f" > /dev/null 2>&1; then
      git checkout -- "$f" 2> /dev/null || git show "HEAD:$f" > "$f" 2> /dev/null || true
    else
      rm -f -- "$f"
    fi
  done <<< "$(changed_files)"
  if [ -z "$(changed_files)" ]; then echo true; else echo false; fi
}

# The fetch's last lines, for the reason file (fenced wherever it is shown: they hold the source's names).
log_tail() {
  echo ""
  echo "The fetch's last lines (pnpm fetch-ncva):"
  tail -n 30 "$log" 2> /dev/null || echo "(no log)"
}

# A log printed with workflow commands off: the token is random, so no name in the log can turn them back on.
show() {
  local token
  token="$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')"
  echo "::stop-commands::${token}"
  cat "$1" 2> /dev/null || true
  echo "::${token}::"
}

fetch=0
rm -rf -- "$wdir"
timeout -k 30s "$fetch_timeout" pnpm --silent fetch-ncva --status "$status" --withdrawals "$wdir" > "$log" 2>&1 || fetch=$?
show "$log"

completed=false
if [ -s "$status" ]; then completed="$(jq -r '.completed == true' "$status" 2> /dev/null || echo false)"; fi
outcomes="$(jq -r '.events[].outcome' "$status" 2> /dev/null || true)"
written="$(jq -r '.events[] | select(.outcome == "written") | .file' "$status" 2> /dev/null | LC_ALL=C sort || true)"
# The withdrawals, per event file from the status (never from the exit code alone): written, with a flag that was on
# now off. Each has its withdrawal alone in $wdir, under the event file's name.
withdrawals="$(jq -r '.events[] | select(.outcome == "written" and .flagsTurnedOff > 0) | .file' "$status" 2> /dev/null | LC_ALL=C sort || true)"
others="$(LC_ALL=C comm -23 <(printf '%s\n' "$written" | grep -v '^$' || true) <(printf '%s\n' "$withdrawals" | grep -v '^$' || true))"
hidden="$(jq -r '[.events[].hidden[]] | join(", ")' "$status" 2> /dev/null || true)"
change="$(jq -r '[.events[] | select(.outcome == "written") | "\(.key) \(.season): \(.scored) of \(.matches) matches scored"] | join("; ")' "$status" 2> /dev/null || true)"
wchange="$(jq -r '[.events[] | select(.outcome == "written" and .flagsTurnedOff > 0) | "\(.key) \(.season): \(.withdrawal.scored) of \(.withdrawal.matches) matches scored"] | join("; ")' "$status" 2> /dev/null || true)"
# Outcomes the fetch has no word for here (a new one, or none at all) are a failure, never a quiet run (review S5).
unknown="$(grep -vxE 'private|no-age-groups|unchanged|written|refused' <<< "$outcomes" | grep -v '^$' | LC_ALL=C sort -u | tr '\n' ' ' || true)"
files="$(changed_files)"
refused=false
grep -qx refused <<< "$outcomes" && refused=true
# The exit code the status calls for: 1 with a refusal, else 3 with a withdrawal, else 0. Anything else is a failure.
expected=0
if [ "$refused" = true ]; then expected=1; elif [ -n "$withdrawals" ]; then expected=3; fi
missing=''
while IFS= read -r f; do
  [ -z "$f" ] || [ -s "$wdir/$(basename -- "$f")" ] || missing+="$f "
done <<< "$withdrawals"

# One ::warning for the run's annotations, outside the fetch's stopped log: ids and counts only, each checked as digits
# (item 8's second review). The names are in the fetch's log.
if [ "$completed" = true ]; then
  flags="$(jq -r '.events[] | select(.outcome == "written" and .flagsTurnedOff > 0) | "\(.eventId) \(.flagsTurnedOff)"' "$status" 2> /dev/null || true)"
  said=''
  while read -r id n rest; do
    if [[ "${id:-}" =~ ^[0-9]+$ ]] && [[ "${n:-}" =~ ^[0-9]+$ ]] && [ -z "${rest:-}" ]; then said+="${said:+, }event ${id} (${n} flag(s))"; fi
  done <<< "$flags"
  [ -z "$said" ] || echo "::warning title=NCVA public flag turned off::${said}: a public flag that was on is off now; its results leave the file (the run's summary and the issue say what was committed)"
fi

refused_reason() {
  echo "pnpm fetch-ncva refused the read (exit ${fetch}): the committed file stays as it was. It refuses a read that drops a"
  echo "scored match, or loses standings lines, matches or team rows past its allowance (scripts/refresh/fetch-ncva.ts). A person"
  echo "looks at the source; if the loss is real, runs it by hand with --allow-dropped-scores or --allow-losses and commits"
  echo "(README, \"The NCVA league refresh\")."
}

# Put back one event file: a tracked one from HEAD, a new one removed. Fails when it could not.
put_back() {
  if git ls-files --error-unmatch -- "$1" > /dev/null 2>&1; then
    git checkout -- "$1" 2> /dev/null
  else
    rm -f -- "$1"
  fi
}

# Put a withdrawal alone in place of its event file, whole: a copy beside it, renamed over it. Fails when it could not.
install_alone() {
  local new
  new="$(dirname -- "$1")/.$(basename -- "$1").withdrawal.tmp"
  if cp -- "$wdir/$(basename -- "$1")" "$new" && mv -- "$new" "$1"; then return 0; fi
  rm -f -- "$new"
  return 1
}

# The gate (scripts/refresh/ncva-gate.sh) on the work tree, its logs to the step's log: sets $result to passed, failed or timed
# out (a variable, not a command substitution, so the logs are never captured).
run_gate() { # <failure-file>
  local code=0
  bash "$(dirname "$0")/ncva-gate.sh" "$1" || code=$?
  case "$code" in 0) result=passed ;; 124) result='timed out' ;; *) result=failed ;; esac
}
words() { case "$1" in passed) echo 'passed on it' ;; 'timed out') echo 'did not finish on it' ;; *) echo 'failed on it' ;; esac; }

# The withdrawal alone (item 8's second review): every other event file put back, each withdrawal replaced by its
# withdrawal alone (the committed file with only the newly withheld results and standings taken out), the gate run on
# that tree and reported, and the withdrawal committed whatever it says: what the NCVA withdraws must leave the site.
# The rest of the read waits for the next run's gate.
withdraw_alone() { # <why: the first lines of the reason>
  local f failed=''
  while IFS= read -r f; do [ -z "$f" ] || put_back "$f" || failed+="${f} (put back) "; done <<< "$others"
  while IFS= read -r f; do [ -z "$f" ] || install_alone "$f" || failed+="${f} (its withdrawal alone) "; done <<< "$withdrawals"
  # A withdrawal alone only partly made is never committed (the pull request's review): the run fails, and the work
  # tree is put back below.
  if [ -n "$failed" ]; then
    state=failed
    commit=false
    {
      printf '%s\n' "$1"
      echo ""
      echo "The withdrawal alone could not be made, so nothing was committed: could not write ${failed% }. The next run"
      echo "reads the source again."
    } > "$reason"
    return
  fi
  run_gate "$tmp/ncva-wgate.txt"
  wgate="$result"
  state=withdrawn
  commit=true
  change="$wchange"
  {
    printf '%s\n' "$1"
    echo ""
    echo "Only the withdrawal was committed (${wchange:-no count}): the committed file with the results and standings of the"
    echo "flags that turned off taken out, and nothing else of the read. The rest of the read (new scores, teams, rows)"
    echo "waits for the next run's gate."
    if [ "$wgate" != passed ]; then
      echo ""
      echo "The gate $(words "$wgate") too (the withdrawal alone), and it was committed anyway: the withdrawn results must"
      echo "leave the site. The branch's suite or build is red until a person fixes it."
      cat "$tmp/ncva-wgate.txt"
    fi
  } > "$reason"
}

state=''
commit=false
gate='not run'
wgate='not run'
if { [ "$fetch" != 0 ] && [ "$fetch" != 1 ] && [ "$fetch" != 3 ]; } || [ "$completed" != true ]; then
  state=failed
  case "$fetch" in
    124 | 137) what="did not finish within ${fetch_timeout}" ;;
    0 | 3) what="ended ${fetch} without a complete status" ;;
    *) what="failed (exit ${fetch})" ;;
  esac
  {
    echo "pnpm fetch-ncva ${what}: nothing was committed, and the committed file stays as it was. The next scheduled run"
    echo "reads the source again; a failure that repeats needs a person (README, \"The NCVA league refresh\")."
    log_tail
  } > "$reason"
elif [ -z "$outcomes" ] || [ -n "$unknown" ]; then
  state=failed
  {
    if [ -z "$outcomes" ]; then
      echo "pnpm fetch-ncva read no event: the registry (src/domain/club-season/ncva-events.ts) has no current entry, so there was nothing to refresh."
      echo "Each season's league needs its entry (README, \"The NCVA league refresh\", \"Turning the season over\")."
    else
      echo "pnpm fetch-ncva gave an outcome this script does not know (${unknown% }): nothing was committed."
    fi
    log_tail
  } > "$reason"
elif [ "$fetch" != "$expected" ]; then
  state=failed
  {
    echo "pnpm fetch-ncva ended ${fetch}, but its status calls for ${expected} (1 with a refusal, else 3 with a flag turned"
    echo "off, else 0): nothing was committed."
    log_tail
  } > "$reason"
elif [ "$files" != "$written" ]; then
  state=failed
  {
    echo "The event files that changed are not the ones pnpm fetch-ncva says it wrote, so nothing was committed."
    echo "Changed: ${files//$'\n'/ }"
    echo "Written: ${written//$'\n'/ }"
    log_tail
  } > "$reason"
elif [ -n "$missing" ]; then
  state=failed
  {
    echo "pnpm fetch-ncva wrote no withdrawal alone for ${missing% }, so nothing was committed."
    log_tail
  } > "$reason"
elif [ "$refused" = true ]; then
  # Another event's read was refused: nothing of this read is committed but a withdrawal, alone (item 8's second review:
  # a refusal of one event never holds back another's withdrawal).
  if [ -n "$withdrawals" ]; then
    withdraw_alone "$(refused_reason; log_tail)"
  else
    state=refused
    { refused_reason; log_tail; } > "$reason"
  fi
elif [ -z "$files" ]; then
  if grep -qx no-age-groups <<< "$outcomes"; then
    state=no-age-groups
    echo "The event's public flag is on, but it lists no age group the registry keeps yet, so nothing was written. If it stays so after the league's first day, the age groups' names may have changed (src/domain/club-season/ncva-events.ts keepsDivision)." > "$reason"
    log_tail >> "$reason"
  elif grep -qx unchanged <<< "$outcomes"; then
    state=unchanged
  elif ! grep -qvx private <<< "$outcomes"; then
    # Private only when every current event's outcome is private (the flag has never been on).
    state=private
  else
    state=failed
    echo "pnpm fetch-ncva wrote nothing and its outcomes (${outcomes//$'\n'/ }) are none this script reads as quiet: nothing was committed." > "$reason"
    log_tail >> "$reason"
  fi
else
  # The gate (scripts/refresh/ncva-gate.sh): the whole suite, then the volleyball Worker and its four checks, on the tree to be
  # committed. A pass commits the whole read. A failure holds it, but for a withdrawal: that goes out alone (above).
  run_gate "$tmp/ncva-gate.txt"
  gate="$result"
  if [ "$gate" = passed ]; then
    commit=true
    if [ -n "$withdrawals" ]; then state=flag-off; else state=written; fi
  elif [ -n "$withdrawals" ]; then
    withdraw_alone "$(
      echo "The gate $(words "$gate") (the whole read: ${change:-no count}), so the read was not committed. A public flag"
      echo "that was on is off now, so its withdrawal was committed alone."
      cat "$tmp/ncva-gate.txt"
    )"
  else
    state=held
    {
      echo "The gate $(words "$gate") (the refreshed event file), so it was not committed (${change:-no count})."
      echo "A failure in tests/domain/clubs/club-teams.test.ts is a tie in data/volleyball/clubs.json whose cited row the new file places at"
      echo "another club or none: a person settles it (README, \"The NCVA league refresh\")."
      cat "$tmp/ncva-gate.txt"
    } > "$reason"
  fi
fi

restored=true
if [ "$commit" != true ]; then
  restored="$(restore)"
  [ "$restored" = true ] || echo "An event file could not be put back: the work tree holds what the fetch wrote." >> "$reason"
fi
committed=''
[ "$commit" != true ] || committed="$(changed_files)"
# The files whose withdrawal alone the push falls back to (scripts/refresh/ncva-push.sh): those of a commit that withdraws.
pushable=''
[ "$commit" != true ] || pushable="$withdrawals"

one_line() { printf '%s' "$1" | tr -s '[:cntrl:]' ' '; }
{
  echo "state=${state}"
  echo "commit=${commit}"
  echo "files=$(one_line "$committed")"
  echo "change=$(one_line "$change")"
  echo "hidden=$(one_line "$hidden")"
  echo "fetch=${fetch}"
  echo "gate=${gate}"
  echo "wgate=${wgate}"
  echo "withdrawals=$(one_line "$pushable")"
  echo "wchange=$(one_line "$( [ -n "$pushable" ] && printf '%s' "$wchange" || true )")"
  echo "restored=${restored}"
} >> "$out"
echo "ncva refresh: ${state}${change:+ (${change})}${hidden:+; flags off: ${hidden}}"
exit 0
