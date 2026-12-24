# Architecture

## Code layout

```
app/                   routes: each page reads data, builds its view and composes components
components/<feature>/  one folder per area of the site; React components (PascalCase .tsx) beside
                       the view models that decide what they show (kebab-case .ts, mostly *-view.ts)
components/{ui,game-row,layout,metadata,prefs,words}/   shared across features (below)
lib/                   data, config and engines; no React
src/catalog/sports/            the sport this build covers (current.ts) and its definition: ids, words,
                       rating constants, stat lines (docs/MULTI-SPORT.md)
src/catalog/sports/home.ts            what `/` is in this build (SPORT_HOME), spelled out for every server module (DESIGN §40)
data/                  the committed JSON the site is built from: data/<sport>/ per sport, and the
                       files kept by person across sports (players.json, player-identity.json,
                       player-accounts.json, commitments.json)
scripts/               the data refresh, the build assertions and dev tools
                       (.ts run with tsx, .mjs with plain node, but for fetch-club-rosters-ncva.mjs, which
                       imports src/ingest/sources and so runs with tsx)
```

Imports run `app/` → `components/` → `lib/`, never back up: nothing in `lib/` imports a component,
and no feature folder imports a route. Inside `components/`, the shared folders import no feature,
with one deliberate exception: `metadata/` draws each feature's OG card and JSON-LD, so it reads the
game's and the standings' view models. Features build on the shared folders and, where one page shows
another's thing, on each other: a team page shows its JV and freshman blocks, a day's game list links
a playoff game to its place in the bracket through `playoffs/bracket-link.ts`, and the archive draws
its brackets with the one drawer (`playoffs/BracketView.tsx`).

**`components/`.** Features: `about`, `club-calendar`, `club-season` (`/club-season`, volleyball's), `clubs`, `commits`, `festival` (the
tournament pages under `/tournaments`), `tournaments` (its index, series pages and breadcrumb), `freshman`, `game`, `history`, `home`, `jv`,
`leaders`, `playoffs`, `recruiting`, `schedule` (also `/scores/<date>`), `search` (the team finder),
`standings`, `teams`. Shared folders:

| Folder | Holds |
|---|---|
| `ui/` | presentational building blocks used by several features (chips, strips, the stretched team-row link and its pin note) and `describe-game.ts`, the game rows' view model |
| `game-row/` | the faces of one game in a list: `GameRow` (a day's row) and `GameLogRow` (a team's log and the season series), and the summary pieces they share |
| `layout/` | the page chrome: header, nav, tab bar, page header, attribution, site constants, the league chips' targets |
| `metadata/` | what crawlers and link previews see: the OG and icon image renderers (kebab-case, like Next's own `opengraph-image.tsx`) and JSON-LD |
| `prefs/` | the remembered league, theme and pinned team: the inline `<head>` scripts that apply them before paint, the client hooks that read them and the controls that change them (league and region switchers, theme toggle, pin) |
| `words/` | copy helpers shared across features: plurals, capitalizing, membership and position words, team short names, pin labels, MaxPreps and source-host labels |

A component used by one feature lives in that feature's folder, not in `ui/`.

**`lib/`.** The modules the rest of the site leans on sit at the root: `types`, `season`, `leagues`
(the league table, its lookups and `assertLeagues`), `teams`, `data` (the one read API over the
snapshot, SPEC §13.3), `data-file` (the bundled-or-override read and validation every data file goes
through), `format`, `classify`, `schema-primitives`, `stable-json`,
`game-id`, `search` and `time-zone` (the IANA zone, an import-free leaf so `format` does not load the
sport definition). The rest is grouped by domain:

| Folder | Holds |
|---|---|
| `league-config/` | each league's facts (one file per league, as in `registry/`), the sections and regions, the config shapes and `DATA_QUALITY` |
| `registry/` | each league's teams, assembled by `src/catalog/teams/teams.ts` |
| `fixtures/` | the fixture ledger: this site's own record of the games it has had to say something about, one file per sport, and the views the pipeline reads it through (as the editor's claims) |
| `claims/` | what each source says about a game: the claims file, the claim store, fixture identity, the per-stage view and resolve, one module per source's claims, and the seeding from a snapshot (build-time only; `tests/ingest/claims/boundary.test.ts` keeps the site and the snapshot loader from reaching it; `docs/DATA-SOURCES.md` §4.2) |
| `snapshot/` | the snapshot's Zod schema, its config invariants, the load path and its migrations, the content hash, the season build and the content dates |
| `standings/` | the tiebreak engine, the playoff-ladder copy, the MaxPreps cross-check, missing official results and postseason pairings |
| `postseason/` | postseason state, rounds and outcomes, and the CCS and San Diego bracket files |
| `jv/` | the JV games file, its merge, corrections and standings |
| `history/` | the 2025-26 archive and last season's records |
| `players/` | rosters, player stats, clubs and college commitments |
| `ratings/` | Elo and Elo-adjusted scoring |
| `schools/` | school addresses, venues and mascots |
| `social/` | teams' (varsity and JV) and clubs' official Instagram accounts |
| `crosscheck/` | the si.com backfill and the cross-checks against si.com and cifsshome.org (build-time only, but for the `cifss-notes` leaf /about prints) |
| `official/` | the official-fixtures bundles and their matching (build-time only) |
| `pipeline/`, `sources/` | the data refresh: the pipeline, its steps and row normalization, and the per-source fetchers and parsers, among them `sources/tm2sign.ts`, TM2Sign's public API for volleyball's club season (its addresses, paging and row normalization; the club-roster fetch reads through it) (build-time only) |

There are no `index.ts` barrels: several `lib/` modules read a data file or assert their config when
imported, and a barrel would run all of that (and pull in zod) for any one symbol. Three tests hold the
boundaries: `tests/architecture/client-boundary.test.ts` keeps every `'use client'` module to a short allowlist
of client-safe `lib/` modules, `tests/architecture/build-only-boundary.test.ts` keeps `app/`,
`components/` and `proxy.ts` (the Worker's request-time entry) from reaching the build-time-only folders above, and `tests/architecture/data-boundary.test.ts`
freezes the list of `lib/` domain modules that import the `src/store/season/` snapshot singleton (it may
shrink, never grow).

`eslint.config.mjs` adds the direct-import layer rules as lint errors (`no-restricted-imports`), so
they show in the editor: `lib/` never imports `components/`, `app/`, `scripts/` or `tests/` (nor
uses the `@/` alias); `src/ingest/sources/` never imports `src/ingest/pipeline/` or `src/ingest/crosscheck/`;
`src/ingest/crosscheck/` and `src/ingest/official/` never import `src/ingest/pipeline/`; `app/` and `components/` never
import `scripts/`, `tests/` or a build-only `lib/` folder (but for `src/domain/results/cifss-notes`);
and `scripts/` never imports `tests/`. `tests/architecture/lint-boundaries.test.ts` checks that each zone fires.
