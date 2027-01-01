# scvalfh

Scores, standings, schedules and playoff pictures for California high school sports. Five sites are live, all built from
this one codebase:

| Site | `SCVAL_SPORT` | Teams | Scores come from |
|---|---|---:|---|
| [ncfh.net](https://ncfh.net), girls field hockey | `field-hockey` | 102 | MaxPreps, checked against si.com and cifsshome.org |
| [soccer.ncfh.net](https://soccer.ncfh.net), girls soccer | `soccer` | 138 | the same |
| [basketball.ncfh.net](https://basketball.ncfh.net), boys basketball | `basketball` | 158 | the same |
| [volleyball.ncfh.net](https://volleyball.ncfh.net), girls volleyball | `volleyball` | 160 | MaxPreps; the NCVA's own scheduler for club play |
| [mssoccer.ncfh.net](https://mssoccer.ncfh.net), VAL middle school girls soccer | `val-soccer` | 11 | the league's own site |

Coaches type scores in by hand, late, and sometimes wrong. Leagues write their own tiebreak rules, and some publish no
standings. This project collects what the sources say, decides which of them to believe by written rules, computes
each table by its league's rules, and shows its evidence on the page. Unofficial: not affiliated with any league,
section or data provider.

There is no database, no server state and no request-time fetch. Scheduled jobs write JSON files and commit them, and
every page is prerendered from those files.

```mermaid
flowchart LR
  mp[MaxPreps] --> run
  si[si.com] --> run
  off[Leagues and sections] --> run
  led[Corrections ledger<br/>src/domain/corrections] --> run
  run[Pipeline<br/>src/ingest] -->|"what each source says"| claims[(claims.json)]
  claims -->|next run| run
  run -->|"the season as published"| snap[(snapshot.json<br/>data/&lt;sport&gt;/)]
  snap --> build{{"Build, one per sport<br/>src/store, src/site, app"}}
  build --> next[Next.js]
  build --> node[vinext on Node]
  build --> worker[vinext on<br/>Cloudflare Workers]
  worker --> live[The five sites]
```

## What is worth reading

**Standings are computed, by the by-laws.** No source's table is copied. One engine,
[`src/domain/standings/engine.ts`](src/domain/standings/engine.ts), runs each league's points, tiebreak chain and
procedure for a tie among three or more teams, all of it configuration in
[`src/catalog/leagues/config/`](src/catalog/leagues/config) with the citation beside each rule. MaxPreps' own table is
kept beside ours, and the site says where they differ, and where a league publishes no rule.

**Sources are kept as claims, not merged.** What a source says of a game is filed under our own record of that game
([`src/ingest/claims/`](src/ingest/claims)), and the published game is a fold over the claims, stage by stage. A source
that fails today is carried from what it said last time, and a correction is one cited entry in a ledger
([`src/domain/corrections/shape.ts`](src/domain/corrections/shape.ts) explains it), never an edit to the data.

**One league can fail without the others.** A failed read makes one source stale. A league whose page has moved to
another season, or which suddenly loses results, is frozen at its last good games with the reason on its page. Only a
systemic failure stops the run, and then nothing is written
([`src/ingest/pipeline/`](src/ingest/pipeline), [docs/pipeline.md](docs/pipeline.md)).

**Ratings are one fit, not a running tally.** [`src/domain/ratings/ratings.ts`](src/domain/ratings/ratings.ts) solves
for every team's strength at once by least squares, starting from last season. [docs/ratings.md](docs/ratings.md) says
how each constant was chosen, by replaying two seasons day by day.

**No page is built from the clock.** "Today" is the time the data was fetched. What has to go by the real day, such as the
notice that the data is old or the home page's notice of an event, goes by the build's own time: pin that
(`SCVAL_BUILD_AT`) and two builds of a commit are the same bytes.

**Five sports, and each Worker carries one.** A `bySport` choice names all five sports or does not compile. The bundler
plugin [`scripts/bundler/fold-by-sport.ts`](scripts/bundler/fold-by-sport.ts) reduces each one to the build's own answer,
and a second step replaces the image renderer that only the prerender uses. Together they cut the Workers by 27 to 50
percent. Loading the season on first use took one Worker's start-up from 536 ms to 38 ms
([docs/deployment.md](docs/deployment.md)).

**Two toolchains, one contract.** The same routes build with Next.js and with vinext, a reimplementation of its API on
Vite. [`scripts/checks/smoke-server.sh`](scripts/checks/smoke-server.sh) holds `next start`, the Node server and the
Worker to the same status codes, headers, redirects and 404s.

**The architecture is a file.** [`architecture.config.mjs`](architecture.config.mjs) lists the layers and what each may
import. The linter and [`tests/architecture/layers.test.ts`](tests/architecture/layers.test.ts) both read it.

## Quick start

Node 26 (`.nvmrc`) and pnpm. No account, key or network access to a data source is needed: the data is in the repo.

```bash
pnpm install
pnpm dev                       # field hockey, on http://localhost:3000
SCVAL_SPORT=soccer pnpm dev    # any of the five

pnpm typecheck && pnpm lint
pnpm test                      # or: pnpm exec vitest run tests/domain/standings
pnpm build && pnpm start
```

To watch the whole pipeline run on recorded responses, offline, in a few seconds:

```bash
pnpm fetch-data --fixtures tests/fixtures/corpus/all-2026-10-02 --out /tmp/snap.json
```

Without `--fixtures`, `pnpm fetch-data` reads the live sources. The scheduled jobs do that; you do not need to.

## The folders

| Folder | Holds |
|---|---|
| `src/core`, `src/model` | dates and words; the types of a game, a team, a standing |
| `src/catalog` | what exists: sports, leagues with their rules, schools, teams |
| `src/domain` | the rules: results, standings, postseason, ratings, names, corrections |
| `src/store` | the only code in `src/` that imports `data/`, validated once |
| `src/ingest` | sources, claims, cross-checks, the pipeline, the player registry |
| `src/site` | components, and the view models that decide what they show |
| `app` | the routes |
| `scripts` | command lines: refresh jobs, checks, the bundler steps, new-season tools |
| `workers` | two Workers beside the sites': the refresh timer, which starts the refreshes GitHub drops, and the logos |
| `data` | the committed data, a folder per sport |
| `tests` | the tests, in the shape of the tree they test |

`src/ingest` reads the last run's files from disk and writes `data/`. `src/site` renders it. Neither imports the other.

## How it is checked

On every pull request (`.github/workflows/ci.yml`):

- types, lint, and the tests, including golden files that hold the standings and the pipeline's output byte for byte;
- every route prerendered, in exactly the number the data gives;
- limits on page weight, first-load JavaScript, Worker size and Worker start-up;
- the built HTML scanned for claims the data does not support
  ([`scripts/checks/lib/copy/`](scripts/checks/lib/copy/));
- each site's Worker served as it ships, held to the response contract over HTTP and to an accessibility pass in both
  themes at phone and desktop width.

A sport's refresh runs the checks in `tests/refresh` on the files it fetched. When they refuse the scores, nothing is
committed. When they refuse a file the scores can do without, such as the statistics, it is put back to its last good
copy and the rest is committed.

## Read next

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the layers and why, "to change X, open Y", and a glossary
- [docs/development.md](docs/development.md): commands, environment variables, the kinds of test, how to write a comment
- [docs/pipeline.md](docs/pipeline.md): how a run decides what to publish
- [docs/standings.md](docs/standings.md) and [docs/LEAGUE-RULES.md](docs/LEAGUE-RULES.md): how a table is computed, and
  the rules of field hockey's leagues with citations
- [docs/README.md](docs/README.md): everything else

## Sources

Data from MaxPreps and High School on SI (si.com), with scores cross-checked against cifsshome.org, and rules and
schedules from the leagues and the CIF sections. Games and tables link back to their source pages. Records are
computed from published game results and may differ from official standings. [docs/legal.md](docs/legal.md) says how
each source is used.

To correct something on a site, use the contact section of its About page.
