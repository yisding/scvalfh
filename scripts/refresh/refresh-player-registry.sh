#!/usr/bin/env bash
# The refresh workflows' player-registry step (update-data-sport.yml, the job the soccer, basketball and volleyball
# refreshes call): after this run's fetches changed a file the registry is built from, rebuild data/players.json (and
# the files it writes with it, below) and hold it to tests/ingest/player-registry/players-registry.test.ts, as README asks after
# `pnpm fetch-rosters`.
#
#   scripts/refresh/refresh-player-registry.sh <sport>
#
# The registry's inputs a refresh writes are the rosters (data/<sport>/rosters.json, jv-rosters.json and
# freshman-rosters.json) and the player stats (data/<sport>/player-stats.json: a stat line names a player no roster
# lists, and the build makes that player a registry record). It used to be rebuilt only when a roster changed, so a
# stats refresh that added a player left the committed registry behind the committed stats until the next roster
# change, and every check of main that builds the registry and compares was red meanwhile (basketball, 2026-12-20:
# three players, tests/ingest/player-registry/club-people.test.ts). Now a change to either rebuilds it: the committed registry is the one
# the committed rosters and stats build.
#
# A roster that moved on upstream can leave the hand-curated data/player-identity.json pointing at a MaxPreps career
# no source lists any more (a coach re-entering a roster, 2026-11-21; Leland's duplicate rows, 2026-11-24). That is
# curation drift (src/domain/players/roster-drift.ts): the build leaves the entry out and warns, and the tests pass over
# curated records drift leaves out, so it no longer holds the rosters back; `pnpm roster-drift --identity` lists it
# for a person. What still fails is a registry the build or its tests refuse for another reason. Committing inputs
# the registry refuses would turn every later check of main red, so then this finds the one group (the rosters, or
# the stats) the registry is refused over, puts that group back as it was committed, rebuilds over what is left, says
# why as an error annotation, and exits 1: the refresh still commits its other files, and the group waits until a
# person fixes it and runs `pnpm build-players` (the error says what). When neither group alone is the reason, both
# go back with the registry. It never commits a hand-curated file: the overlay the build stamps (--no-stamp), and
# the files filed by person (below).
#
# The registry a refresh commits is data/players.json, each sport's data/<sport>/team-rosters.json (the rosters as the
# pages show them, built from the registry and the lists: src/domain/players/team-rosters-schema.ts) and
# data/<sport>/player-index.json (and volleyball's club people's index, data/volleyball/club-player-index.json: the club
# people are rebuilt from the kept club roster copy with the registry), plus the files filed by person the rebuild may
# re-key (below). The pages read
# team-rosters.json and never the roster files themselves, so rosters held back here stay off the site whole: the
# committed team-rosters.json still matches the committed rosters. `--files` prints them
# all, for the workflows that restore and commit them with the rosters; it exits 1 rather than print nothing.
#
#   scripts/refresh/refresh-player-registry.sh --files
#
# `--sync` is for scripts/refresh/restore-refused-files.sh, after the refresh gate put a group of this run's files back: it makes the
# registry the one the rosters and stats now in the working tree build. With both as committed that is the committed
# registry (restored, nothing built); otherwise it is rebuilt and held to tests/ingest/player-registry/players-registry.test.ts, which the
# gate (tests/refresh) does not run: the registry step tested the one built over all of this run's files, not this
# one. It exits 1 when the build or the test fails and reports nothing: the caller decides what that means.
#
#   scripts/refresh/refresh-player-registry.sh --sync <sport>
#
# The files filed by person (data/player-accounts.json, data/commitments.json, each sport's clubs.json and
# data/volleyball/club-people.json) are hand-curated
# research, but a rebuild rewrites them mechanically: an id the registry retired (two records found to be one person)
# becomes the id that stayed, and a record's `name` follows the person's official spelling (src/ingest/player-registry/registry-rekey.ts
# rekeyRecords, rekeyAccounts); a record whose id stayed with a teammate when a wrong join was undone follows its name
# to the player it was found for (`playerOfRecord`). That used to fail this step and hold back every roster of the sport until a person committed it by
# hand (soccer 2026-12-01: one name's corrected spelling, "Viviana" -> "Vivianna" Pena, held back all 123 teams'
# rosters). The owner wants refreshes never blocked (2026-12-01), so the re-keyed files are now committed with the
# rosters and the registry, and a warning annotation names them for a person to look over.
#
# Writes to $GITHUB_OUTPUT: rosters_held=true / stats_held=true for a group put back, and settled=true as its last
# word on every exit of its own (0 or 1). A step that never wrote it was killed (its timeout) with the registry in
# an unknown state: the Commit step then puts the rosters, the stats and the registry back itself.
#
# Exit 0: nothing changed (nothing to do), or rebuilt and tested with every changed group kept. Exit 1: a group was
# put back.
set -uo pipefail

