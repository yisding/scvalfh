#!/usr/bin/env bash
#
# The response contract every deploy of this site answers, checked over HTTP on one URL of every
# kind against a server you started yourself. All three deploys are held to it: `next start`, the
# vinext Node server and the vinext Cloudflare Worker (in workerd, through `vite preview`).
# Exits non-zero after listing every mismatch, and every request that fails or times out.
#
#   pnpm build && pnpm exec next start -p 3117 &
#   bash scripts/checks/smoke-server.sh http://127.0.0.1:3117 next
#
#   pnpm build:vinext && pnpm exec vinext start --port 3118 &
#   bash scripts/checks/smoke-server.sh http://127.0.0.1:3118 node
#
#   pnpm build:cloudflare && pnpm exec vite preview --mode cloudflare --port 3119 --host 127.0.0.1 &
#   bash scripts/checks/smoke-server.sh http://127.0.0.1:3119 workers
#
# What it checks: the sitemap lists the fixed pages, a few per-league pages by name, and EXACTLY
# the snapshot's count of every generateStaticParams family (game, scores, teams, standings,
# schedule, playoffs; a game is at its slug, and every alias of it, its old id URL included, is no
# page but a 308 to that slug, with its OG image, and is kept out of the sitemap), and data/field-hockey/clubs.json's count of /clubs/<slug> (DESIGN §17; no
# OG card of its own, so none is fetched), and in the field hockey build the tournaments' pages (DESIGN §57, §58: exactly
# the count src/domain/tournaments/editions.ts, the events' files and the archive's files give of /tournaments, its series,
# editions, each live edition's schedule, clubs, divisions, club and team pages and each archived edition's divisions;
# the root OG card, so none is fetched) and their short and old addresses' redirects (/festival a 307 to its edition,
# /festival/schedule and Brighton's single-site /nitq/u16 308s, /club-results and an archived edition's old page and
# division 308s), and /club-season in the build that has it (DESIGN §40), and in the
# volleyball build the NCVA league's pages (DESIGN §41): exactly the event files' count of age group, round, day of play
# and club team season pages, a sample of each holding its own content (scripts/checks/lib/club-season-samples.ts: an age group, a
# round, a day of play, a team with players from the tracked rosters, one with none, one entered under three rows), each former
# team slug a 308 to its team's page, and an unknown age group, round, season, club or team a 404 (in every other
# build the family is all 404s); the old anchors resolve without JavaScript (in field hockey's build: /standings
# #de-anza #el-camino and the other section/league/division ids, the two region wrappers #norcal
# #socal and the Southern California sections, leagues and divisions (DESIGN-socal §2.4) and the Southern
# Section independents' block #independents (DESIGN §24.9), /standings/scval,
# /standings/bval, /playoffs #scval #bval #pcal #eal (the EAL's Super Regional card) #key-dates and
# the SoCal cards #sunset #city #north-county #metro #independents, a /schedule row per game day; in another sport's
# build, each of its leagues' ids on /standings and /playoffs); every page the sitemap
# lists answers 200 with its own content (a <main>, one <h1>
# and the canonical URL of that path, the bare origin for the page / renders) and the next.config headers() cache rule, as do the metadata
# routes and Route Handlers, whose images must be real PNGs of the declared size; hashed assets keep
# the immutable cache (a stylesheet, a script chunk and a font; a missing one is a no-store 404);
# the manifest names the site and its icons and robots.txt allows everything; an unknown URL, or an unknown param in
# any dynamic family (/standings/nope, /schedule/nope, /playoffs/nope, /playoffs/scval,
# /playoffs/eal, /playoffs/sunset, /playoffs/city and /playoffs/independents — leagues or a group, but not
# tournament leagues —
# /playoffs/ccs, /teams/nope, /clubs/nope, /tournaments/nope, /tournaments/festival/2026/nope, /national-clubs/nope, …), is a no-store 404 with the root not-found page (its
# OG card, where the family has one, an empty 404, /playoffs/scval/opengraph-image,
# /playoffs/eal/opengraph-image and /playoffs/sunset/opengraph-image included),
# rendered with the same SITE_URL and build instant as the prerendered pages and marked noindex; pages carry an ETag
# and answer a revalidation with 304; HEAD, POST and a trailing slash get the framework's answers;
# poweredByHeader stays off; and the patch's two internal headers (x-vinext-prerender-page-cache-control,
# x-vinext-cached-not-found-page) never leave the server (checked on every response above, 304s included).
#
# The target names the deploy, for the few checks that differ by design:
# - next/node: hashed CSS goes out gzipped (`next start` compresses; vinext's Node target serves
#   its build-time precompressed copy). Not workers: workerd preview compresses nothing, and in
#   production Cloudflare's edge does it, after the Worker.
# - next/node: a bare If-None-Match gets a 304. Not workers under `vite preview`, which adds
#   `Cache-Control: no-cache` to it (see the revalidation checks at the end).
# - node/workers: /icon-192 and /icon-512 must be a cache HIT, served from the build rather than
#   rendered per request with satori/resvg. Next has no such header contract for Route Handlers.
# - node/workers: a page's RSC payload, what vinext's client router fetches on navigation, is served
#   from the build with the page's cache rule. vinext asks for it as Next does, the page's URL with
#   `RSC: 1` and a `_rsc` hash of the router-state headers; a request without the hash is a 307 to
#   the URL that has it, which is how this script learns that URL. Next's own flight requests are
#   not made here.
# - workers: the raw static-cache files the Worker reads through its ASSETS binding are not public.
#   (Build metadata, /.vite/ and vinext's client-entry manifest, is a 404 on all three.)

set -euo pipefail

