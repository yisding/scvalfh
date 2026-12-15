#!/usr/bin/env bash
# The refresh workflows' player-registry step (update-data-sport.yml, the job the soccer, basketball and volleyball
# refreshes call): after a roster fetch changed data/<sport>/rosters.json, jv-rosters.json or freshman-rosters.json, rebuild
# data/players.json (and the files it writes with it, below) from them and hold it to tests/players-registry.test.ts, as
# README asks after `pnpm fetch-rosters`.
#
#   scripts/refresh-player-registry.sh <sport>
#
# A roster that moved on upstream can leave the hand-curated data/player-identity.json pointing at a MaxPreps career
# no source lists any more (a coach re-entering a roster, 2026-11-21; Leland's duplicate rows, 2026-11-24). That is
# curation drift (lib/players/roster-drift.ts): the build leaves the entry out and warns, and the tests pass over
# curated records drift leaves out, so it no longer holds the rosters back; `pnpm roster-drift --identity` lists it
# for a person. What still fails is a registry the build or its tests refuse for another reason. Committing such
# rosters would turn every later check of main red, so then this puts the rosters and the registry back as they
# were committed, says why as an error annotation, and exits 1: the refresh still commits its other files, and the
# rosters wait until a person fixes it and runs `pnpm build-players` (the error says what). It never commits a
# hand-curated file: the overlay the build stamps (--no-stamp), and the files filed by person (below).
#
# The registry a refresh commits is data/players.json, each sport's data/<sport>/team-rosters.json (the rosters as the
# pages show them, built from the registry and the lists: lib/players/team-rosters-schema.ts) and
# data/<sport>/player-index.json (and volleyball's club people's index, data/volleyball/club-player-index.json: the club
# people are rebuilt from the kept club roster copy with the registry), plus the files filed by person the rebuild may
# re-key (below). The pages read
# team-rosters.json and never the roster files themselves, so rosters held back here stay off the site whole: the
# committed team-rosters.json still matches the committed rosters. `--files` prints them
# all, for the workflows that restore and commit them with the rosters; it exits 1 rather than print nothing.
#
#   scripts/refresh-player-registry.sh --files
#
# The files filed by person (data/player-accounts.json, data/commitments.json, each sport's clubs.json and
# data/volleyball/club-people.json) are hand-curated
# research, but a rebuild rewrites them mechanically: an id the registry retired (two records found to be one person)
# becomes the id that stayed, and a record's `name` follows the person's official spelling (lib/players rekeyRecords,
# rekeyAccounts). That used to fail this step and hold back every roster of the sport until a person committed it by
# hand (soccer 2026-12-01: one name's corrected spelling, "Viviana" -> "Vivianna" Pena, held back all 123 teams'
# rosters). The owner wants refreshes never blocked (2026-12-01), so the re-keyed files are now committed with the
# rosters and the registry, and a warning annotation names them for a person to look over.
#
# Exit 0: rosters unchanged (nothing to do), or rebuilt and tested. Exit 1: rosters and registry restored.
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

sport="${1:?usage: scripts/refresh-player-registry.sh <sport>}"
rosters=("data/$sport/rosters.json" "data/$sport/jv-rosters.json")
# The freshman roster pages, where the sport has the level and the file is committed.
mapfile -t -O 2 rosters < <(git ls-files -- "data/$sport/freshman-rosters.json")
mapfile -t registry < <(registry_files)
mapfile -t filed_by_person < <(person_files)

if git diff --quiet -- "${rosters[@]}"; then
  echo "the $sport rosters did not change: the player registry is not rebuilt"
  exit 0
fi

# A workflow command's message is one line: %, CR and LF are escaped.
annotate() {
  local msg="$1"
  msg="${msg//'%'/'%25'}"
  msg="${msg//$'\r'/'%0D'}"
  msg="${msg//$'\n'/'%0A'}"
  echo "::error title=Player registry (${sport} rosters held back)::${msg}"
  # The reason scripts/held-back-issues.sh files the rosters' issue with.
  if [ -n "${HELD_BACK_DIR:-}" ]; then mkdir -p "$HELD_BACK_DIR" && printf '%s\n' "$1" > "$HELD_BACK_DIR/rosters.txt"; fi
}

restore() {
  git checkout -- "${rosters[@]}" "${registry[@]}" "${filed_by_person[@]}"
  echo "restored ${rosters[*]}, the registry (${registry[*]}) and the files filed by person to the committed files"
}

log="$(mktemp)"
if ! pnpm -s build-players --no-stamp 2>&1 | tee "$log"; then
  reason="$(grep -m1 -E '^(FAILED|Error)' "$log" || tail -n 1 "$log")"
  annotate "pnpm build-players failed on the new $sport rosters, so they are not committed: ${reason}. Update data/player-identity.json, then run pnpm build-players and commit."
  restore
  exit 1
fi

if ! pnpm exec vitest run tests/players-registry.test.ts 2>&1 | tee "$log"; then
  reason="$(grep -m1 -E '(AssertionError|Error):' "$log" || echo 'see the step log')"
  annotate "tests/players-registry.test.ts failed on the registry rebuilt from the new $sport rosters, so they are not committed: ${reason}. Run pnpm build-players and the test by hand."
  restore
  exit 1
fi

echo "rebuilt the registry from the new $sport rosters; tests/players-registry.test.ts passed"

# Re-keyed files filed by person ride with the rosters (see the header); a person looks over what moved.
if [ "${#filed_by_person[@]}" -gt 0 ] && ! git diff --quiet -- "${filed_by_person[@]}"; then
  moved="$(git diff --name-only -- "${filed_by_person[@]}" | tr '\n' ' ')"
  echo "::warning title=Player registry (${sport} records re-keyed)::pnpm build-players re-keyed records filed by person on the new ${sport} rosters (${moved% }): an id it retired became the id that stayed, or a name took the roster's spelling. They are committed with the rosters; look over the refresh commit's diff of them."
  git diff -U0 -- "${filed_by_person[@]}" | grep -E '^[-+] ' | head -n 40 || true
fi