# The registry's files the repository holds, one per line.
registry_files() {
  git ls-files -- data/players.json 'data/*/player-index.json' 'data/*/club-player-index.json' 'data/*/team-rosters.json'
}
# The files filed by person the repository holds: committed with the registry when a rebuild re-keys them.
person_files() {
  git ls-files -- data/player-accounts.json data/commitments.json 'data/*/clubs.json' 'data/*/club-people.json'
}

if [ "${1:-}" = "--files" ]; then
  files="$(registry_files; person_files)" || { echo "refresh-player-registry.sh: the registry's files are not in this repository" >&2; exit 1; }
  [ -n "$files" ] || { echo "refresh-player-registry.sh: no registry files" >&2; exit 1; }
  echo $files
  exit 0
fi

sync=false
if [ "${1:-}" = "--sync" ]; then
  sync=true
  shift
fi

sport="${1:?usage: scripts/refresh/refresh-player-registry.sh [--sync] <sport>}"
rosters=("data/$sport/rosters.json" "data/$sport/jv-rosters.json")
# The freshman roster pages, where the sport has the level and the file is committed.
mapfile -t -O 2 rosters < <(git ls-files -- "data/$sport/freshman-rosters.json")
stats="data/$sport/player-stats.json"
mapfile -t registry < <(registry_files)
mapfile -t filed_by_person < <(person_files)
out="${GITHUB_OUTPUT:-/dev/null}"

rosters_changed=false
stats_changed=false
git diff --quiet -- "${rosters[@]}" || rosters_changed=true
git diff --quiet -- "$stats" || stats_changed=true

if [ "$sync" = true ]; then
  if [ "$rosters_changed" != true ] && [ "$stats_changed" != true ]; then
    git checkout -- "${registry[@]}" "${filed_by_person[@]}"
    echo "the $sport rosters and player stats are the committed ones: the committed registry is restored"
    exit 0
  fi
  # From the committed registry's files, so nothing an earlier build re-keyed is built on.
  git checkout -- "${registry[@]}" "${filed_by_person[@]}"
  pnpm -s build-players --no-stamp && pnpm exec vitest run tests/ingest/player-registry/players-registry.test.ts
  exit $?
fi

settled() { echo "settled=true" >> "$out"; }

if [ "$rosters_changed" != true ] && [ "$stats_changed" != true ]; then
  echo "the $sport rosters and player stats did not change: the player registry is not rebuilt"
  settled
  exit 0
fi

# What a group is called in a message.
words() { if [ "$1" = stats ]; then echo "player stats"; else echo "rosters"; fi; }

# A workflow command's message is one line: %, CR and LF are escaped. $1 is the group held back (rosters, stats).
annotate() {
  local group="$1" msg="$2"
  local line="$msg"
  line="${line//'%'/'%25'}"
  line="${line//$'\r'/'%0D'}"
  line="${line//$'\n'/'%0A'}"
  echo "::error title=Player registry (${sport} $(words "$group") held back)::${line}"
  echo "${group}_held=true" >> "$out"
  # The reason scripts/refresh/held-back-issues.sh files the group's issue with.
  if [ -n "${HELD_BACK_DIR:-}" ]; then mkdir -p "$HELD_BACK_DIR" && printf '%s\n' "$msg" > "$HELD_BACK_DIR/$group.txt"; fi
}

# Put a group's files back as committed.
put_back() {
  if [ "$1" = stats ]; then git checkout -- "$stats"; else git checkout -- "${rosters[@]}"; fi
}

# The registry and the files filed by person, back as committed: what a rebuild starts from, and what stays when
# nothing is left to build it over.
reset_registry() {
  git checkout -- "${registry[@]}" "${filed_by_person[@]}"
}

