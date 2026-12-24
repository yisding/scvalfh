#!/usr/bin/env bash
# Push the NCVA refresh's commit (.github/workflows/update-data-ncva.yml), festival's retried push
# (update-data-festival.yml) with the gate kept true after a rebase:
#
#   scripts/refresh/ncva-push.sh <branch>      (HEAD is the run's one commit, on the tip it checked out and gated)
#
# Three tries. Each pulls with rebase (another refresh, or a person, can push between the run's checkout and its push:
# this workflow's own group does not wait for theirs); a push refused, or a pull that failed for any reason but a
# conflict, is undone and tried again 5 and then 10 seconds later (PUSH_WAIT seconds × the try). Never `--force`.
#
# A rebase CONFLICT is not tried again: it is the same on every try (item 8's review, M1). Only this workflow writes the
# NCVA event files, so it means a commit to the same event file reached the branch during the run (a person's hand-run
# fetch, most likely): the rebase is undone, nothing is pushed, the branch's file stands, and the next run reads the
# source again on top of it. state=conflict, the reason in $RUNNER_TEMP/ncva-reason.txt, exit 0 (the issue says so).
#
# After a rebase that moved the base (commits pushed during the run), the gate runs again (scripts/refresh/ncva-gate.sh: the
# whole suite, then the volleyball Worker and its four checks) on the tree to be pushed: a pull request merged meanwhile
# can add a tie that the new event file does not back (tests/domain/clubs/club-teams.test.ts). If the rebase brought in a change to
# package.json or pnpm-lock.yaml, `pnpm install --frozen-lockfile` runs first (bounded by INSTALL_TIMEOUT, default 10m),
# so the gate runs on the dependencies of the tree it tests; an install that fails holds the push like a failed gate.
# The gate runs at most ONCE a run (item 8's second review), so the step's worst case is one install and one gate: if
# the base moves again after it, the tree to push was never gated, and nothing is pushed (state=held; the next run reads
# again).
#
# A withdrawal is the one exception (a public flag that was on turned off: the refresh's STATE flag-off or withdrawn,
# its files in WITHDRAWALS). What the NCVA withdraws must leave the site, but only the withdrawal itself is exempt from
# the gate: when the re-gate fails, or the base moved again after it, a STATE=flag-off commit (the whole read, which
# passed the gate before the rebase) is rewritten to carry each withdrawal ALONE ($RUNNER_TEMP/ncva-withdrawal/<name>,
# written by the fetch; every other file of the commit back as the base has it), and a STATE=withdrawn commit, which
# already carries nothing else, is kept; either is then pushed with no further gate (state=withdrawn, the reason saying
# why). Its later tries pull and push only: still never more than one gate. The withdrawal alone was built from the
# event file as the run checked it out, so when a withdrawal's event file changed on the branch during the run (a
# rebase that applied cleanly: a person's commit that hid another round, say), it is not laid over that change: nothing
# is pushed (state=held; the next run reads again on top of the branch's file). A step of the rewrite that fails (a
# checkout, a removal, a copy, a staging) holds the push the same way; nothing is amended unless every step succeeded
# (the pull request's review). If the rebase dropped the run's commit because the branch already held the same
# change, nothing is left to push: state=already.
#
# Every log the gate prints is between `::stop-commands::<token>` and `::<token>::` (scripts/refresh/ncva-gate.sh).
#
# Outputs (to $GITHUB_OUTPUT): state=pushed|withdrawn|already|held|conflict|failed, and gate=passed|failed|timed out|not
# run for the gate after a rebase (`failed` too when the install before it failed). `withdrawn`: pushed, as a
# withdrawal alone past a gate that failed or on a base no gate ran on (the branch may be red). Exit 1 only when three
# pushes failed (state=failed).
set -uo pipefail

