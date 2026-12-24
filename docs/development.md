# Development

## Local development

```bash
pnpm install
pnpm dev            # next dev (port 3000)
pnpm typecheck      # next typegen, then tsc --noEmit
pnpm typecheck:scope 'lib/**'   # dev-only, not a CI gate: the same tsc run, failing only on
                                # diagnostics inside the given globs (agents sharing one tree)
pnpm lint           # eslint
pnpm test           # vitest run
pnpm build          # next build — prerenders every route from data/field-hockey/snapshot.json
pnpm start          # next start — serves .next/ on port 3000

pnpm dev:vinext     # vite dev (vinext) on port 3001, so it can run beside `pnpm dev`
pnpm build:vinext   # vite build into dist/ — prerenders every route, as `pnpm build` does
pnpm start:vinext   # vinext start — serves dist/ on port 3000 (-p/--port <n>, or PORT)

pnpm build:cloudflare    # vite build --mode cloudflare — the same prerender, as a Cloudflare
                         # Worker in .cloudflare/output/ (it empties dist/: run build:vinext
                         # again before start:vinext)
pnpm preview:cloudflare  # vite preview --mode cloudflare — runs that build in workerd, port 4173
pnpm deploy:cloudflare   # vinext-cloudflare deploy — rebuilds it and uploads it to Cloudflare

pnpm assert:prerender    # after a build: every route family prerendered, with exact counts from the snapshot
pnpm assert:budgets      # after a build: snapshot, page-weight and first-load JS budgets
pnpm assert:copy         # after a build: copy-honesty scan of the built HTML
pnpm assert:vinext       # after build:vinext (or build:cloudflare, with --cloudflare): the same route families
pnpm build-official-fixtures   # rewrite data/field-hockey/official/*.json (never hand-edit them; --check verifies)
pnpm gate:d              # the full gate: Next, vinext and Cloudflare builds, smoke and axe on each
```

`pnpm build` and `next dev` both read the snapshot already checked into `data/<sport>/`, so you can
develop and build without ever calling a live upstream API. Every build bundles seventeen data files
into its server code, each imported by its read module, so no server reads `data/` at run time:

| File | Read by |
|---|---|
| `data/field-hockey/snapshot.json` | `src/store/season/snapshot.ts` |
| `data/field-hockey/history-2025-26.json` | `src/store/history/history.ts` |
| `data/field-hockey/history-brackets-2025-26.json` | `src/store/history/history.ts` |
| `data/field-hockey/prior-season.json` | `src/store/history/prior-season.ts` |
| `data/field-hockey/player-stats.json` | `src/store/players/player-stats.ts` |
| `data/field-hockey/jv.json` | `src/store/levels/jv.ts` |
| `data/field-hockey/team-rosters.json` (each team's varsity and JV squad, by person; written by `pnpm build-players`), `data/field-hockey/rosters-enrichment.json` (coaches, notes, what other sources showed) | `src/store/players/rosters.ts`, and `src/store/levels/jv-rosters.ts` through it |
| `data/field-hockey/player-index.json` (the recruiting pages of the people on the rosters, and who is gone from one; written by `pnpm build-players`) | `src/store/players/player-index.ts` |
| the JV lists' recruiting profiles (`data/player-accounts.json`, through the player index) | `src/store/levels/jv-profiles.ts` |
| `data/field-hockey/clubs.json` | `src/store/clubs/clubs.ts` |
| `data/commitments.json` (every build's) | `src/store/players/commits.ts` |
| `data/field-hockey/ccs-bracket-2026.json` | `src/store/postseason/ccs-bracket.ts` |
| `data/field-hockey/sds-brackets-2026.json` | `src/domain/postseason/sds-bracket.ts` |
| `data/field-hockey/instagram.json` (teams' and clubs' official Instagram accounts) | `src/store/links/instagram.ts` |

Nor is volleyball's NCVA event file (`data/volleyball/ncva-<key>-<season>.json`, "Girls volleyball"): it is
read with `node:fs` while the pages are prerendered (`src/store/club-season/ncva.ts`) and never imported, so the Worker does not
carry it.

`data/field-hockey/claims.json` is not one of the seventeen, and neither is `data/<sport>/claims.json`. It is the
pipeline's working state, written beside each snapshot by `pnpm fetch-data` and read only by the
next `fetch-data` run (with `node:fs`, in `src/ingest/claims/file.ts`); no build imports it and the site
never reads it, so it has no `.d.json.ts` sidecar and no override variable. Two dev scripts belong
to it (`docs/DATA-SOURCES.md` §4.2):

```bash
pnpm claims-seed                  # rewrite the claims file beside the committed snapshot, seeded from it
pnpm claims-diff                  # dev only, not in CI: every offline run on HEAD and on the working tree
                                  # must write the same snapshot.json and snapshot.meta.json
pnpm claims-diff --rev <commit>   # the same, with the code at <commit> in place of HEAD
```

The vinext scripts read the
same `app/` and `next.config.ts`; vinext adds `vite.config.ts`, `cloudflare.config.ts` for the
Worker, two patches (see "The vinext patch") and its own outputs, `dist/`, `.vinext/` and
`.cloudflare/`, all gitignored and skipped by `eslint.config.mjs`. `--mode cloudflare` is what
switches `vite.config.ts` to the Workers target, and the Vite mode also picks the dotenv files: the
three Cloudflare scripts load `.env`, `.env.local`, `.env.cloudflare` and `.env.cloudflare.local`,
never `.env.production`.

To point at a different snapshot file (e.g. a fixture-built one), set
`SCVAL_SNAPSHOT=/path/to/snapshot.json`; `SCVAL_HISTORY` does the same for
`data/field-hockey/history-2025-26.json`, `SCVAL_PLAYER_STATS` for `data/field-hockey/player-stats.json`, `SCVAL_JV` for
`data/field-hockey/jv.json`, and `SCVAL_TEAM_ROSTERS`, `SCVAL_ROSTERS_ENRICHMENT` and `SCVAL_PLAYER_INDEX` for
`data/field-hockey/team-rosters.json`, `data/field-hockey/rosters-enrichment.json` and `data/field-hockey/player-index.json` (`data/field-hockey/rosters.json`, the JV captures and the schools' JV lists are no longer bundled, so they have none: a test that changes one rebuilds the published file with `publishTeamRosters`, `src/ingest/player-registry/registry-file.ts`). All seven are read with `node:fs` when the module loads, so they work under Next, vitest, tsx and vinext's
Node target, never on a Worker, which has no filesystem to read them from: leave them unset for the
Cloudflare scripts. The other nine files have no override.

`pnpm typecheck` runs `next typegen` first because the global `PageProps`/`LayoutProps` types used
by the dynamic pages, their OG images and `app/layout.tsx` are generated into
`.next/types/routes.d.ts`, which a clean checkout does not have and which vinext's Vite plugin
overwrites with its own declarations; Next stays the type authority.

**Typecheck memory.** Every data/ JSON file the code imports has a `<name>.d.json.ts` sidecar beside
it (`data/field-hockey/snapshot.d.json.ts` for `data/field-hockey/snapshot.json`, …) that types the import `unknown`.
`allowArbitraryExtensions` in `tsconfig.json` makes tsc read the sidecar instead of the JSON.
Bundlers ignore the sidecars, so the build still imports the real file. Without the sidecars, tsc
infers a literal type for each file: 26 MB and ~800,000 lines of JSON across the four sports, put
together into four-way unions by the per-sport ternaries. Measured on 2026-11-14 with `tsc --noEmit
--extendedDiagnostics`, the sidecars cut the typecheck from 2.13 GB of heap and 54 s to 1.07 GB and
18 s. Before that it ran past Node's default ~2 GB heap and crashed in smaller containers. Nothing
used the inferred types: each loader passes the import as `unknown` to its zod schema (or, for an
empty placeholder file, casts it). `resolveJsonModule` stays on because Next requires it and
rewrites `tsconfig.json` when it is off. **A new data JSON import needs a sidecar**: copy any
existing one. `tests/architecture/json-sidecars.test.ts` fails when one is missing, because the typecheck itself
would pass, only slower and heavier.

Imports are relative everywhere (`app/`, `components/`, `lib/`, `scripts/`, `tests/`), never the
`@/` alias that `tsconfig.json` declares: Vitest has no path alias (`vitest.config.mts`), and the
tests import pages, view builders and route modules directly (tests/site/features/schedule/schedule-view.test.ts renders
`app/schedule/page.tsx` with `react-dom/server`), so a module that resolves only through `@/` fails the
moment a test reaches it.

`.github/workflows/ci.yml` runs on every push to `main` and every PR. The `gates` job runs typecheck, lint
and the roster-drift and stale-citation checks, and the `test` job the test suite in two halves side by side
(`pnpm test --shard=1/2` and `2/2`); the `a11y` job, beside them, makes the one field hockey `next build` (skipping
Next's own type check, which `gates` runs: `SCVAL_SKIP_BUILD_TYPECHECK`, `next.config.ts`) and asserts that every
route family actually prerendered (no route should ever fall back to
dynamic rendering — `generateStaticParams` covers every `/game/[id]`, `/scores/[date]` and
`/teams/[slug]`, the per-league `/standings/[league]`, `/schedule/[league]` and
`/playoffs/[league]` pages, and `/clubs/[slug]`, with exact counts read from the snapshot, the
league config and `data/field-hockey/clubs.json`), then
checks the page-weight and first-load JS budgets and a copy-honesty scan of the built HTML. Then it
starts `next start` on that build, holds it to the response contract with `scripts/checks/smoke-server.sh`
(see "vinext" under "Deploy notes"; its thousands of URLs are fetched one shard per core) and runs
`axe-core` against it (`scripts/checks/a11y-axe.mjs`, one page per core at a time) across every route family,
both themes, both a phone and a desktop viewport, failing on any serious/critical accessibility
violation. Before it measures a page, the script lays out every date group (`.sx-dategroup`, which is
`content-visibility: auto` below the fold): axe measures rows the browser has not laid out, and on a slow
runner that once read as two links overlapping on `/schedule/scval`, which no reader sees (2026-12-12).
Two more jobs, one per vinext target, run beside them (not after `gates`, so a vinext
regression shows even when Next is red). On a pull request the axe pass runs once, against the
`vinext start` server, which serves the same vinext prerender the Worker ships, and checks a sample
(`SCVAL_A11Y_SAMPLE=1`, as do the volleyball and VAL Workers' passes on a pull request): every route in both themes and at
both widths but not in all four pairs, and each league's score view in one pair, about half the page loads. A push to
`main` (what the deploy waits for) and a manual run put all three servers through every pair.
`vinext` builds with `pnpm build:vinext`; `cloudflare` first validates the deploy setup with
`vinext-cloudflare deploy --env cloudflare --dry-run`, which needs no credentials, then builds with
`pnpm build:cloudflare` and a non-localhost `SITE_URL`. Each asserts with
`scripts/checks/assert-vinext-prerender.ts` that every route rendered with `revalidate: false`, that the
static pages, metadata routes and Route Handlers are on disk, that the page families and their OG
images are exactly the ones the Next build's assertion expects (standings, schedule, playoffs, game,
date and team, with OG/page parity by name, plus the clubs pages, which have no OG card) and that
the prerendered sitemap lists exactly the prerendered pages; for the Worker it also checks that
every one of them is packaged into the static-assets cache and every file its index lists is there,
that `_headers` is there, and that nothing else ships: no precompressed copy, and nothing at the
top level of the upload but `_headers`, `_next/` and `_vinext/` unless `.assetsignore` keeps it
out. Then each starts its server (`vinext start`, or the Worker in workerd through `vite preview`)
and runs the same `scripts/checks/smoke-server.sh` and axe passes against it (the Worker's axe pass outside a pull
request only). The other sports ship only as Workers, so their jobs build each sport as its Worker alone, whose
prerender is vinext's, and run the build assertions on it: `assert-vinext-prerender.ts --cloudflare` (which also checks
every team page's Roster and Player stats sections, as `assert:prerender` does on the Next build), then
`assert:budgets --vinext`, `assert:copy --vinext` and `assert:text-runs --vinext`, which read the vinext prerender
(`dist/server/prerendered-routes`, `scripts/checks/lib/built-pages.ts`) instead of `.next`. There is no `next build` of a sport
but field hockey. With `--vinext` the budgets measure first-load JS from the page itself (the scripts it loads and their
static imports, `scripts/checks/lib/vinext-first-load.ts`), against the Next line plus what vinext's client runtime weighs over
Next's, and `assert:copy` also reads each page's whole RSC payload (its `.rsc` file), since vinext cuts the payload it
inlines wherever its stream flushed. Volleyball's, the longest, is two jobs side by side, each building the Worker: one
runs the assertions and the smoke, the other the axe pass (the Worker's output is over a gigabyte, too big to hand
between jobs). The VAL's Worker, the smallest build, also gets the axe pass, in the same job as its assertions
(since 2026-12-14; its score view is `/`). Uploading the Worker is Cloudflare Workers Builds' job (see "Cloudflare Workers").

## Tests

`pnpm test` runs the full Vitest suite, and a pull request's `ci` run holds it. It has three kinds of test, and a
test file should be of one kind only:

- **Logic over fixtures.** Standings and tiebreak arithmetic, the si.com backfill rules, the official-schedule
  matcher, PDF-grid parsing, the "never render a missing score as 0-0" rule, playoff projection, the parsers and the
  fetch pipeline over recorded corpora (`tests/pipeline/`, `tests/claims/`), and the view models and rendered pages
  (`tests/ui/`). They read `tests/fixtures/`, `tests/golden/` or objects built in the test, never the live `data/`
  files, so no refresh and no curation edit can fail them. A test that needs a finished season's state (playoff
  games, a bracket, a section final) reads `tests/fixtures/field-hockey-2026-final/snapshot.json`, the field hockey
  snapshot as the 2026 season ended (`stubFinal2026Snapshot()` and `final2026SnapshotRaw()` in `tests/support/helpers.ts`;
  `jv-august.json` beside it is that season's August JV games, for a test that needs both).
- **The refresh gate, `tests/refresh/`.** What must be true of a committed data file whatever the sources posted: it
  loads through its validating loader, its joins hold, its pages render. This directory is all a data refresh runs
  on the files it just fetched (`vitest run tests/refresh` with the job's `SCVAL_SPORT`; a full run checks every
  sport), so a test here names no player, team, count or date of one season, and passes on an early-season file with
  no finals and no stats. A refresh whose rosters or player stats changed also runs `tests/ingest/player-registry/players-registry.test.ts`
  on the registry it rebuilds from them. `tests/refresh/sport.ts` has the contract.
- **Checks of hand-kept files.** The curated files (`clubs.json`, `commitments.json`, `player-accounts.json`,
  the Instagram and Hudl files, the league config) are held to rules their schemas cannot state. They run in `ci`
  only, where the pull request that edits a file is the one that fails. What a roster refresh makes stale in those
  files is not a test failure: `pnpm roster-drift` reports it (see "A refresh never holds data back silently").

Beside those, a few suites hold the repository itself: the copy rules, the workflow files and the issue builders,
the client and build-only import boundaries. Fixtures captured from real (offline) MaxPreps, si.com, league,
TourneyMachine and TM2Sign responses live under `tests/fixtures/`.

When you add a test, decide which kind it is first. If it would have to change because a team won a game, a coach
edited a roster or a player committed, it is pinned to live data: build the input in the test or read a fixture.