# Build the registry over the working tree and hold it to its tests. On failure, $reason says why in the words the
# annotation gives: "pnpm build-players failed … : <the build's line>" or "tests/ingest/player-registry/players-registry.test.ts failed …".
log="$(mktemp)"
reason=""
rebuild() {
  local over="$1"
  if ! pnpm -s build-players --no-stamp 2>&1 | tee "$log"; then
    reason="pnpm build-players failed on the new $sport $over, so they are not committed: $(grep -m1 -E '^(FAILED|Error)' "$log" || tail -n 1 "$log"). Update data/player-identity.json, then run pnpm build-players and commit."
    return 1
  fi
  if ! pnpm exec vitest run tests/ingest/player-registry/players-registry.test.ts 2>&1 | tee "$log"; then
    reason="tests/ingest/player-registry/players-registry.test.ts failed on the registry rebuilt from the new $sport $over, so they are not committed: $(grep -m1 -E '(AssertionError|Error):' "$log" || echo 'see the step log'). Run pnpm build-players and the test by hand."
    return 1
  fi
  return 0
}

# Re-keyed files filed by person ride with the registry (see the header); a person looks over what moved.
warn_rekeyed() {
  if [ "${#filed_by_person[@]}" -gt 0 ] && ! git diff --quiet -- "${filed_by_person[@]}"; then
    moved="$(git diff --name-only -- "${filed_by_person[@]}" | tr '\n' ' ')"
    echo "::warning title=Player registry (${sport} records re-keyed)::pnpm build-players re-keyed records filed by person on the new ${sport} $1 (${moved% }): an id it retired became the id that stayed, or a name took the roster's spelling. They are committed with the registry; look over the refresh commit's diff of them."
    git diff -U0 -- "${filed_by_person[@]}" | grep -E '^[-+] ' | head -n 40 || true
  fi
}

if [ "$rosters_changed" = true ] && [ "$stats_changed" = true ]; then both=true; else both=false; fi
if [ "$both" = true ]; then
  all="rosters and player stats"
elif [ "$stats_changed" = true ]; then
  all="player stats"
else
  all="rosters"
fi

if rebuild "$all"; then
  echo "rebuilt the registry from the new $sport $all; tests/ingest/player-registry/players-registry.test.ts passed"
  warn_rekeyed "$all"
  settled
  exit 0
fi
first="$reason"

if [ "$both" != true ]; then
  # One group changed: it is the one the registry refuses.
  if [ "$stats_changed" = true ]; then group=stats; else group=rosters; fi
  annotate "$group" "$first"
  put_back "$group"
  reset_registry
  echo "restored the $sport $(words "$group"), the registry (${registry[*]}) and the files filed by person to the committed files"
  settled
  exit 1
fi

# Both changed: find the one group the registry is refused over, as scripts/refresh/restore-refused-files.sh does for the gate. First
# without this run's rosters (the stats alone), then without its stats (the rosters alone); the first that rebuilds
# is kept, with the registry built over it.
keep="$(mktemp -d)"
for f in "${rosters[@]}" "$stats"; do
  mkdir -p "$keep/$(dirname "$f")"
  cp "$f" "$keep/$f"
done

put_back rosters
reset_registry
if rebuild "player stats"; then
  annotate rosters "${first/rosters and player stats/rosters}"
  echo "restored the $sport rosters to the committed files; rebuilt the registry from the new $sport player stats over them"
  warn_rekeyed "player stats"
  settled
  exit 1
fi

for f in "${rosters[@]}"; do cp "$keep/$f" "$f"; done
put_back stats
reset_registry
if rebuild "rosters"; then
  annotate stats "${first/rosters and player stats/player stats}"
  echo "restored the $sport player stats to the committed file; rebuilt the registry from the new $sport rosters over it"
  warn_rekeyed "rosters"
  settled
  exit 1
fi

# Neither alone: both wait, and the registry stays the committed one.
annotate rosters "${first/rosters and player stats/rosters}"
annotate stats "${first/rosters and player stats/player stats}"
put_back rosters
reset_registry
echo "restored the $sport rosters and player stats, the registry (${registry[*]}) and the files filed by person to the committed files"
settled
exit 1
