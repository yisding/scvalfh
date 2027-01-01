# Documentation

Start with [ARCHITECTURE.md](ARCHITECTURE.md). The rest is reference: open the page for what you are changing.

## Index

**The code**

| Page | What it answers |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | the layers and why, "to change X, open Y", the glossary |
| [development.md](development.md) | commands, environment variables, kinds of test, the comment policy |
| [pipeline.md](pipeline.md) | how a refresh decides what to publish |
| [standings.md](standings.md) | how a table is computed |
| [ratings.md](ratings.md) | the Elo-scale ratings and the adjusted scoring |
| [routes.md](routes.md) | every route, its anchors, and what happens to an old address |
| [deployment.md](deployment.md) | the three builds, the Workers, the vinext patch |

**The leagues**

| Page | What it answers |
|---|---|
| [LEAGUE-RULES.md](LEAGUE-RULES.md) | how a game's result is read, and the rules of field hockey's leagues with citations |
| [BYLAWS-2026-27.md](BYLAWS-2026-27.md) | the SCVAL field hockey by-laws, quoted |
| [coverage.md](coverage.md) | which teams each site has, and how each league joined |
| [season-rollover.md](season-rollover.md) | what to change when a season ends |
| [history.md](history.md) | last season's tables and brackets |

**The sports**

| Page | What it answers |
|---|---|
| [sports/one-build-per-sport.md](sports/one-build-per-sport.md) | why each sport is its own build, and how the code tells them apart |
| [sports/soccer.md](sports/soccer.md), [sports/basketball.md](sports/basketball.md), [sports/volleyball.md](sports/volleyball.md), [sports/val-soccer.md](sports/val-soccer.md) | what each of the later sports needed |
| [jv-and-freshman.md](jv-and-freshman.md) | the second and third levels |
| [club-calendar.md](club-calendar.md) | the club calendars |

**The people**

| Page | What it answers |
|---|---|
| [people/registry.md](people/registry.md) | one record per person, across sports and seasons |
| [people/rosters.md](people/rosters.md), [people/player-stats.md](people/player-stats.md) | rosters and stat lines |
| [people/clubs.md](people/clubs.md), [people/club-rosters.md](people/club-rosters.md) | who plays for which club, and on what evidence |
| [people/commitments.md](people/commitments.md) | college commitments |
| [links-and-mascots.md](links-and-mascots.md) | Instagram, Hudl, the mascot tiles and the clubs' logos |

**Running it**

| Page | What it answers |
|---|---|
| [operations/refreshes.md](operations/refreshes.md) | what each scheduled refresh writes, when, and what a failure leaves |
| [operations/runbook.md](operations/runbook.md) | what to do when one fails, and how to run one by hand |
| [operations/budgets.md](operations/budgets.md) | each size limit, and the measurement it comes from |
| [operations/vinext-patch.md](operations/vinext-patch.md) | what each part of the vinext patch mends |
| [operations/curated-files.md](operations/curated-files.md) | the files kept by hand or captured once |
| [legal.md](legal.md) | what each source allows, and what we do |
| [known-limitations.md](known-limitations.md) | what is wrong or missing, and known |

**The numbered records.** Code and data cite these by section number, so numbers never change.

| Page | What it is |
|---|---|
| [DESIGN.md](DESIGN.md) | every design decision, as `DESIGN §n`; an index into [design/](design/) |
| [DATA-SOURCES.md](DATA-SOURCES.md) | every source, endpoint and trap, as `DATA-SOURCES §n`; an index into [data-sources/](data-sources/) |
| [MULTI-SPORT.md](MULTI-SPORT.md) | an index of the old multi-sport note |

**Research logs.** [research/](research/) holds the notes of rounds of research done by hand, as they were written. They
are the evidence behind records in `data/`, not a guide to anything. One lists what is still to be
imported: [club event leads](research/club-event-leads.md).

## Where an old citation points

