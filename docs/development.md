# Development

Node 26 (`.nvmrc`) and pnpm. Nothing here needs a key, an account or a live source: every build reads the data in `data/`.

## Commands

```bash
pnpm install
pnpm dev              # next dev, port 3000
pnpm typecheck        # next typegen, then tsc over the whole tree
pnpm lint
pnpm test             # vitest run; one folder: pnpm exec vitest run tests/domain/standings
pnpm build            # next build: prerenders every route from data/<sport>/
pnpm start            # serves that build on port 3000
```

`SCVAL_SPORT=soccer` (or `basketball`, `volleyball`, `val-soccer`) in front of any of them picks the site; unset is field
hockey.

| Also | |
|---|---|
| `pnpm dev:vinext`, `pnpm build:vinext`, `pnpm start:vinext` | the same app on vinext's Node server (dev on port 3001) |
| `pnpm build:cloudflare`, `pnpm preview:cloudflare` | the Worker, and that Worker run locally in workerd (port 4173). It empties `dist/`, so run `pnpm build:vinext` again before `pnpm start:vinext` |
| `pnpm assert:prerender`, `pnpm assert:budgets`, `pnpm assert:copy`, `pnpm assert:text-runs` | after `pnpm build`: every route prerendered in the right number, the size limits, the copy rules |
| `pnpm assert:vinext` | the prerender check of a vinext build (`--cloudflare` for a Worker's) |
| `scripts/checks/site.sh <build\|read\|serve\|smoke\|axe> <next\|node\|workers>` | one step of what CI does to a site, on one of the servers it can run on. `SCVAL_SPORT` names the site; axe needs `pnpm exec playwright install chromium` once |
| `pnpm gate:d` | all of those steps, on every server |
| `pnpm typecheck:scope 'src/domain/**'` | the same typecheck, failing only on errors inside the globs. Not a CI gate |

A refresh can be run on recorded responses, offline. What it writes goes beside `--out`:

```bash
pnpm fetch-data --fixtures tests/fixtures/corpus/all-2026-10-02 --out /tmp/snap.json
SCVAL_SNAPSHOT=/tmp/snap.json pnpm dev      # look at what it wrote
pnpm claims-diff                            # does your change to the pipeline alter its output on the recorded sources?
```

Without `--fixtures`, `pnpm fetch-data` and the other `fetch-*` commands read live sources. The scheduled jobs do that
([operations/runbook.md](operations/runbook.md)).

## Environment variables

None is a secret and none is needed to develop.

| Variable | Read when | What it does |
|---|---|---|
| `SCVAL_SPORT` | build and scripts | which sport: `field-hockey` (default), `soccer`, `basketball`, `volleyball`, `val-soccer`. Any other value fails |
| `SITE_URL` | build | the site's own origin, for canonical links, the sitemap and link previews. Unset, `http://localhost:3000`: set it before a production build |
| `SCVAL_BUILD_AT` | build | the instant the "data is old" notice, the home page's notice of an event and a club league's "today" go by. Pin it and two builds of a commit are the same bytes |
| `SCVAL_SNAPSHOT`, `SCVAL_HISTORY`, `SCVAL_PLAYER_STATS`, `SCVAL_JV`, `SCVAL_FRESHMAN`, `SCVAL_TEAM_ROSTERS`, `SCVAL_ROSTERS_ENRICHMENT`, `SCVAL_PLAYER_INDEX` | module load | a path to read in place of the committed file of that name. Never on a Worker, which has no filesystem |
| `SCVAL_SKIP_BUILD_TYPECHECK` | `next build` | `1` skips Next's own typecheck. CI sets it because its `check` job runs one over the whole tree |
| `SCVAL_BASE_URL`, `SCVAL_A11Y_SAMPLE`, `SCVAL_A11Y_ROUTES`, `SCVAL_A11Y_CONCURRENCY` | `scripts/checks/a11y-axe.mjs` | which server, how many pages, which ones, and how many at once |
| `SCVAL_STAGE_TRACE` | the pipeline | records each stage's games; the tests use it |
| `SCVAL_CONTACT` | the live readers | the contact address a reader sends with its requests |
| `CHROME_BIN`, `CHROME_NO_SANDBOX` | `scripts/by-hand/` | the browser one club-roster reader drives |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | a deploy by hand | see [deployment.md](deployment.md) |

`SCVAL_HOME` is not one to set: the build computes it from the sport. The Cloudflare scripts read `.env`, `.env.local`,
`.env.cloudflare` and `.env.cloudflare.local`, never `.env.production`.

## Data files

Every file a page is built from is imported by one module of `src/store/`, validated there against its schema, and
bundled. Nothing reads `data/` when a page is served.

**A new file under `data/` needs a sidecar** beside it, `<name>.d.json.ts`, typing the import `unknown`: copy any
existing one. Without sidecars TypeScript infers a literal type for each file, and the typecheck needs twice the memory
and three times the time (measured 2026-11-14: 2.13 GB and 54 s without, 1.07 GB and 18 s with).
`tests/architecture/json-sidecars.test.ts` fails when one is missing; the typecheck itself would only get slower.

`data/<sport>/claims.json` is the exception: the pipeline's own memory, which no build imports. The NCVA's event files
(`data/volleyball/ncva-<key>-<season>.json`) are read from disk while pages are prerendered, so that no Worker carries
them.

## Build memory

A build is one main process and up to three that render pages, and each of them loads the season's data, so whatever
loading it leaves behind counts four times. Two rules keep that small, and `tests/architecture/build-memory.test.ts` and
`eslint.config.mjs` hold them:

- **An `Intl` formatter or collator is made once and shared.** Each holds some 30 KB outside the JavaScript heap, where
  the garbage collector does not count it, and one per call came to 200 MB a process.
- **`next.config.ts` imports no data**, because every one of those processes loads it. The redirects, which need the
  games and the teams, are printed by a short process of their own (`scripts/bundler/print-redirects.ts`).

Measured on 2026-12-24 with volleyball, the largest site, on four cores, all processes together at the highest moment:
`next build` went from 5.6 GB to 4.2 GB and the Worker build from 6.9 GB to 4.5 GB, with the same output. Cloudflare's
build machines have [8 GB](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/).

## Imports

Relative everywhere, never the `@/` alias that `tsconfig.json` declares: Vitest has no alias, and tests import pages and
view models directly. What may import what is in [ARCHITECTURE.md](ARCHITECTURE.md).

`pnpm typecheck` runs `next typegen` first because the global `PageProps` and `LayoutProps` types are generated, a clean
checkout has none, and vinext's plugin overwrites them with its own.

## Tests

A test file is one of three kinds. Decide which before you write it.

- **Logic over fixtures.** Rules, parsers, the pipeline over recorded sources, view models and rendered pages. They read
  `tests/fixtures/`, `tests/golden/` or objects built in the test, never the live files of `data/`, so no refresh can
  fail them. A test that needs a finished season reads `tests/fixtures/field-hockey-2026-final/`.
- **The refresh gate, `tests/refresh/`.** What must be true of a committed file whatever the sources posted: it loads,
  its joins hold, its pages render. It names no player, count or date. This is all a refresh runs before it commits.
  A full run renders field hockey's pages only, so CI also runs it as each sport, beside the sport's build.
- **Checks of hand-kept files.** The curated files are held to rules their schemas cannot state. They run in CI, on the
  pull request that edits the file. A record that a roster refresh made stale is not a failure: `pnpm roster-drift`
  reports it, `pnpm off-campus` an entry of the off-campus table that no game answers to and a location note that seems to
  name another place, and `pnpm squad-levels` a player on a JV or freshman squad who has played in a varsity league game.

If a test would have to change because a team won a game, a coach edited a roster or a player committed, it is pinned to
live data: build the input in the test, or read a fixture.

Beside those, `tests/architecture/` holds the repository itself: the layers, the client boundary, the choice of sport,
and the paths and links in these documents. `tests/golden/` is byte equality: if it fails, fix the code, not the golden
file.

## CI

`.github/workflows/ci.yml` runs on every pull request and every push to `main`. Its jobs run side by side:

| Job | What it proves |
|---|---|
| `check` | types, lint, the shell scripts (shellcheck) and the workflows (actionlint; zizmor for their security), roster drift, stale citations, and that a deploy by hand would start |
| `test` | the whole suite, in two halves |
| `soccer (workers)` and the like | each site's Worker, as it ships: built; every page read for its route, weight and copy; then served in workerd and held to the response contract and axe |
| `field-hockey (next)`, `field-hockey (node)` | the same for the two other ways to host the app: `next start`, and vinext's Node server |

`.github/workflows/codeql.yml` is apart from it: GitHub's security analysis, on a pull request that changes code and of
`main` once a week.

The steps of a site are `scripts/checks/site.sh`'s, so each can be run alone on your machine. On a pull request axe checks
half the pairs of theme and width; on `main`, all of them. A site's deploy is not CI's job
([deployment.md](deployment.md)).

## Comments

A comment is for someone changing the code who was not there when it was written.

1. Start with the rule, in the present tense: what must stay true, and what breaks otherwise.
2. Then the reason, in one sentence.
3. Then the check that holds it, if there is one.
4. No change history: no "since", "until" or "was", no pull request numbers, no who asked. Git holds that, and
   [design/decision-log.md](design/decision-log.md).
5. A date is allowed only where it qualifies a fact about the outside world ("read 2026-12-22"), and only the latest.
6. A by-law or a source's citation stays beside the code that applies it.
7. A module's header is at most about 20 lines. Longer reasoning goes to a document, and the header links to it.
8. Tables of measurements live in documents.
9. No real player's name as an example.
10. Cite only documents that are in this repository, and the file that holds a name, not one that uses it. `DESIGN §n`
    and `DATA-SOURCES §n` are checked by `tests/architecture/doc-paths.test.ts`.

Good models: `src/domain/standings/engine.ts`, `src/domain/ratings/ratings.ts`, `src/site/shell/NavLink.tsx`.