branch="${1:?usage: scripts/refresh/ncva-push.sh <branch>}"
out="${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"
tmp="${RUNNER_TEMP:?RUNNER_TEMP is required}"
wait="${PUSH_WAIT:-5}"
install_timeout="${INSTALL_TIMEOUT:-10m}"
withdrawal=false
case "${STATE:-}" in flag-off | withdrawn) withdrawal=true ;; esac
read -ra withdrawals <<< "${WITHDRAWALS:-}"
reason="$tmp/ncva-reason.txt"
gate='not run'
gated=false
alone=false

finish() { # <state> [exit code]
  echo "state=$1" >> "$out"
  echo "gate=${gate}" >> "$out"
  exit "${2:-0}"
}

# The run's commit as its withdrawal alone: each withdrawal's file from $RUNNER_TEMP/ncva-withdrawal, every other file
# the commit changed as the base has it. Returns 1 when a withdrawal alone is missing or a step of the preparation
# failed, and 2 when a withdrawal's event file differs between the base the run started on and the base it is now on:
# the withdrawal alone was built from the event file as checked out, so laying it over a change made on the branch
# during the run (a person's commit that hid another round, say) would undo that change. Every step is checked, each
# withdrawal file is put in place whole (a copy beside it, renamed over it), and nothing is amended unless all succeeded.
withdraw_alone() {
  local f new
  for f in "${withdrawals[@]}"; do [ -s "$tmp/ncva-withdrawal/$(basename -- "$f")" ] || return 1; done
  for f in "${withdrawals[@]}"; do git diff --quiet "$start" HEAD~1 -- "$f" || return 2; done
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    if git cat-file -e "HEAD~1:$f" 2> /dev/null; then
      git checkout HEAD~1 -- "$f" || return 1
    else
      git rm -q -- "$f" || return 1
    fi
  done <<< "$(git diff --name-only HEAD~1 HEAD)"
  for f in "${withdrawals[@]}"; do
    new="$(dirname -- "$f")/.$(basename -- "$f").withdrawal.tmp"
    if ! { cp -- "$tmp/ncva-withdrawal/$(basename -- "$f")" "$new" && mv -- "$new" "$f"; }; then
      [ ! -e "$new" ] || rm -- "$new"
      return 1
    fi
    git add -- "$f" || return 1
  done
  git commit -q --amend -m "data: withdraw NCVA results · a public flag turned off · the withdrawal alone · ${WCHANGE:-see the run}"
}

# A withdrawal that goes out past a failed gate, or on a base no gate ran on: alone, then pushed with no further gate.
# Prints nothing to $reason itself when it goes out; the caller says why.
exempt() {
  local code=0
  if [ "$alone" = false ] && [ "${STATE:-}" = flag-off ]; then
    withdraw_alone || code=$?
    if [ "$code" = 2 ]; then
      {
        echo "A withdrawal's event file changed on the branch during the run (a commit pushed after the run's checkout), and"
        echo "its withdrawal alone was built from the file as checked out: laid over the branch's file it would undo that"
        echo "change, so nothing was pushed. The next run reads the source again on top of the branch's file."
      } >> "$reason"
      echo "::warning::the NCVA withdrawal was not pushed: its event file changed on the branch during the run"
      finish held
    elif [ "$code" != 0 ]; then
      echo "The withdrawal alone could not be made (a file of \$RUNNER_TEMP/ncva-withdrawal missing, a step of its preparation failed, or no change left), so nothing was pushed." >> "$reason"
      echo "::warning::the NCVA withdrawal was not pushed: its withdrawal alone could not be made"
      finish held
    fi
  fi
  alone=true
}

