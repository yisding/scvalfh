# Architecture

Two applications meet at `data/`. One reads the outside world and writes JSON files, which are committed. The other
reads those files and prerenders every page of a site. They share the rules of the game and import nothing from each
other. There is no database and no request-time fetch.

```mermaid
flowchart LR
  subgraph jobs [Jobs: GitHub Actions, or by hand]
    sources[Sources: MaxPreps, si.com, leagues, sections] --> ingest[src/ingest]
    ledger[Corrections ledger: src/domain/corrections] --> ingest
  end
  ingest --> data[(data/ in git)]
  data --> store[src/store]
  subgraph build [Build: one per sport]
    store --> site[src/site] --> app[app/ routes]
  end
  app --> pages[Static pages]
```

## The layers

[`architecture.config.mjs`](../architecture.config.mjs) is the statement of record: this page explains it, that file
decides. A module may import its own layer and the layers below it, never one above. Type imports count.

| Layer (lowest first) | Holds | Its rule |
|---|---|---|
| `src/core` | dates, words, stable JSON, schema primitives | knows nothing about sports |
| `src/model` | the nouns: a game, a team, a standing, a snapshot | types only |
| `src/catalog` | what exists: sports, leagues, schools, teams | says which sport this build is |
| `src/domain` | the rules: results, standings, postseason, ratings, names, corrections | takes its data as parameters, never loads a file |
| `src/store` | validated reads of the committed data, one module per question | the only code in `src/` that imports `data/` |
| `src/ingest` | sources, claims, cross-checks, the pipeline, the player registry, the club rating | runs in jobs and by hand, never in a page |
| `src/site` | components and the view models behind them | decides nothing about the rules |
| `app` | the routes | thin: params, metadata, one page |
| `scripts` | the command lines, grouped by who runs them | thin: arguments, files, exit codes |
| `tests` | the tests, in the shape of the tree they test | nothing imports them |

Three lines need a reason:

- **`src/site` and `app` never import `src/ingest`.** A page that could reach a fetcher could fetch. It also keeps the
  parsers out of the Worker.
- **`src/ingest` never imports `src/store`** (one named exception, in the config). The store loads and validates the
  committed files when it is imported, so a refresh would crash on the very file it is there to replace.
- **`src/domain` loads nothing.** Its functions take the snapshot, the prior season or the ledger as arguments, so the
  pipeline and the site call the same rule on different data, and a test calls it on data it made up.

