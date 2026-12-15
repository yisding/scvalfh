#!/usr/bin/env bash
# The Test step of the soccer, basketball and volleyball refreshes (their one job, update-data-sport.yml): run the
# refresh gate on what the run just fetched, and when it fails, find the one file group it refuses and put only that
# one back.
#
#   scripts/refresh-test.sh <sport> <test file or directory>...
#
# The workflows pass tests/refresh, the one directory a refresh runs (tests/refresh/sport.ts): with the job's
# SCVAL_SPORT it checks that sport's data files and nothing else of the suite.
#
# The stats, the JV and freshman games and the rosters are each allowed to fail upstream, so one of them the tests refuse must not
# cost the snapshot, nor the others. The groups, each restored to the committed files as one:
#   jv       data/<sport>/jv.json
#   freshman data/<sport>/freshman.json (soccer and basketball; a sport without the file never changes it)
#   stats    data/<sport>/player-stats.json
#   rosters  data/<sport>/rosters.json, data/<sport>/jv-rosters.json, data/<sport>/freshman-rosters.json (where it is
#            committed) and the player registry rebuilt from them
#            (scripts/refresh-player-registry.sh --files: data/players.json and the files it writes with it)
# When the tests fail, each group this run changed is put back on its own and the tests run again; the first that
# passes is the group they refused, and the other groups' new files stay for the commit. Only when no group alone is
# enough do all of them go back for a last run, whose verdict decides. A group this run did not change is never
# tried, and with none changed the first verdict decides: a bad snapshot is never committed.
#
# This used to put every group back at once, so a roster a curated file no longer agreed with also cost the day's
# stats and JV games (2026-11-23); the loaders now report that roster drift instead of failing
# (lib/players/roster-drift.ts), and this keeps whatever a remaining failure does not need.
#
# Writes restored=true and restored_<group>=true to $GITHUB_OUTPUT for each group put back, and, when $HELD_BACK_DIR
# is set, the first run's failures to $HELD_BACK_DIR/<group>.txt: the reason scripts/held-back-issues.sh files an
# issue with. Exit: the tests' verdict.
set -uo pipefail

sport="${1:?usage: scripts/refresh-test.sh <sport> <test file>...}"
shift
tests=("$@")
out="${GITHUB_OUTPUT:-/dev/null}"

# The roster pages: varsity, JV, and freshman where the sport has the level and the file is committed.
roster_files() {
  echo "data/$sport/rosters.json data/$sport/jv-rosters.json $(git ls-files -- "data/$sport/freshman-rosters.json" | tr '\n' ' ')"
}

files_of() {
  case "$1" in
    jv) echo "data/$sport/jv.json" ;;
    freshman) echo "data/$sport/freshman.json" ;;
    stats) echo "data/$sport/player-stats.json" ;;
    rosters) echo "$(roster_files) $("$(dirname "$0")/refresh-player-registry.sh" --files)" ;;
  esac
}

log="$(mktemp)"
run() { pnpm exec vitest run "${tests[@]}" 2>&1 | tee "$log"; return "${PIPESTATUS[0]}"; }

if run; then exit 0; fi
first="$(mktemp)"
cp "$log" "$first"

# Why a group was held back: the failures of the run that had all of this run's files.
held() {
  [ -n "${HELD_BACK_DIR:-}" ] || return 0
  mkdir -p "$HELD_BACK_DIR"
  {
    echo "the $sport tests (${tests[*]}) failed with this run's $1:"
    grep -E '(^ *(FAIL|×) )|(AssertionError|Error):' "$first" | head -n 30
  } > "$HELD_BACK_DIR/$1.txt"
}

changed=()
for g in jv freshman stats rosters; do
  # The registry changes only with the rosters: whether the group changed is whether a roster file did.
  probe=$(files_of "$g")
  [ "$g" = rosters ] && probe="$(roster_files)"
  # shellcheck disable=SC2086
  git diff --quiet -- $probe || changed+=("$g")
done
if [ "${#changed[@]}" -eq 0 ]; then
  echo "::error::the $sport tests failed and none of the $sport stats, JV or freshman games or rosters changed in this run"
  exit 1
fi

# This run's files, to put back when restoring their group alone was not the answer.
keep="$(mktemp -d)"
for g in "${changed[@]}"; do
  for f in $(files_of "$g"); do
    mkdir -p "$keep/$(dirname "$f")"
    cp "$f" "$keep/$f"
  done
done

restore() {
  # shellcheck disable=SC2046
  git checkout -- $(files_of "$1")
  echo "restored=true" >> "$out"
  echo "restored_$1=true" >> "$out"
  held "$1"
}

for g in "${changed[@]}"; do
  echo "::warning::the $sport tests failed; testing again without this run's $g ($(files_of "$g"))"
  # shellcheck disable=SC2046
  git checkout -- $(files_of "$g")
  if run; then
    echo "restored=true" >> "$out"
    echo "restored_$g=true" >> "$out"
    held "$g"
    echo "::warning::the $sport tests refused this run's $g: it is not committed; the other files are"
    exit 0
  fi
  for f in $(files_of "$g"); do cp "$keep/$f" "$f"; done
done

echo "::warning::no one group explains the failure; testing again without this run's ${changed[*]}"
for g in "${changed[@]}"; do restore "$g"; done
run
