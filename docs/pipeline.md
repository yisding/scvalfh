# The pipeline: how a run decides what to publish

A run reads the sources, decides what each game was, computes the tables and writes three files. It is started by a
scheduled workflow, or by hand: `scripts/refresh/fetch-data.ts`, a thin command line over `src/ingest/pipeline/`.

This page is the outline. The rules in full, with their numbers and cases, are in
[data-sources/run-rules.md](data-sources/run-rules.md) (DATA-SOURCES §5), what each source looks like is in
[data-sources/scores.md](data-sources/scores.md) (§1), and the schedules and what to do when one fails are in
[operations/runbook.md](operations/runbook.md).

## What it reads and writes

| Reads | For |
|---|---|
| MaxPreps | every team's schedule and scores: the primary source of the four high school sites |
| the league's own site (TeamSideline) | the same, for `val-soccer` |
| the leagues' official schedules | which games are league games, and on which day |
| si.com | a second opinion on scores, and a missing score under strict rules |
| cifsshome.org | a third opinion on scores. A report only |
| the CCS calendar and bracket, San Diego's bracket sheet, two schools' own calendars | playoff dates and results, places and start times |
| `src/domain/corrections/` | our own cited record of a game a source has wrong |
| the last run's `claims.json` and `snapshot.json` | what a source said, when it cannot be read today |

| Writes, in `data/<sport>/` | For |
|---|---|
| `snapshot.json` | the season as published: teams, games, tables, each league's health, every source's status |
| `snapshot.meta.json` | counts and one line a league, for the commit message and the job's summary |
| `claims.json` | what each source says about each game, for the next run. No page and no build reads it |

Field hockey's run makes 131 requests to MaxPreps: one to check the season, two for each of the 14 divisions that have a
table there, and one for each of 102 teams. At most three are in flight, and they start at least half a second apart.
A team's feed holds its whole season, so every run reads every game again: coaches enter results late and correct them.

## Claims

Sources disagree. One dates a game on the league's day and another on the day it was played; one stores a shootout's
tally as the score; one lists a game twice. So a source's row never overwrites another's:

- Each game has a **fixture** of our own, whose id never changes.
- Each source's row about it is a **claim** on that fixture, with the time it was last seen.
- The published game is **folded** from its claims, stage by stage. A stage reads one source, decides over the games as
  the stage before left them, and records its decisions; the run then resolves every fixture through that stage.
- When a source cannot be read, its claims from the last run stand. That is all "carrying forward" is.
- A person's correction is a claim too, the editor's, rebuilt from the ledger on every run.

The code is `src/ingest/claims/`; the contract is DATA-SOURCES §4.2, and the ledger's is §4.1.

## The order of a run

Window → bootstrap → league metadata → reported tables → schedules → normalize → official → si.com → secondary sources →
classify → guards → cifsshome.org cross-check → results → standings → assemble.
[ARCHITECTURE.md](ARCHITECTURE.md#the-pipelines-steps) has a line on each. No step reads the clock: "today" is the
run's `fetchedAt` in Pacific time, and `--fetched-at` sets it.

## When something fails

| Scope | What happens | When |
|---|---|---|
| **The run aborts** | nothing is written; the last snapshot stays | the season's ids changed; our own league or team tables contradict themselves; the result fails its schema; or an outage: under 80% of the last run's games, 60% or more of the feeds failed, or every league frozen |
| **A league freezes** | its last good games and table stay, with the reason on its page; the other leagues publish | its page is another season's; half its team feeds failed; three or more counted results vanished from a division; or the run was told to leave it out |
| **A source is stale** | its last contribution is carried and the league is marked partial | one table, feed, schedule or page could not be read |

A run that loses one or two results publishes, and names them in a warning. `--accept-regression <league>` accepts a
larger loss once a person has looked. A request is retried only on a 429 or a server error, three times, and honors
`Retry-After`.

## MaxPreps and si.com

MaxPreps is the primary source and is published as it is. si.com fills in only these cases, each marked on the page and
listed at `/about#backfills` with both values and the rule:

1. a past official league fixture that MaxPreps does not list at all;
2. a past game MaxPreps lists without a score;
3. a MaxPreps result that contradicts itself: its win and loss flags disagree with its own score, its date is more than a
   week from the official one while si.com has the game on the day, or it is a 0-0 tie in a league with no overtime while
   si.com has a winner.

Both teams must be matched by si.com's own ids, never by name, and a level score never fills a game that ends in a
shootout, because si.com does not say who won it. Where both have a score and none of these holds, MaxPreps stands and
the disagreement is published. A MaxPreps game that appears later takes over from a filled one, whose address becomes a
redirect. The ten numbered rules, in the code's words, are DATA-SOURCES §5.2.

A missing score is never shown as 0-0.

## Running it on recorded sources

`tests/fixtures/corpus/` holds recorded runs. `--fixtures` replays one offline, `--variant` lays a failure over it (a
feed that answers 503, a page of the wrong season), and `--capture` records a new one from a live run.

```bash
pnpm fetch-data --fixtures tests/fixtures/corpus/all-2026-10-02 --out /tmp/snap.json
pnpm fetch-data --fixtures tests/fixtures/corpus/all-2026-10-02 --variant tests/fixtures/corpus/variants/leland-feed-503 --out /tmp/failed-feed.json
```

Give `--out` a new path. A run compares itself with the snapshot already at that path, or, with none given, with the
committed one: against a finished season an October recording has lost most of its results, so the run aborts, as it
should.

The flags are in `pnpm fetch-data --help` and [the runbook](operations/runbook.md#self-hosting-the-cron).