The files in `data/` cite documents that have since been split. They record what was read on a day, so their citations
are not edited. Look them up here.

### Headings of the old README

| Cited as | Now |
|---|---|
| "CCS independents in the soccer build" | [coverage.md](coverage.md#ccs-independents-in-the-soccer-build) |
| "Club players as people" | [sports/volleyball.md](sports/volleyball.md), the entry of that name |
| "Club players' high schools" | [sports/volleyball.md](sports/volleyball.md), "Club players as people, with their own pages and schools" |
| "Club rosters" | [people/club-rosters.md](people/club-rosters.md); the rounds are in [research/club-rosters.md](research/club-rosters.md) |
| "Club rosters in the other sports" | [people/club-rosters.md](people/club-rosters.md#club-rosters-in-the-other-sports); the rounds are in [research/club-rosters.md](research/club-rosters.md#the-other-sports-the-rounds) |
| "Clubs" | [people/clubs.md](people/clubs.md) |
| "College commitments" | [people/commitments.md](people/commitments.md) |
| "Girls soccer: club rosters" | [people/club-rosters.md](people/club-rosters.md#girls-soccer-club-rosters); the rounds are in [research/club-rosters.md](research/club-rosters.md#girls-soccer-the-rounds) |
| "Girls soccer and boys basketball: recruiting" | [research/soccer-and-basketball.md](research/soccer-and-basketball.md) |
| "Girls volleyball: recruiting" | [research/volleyball.md](research/volleyball.md) |
| "Instagram accounts" | [links-and-mascots.md](links-and-mascots.md#instagram-accounts) |
| "Other forms of a name" | [research/club-rosters.md](research/club-rosters.md), three entries of that name |
| "Recruiting profiles" | [people/rosters.md](people/rosters.md); the rule is DATA-SOURCES §1.1 (j), in [data-sources/players.md](data-sources/players.md) |
| "Sequoia's roster from the coach's sheet" | [research/soccer-and-basketball.md](research/soccer-and-basketball.md), the entry of 2026-12-19 |
| "Typecheck memory" | [development.md](development.md#data-files) |

No file in `data/` cites these. Earlier commits do, in comments and printed messages:

| Cited as | Now |
|---|---|
| "Cloudflare Workers", "Start-up", "What the Worker ships", "How the sites deploy", "The vinext patch", "Deploy notes" | [deployment.md](deployment.md) |
| "Local development", "Tests" | [development.md](development.md) |
| "Rolling a build to a new season", "Next-season bootstrap" | [season-rollover.md](season-rollover.md) |
| "The NCVA league refresh", "The weekly volleyball roster check", "Turning the season over" | [operations/runbook.md](operations/runbook.md) |
| "Known limitations" | [known-limitations.md](known-limitations.md) |
| "JV games" | [jv-and-freshman.md](jv-and-freshman.md) |
| "Hudl team pages" | [links-and-mascots.md](links-and-mascots.md#hudl-team-pages) |
| "Elo-adjusted goals and points" | [ratings.md](ratings.md#elo-adjusted-goals-and-points) |

### Entries of the old README, by date

All of these are bold entries in [research/soccer-and-basketball.md](research/soccer-and-basketball.md).

| Cited as | Now |
|---|---|
| "The 2026-12-03 round" | the entry of that name |
| "the 2026-12-15 entry" | "2026-12-15 (owner's request): the new rosters' clubs, recruiting pages and commitments" |
| "The 2026-12-16 round" | "2026-12-16 (owner's requests): more clubs, recruiting pages and commitments; …" |
| "the 2026-12-18 entry" | "2026-12-18 (owner's report): NCSA pages the address probe could not find" |
| "the 2026-12-18 club entry", and its follow-up | "2026-12-18 (owner's ask): the reverse search from complete club rosters, soccer and basketball" |
| "2026-12-19 (owner's report): claimed pages the earlier rounds missed" | the entry of that name |
| "2026-12-19 (owner decision): TopDrawerSoccer and SoccerWire pages" | the entry of that name |
| "the 2026-12-22 round" | "2026-12-22 (owner's ask): every player and roster, all four sports" |
| "2026-12-22 (owner's ask): Saint Francis girls soccer, player by player" | the entry of that name |

### Headings of the old MULTI-SPORT.md

| Cited as | Now |
|---|---|
| "Club volleyball on the volleyball build", and "Events" in it | [design/club-season-plan.md](design/club-season-plan.md) |

### Section numbers of documents that were never in this repository

`SPEC §n` and `BUILD-BRIEF` were the research spec and the brief the first version was built from. `SPEC §1.n` became
DATA-SOURCES §1.n. No other number carries over. `DESIGN-socal §n` was the draft of what is now DESIGN §24.

### Folders of the old tree

Notes in `data/` and in the research logs name files by the paths they had before the code was arranged in layers.

| Then | Now |
|---|---|
| `components/<feature>/` | `src/site/features/<feature>/` |
| `components/ui`, `components/words`, `components/prefs`, `components/metadata` | the folder of the same name in `src/site/` |
| `components/layout` | `src/site/shell/` and `src/site/layout/` |
| `components/game-row` | `src/site/shared/games/` |
| `components/festival`, `components/past-results`, `components/national-clubs`, `components/tournaments` | `src/site/features/tournaments/` |
| `components/jv`, `components/freshman`, `components/levels` | `src/site/features/levels/` |
| `components/playoffs` | `src/site/features/playoffs/`, and `src/site/shared/brackets/` for the drawing |
| `components/schedule` | `src/site/features/schedule/`, and `src/site/shared/game-list/` for what other pages share |
| `components/search` | `src/site/shared/search/` |
| files at the root of `lib/` | `src/core/`, `src/model/`, `src/catalog/`, `src/domain/games/`, `src/store/season/` |
| `lib/claims`, `lib/crosscheck`, `lib/official`, `lib/pipeline`, `lib/sources` | the folder of the same name in `src/ingest/` |
| `lib/club-rating` | `src/domain/club-rating/`, `src/ingest/club-rating/` |
| `lib/festival`, `lib/national-clubs`, `lib/past-results`, `lib/tournaments` | `src/domain/tournaments/`, `src/store/tournaments/` |
| `lib/fixtures` | `src/domain/corrections/` |
| `lib/history` | `src/domain/history/`, `src/store/history/` |
| `lib/jv`, `lib/freshman` | `src/domain/levels/`, `src/store/levels/` |
| `lib/league-config` | `src/catalog/leagues/config/` |
| `lib/ncva` | `src/domain/club-season/`, `src/store/club-season/` |
| `lib/players` | `src/domain/players/`, `src/domain/clubs/`, `src/domain/names/`; `src/store/players/`, `src/store/clubs/`; `src/ingest/player-registry/`, `src/ingest/club-rosters/` |
| `lib/postseason` | `src/domain/postseason/`, `src/store/postseason/` |
| `lib/ratings`, `lib/snapshot`, `lib/standings` | the folder of the same name in `src/domain/` |
| `lib/registry` | `src/catalog/teams/registry/` |
| `lib/results` | `src/domain/results/`, and `src/domain/corrections/` for dates and hosts |
| `lib/schools`, `lib/sports` | the folder of the same name in `src/catalog/` |
| `lib/social`, `lib/streams` | `src/store/links/` |
| files at the root of `scripts/` | `scripts/refresh/`, `scripts/checks/`, `scripts/season/`, `scripts/by-hand/` |
| `scripts/lib` | `scripts/checks/lib/`, `scripts/bundler/`; what a page of a source is read with moved to `src/ingest/` |
| files at the root of `tests/` | the folder of what they test: `tests/ingest/`, `tests/domain/`, `tests/data/`, `tests/architecture/`, … |
| `tests/ui` (gone) | `tests/site/` |
