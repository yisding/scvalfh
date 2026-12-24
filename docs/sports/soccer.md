# Girls soccer

One sport per build ([why](one-build-per-sport.md)). `SCVAL_SPORT` picks it: unset (or `field-hockey`) builds this
site; `soccer` builds the girls soccer site (SCVAL, BVAL, WCAL, WBAL, PAL, SCCAL, PCAL and PSAL) from `data/soccer/`. Every command takes it:

```bash
SCVAL_SPORT=soccer pnpm fetch-data --no-vnn               # data/soccer/snapshot.json (VNN is field hockey's)
SCVAL_SPORT=soccer pnpm fetch-rosters                      # data/soccer/rosters.json
SCVAL_SPORT=soccer pnpm fetch-rosters --level freshman     # data/soccer/freshman-rosters.json
SCVAL_SPORT=soccer pnpm fetch-jv                          # data/soccer/jv.json (MaxPreps and si.com JV pages)
SCVAL_SPORT=soccer pnpm fetch-jv --level freshman         # data/soccer/freshman.json (MaxPreps' freshman feeds; "Freshman games")
SCVAL_SPORT=soccer pnpm fetch-player-stats                 # data/soccer/player-stats.json
SCVAL_SPORT=soccer pnpm fetch-prior-season                 # data/soccer/prior-season.json (2025-26, seeds the ratings)
SCVAL_SPORT=soccer pnpm build                              # or pnpm build:vinext / build:cloudflare
SCVAL_SPORT=soccer pnpm exec tsx scripts/checks/assert-prerender.ts   # and assert-budgets, assert-copy
```