if [ $# -ne 2 ] || [[ ! "$2" =~ ^(next|node|workers)$ ]]; then
  echo "usage: $0 <base-url> <next|node|workers>" >&2
  exit 2
fi
base=${1%/} target=$2

public='public, max-age=0, must-revalidate'
nostore='private, no-cache, no-store, max-age=0, must-revalidate'
immutable='public, max-age=31536000, immutable'
failed=0
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# A dead or wrong server fails here, once and loudly, rather than as one "request failed" per URL.
if ! curl -sS --max-time 20 -o /dev/null "$base/"; then
  echo "FAIL: no server answering at $base" >&2
  exit 1
fi

header() { awk -v k="$1" 'tolower($0) ~ "^" k ":" { sub(/^[^:]*: */, ""); print; exit }' "$tmp/h"; }
fail() { echo "FAIL $1: $2"; failed=1; }
quiet=0
# expect PATH STATUS TYPE CACHE [curl args...] — TYPE is a prefix, so text/html matches
# "text/html; charset=utf-8"; the body is left in $tmp/b and the headers in $tmp/h.
expect() {
  local path=$1 status=$2 type=$3 cache=$4; shift 4
  : > "$tmp/b"; : > "$tmp/h"
  if ! curl -sS --max-time 20 -o "$tmp/b" -D "$tmp/h" "$@" "$base$path"; then
    fail "$path" "request failed"; return 0
  fi
  tr -d '\r' < "$tmp/h" > "$tmp/h2" && mv "$tmp/h2" "$tmp/h"
  local got; got=$(awk 'NR == 1 { print $2 }' "$tmp/h")
  [ "$got" = "$status" ] || fail "$path" "status $got, expected $status"
  [ -z "$type" ] || [[ "$(header content-type)" == "$type"* ]] || fail "$path" "content-type '$(header content-type)', expected $type"
  [ -z "$cache" ] || [ "$(header cache-control)" = "$cache" ] || fail "$path" "cache-control '$(header cache-control)', expected '$cache'"
  [ -z "$(header x-powered-by)" ] || fail "$path" "sends x-powered-by"
  # The two side channels of patches/vinext@1.4.5.patch never leave the server: the build
  # prerender's header is only set while VINEXT_PRERENDER=1, and the marker on a 404 page served
  # from the cache is removed by the response finalizer (server/app-rsc-response-finalizer.js).
  [ -z "$(header x-vinext-prerender-page-cache-control)" ] || fail "$path" "leaks x-vinext-prerender-page-cache-control"
  [ -z "$(header x-vinext-cached-not-found-page)" ] || fail "$path" "leaks x-vinext-cached-not-found-page"
  [ "$quiet" = 1 ] || echo "$got $path"
}
# from_build PATH — on the vinext targets, the response just fetched came from the build's
# prerender, not from a render on request (Next has no such header contract for Route Handlers).
from_build() {
  [ "$target" = next ] || [ "$(header x-nextjs-cache)" = HIT ] ||
    fail "$1" "x-nextjs-cache '$(header x-nextjs-cache)', expected HIT (rendered per request, not served from the build)"
}
# page PATH — a prerendered page, with real content of its own: a <main>, exactly one <h1>, and the
# canonical URL of PATH (so a 200 carrying an empty shell or another route's HTML fails).
# One page is canonically another: the page / renders has an address of its own, and its canonical URL there is
# the bare origin (src/catalog/sports/home.ts HOME_PAGE_PATH, read into $home_page with the facts below, before any page() call):
# /schedule, the same score day as / since the 2026-11-12 refresh (src/site/features/schedule/ScoreDay.tsx), or
# /club-season in a build whose home is the club season (DESIGN §40), where /schedule is canonically itself.
page() {
  local want="${1%/}"; [ "$1" != "${home_page:-/schedule}" ] || want=""
  expect "$1" 200 text/html "$public"
  from_build "$1"
  grep -qF '<main' "$tmp/b" || fail "$1" "no <main> in the body"
  local h1; h1=$(grep -oE '<h1[ >]' "$tmp/b" | wc -l | tr -d ' ' || true)
  [ "$h1" = 1 ] || fail "$1" "$h1 <h1> elements, expected 1"
  local canonical; canonical=$(grep -oE '<link rel="canonical" href="[^"]*"' "$tmp/b" | sed -n '1s/.*href="//; 1s/"$//p' || true)
  [ "$canonical" = "$origin$want" ] || fail "$1" "canonical '$canonical', expected '$origin$want'"
}
# png PATH WIDTH HEIGHT [curl args...] — a prerendered image route answering with a real PNG of the declared size,
# with the pages' cache rule unless png_cache says otherwise (empty: not checked).
png() {
  expect "$1" 200 image/png "${png_cache-$public}" "${@:4}"
  from_build "$1"
  local sig size
  sig=$(od -An -tx1 -N8 "$tmp/b" | tr -d ' \n')
  [ "$sig" = 89504e470d0a1a0a ] || { fail "$1" "body is not a PNG ($(wc -c < "$tmp/b" | tr -d ' ') bytes)"; return 0; }
  # The IHDR chunk follows the signature: width and height are big-endian 32-bit at bytes 16-23.
  size=$(od -An -tu1 -j16 -N8 "$tmp/b" | awk '{ for (i = 1; i <= NF; i++) b[n++] = $i }
    END { printf "%dx%d", ((b[0] * 256 + b[1]) * 256 + b[2]) * 256 + b[3], ((b[4] * 256 + b[5]) * 256 + b[6]) * 256 + b[7] }')
  [ "$size" = "${2}x${3}" ] || fail "$1" "PNG is $size, expected ${2}x${3}"
}

# sharded FUNCTION — runs FUNCTION once per non-empty line of stdin, the line's words as its arguments. Each
# check is a curl and a dozen small greps and awks, and there are thousands (every page of the sitemap, every old
# game URL), so the lines are split into SMOKE_JOBS contiguous shards run side by side (one per core by default;
# SMOKE_JOBS=1 runs them one by one), each shard with scratch files of its own. A shard's output is printed whole,
# in input order, once every shard has finished, so the report reads as a one-at-a-time run's would; a FAIL line
# in it fails the run, as does a shard that dies (set -e), naming itself.
sharded() {
  local fn=$1 lines n per i status shards
  lines=$(grep . || true)
  n=$(grep -c . <<< "$lines" || true)
  shards=${SMOKE_JOBS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)}
  [[ "$shards" =~ ^[1-9][0-9]*$ ]] || shards=4
  per=$(( (n + shards - 1) / shards ))
  [ "$per" -gt 0 ] || return 0
  local pids=()
  for ((i = 0; i < shards; i++)); do
    mkdir -p "$tmp/shard-$i"
    (
      tmp="$tmp/shard-$i"
      sed -n "$((i * per + 1)),$(((i + 1) * per))p" <<< "$lines" | while read -r -a args; do "$fn" "${args[@]}"; done
    ) > "$tmp/shard-$i.out" 2>&1 &
    pids+=("$!")
  done
  for ((i = 0; i < shards; i++)); do
    status=0
    wait "${pids[$i]}" || status=$?
    cat "$tmp/shard-$i.out"
    ! grep -q '^FAIL ' "$tmp/shard-$i.out" || failed=1
    [ "$status" = 0 ] || fail "$fn" "shard $((i + 1)) of $shards exited with status $status"
  done
}

expect / 200 text/html "$public"
# What every page and 404 below must agree with: the origin SITE_URL gives canonical URLs, og:image
# and the sitemap (/ is canonically the bare origin), the full og:image URL of the root (a 404 is
# the root not-found page, so it shares it), and whether the footer calls the snapshot stale
# (measured against the build instant). Every 404 is rendered on request while / comes from the
# build, so a server reading either value at run time, or a Worker whose clock reads the Unix epoch
# at module scope, shows up as a mismatch (see vite.config.ts).
origin=$(grep -oE '<link rel="canonical" href="https?://[^/"]+"' "$tmp/b" | sed -n '1s/.*href="//; 1s/"$//p' || true)
og=$(grep -oE '<meta property="og:image" content="[^"]+"' "$tmp/b" | sed -n 1p || true)
stale=$(grep -c 'so newer scores may be missing' "$tmp/b" || true)
[ -n "$origin" ] || fail / "no canonical URL naming the site origin"
[[ "$og" == "<meta property=\"og:image\" content=\"$origin/"* ]] || fail / "og:image '${og#*content=\"}' is not an absolute URL on $origin"

# The counts every family must have, from the snapshot this tree holds as src/store/season/snapshot.ts loads it (the
# one the server was built from), never from the server: games, distinct game dates, teams, leagues,
# league-tournament leagues, the clubs of data/field-hockey/clubs.json (every club has a page, one with no tied player
# included), the tournaments' page count, the first live edition's address and an NITQ site's (lib/tournaments: 0 and
# 'none' in a build without them, HAS_FESTIVAL), the own address of the page /
# renders and whether the build has /club-season (src/catalog/sports/home.ts HOME_PAGE_PATH; src/catalog/sports/features.ts HAS_CLUB_HUB), and each old URL segment of a game as `<segment> <the game's slug>`: every alias (`Game.aliases`,
# src/domain/games/game-urls.ts: a slug it had, and the id it was published at before slugs, a MaxPreps GUID or sblive-N,
# cifsds-A-at-B, official-D-A-at-B), and for a schedule-only game (not stored, so nothing lists an alias for it)
# its `official-` id segment where its slug is that id without the prefix, which is where proxy.ts sends it. A
# game first listed since slugs has no alias, and its id was never a URL.
facts=$(node_modules/.bin/tsx -e '
  import fs from "node:fs";
  import { getSnapshot } from "./src/store/season/snapshot";
  import { gameIdToParam as param } from "./src/domain/games/game-id";
  import { festivalClubSlugs, festivalDivisionSlugs, festivalTeamSlugs } from "./src/store/tournaments/live-event-files";
  import { builtEditions, builtSeries, liveEditions } from "./src/store/tournaments/tournaments";
  import { archiveDivisionParams } from "./src/store/tournaments/archive";
  import { HOME_PAGE_PATH } from "./src/catalog/sports/home";
  import { DATA_DIR } from "./src/catalog/sports/current";
  import { HAS_CLUB_HUB } from "./src/catalog/sports/features";
  // The snapshot as the site loads it: src/store/season/snapshot.ts adds a game for each official fixture and each
  // configured game the feeds lack, and every one of them has a page.
  const s = getSnapshot();
  const clubs = JSON.parse(fs.readFileSync(DATA_DIR + "/clubs.json", "utf8")).clubs;
  console.log([s.games.length, new Set(s.games.map((g) => g.dateKey)).size, s.teams.length, s.season.leagues.length,
    s.season.leagues.filter((l) => l.postseasonKind === "league-tournament").length, clubs.length,
    // The index, each series and edition, for each live edition its schedule, club index, divisions, clubs and teams,
    // and the divisions of each archived edition (DESIGN §58).
    (builtEditions().length > 0 ? 1 : 0) + builtSeries().length + builtEditions().length +
      liveEditions().reduce((n, e) => n + 2 + festivalDivisionSlugs(e.festivalKey).length + festivalClubSlugs(e.festivalKey).length + festivalTeamSlugs(e.festivalKey).length, 0) +
      (builtEditions().length > 0 ? archiveDivisionParams().length : 0),
    liveEditions()[0]?.path ?? "none", liveEditions().find((e) => e.festivalKey.startsWith("nitq/"))?.path ?? "none",
    HOME_PAGE_PATH, HAS_CLUB_HUB ? 1 : 0].join(" "));
  console.log(s.season.leagues.filter((l) => l.postseasonKind === "league-tournament").map((l) => l.id).join(" "));
  console.log(s.season.leagues.map((l) => l.id).join(" "));
  const old = new Map<string, string>();
  for (const g of s.games) {
    const official = g.contestId === "official:" + g.slug ? [param(g.contestId)] : [];
    for (const segment of [...official, ...(g.aliases ?? [])]) old.set(segment, g.slug!);
  }
  for (const g of s.games) old.delete(g.slug!);
  for (const [segment, slug] of old) console.log(segment + " " + slug);')
read -r n_games n_dates n_teams n_leagues n_tournaments n_clubs n_tournament_pages live_edition nitq_edition \
  home_page has_hub <<< "$(sed -n 1p <<< "$facts")"
league_ids=$(sed -n 3p <<< "$facts")
aliases=$(sed -n '4,$p' <<< "$facts")
sport=${SCVAL_SPORT:-field-hockey}
# The NCVA league's pages (DESIGN §41), from the event files as the build read them: counts, samples, former slugs
# and the addresses that must 404 (scripts/checks/lib/club-season-samples.ts; counts 0 0 0 outside the volleyball build).
league=$(node_modules/.bin/tsx scripts/checks/lib/club-season-samples.ts)
read -r _ n_league_ages n_league_rounds n_league_teams n_league_days <<< "$(grep '^counts ' <<< "$league")"

# Every page the sitemap lists: the fixed routes (plus a few per-league pages by name), and each
# generateStaticParams family with EXACTLY the snapshot's count, or data/field-hockey/clubs.json's for /clubs/
# (scripts/checks/assert-vinext-prerender.ts also matches the sitemap against the prerendered pages one
# for one).
expect /sitemap.xml 200 application/xml "$public"
from_build /sitemap.xml
locs=$(grep -oE '<loc>[^<]+</loc>' "$tmp/b" | sed -E 's#</?loc>##g' || true)
paths=$(grep -F "$origin/" <<< "$locs" | sed "s#^$origin##" || true)
[ "$(grep -c . <<< "$locs")" = "$(grep -c . <<< "$paths")" ] || fail /sitemap.xml "a <loc> is not on $origin"
for path in / /about /standings /schedule /playoffs /teams /leaders /history/2025-26 /clubs /commits /recruiting; do
  grep -qxF "$path" <<< "$paths" || fail /sitemap.xml "does not list $path"
done
# A few per-league pages by name: field hockey's own leagues; in another build, each league's standings and schedule.
if [ "$sport" = field-hockey ]; then
  named='/standings/bval /standings/mcal /standings/eal /schedule/scval /schedule/mcal /schedule/eal /playoffs/mcal
    /standings/sunset /standings/city /standings/north-county /standings/metro /standings/independents
    /schedule/sunset /schedule/city /schedule/north-county /schedule/metro /schedule/independents'
else
  named=$(for id in $league_ids; do echo "/standings/$id /schedule/$id"; done)
fi
for path in $named; do
  grep -qxF "$path" <<< "$paths" || fail /sitemap.xml "does not list $path"
done
# The tournaments' pages (DESIGN §57, §58), in the build that has them: the index, the first live edition's hub, schedule
# and club index, an NITQ site's hub once one is posted, and archived editions and divisions of both folders (a past
# edition, the festival's under its URL series, and a ranking-only one); none in any other build.
if [ "$n_tournament_pages" != 0 ]; then
  for path in /tournaments "$live_edition" "$live_edition/schedule" "$live_edition/clubs" /tournaments/nitq/2026-27 \
    /tournaments/sunshine-showcase/2027 /tournaments/cal-cup /tournaments/cal-cup/2026 /tournaments/cal-cup/2026/u14-girls \
    /tournaments/festival/2025 /tournaments/rcc-region-3 /tournaments/rcc-region-3/u14-2026 /tournaments/rcc-region-3/u14-2026/u14-girls; do
    grep -qxF "$path" <<< "$paths" || fail /sitemap.xml "does not list $path"
  done
  [ "$nitq_edition" = none ] || grep -qxF "$nitq_edition" <<< "$paths" || fail /sitemap.xml "does not list $nitq_edition"
elif grep -qE '^/tournaments(/|$)' <<< "$paths"; then
  fail /sitemap.xml "lists a /tournaments page in a build without them"
fi
# The club season's hub (DESIGN §40), in the build that has it (SPORT_FEATURES.clubHub), whichever page / renders.
if [ "$has_hub" = 1 ]; then
  grep -qxF /club-season <<< "$paths" || fail /sitemap.xml "does not list /club-season"
elif grep -qxF /club-season <<< "$paths"; then
  fail /sitemap.xml "lists /club-season in a build without the page"
fi
# The archive's old hub and pages (DESIGN §58.5) are redirects, never pages, in any build.
if grep -qE '^/club-results(/|$)' <<< "$paths"; then
  fail /sitemap.xml "lists a /club-results address, which redirects"
fi
families=''
for family in "game:$n_games" "scores:$n_dates" "teams:$n_teams" "standings:$n_leagues" "schedule:$n_leagues" \
  "playoffs:$n_tournaments" "clubs:$n_clubs"; do
  n=$(grep -cE "^/${family%:*}/[^/]+$" <<< "$paths" || true)
  [ "$n" = "${family#*:}" ] || fail /sitemap.xml "lists $n /${family%:*}/ pages, expected ${family#*:} (from the snapshot or data/field-hockey/clubs.json)"
  families+=" $n /${family%:*}/"
done
# The tournaments' pages (DESIGN §57, §58), all under /tournaments: exactly the registry's and the files' count.
n=$(grep -cE '^/tournaments(/|$)' <<< "$paths" || true)
[ "$n" = "$n_tournament_pages" ] || fail /sitemap.xml "lists $n /tournaments pages, expected $n_tournament_pages (from lib/tournaments, the events' files and the archive's)"
families+=" $n /tournaments/"
# ---- national clubs (DESIGN §59): the index and one page per registry club with a tied team, exactly the count
# lib/national-clubs gives from the events' files and the archive; none in a build without them.
n_national=$(node_modules/.bin/tsx -e '
  import { readNationalArchive } from "./src/store/tournaments/national-club-archive";
  import { nationalTeamsAndPages } from "./src/store/tournaments/national-club-directory";
  import { HAS_NATIONAL_CLUBS } from "./src/catalog/sports/features";
  console.log(HAS_NATIONAL_CLUBS ? nationalTeamsAndPages(readNationalArchive(".")).pages.length : 0);')
if [ "$n_national" != 0 ]; then
  grep -qxF /national-clubs <<< "$paths" || fail /sitemap.xml "does not list /national-clubs"
  n=$(grep -cE '^/national-clubs/[^/]+$' <<< "$paths" || true)
  [ "$n" = "$n_national" ] || fail /sitemap.xml "lists $n /national-clubs/ pages, expected $n_national (from lib/national-clubs)"
  families+=" $n /national-clubs/"
  national_404='/national-clubs/nope'
elif grep -qE '^/national-clubs(/|$)' <<< "$paths"; then
  fail /sitemap.xml "lists a /national-clubs page in a build without them"
else
  national_404='/national-clubs /national-clubs/nope'
fi
# ---- end national clubs
# The NCVA league's families (DESIGN §41), nested below /club-season and /clubs/<club>: exact counts, none elsewhere.
# `day` is no event's key (src/domain/club-season/ncva-events.ts), so the days' pages are counted apart and left out of the age groups'.
for family in "club-season/[^/]+/[^/]+/[^/]+:$n_league_ages:age group" "club-season/[^/]+/[^/]+/[^/]+/[^/]+:$n_league_rounds:round" \
  "club-season/[^/]+/day/[^/]+:$n_league_days:day page" "clubs/[^/]+/[^/]+/[^/]+:$n_league_teams:club team season"; do
  IFS=: read -r pattern want what <<< "$family"
  n=$(grep -E "^/$pattern$" <<< "$paths" | { [ "$what" = 'age group' ] && grep -vE '^/club-season/[^/]+/day/' || cat; } | grep -c . || true)
  [ "$n" = "$want" ] || fail /sitemap.xml "lists $n $what pages, expected $want (from the NCVA event files)"
  families+=" $n ${what}s"
done
listed_aliases=$(grep -xFf <(sed -n 's#^\([^ ]*\) .*#/game/\1#p' <<< "$aliases") <<< "$paths" || true)
[ -z "$listed_aliases" ] || fail /sitemap.xml "lists a redirected game alias: $(sed -n 1p <<< "$listed_aliases")"
quiet=1
sharded page <<< "$paths"
quiet=0
echo "200 every page in /sitemap.xml ($(grep -c . <<< "$paths"):$families)"

# Old game URLs (SPEC §8.1): every segment a game was published at before (a slug it had; its contest id, the
# URL before slugs: /game/<MaxPreps GUID>, /game/sblive-<n>, /game/cifsds-<a>-at-<b>, /game/official-<date>-<a>-at-<b>)
# is a permanent redirect to the game's slug, and its OG image to that page's (next.config.ts redirects() for a
# slug, proxy.ts for an id; src/store/redirects/games.ts). The slug is a page the sitemap lists, so it was fetched above.
# One hop, or two in the one case src/store/redirects/games.ts legacyGameTarget describes: an `official-` id whose first
# answer is that segment without its prefix, itself an alias of the same game (a game at a neutral site). That
# alias has its own row here, which must go straight to the slug, so no chain is longer and none can loop.
# redirect FROM TO — /game/FROM and its OG image answer a 308 to the game's slug TO (or its one allowed second hop).
redirect() {
  local from=$1 to=$2 suffix hop ok
  grep -qxF "/game/$to" <<< "$paths" || fail "/game/$from" "its game's page /game/$to is not in the sitemap"
  for suffix in '' /opengraph-image; do
    expect "/game/$from$suffix" 308 '' ''
    hop=$(header location); hop=${hop#/game/}; hop=${hop%"$suffix"}
    ok=0
    if [ "$(header location)" = "/game/$hop$suffix" ]; then
      if [ "$hop" = "$to" ]; then ok=1
      elif [ "official-$hop" = "$from" ] && grep -qxF "$hop $to" <<< "$aliases"; then ok=1
      fi
    fi
    [ "$ok" = 1 ] || fail "/game/$from$suffix" "location '$(header location)', expected /game/$to$suffix"
  done
}
n_redirects=$(grep -c . <<< "$aliases" || true)
quiet=1
sharded redirect <<< "$aliases"
quiet=0
echo "308 every old game URL and its OG image ($n_redirects)"
# The awards draft's old address is a 307 to the published post on Stick Together, in field hockey's build alone
# (src/site/features/home/awards.ts); in the others it is the 404 any unknown path is.
awards_url=$(grep -oE "https://www\.sticktogetherfh\.com/[^']*" src/site/features/home/awards.ts)
if [ "${SCVAL_SPORT:-field-hockey}" = field-hockey ]; then
  expect /draft/awards 307 '' ''
  [ "$(header location)" = "$awards_url" ] || fail /draft/awards "location '$(header location)', expected $awards_url"
else
  expect /draft/awards 404 '' ''
fi

# The tournaments' short and old addresses (src/domain/tournaments/redirects.ts, DESIGN §57.3, §58.5), in field hockey's build
# alone: a series' short address is a 307 to its current edition, an old deep link a 308 to the same page under
# /tournaments, Brighton's single-site address of Dec 18-20 a 308 straight to Brighton's page now, and the archive's
# /club-results addresses 308s to the index and the edition's pages (the festival's under its URL series). In the
# others, the 404 any unknown path is.
if [ "${SCVAL_SPORT:-field-hockey}" = field-hockey ]; then
  while read -r code from to; do
    expect "$from" "$code" '' ''
    [ "$(header location)" = "$to" ] || fail "$from" "location '$(header location)', expected $to"
  done <<'EOF_REDIRECTS'
307 /festival /tournaments/festival/2026
307 /nitq /tournaments/nitq/2026-27
307 /sunshine /tournaments/sunshine-showcase/2027
308 /festival/schedule /tournaments/festival/2026/schedule
308 /winterescape/clubs /tournaments/winter-escape/2027/clubs
308 /nitq/brighton /tournaments/nitq-brighton/2027
308 /nitq/brighton/u16 /tournaments/nitq-brighton/2027/u16
308 /nitq/u16 /tournaments/nitq-brighton/2027/u16
308 /club-results /tournaments
308 /club-results/cal-cup-2026 /tournaments/cal-cup/2026
308 /club-results/national-hockey-festival-2025/u19-girls-11v11 /tournaments/festival/2025/u19-girls-11v11
EOF_REDIRECTS
else
  expect /festival 404 '' ''
  expect /club-results 404 '' ''
fi

# A query string survives the redirect, and an id that never was a game here is the 404 it always was.
if [ -n "$aliases" ]; then
  read -r from to <<< "$(sed -n 1p <<< "$aliases")"
  expect "/game/$from?utm_source=share" 308 '' ''
  [[ "$(header location)" == /game/*'?utm_source=share' ]] ||
    fail "/game/$from?utm_source=share" "location '$(header location)' lost the query string"
fi

# Anchors that old links and the jump links rely on, with no JavaScript (SPEC §8.1). Field hockey's are named one by
# one; another sport's build is held to its leagues' ids on /standings and /playoffs (DESIGN §41.5: the volleyball run
# that failed on field hockey's names, DESIGN §40.6).
if [ "$sport" != field-hockey ]; then
  for page_path in /standings /playoffs; do
    expect "$page_path" 200 text/html "$public"
    for id in $league_ids; do grep -qF "id=\"$id\"" "$tmp/b" || fail "$page_path" "no id=\"$id\" (anchor $page_path#$id)"; done
  done
else
expect /standings 200 text/html "$public"
for id in ccs ncs ns scval de-anza el-camino bval mt-hamilton santa-teresa pcal mcal marin-county eal \
  norcal socal ss sds sunset city north-county metro independents \
  city-western city-eastern avocado palomar valley metro-mesa metro-south-bay; do
  grep -qF "id=\"$id\"" "$tmp/b" || fail /standings "no id=\"$id\" (anchor /standings#$id)"
done
expect /standings/scval 200 text/html "$public"
for id in de-anza el-camino; do grep -qF "id=\"$id\"" "$tmp/b" || fail /standings/scval "no id=\"$id\""; done
expect /standings/bval 200 text/html "$public"
from_build /standings/bval
for id in mt-hamilton santa-teresa; do grep -qF "id=\"$id\"" "$tmp/b" || fail /standings/bval "no id=\"$id\""; done
expect /playoffs 200 text/html "$public"
# The SoCal cards (DESIGN-socal §2.4): the Sunset's 'no-postseason' card, the three San Diego
# leagues' 'section-playoffs' cards and the Southern Section independents' 'no-postseason' card
# (DESIGN §24.9), which the nav's /playoffs#<id> targets resolve to.
for id in scval bval pcal eal key-dates sunset city north-county metro independents; do
  grep -qF "id=\"$id\"" "$tmp/b" || fail /playoffs "no id=\"$id\""
done
expect /schedule 200 text/html "$public"
missing_days=0
while read -r day; do
  grep -qF "id=\"$day\"" "$tmp/b" || { missing_days=$((missing_days + 1)); [ "$missing_days" -gt 3 ] || fail /schedule "no id=\"$day\" (old /schedule#$day link)"; }
done < <(grep -oE '^/scores/[0-9-]+$' <<< "$paths" | sed 's#^/scores/##')
[ "$missing_days" -le 3 ] || fail /schedule "$missing_days game days have no anchor"
fi

# The NCVA league's samples (DESIGN §41.5): each a page of the sitemap (fetched above as a page), here held to its own
# content: the standings, a pool's anchor, a player's school link, the empty state, a team's third row.
while read -r _ kind path holds; do
  [ -n "$path" ] || continue
  page "$path"
  grep -qF "$holds" "$tmp/b" || fail "$path" "the $kind sample does not hold '$holds'"
  grep -qF 'Scores as of ' "$tmp/b" || fail "$path" "no 'Scores as of' line"
  # The followed teams' page is noindex and no sitemap entry (DESIGN §41.8).
  if [ "$kind" = your-teams ]; then
    grep -qF '<meta name="robots" content="noindex' "$tmp/b" || fail "$path" "not marked noindex"
    ! grep -qxF "$path" <<< "$paths" || fail "$path" "listed in the sitemap"
  fi
done < <(grep '^sample ' <<< "$league" || true)
# A former team slug is a 308 to the team's page (next.config.ts redirects(), src/domain/club-season/club-season.ts).
while read -r _ from to; do
  [ -n "$from" ] || continue
  expect "$from" 308 '' ''
  [ "$(header location)" = "$to" ] || fail "$from" "location '$(header location)', expected $to"
done < <(grep '^former ' <<< "$league" || true)

png /icon 32 32
png /apple-icon 180 180
png /icon-192 192 192
png /icon-512 512 512
png /opengraph-image 1200 630
png /standings/opengraph-image 1200 630
# The same images for a request vinext answers past its shared cache: an RSC request with an interception context it
# cannot verify (server/app-rsc-handler.js reads the header only with `RSC: 1`), which anyone can send. vinext first
# redirects it to the URL with its `_rsc` hash, then answers that privately. The Worker cannot draw an image
# (scripts/bundler/worker-prerender-only.ts), so each must still be the build's: /icon-192 and /icon-512, Route Handlers,
# rely on patches/vinext@1.4.5.patch (server/app-route-handler-dispatch.js) for that. vinext's routing only.
if [ "$target" != next ]; then
  for spec in '/icon 32 32' '/icon-192 192 192' '/icon-512 512 512' '/opengraph-image 1200 630'; do
    read -r img w h <<< "$spec"
    bypass=(-H 'RSC: 1' -H 'X-Vinext-Interception-Context: /')
    expect "$img" 307 '' '' "${bypass[@]}"
    hashed=$(header location | sed -E 's#^https?://[^/]+##')
    [[ "$hashed" == "$img?_rsc="* ]] || { fail "$img" "RSC redirect to '$hashed', expected $img?_rsc=…"; continue; }
    png_cache='' png "$hashed" "$w" "$h" "${bypass[@]}"
  done
fi
# One OG card per generateStaticParams family, for the page the sitemap lists first.
for family in /game/ /scores/ /teams/ /standings/ /schedule/ /playoffs/; do
  path=$(grep -m1 "^$family" <<< "$paths" || true)
  [ -z "$path" ] || png "$path/opengraph-image" 1200 630
done
expect /manifest.webmanifest 200 application/manifest+json "$public"
from_build /manifest.webmanifest
# app/manifest.ts: a name and the four icon routes checked above, or Chromium's install prompt has
# nothing to offer.
manifest=$(node -e '
  const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")), p = [];
  if (typeof m.name !== "string" || !m.name) p.push("no name");
  const src = (m.icons || []).map((i) => i.src);
  for (const want of ["/icon", "/apple-icon", "/icon-192", "/icon-512"]) if (!src.includes(want)) p.push("icons miss " + want);
  console.log(p.join("; "));' "$tmp/b" 2>&1 || echo "not JSON")
[ -z "$manifest" ] || fail /manifest.webmanifest "$manifest"
expect /robots.txt 200 text/plain "$public"
from_build /robots.txt
grep -qxF "Sitemap: $origin/sitemap.xml" "$tmp/b" || fail /robots.txt "no 'Sitemap: $origin/sitemap.xml' line"
grep -qxF 'User-Agent: *' "$tmp/b" || grep -qxF 'User-agent: *' "$tmp/b" || fail /robots.txt "no 'User-agent: *' line"
grep -qxF 'Allow: /' "$tmp/b" || fail /robots.txt "no 'Allow: /' line"

if [ "$target" != next ]; then
  expect /standings 307 '' '' -H 'RSC: 1'
  rsc=$(header location)
  if [[ "$rsc" == /standings\?_rsc* ]]; then
    expect "$rsc" 200 text/x-component "$public" -H 'RSC: 1'
    from_build "$rsc"
    [ -s "$tmp/b" ] || fail "$rsc" "empty RSC payload"
  else
    fail /standings "RSC redirect to '$rsc', expected /standings?_rsc…"
  fi
fi

expect / 200 text/html "$public"
css=$(grep -oE '/_next/static/[^"]+\.css' "$tmp/b" | sed -n 1p || true)
# Read from the HTML now: the fetches below overwrite the body.
js=$(grep -oE '/_next/static/[^"]+\.js' "$tmp/b" | sed -n 1p || true)
font=$(grep -oE '/_next/static/[^"]+\.woff2' "$tmp/b" | sed -n 1p || true)
if [ -z "$css" ]; then fail / "no /_next/static stylesheet in the HTML"; else
  expect "$css" 200 text/css "$immutable" -H 'Accept-Encoding: gzip'
  if [ "$target" != workers ]; then
    [ "$(header content-encoding)" = gzip ] || fail "$css" "content-encoding '$(header content-encoding)', expected gzip"
  fi
fi
# The immutable cache is what the headers() rule's negative lookahead protects, and it covers every
# hashed asset, not only the stylesheet: a script chunk and a self-hosted font (next/font puts them
# under /_next/static/ on both toolchains) are held to it as well.
if [ -z "$js" ]; then fail / "no /_next/static script in the HTML"; else expect "$js" 200 '' "$immutable"; fi
if [ -z "$font" ]; then fail / "no /_next/static font in the HTML"; else expect "$font" 200 font/woff2 "$immutable"; fi

# An unknown URL, an unknown param in each generateStaticParams family (all dynamicParams=false,
# and on Workers each family is its own render path), another season's history page, and a favicon
# the site does not have: each is the root not-found page as a no-store 404.
for path in /no-such-page /game/not-a-real-id /scores/1999-01-01 /teams/nope /history/2024-25 /favicon.ico \
  /standings/nope /schedule/nope /playoffs/nope /playoffs/scval /playoffs/eal /playoffs/sunset /playoffs/city \
  /playoffs/independents /playoffs/ccs /playoffs/socal /game/sblive-0 /clubs/nope \
  /tournaments/nope /tournaments/festival/nope /tournaments/festival/2026/nope /tournaments/festival/2026/clubs/nope \
  /tournaments/festival/2026/teams/nope /tournaments/nitq/2026-27/schedule /tournaments/sunshine-showcase/2027/clubs \
  /tournaments/cal-cup/1999 /tournaments/cal-cup/2026/nope /tournaments/cal-cup/2026/schedule /tournaments/cal-cup/2026/clubs \
  /tournaments/rcc-region-3/u14-2026/teams/x /club-results/nope /nitq/nope \
  $national_404 \
  /game/00000000-0000-4000-8000-000000000000 /game/cifsds-nobody-at-nowhere /game/1999-01-01-nobody-at-nowhere \
  $(sed -n 's/^nope //p' <<< "$league"); do
  expect "$path" 404 text/html "$nostore"
  grep -qF '>Page not found</h1>' "$tmp/b" || fail "$path" "not the root not-found page"
  got_og=$(grep -oE '<meta property="og:image" content="[^"]+"' "$tmp/b" | sed -n 1p || true)
  [ "$got_og" = "$og" ] || fail "$path" "og:image '${got_og#*content=\"}', expected '${og#*content=\"}' as on /"
  got_stale=$(grep -c 'so newer scores may be missing' "$tmp/b" || true)
  [ "$got_stale" = "$stale" ] || fail "$path" "stale-snapshot notice shown $got_stale time(s), / shows it $stale"
  # One robots directive, noindex: app/layout.tsx deliberately sets none, so the 404's own is not
  # contradicted by an "index, follow" beside it (two tags were measured before that was removed).
  robots=$(grep -oE '<meta name="robots" content="[^"]*"' "$tmp/b" | sed -E 's/.*content="//; s/"$//' | tr '\n' '|' || true)
  [ "$robots" = "noindex|" ] || fail "$path" "robots meta '${robots%|}', expected exactly one: noindex"
done
# An OG card for an unknown param is notFound() in the metadata route: an empty 404 that keeps the
# headers() cache rule, as `next start` sends it (Next gives only page 404s the no-store header).
# The 404 is as stable as any 200 here, both changing only with a new snapshot and deploy.
# The three new families validate their param before any accessor (SPEC §8.1): /playoffs/scval,
# /playoffs/eal, /playoffs/sunset and /playoffs/city are real leagues but not tournament leagues
# (the EAL's Super Regional has no bracket, the Southern Section holds no playoffs, the San Diego
# Section publishes its own), so their cards must 404 too.
for path in /game/not-a-real-id /scores/1999-01-01 /teams/nope \
  /standings/nope /schedule/nope /playoffs/scval /playoffs/eal /playoffs/sunset /playoffs/city /playoffs/nope; do
  expect "$path/opengraph-image" 404 '' "$public"
done
# A hashed-asset URL that is not in the build is a no-store 404, never a 200 or the immutable cache.
expect /_next/static/chunks/no-such-file.css 404 '' "$nostore"

# The framework's answers to the other request shapes: HEAD as GET without a body, a POST to a page
# refused, and a trailing slash redirected to the canonical path.
expect /standings 200 text/html "$public" --head
expect / 405 '' '' -X POST
expect /standings/ 308 '' ''
[ "$(header location)" = /standings ] || fail /standings/ "location '$(header location)', expected /standings"

# Build metadata the vinext builds leave beside their assets is never public: Vite's manifest
# (vinext start refuses /.vite/; the Workers upload leaves it out through .assetsignore) and
# vinext's client-entry manifest (left out of the Workers upload by patches/vinext@1.4.5.patch,
# index.js). On Next both are plain misses.
for path in /.vite/manifest.json /vinext-client-entry-manifest.json; do expect "$path" 404 '' ''; done

if [ "$target" = workers ]; then
  expect /_vinext/static-cache/index.json 404 '' ''
  # And a file that is really there, when this tree holds the build being served.
  cached=$(find .cloudflare/output -path '*/_vinext/static-cache/*.html' 2>/dev/null | sed -n 1p || true)
  if [ -n "$cached" ]; then expect "/_vinext/static-cache/${cached##*/}" 404 '' ''; fi
  # The Worker config the build emitted from cloudflare.config.ts, when this tree holds it: the
  # typed config is only proven parsed here (`vinext-cloudflare deploy --dry-run` echoes nothing
  # but the project name). Checks the settings the response contract above relies on.
  config=.cloudflare/output/v0/workers/default/worker.config.json
  if [ -f "$config" ]; then
    date=$(grep -oE "compatibilityDate: '[0-9-]+'" cloudflare.config.ts | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}' || true)
    problems=$(node -e '
      const c = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")), p = [];
      // cloudflare.config.ts WORKER_NAMES: one Worker per sport, field hockey keeping the original name.
      const sport = process.env.SCVAL_SPORT || "field-hockey";
      const want = sport === "field-hockey" ? "scvalfh" : `scvalfh-${sport}`;
      if (c.name !== want) p.push(`name ${JSON.stringify(c.name)}, expected ${JSON.stringify(want)} for ${sport}`);
      if (c.compatibilityDate !== process.argv[2]) p.push(`compatibilityDate ${c.compatibilityDate}, cloudflare.config.ts has ${process.argv[2]}`);
      if (!c.compatibilityFlags?.includes("nodejs_compat")) p.push("no nodejs_compat flag");
      if (c.assets?.notFoundHandling !== "none") p.push(`assets.notFoundHandling ${c.assets?.notFoundHandling}`);
      if (!c.assets?.runWorkerFirst?.includes("/_vinext/static-cache/*")) p.push("assets.runWorkerFirst misses /_vinext/static-cache/*");
      if (c.env?.ASSETS?.type !== "assets") p.push("no ASSETS binding");
      if (Object.keys(c.vars ?? {}).length) p.push(`vars ${Object.keys(c.vars).join(",")} (expected none)`);
      console.log(p.join("; "));' "$config" "$date")
    if [ -n "$problems" ]; then fail "$config" "$problems"; else echo "ok $config"; fi
  fi
fi

# Revalidation, on a fixed page and a generated one. `Cache-Control: max-age=0` is what a browser
# sends when it revalidates. It is also needed for workers: `vite preview` forwards requests to
# workerd with undici's fetch, which (per the Fetch standard) marks a conditional request no-store
# and adds `Cache-Control: no-cache` unless the request already has a Cache-Control, and no-cache is
# never answered with 304 (as on Next.js). So a bare If-None-Match is checked on next and node only.
for path in / "$(grep -m1 '^/game/' <<< "$paths" || true)"; do
  [ -n "$path" ] || continue
  expect "$path" 200 text/html "$public"
  etag=$(header etag)
  if [ -z "$etag" ]; then fail "$path" "no ETag"; continue; fi
  expect "$path" 304 '' "$public" -H "If-None-Match: $etag" -H 'Cache-Control: max-age=0'
  [ "$target" = workers ] || expect "$path" 304 '' "$public" -H "If-None-Match: $etag"
done

exit "$failed"