Inside `src/site` the order is: `ui`, `words`, `metadata` and `prefs`; then `layout`; then `shared` (what several
features draw: a game row, a bracket, a player's name); then `features`, one folder per area of the site; then `shell`
(header, navigation, footer), which every page sits in. A component used by one feature lives in that feature.
Components are PascalCase `.tsx`; the view models beside them, kebab-case `.ts`, decide what the component shows and are
what the tests check.

There are no `index.ts` barrels. Several modules read a data file or assert their configuration when imported, and a
barrel would run all of that for one symbol.

## How a sport is chosen

Each sport is its own build and its own site, on its own origin. `SCVAL_SPORT` picks it: `field-hockey` (the default),
`soccer`, `basketball`, `volleyball` or `val-soccer`. The reasons are in
[sports/one-build-per-sport.md](sports/one-build-per-sport.md); the short form is that every page is prerendered and
every Worker carries its data, so five sports in one build would put every sport's season in each.

A value that differs by sport is written

```ts
bySport({ 'field-hockey': …, soccer: …, basketball: …, volleyball: …, 'val-soccer': … })
```

(`src/catalog/sports/current.ts`). The record must name every sport, so adding a sixth is a type error at each choice
that has no answer for it. The vinext builds, which are the ones deployed, replace such a call with the build's own
value ([`scripts/bundler/fold-by-sport.ts`](../scripts/bundler/fold-by-sport.ts)), and the modules only the other values
import drop out of the bundle.

**A data file is chosen by a literal** `process.env.SCVAL_SPORT === 'soccer' ? … : …` instead. The build inlines the
variable, the bundler folds the comparison and leaves the other sports' JSON out. A constant such as
`IS_FIELD_HOCKEY`, imported from another module, is not folded, so every sport's file would ship.
`tests/architecture/sport-choices.test.ts` holds each such chain to every sport.

**A yes-or-no fact the browser needs** is a plain comparison with the same variable: how a sport breaks a tie
(`src/catalog/sports/deciders.ts`), whether it has one region (`src/site/prefs/single-region.ts`), whether its levels
are grades (`src/site/words/level-words.ts`). The compiler does not make a new sport answer these: read them when you
add one.

## From a source to a page

1. **Fetch.** A scheduled workflow (`.github/workflows/`) runs a command line in `scripts/refresh/`. Each site it reads
   has a reader in `src/ingest/sources/`, which fetches and parses and knows nothing of what is done with the rows.
2. **Claim.** What a source says about a game is kept as a claim, filed under that game's fixture
   (`src/ingest/claims/`). Sources disagree, and are wrong now and then, so no source overwrites another.
3. **Resolve.** The pipeline's steps (`src/ingest/pipeline/steps/`) decide which claim holds, stage by stage, by
   written rules, with the cited corrections of the ledger (`src/domain/corrections/`) among them. The published game
   is the fold of its claims and those decisions.
4. **Compute.** Standings, results and postseason state come from the games (`src/domain/`), not from a source's table.
5. **Write and check.** The run writes `data/<sport>/snapshot.json`, a summary beside it and `claims.json`, the
   pipeline's own memory for the next run. `tests/refresh` must pass on a new file before it is committed.
6. **Read.** `src/store/` validates each file once with its schema and answers questions: this team's games, that
   league's table.
7. **Render.** A feature's view model turns the answers into what the page says; its components draw it; the route in
   `app/` names the page and lists its params. Every page is prerendered.

"Today" is the snapshot's `fetchedAt` in Pacific time, never the clock, in every rule and for every game. A few things go by
the moment of the build instead (`src/site/layout/build-instant.ts`): the notice that the data is old, the short form of
"Updated" and its place on the page of a game still to play that day, the home page's notice of an event, and a club
league's "today".

### The pipeline's steps

| Step | What it does | When it goes wrong |
|---|---|---|
| 01 window | stops outside the season | nothing is written, exit 0 |
| 02 bootstrap | checks MaxPreps' season ids against ours | a mismatch aborts the run |
| 03 league metadata | checks each league page is this season's | the league freezes |
| 04 reported tables | reads MaxPreps' own tables, for comparison only | the last table is carried |
| 05 schedules | one feed per team: every game, league or not | the team's stored claims are carried; half a league's feeds failing freezes the league |
| 06 normalize | rows to games: exclusions, duplicate rows, carried games | |
| 07 official | matches games to the leagues' own schedules | the division's last stamps are carried |
| 08 si.com | fills a missing score under strict rules, and compares the rest | the last fills are carried while still eligible |
| 09 secondary | school calendars, the CCS calendar and bracket, San Diego's bracket sheet | each part is carried on its own |
| 10 classify | league, non-league or postseason, once per game | |
| 11 guards | freezes a league that lost results; stops a run that lost too much | see the scopes below |
| 11b cross-check | compares scores with cifsshome.org; a report only | the last report is carried |
| 11c results | who won, how it ended, how sure we are, on what evidence | |
| 12 standings | the tables, by each league's rules | |
| 13 assemble | validates the snapshot against its schema and size | an invalid snapshot aborts the run |

`val-soccer`, which MaxPreps does not carry, replaces steps 02 to 06 with one read of its league's own site.

A failure has one of three scopes, so one league never blocks the others: the **run aborts** and nothing is written; a
**league freezes** and shows its last good games, with the reason on the page; or a **source is stale** and its last
contribution is carried. [pipeline.md](pipeline.md) has the triggers.

## What is built

The same `app/` and `src/` build three ways, and all three serve the same pages under one response contract
(`scripts/checks/smoke-server.sh`):

| Target | Build | Serves |
|---|---|---|
| Next.js | `pnpm build` | `next start`; the reference the other two are held to |
| vinext on Node | `pnpm build:vinext` | the Next API on Vite; the check that the second toolchain agrees |
| vinext on Cloudflare Workers | `pnpm build:cloudflare` | the live sites, one Worker per sport |

A Worker has no filesystem, so its data is bundled and its pages are static assets. Three steps in `scripts/bundler/`
take out what only the prerender or another sport needs. [deployment.md](deployment.md) has the measurements.

## What holds it

| Check | Holds |
|---|---|
| `eslint.config.mjs` | the layer order and the bans, while you type |
| `tests/architecture/layers.test.ts` | every import in the repo against the layers; no two folders import each other |
| `tests/architecture/client-boundary.test.ts`, `tests/architecture/build-only-boundary.test.ts`, `tests/architecture/data-boundary.test.ts` | what may reach the browser, a page and the snapshot, through any chain of imports |
| `tests/architecture/sport-choices.test.ts`, `tests/architecture/season-names.test.ts` | every choice of a data file names every sport; no file names a finished season |
| `tests/golden/` | the standings and the pipeline's output, byte for byte, on recorded sources |
| `scripts/checks/assert-prerender.ts` | every route prerendered, in exactly the number the data gives |
| `scripts/checks/assert-budgets.ts` | page weight, first-load JavaScript, Worker size and start-up |
| `scripts/checks/assert-copy.ts` | the built HTML makes no claim the data does not support |
| `scripts/checks/smoke-server.sh`, `scripts/checks/a11y-axe.mjs` | the response contract; no serious accessibility violation, both themes, phone and desktop. CI runs both on every site ([development.md](development.md#ci)) |
| `tests/architecture/doc-paths.test.ts` | the paths, links and section numbers in these documents |

## To change X, open Y

| To change | Open |
|---|---|
| a league's points, tiebreaks, dates or postseason | its file in `src/catalog/leagues/config/`, with the by-law it cites; for a field hockey league, also [LEAGUE-RULES.md](LEAGUE-RULES.md) |
| how a tie in the table is broken | `src/domain/standings/tiebreak.ts`; `src/domain/standings/seed-one.ts` for the by-laws that seed one team at a time (BVAL, MCAL) |
| a team's name, colors or source ids | its league's file in `src/catalog/teams/registry/`; the school's address and mascot in `src/catalog/schools/` |
| a wrong score, date or host | the sport's ledger in `src/domain/corrections/`, with a citation. Never a file in `data/` |
| the address of a game its host plays at another school, a park or a college | the sport's table in `src/domain/off-campus/` (DATA-SOURCES §4.3) |
| a stream or ticket link that is dead or opens another game | `data/broken-links.json`; DATA-SOURCES §1.19 |
| a box score entered under the wrong game | `src/domain/corrections/box-scores.ts`, with what shows it |
| who won, or how a game ended | `src/domain/results/` |
| when si.com may fill a score | `src/ingest/crosscheck/`; the rules are DATA-SOURCES §5.2 |
| how a source is read | its module in `src/ingest/sources/`; for a club roster site read by hand, `scripts/by-hand/fetch-club-rosters*.mjs` |
| what a step of the refresh does | `src/ingest/pipeline/steps/` |
| what a page shows | the view model (`*-view.ts`) in `src/site/features/<feature>/`; for how it looks, the component beside it |
| a game's row wherever games are listed | `src/site/shared/games/` |
| a page's address or params | its route in `app/`; [routes.md](routes.md) |
| a page's title and description | the metadata function or constant its route calls, in `src/site/` |
| the header, the footer or the navigation | `src/site/shell/` |
| colors, type and spacing | `app/globals.css`; [design/visual-system.md](design/visual-system.md) |
| who is one person across rosters | `data/player-identity.json`; [people/registry.md](people/registry.md) |
| when a refresh runs | its workflow in `.github/workflows/`; a tournament's cron lines are in `workers/refresh-timer/schedule.ts` too |
| what a Worker carries | `scripts/bundler/`, `vite.config.ts` |
| the season | [season-rollover.md](season-rollover.md) |
| the sports | [sports/one-build-per-sport.md](sports/one-build-per-sport.md) |

## Glossary

| Word | Means here |
|---|---|
| AAA | the San Francisco Section's league (Academic Athletic Association) |
| backfill | a score taken from si.com for a game MaxPreps has no score for, under numbered rules (DATA-SOURCES §5.2). Marked wherever it shows |
| CCS, NCS, NS, SS | sections of the state federation (CIF): Central Coast, North Coast, Northern, Southern |
| claim | what one source says about one game, kept with the time it was last seen. A published game is folded from its claims |
| contest | MaxPreps' record of a game. One game can have two |
| corrections ledger | our own cited record of a game some source has wrong: its real day, host or result (`src/domain/corrections/`). Also "the fixture ledger" or "the editor" |
| crossover | a tournament game between teams of two different pools, played during the pool stage and counted in neither pool's table |
| drift | a hand-kept record that the latest roster no longer supports, because a player left or was respelled. Reported, left off the page, and never a failed refresh (`pnpm roster-drift`) |
| edition | one year's holding of a tournament. A series has editions: `/tournaments/<series>/<edition>` |
| fixture | our own record of one game, whichever sources list it. In `tests/fixtures/`, a recorded input |
| freeze | to publish a league's last good games because this run's cannot be trusted |
| level | varsity, junior varsity (JV) or freshman. For `val-soccer`, the 7th/8th grade and the 6th/7th |
| NCVA | Northern California Volleyball Association, which runs the girls' club league |
| NITQ | USA Field Hockey's National Indoor Tournament Qualifier: many sites, one season |
| official | published by the league or the section itself. An umpires' grid that agrees is not official, and no page may call it so |
| overlay | hand-kept facts laid over a fetched roster (`data/<sport>/rosters-enrichment.json`) |
| run ledger | the pipeline's record of one run: which sources were read, each league's state, what was dropped. Not the corrections ledger |
| SBLive, si.com | High School on SI, the second source of scores |
| SDS | the San Diego Section. Its field hockey bracket sheet is a source of playoff results |
| SFS | the San Francisco Section |
| snapshot | `data/<sport>/snapshot.json`: one season as published, the site's main input |
| stage | a point in a run at which the games are resolved again from their claims |
| TM2Sign | the scheduling service whose public API holds the NCVA's events |
| TourneyMachine | the scheduling service of the field hockey tournaments |
| VAL | the Valley Athletic League: eleven middle schools, read from the league's own site |
| VNN | the service behind some schools' own calendars (`.ics`), used to confirm places and times |