What the soccer build has: SCVAL's two divisions from the official 2026-27 girls schedules (transcribed to
`data/soccer/official/scval-2026.json`), the SCVAL Soccer By-Laws' 3-1-0 points, head-to-head tiebreak and
CCS ladder (De Anza 1-3 and El Camino 1 are automatic), standings, schedules, scores, team and game pages,
leaders, JV, /playoffs and /history/2025-26 (SCVAL's 2025-26 final standings, varsity and JV, and all-league
teams, from SCVAL's own PDFs, and the WCAL's and the WBAL's from theirs; see [Last season's standings in the soccer and basketball builds](../history.md#last-seasons-standings-in-the-soccer-and-basketball-builds) and [WCAL and WBAL last season](../history.md#wcal-and-wbal-last-season)), and, since 2026-11-21, /clubs, /clubs/[slug], /commits
and /recruiting ([Girls soccer and boys basketball: recruiting](../research/soccer-and-basketball.md#girls-soccer-and-boys-basketball-recruiting)). What it leaves out: /club-calendar, the VNN
calendars and the region toggle. It reads si.com's girls soccer pages as field hockey reads its own: the scores
cross-check MaxPreps' and backfill a missing one under the same rules, except that a MaxPreps 0-0 is never
replaced (a draw is a real soccer result; `SPORT.sblive.replacesZeroZeroTies`), and each school's si.com JV team
page adds JV games. Every team's si.com ids are in `src/catalog/teams/registry/soccer/`, harvested from si.com's league
standings pages and team search and checked against each team's own page (2026-11-21). The CCS dates come
from the CCS 2026-27 Playoff Calendar and Soccer Committee report; the field size, at-large count and hosting
rule (the CCS Soccer Bylaws') are still `null` in `src/catalog/leagues/config/soccer/sections.ts`.

## Girls soccer: SCVAL (2026-11-06)

The owner asked for a girls soccer site covering SCVAL only. It is built ahead of steps 2-5, by switching
whole modules on the sport rather than splitting them, so field hockey's build is unchanged: every
prerendered page has the same text and markup as before (compared page by page, script chunk names
aside), and the field hockey tests, golden files and asserts pass as they were.

- **The switch.** `SCVAL_SPORT` (unset or `field-hockey`, or `soccer`), read once in
  `src/catalog/sports/current.ts` (`SPORT_ID`, `IS_FIELD_HOCKEY`, `DATA_DIR`); which pages it turns on is
  `src/catalog/sports/features.ts` (`HAS_RECRUITING`, `HAS_CLUB_CALENDAR`).
  `next.config.ts` (`env`) and `vite.config.ts` (`define`) inline it, so the browser, the prerender and a
  Worker agree.
- **The sport.** `src/catalog/sports/soccer.ts` (`SOCCER`, `SOCCER_GIRLS_SEASON`), its MaxPreps ids read live.
  `SportSeason` gained `hubPath` (the girls' hub is `/ca/soccer/girls/`; `/ca/soccer/` is the boys') and
  `hubSportSeasonId` (the hub's ssid is not the team season's, so the bootstrap step accepts exactly the one
  observed). The rating constants are field hockey's, not refitted.
- **The league and registry.** `src/catalog/leagues/config/soccer/scval.ts` (from the SCVAL Soccer By-Laws and the
  two 2026-27 girls schedules) and `src/catalog/teams/registry/soccer/scval.ts` (15 seeds; MaxPreps keeps Fremont in no
  league, so El Camino's table has seven rows and `maxprepsMissing: ['fremont']`). `src/catalog/leagues/leagues.ts`,
  `src/catalog/teams/teams.ts`, `src/catalog/leagues/config/sections.ts` (`SECTIONS`, `REGIONS`, `CCS`) and `data-quality.ts`
  pick the sport's entries.
- **The CCS block.** `src/catalog/leagues/config/soccer/sections.ts`, from the CCS 2026-27 Playoff Calendar, the
  Soccer Committee report of March 11, 2026 and the 2026-27 league alignments. Division 1 plays its
  semifinals and final a day before Divisions 2-5, so `CcsKeyDates` gained optional `semifinalsLast` /
  `finalsLast`, and `ccsRoundDays()` / `ccsLastDay()` print a round's days. What none of those documents
  says is null: the field's size and at-large count (`autoQualifiers.atLarge` / `total`), who hosts
  (`highSeedHostsThrough`), and MaxPreps' tournament (`tournament`, `bracketUrl`). Those fields are nullable
  in `CcsConfig`, the snapshot schema and every reader.
- **Data.** Under `data/soccer/`: the snapshot, JV, rosters, player stats and last season's games come
  from the usual fetchers ([Girls soccer](#girls-soccer)); the official fixtures are transcribed; the 2025-26
  archive (`history-2025-26.json`) is built by `scripts/season/build-history.ts` from SCVAL's standings
  PDF and a hand transcription of its all-league PDFs (`official/scval-all-league-2025-26.json`), and BVAL's
  standings sheet (added 2026-11-16), and
  validated like field hockey's; clubs, commits and the bracket files (the 2025 history brackets included: a
  CCS bracket's other schools are not in this registry) were empty placeholders the loaders served without field
  hockey's validation (the clubs and commits files until 2026-11-21: "Recruiting, winter builds" below).
- **Pages.** /history/2025-26 shows SCVAL's two divisions (final standings, varsity and JV, and the
  all-league teams), and its jump pills go to the divisions. /clubs, /clubs/[slug], /commits and /recruiting rendered
  a 404 and were linked from nowhere until 2026-11-21, when the build got them;
  the region toggle is hidden; copy that named field hockey's leagues or counted
  "N leagues" reads from config.

Not done yet, for the owner to decide or schedule:

- **Deploy.** The soccer site is a second Vercel project on soccer.ncfh.net ([Deploy notes](../deployment.md#building-and-deploying)):
  `SCVAL_SPORT=soccer`, its own `SITE_URL`, and `scripts/vercel-ignore-build.sh` as each project's Ignored
  Build Step. `update-data-soccer.yml` refreshes `data/soccer/` Nov–Mar, and ci's `soccer` job builds and
  asserts it. Each sport also has its own Cloudflare Worker (`cloudflare.config.ts` names it from
  `SCVAL_SPORT`: `scvalfh`, `scvalfh-soccer`, `scvalfh-basketball`), built and deployed by Cloudflare Workers
  Builds on every push to `main` ([Cloudflare Workers](../deployment.md#cloudflare-workers)), and ci's `soccer` and `basketball` jobs build
  and package it. Not done: the
  smoke and axe passes on the soccer build (`scripts/checks/smoke-server.sh` and `scripts/checks/a11y-axe.mjs` name field
  hockey's leagues and regions).
- **The CCS Soccer Bylaws' allocation and hosting rule**, read by a person, to fill the nulls above, and
  MaxPreps' 2027 CCS tournament page once it exists.
- **Steps 2-5 below** still stand; the soccer build's per-module switches are what they would replace.