# The base the gate passed on: the commit under the run's own. `start` keeps the base the run checked out (the
# withdrawal alone was built from its event files).
tested="$(git rev-parse HEAD~1)"
start="$tested"
for i in 1 2 3; do
  if ! git pull --rebase --autostash origin "$branch"; then
    conflicted="$(git diff --name-only --diff-filter=U 2> /dev/null || true)"
    git rebase --abort 2> /dev/null || true
    if [ -n "$conflicted" ]; then
      {
        echo "The rebase onto the branch conflicted in: ${conflicted//$'\n'/ }. A commit to the same event file reached the"
        echo "branch during the run (a person's, most likely), so nothing was pushed: the branch's file stands, and the next"
        echo "run reads the source again on top of it."
      } > "$reason"
      echo "::warning::the NCVA refresh was not pushed: its rebase conflicted (a commit to the same event file during the run)"
      finish conflict
    fi
    sleep $((i * wait))
    continue
  fi
  # The rebase dropped the run's commit as already applied: HEAD is the fetched tip itself.
  if [ "$(git rev-parse HEAD)" = "$(git rev-parse FETCH_HEAD)" ]; then
    echo "the branch already held this refresh (the rebase dropped the run's commit as already applied): nothing to push"
    finish already
  fi
  base="$(git rev-parse HEAD~1)"
  if [ "$base" != "$tested" ] && [ "$alone" = false ]; then
    if [ "$gated" = true ]; then
      # The base moved again after the one gate of the run: the tree to push was never gated.
      if [ "$withdrawal" = true ]; then
        exempt
        {
          echo "The branch moved again after the gate (to ${base}), and the run gates once: the commit withdraws results (a"
          echo "public flag turned off), so its withdrawal alone was pushed with no gate on that base. The branch may be red."
        } >> "$reason"
      else
        {
          echo "The branch moved again after the gate (to ${base}), and the run gates once, so nothing was pushed; the next"
          echo "run reads the source again."
        } > "$reason"
        echo "::warning::the NCVA refresh was not pushed: the branch moved again after the gate"
        finish held
      fi
    else
      echo "the branch moved under the run's commit (${tested} to ${base}): the gate again on the tree to push"
      gated=true
      code=0
      : > "$tmp/ncva-regate.txt"
      # A rebase that changed the dependencies: install them first, so the gate tests the tree it will push.
      if ! git diff --quiet "$tested" "$base" -- package.json pnpm-lock.yaml; then
        echo "the rebase changed package.json or pnpm-lock.yaml: pnpm install --frozen-lockfile before the gate"
        timeout -k 30s "$install_timeout" pnpm install --frozen-lockfile > "$tmp/ncva-install.log" 2>&1 || code=$?
        if [ "$code" != 0 ]; then
          {
            echo "pnpm install --frozen-lockfile failed (exit ${code}) after the rebase changed package.json or pnpm-lock.yaml. Its last lines:"
            tail -n 30 "$tmp/ncva-install.log"
          } > "$tmp/ncva-regate.txt"
        fi
      fi
      if [ "$code" = 0 ]; then bash "$(dirname "$0")/ncva-gate.sh" "$tmp/ncva-regate.txt" || code=$?; fi
      case "$code" in 0) gate=passed ;; 124) gate='timed out' ;; *) gate=failed ;; esac
      if [ "$code" != 0 ]; then
        if [ "$withdrawal" = true ]; then
          exempt
          {
            echo "After rebasing onto ${base} (commits pushed during the run), the gate ${gate} on the tree to push. The commit"
            echo "withdraws results (a public flag turned off), so its withdrawal alone was pushed anyway, and the rest of the"
            echo "read waits for the next run: the branch is red until a person fixes it."
            cat "$tmp/ncva-regate.txt"
          } >> "$reason"
        else
          {
            echo "After rebasing onto ${base} (commits pushed during the run), the gate ${gate} on the tree to push, so nothing"
            echo "was pushed; the next run reads the source again."
            cat "$tmp/ncva-regate.txt"
          } > "$reason"
          echo "::warning::the NCVA refresh was not pushed: the gate ${gate} after the rebase onto ${base}"
          finish held
        fi
      fi
    fi
    tested="$base"
  fi
  if git push origin "HEAD:${branch}"; then
    if [ "$alone" = true ]; then finish withdrawn; fi
    finish pushed
  fi
  sleep $((i * wait))
done
echo "::error::could not push the NCVA refresh after three tries"
finish failed 1
