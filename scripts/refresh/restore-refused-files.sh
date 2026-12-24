#!/usr/bin/env bash
# The Test step of the soccer, basketball and volleyball refreshes (their one job, update-data-sport.yml): run the
# refresh gate on what the run just fetched, and when it fails, find the one file group it refuses and put only that
# one back.
#
#   scripts/refresh/restore-refused-files.sh <sport> <test file or directory>...
#
# The workflows pass tests/refresh, the one directory a refresh runs (tests/refresh/sport.ts): with the job's
# SCVAL_SPORT it checks that sport's data files and nothing else of the suite.
#
# The stats, the JV and freshman games and the rosters are each allowed to fail upstream, so one of them the tests
# refuse must not cost the snapshot, nor the others. The groups, each restored to the committed files as one:
#   jv       data/<sport>/jv.json
#   freshman data/<sport>/freshman.json (soccer and basketball; a sport without the file never changes it)
#   stats    data/<sport>/player-stats.json
#   rosters  data/<sport>/rosters.json, data/<sport>/jv-rosters.json, data/<sport>/freshman-rosters.json (where it is
#            committed)
# When the tests fail, each group this run changed is put back on its own and the tests run again; the first that
# passes is the group they refused, and the other groups' new files stay for the commit. Only when no group alone is
# enough do all of them go back for a last run, whose verdict decides. A group this run did not change is never
# tried, and with none changed the first verdict decides: a bad snapshot is never committed.
#
# The player registry (scripts/refresh/refresh-player-registry.sh --files: data/players.json and the files it writes
# with it) is built from the stats and the rosters both, so it belongs to neither group: whenever one of the two is put
# back, the registry is made the one the files then in the working tree build
# (scripts/refresh/refresh-player-registry.sh --sync: rebuilt and held to its own tests, or the committed one when both
# are back). The committed registry is always the one the committed rosters and stats build; a registry left built over
# stats this step put back would list players the committed stats do not.
#
# This used to put every group back at once, so a roster a curated file no longer agreed with also cost the day's
# stats and JV games (2026-11-23); the loaders now report that roster drift instead of failing
# (src/domain/players/roster-drift.ts), and this keeps whatever a remaining failure does not need.
#
# Writes restored=true and restored_<group>=true to $GITHUB_OUTPUT for each group put back, and, when $HELD_BACK_DIR
# is set, the first run's failures to $HELD_BACK_DIR/<group>.txt: the reason scripts/refresh/held-back-issues.sh files
# an issue with. Exit: the tests' verdict.
set -uo pipefail

sport="${1:?usage: scripts/refresh/restore-refused-files.sh <sport> <test file>...}"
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
    rosters) roster_files ;;
  esac
}

# The groups the player registry is built from, and the script that names its files and rebuilds it.
registry_script="$(dirname "$0")/refresh-player-registry.sh"
feeds_registry() { [ "$1" = stats ] || [ "$1" = rosters ]; }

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
registry_at_stake=false
for g in jv freshman stats rosters; do
  # shellcheck disable=SC2046
  if ! git diff --quiet -- $(files_of "$g"); then
    changed+=("$g")
    if feeds_registry "$g"; then registry_at_stake=true; fi
  fi
done
if [ "${#changed[@]}" -eq 0 ]; then
  echo "::error::the $sport tests failed and none of the $sport stats, JV or freshman games or rosters changed in this run"
  exit 1
fi

# This run's files, to put back when restoring their group alone was not the answer: each changed group's, and the
# registry as this run built it over them.
keep="$(mktemp -d)"
save() {
  for f in "$@"; do
    mkdir -p "$keep/$(dirname "$f")"
    cp "$f" "$keep/$f"
  done
}
registry=""
for g in "${changed[@]}"; do
  # shellcheck disable=SC2046
  save $(files_of "$g")
done
if [ "$registry_at_stake" = true ]; then
  registry="$("$registry_script" --files)"
  # shellcheck disable=SC2086
  save $registry
fi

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
  # Without this group the registry is another one: the one the files left build. A registry that does not build
  # over them, or fails its own tests (tests/ingest/player-registry/players-registry.test.ts, which the gate does not
  # run), is no answer either.
  synced=true
  if feeds_registry "$g" && ! "$registry_script" --sync "$sport"; then
    synced=false
    echo "::warning::the player registry does not rebuild, or fails its tests, without this run's $g"
  fi
  if [ "$synced" = true ] && run; then
    echo "restored=true" >> "$out"
    echo "restored_$g=true" >> "$out"
    held "$g"
    echo "::warning::the $sport tests refused this run's $g: it is not committed; the other files are"
    exit 0
  fi
  for f in $(files_of "$g"); do cp "$keep/$f" "$f"; done
  if feeds_registry "$g"; then
    for f in $registry; do cp "$keep/$f" "$f"; done
  fi
done

echo "::warning::no one group explains the failure; testing again without this run's ${changed[*]}"
for g in "${changed[@]}"; do restore "$g"; done
# Every group is back, so the registry is the committed one.
if [ "$registry_at_stake" = true ]; then "$registry_script" --sync "$sport"; fi
run
