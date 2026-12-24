#!/usr/bin/env bash
# Vercel's "Ignored Build Step" for the projects this repo deploys (docs/deployment.md): the field hockey
# site, the girls soccer site (SCVAL_SPORT=soccer, soccer.ncfh.net), the boys basketball site
# (SCVAL_SPORT=basketball), the girls volleyball site (SCVAL_SPORT=volleyball) and the VAL's middle school soccer
# site (SCVAL_SPORT=val-soccer). Every push to main reaches every project; this skips a build whose changes since
# the project's last deployment are all ANOTHER sport's data files, which its build never reads
# (src/catalog/sports/current.ts DATA_DIR):
#
#   each sport skips a change only under data/ outside its own data/<sport>/ (the other sports' refreshes):
#   field hockey skips one only under data/soccer/, data/basketball/, data/volleyball/ or data/val-soccer/, and
#   so on. The files kept by person at the root of data/ build every sport, and so does data/broken-links.json.
#
# Set in each Vercel project (Settings → Git → Ignored Build Step), naming the project's sport:
#   bash scripts/vercel-ignore-build.sh field-hockey
#   bash scripts/vercel-ignore-build.sh soccer
#   bash scripts/vercel-ignore-build.sh basketball
#   bash scripts/vercel-ignore-build.sh volleyball
#   bash scripts/vercel-ignore-build.sh val-soccer
#
# Vercel's contract: exit 0 skips the build, exit 1 builds. Anything this cannot decide (no previous
# deployment, a previous commit outside the shallow clone, an unknown sport) builds.

set -uo pipefail

sport="${1:-${SCVAL_SPORT:-field-hockey}}"
base="${VERCEL_GIT_PREVIOUS_SHA:-}"
head="${VERCEL_GIT_COMMIT_SHA:-HEAD}"

build() { echo "vercel-ignore-build ($sport): build — $1"; exit 1; }
skip() { echo "vercel-ignore-build ($sport): skip — $1"; exit 0; }

case "$sport" in
  field-hockey | soccer | basketball | volleyball | val-soccer) ;;
  *) build "unknown sport '$sport'" ;;
esac

[ -n "$base" ] || build "no previous deployment to compare with"
# Vercel's clone is shallow: fetch the previous deployment's commit if it is not there yet.
if ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  git fetch --quiet --depth=50 origin "$base" 2>/dev/null || true
fi
git cat-file -e "$base^{commit}" 2>/dev/null || build "the previous deployment's commit $base is not in the clone"

changed=$(git diff --name-only "$base" "$head") || build "git diff $base $head failed"
[ -n "$changed" ] || skip "nothing changed since $base"

while IFS= read -r file; do
  # Its own folder builds, and so do the files filed by person every high school build reads (data/commitments.json,
  # and data/player-accounts.json, which its player index is built from) and the links every build leaves out
  # (data/broken-links.json); any other data file is another sport's.
  case "$file" in "data/$sport/"* | data/commitments.json | data/player-accounts.json | data/broken-links.json) build "$file changed" ;; data/*) ;; *) build "$file changed" ;; esac
done <<< "$changed"

skip "only another sport's data changed since $base"
