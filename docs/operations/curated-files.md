# Files kept by hand or captured once

## Last season's club results

The archived editions' pages (DESIGN §44, §58: `/tournaments/<series>/<edition>` and the index's Last season, which
replaced `/club-results`) are built from `data/field-hockey/past-results/<id>.json`, one file per finished edition,
read at build time and never imported (the Worker carries none of it), and `data/field-hockey/past-results-missing.json`,
the events that published nothing. Nothing refreshes them: an edition is over. To add a TourneyMachine edition, list it
in `src/ingest/tournament-captures/past-results-editions.ts` (its sources and quotes, and each club tie checked by hand), then:

```
pnpm fetch-past-results --edition <id> --capture /tmp/tm-pages   # one request a second; keeps the pages
pnpm fetch-past-results --edition <id> --from /tmp/tm-pages      # the same, from the kept pages
```

A hand-read edition (a Northern California tournament's organizer page, a league's sheet) is written to the schema in
`src/domain/tournaments/past-results-schema.ts` directly; DATA-SOURCES §1.16c lists the sources. `pnpm test` validates every file and its
joins to the clubs and the club calendar.

**Regional championships kept for a rating** (DESIGN §50). The 2026 Regional Club Championships of Regions 3 to 10 (21
TourneyMachine tournaments, 522 games) are in `data/field-hockey/ranking-results/`, in the same file shape, as inputs
to a national club rating, and since DESIGN §58 each is a tournament edition with pages of its own (read at build time,
never imported, as the archive's are; teams tied to no club). Their list is `src/ingest/tournament-captures/ranking-results-editions.ts`, and the same
script captures them into that folder:

```
pnpm fetch-past-results --set ranking --capture /tmp/tm-rcc   # all 21; --edition <id> for one
```

`tests/data/ranking-results-file.test.ts` checks every file against the list and USA Field Hockey's pages (DATA-SOURCES
§1.16e), and that no module imports a file of the folder and the site reads it through `src/store/tournaments/ranking-results.ts`
alone. The same folder holds the 2023-24 season (`src/domain/club-rating/history-2023-24-editions.ts`, DATA-SOURCES §1.16n; DESIGN §76), the 2024-25 season (the 2024 Festival,
the 2025 Sunshine Showcase, NIT, regionals and NCC: `src/domain/club-rating/history-editions.ts`, DATA-SOURCES §1.16h) and
the indoor qualifiers of 2024-25 to 2026-27 (`src/domain/club-rating/nitq-editions.ts`, §1.16g), captured the same way, the
qualifiers and the one regional posted as PDF sheets by `pnpm fetch-nitq-sheets` (DESIGN §71), and the National Indoor Festivals of Virginia Beach and
Ocean City (`src/domain/club-rating/nif-editions.ts`, §1.16k; DESIGN §55), checked by `tests/data/nif-results-file.test.ts`; and since DESIGN
§68, the 2025 Winter Escape and clubs' own tournaments (`src/domain/club-rating/club-event-editions.ts`) and Junior Premier
Hockey's leagues (`src/domain/club-rating/jph-editions.ts`), read by `pnpm fetch-jph-results`: run it with `--edition jpil-2027`, then
`pnpm build-club-rating`, after each playing day until Feb 13, 2027. **Events still to capture: DESIGN §68.4.**

**A national club rating** (DESIGN §52, §53, §55, §60, §61, §64, §65, §66, §68, §69, §70, §71, §72, §73, §76, §78; where it stands, §76.6; against the 2026 NCC, §67), built from those games, the archive's, the indoor qualifiers' and the National Indoor Festivals' (weighed a quarter of an outdoor game, §55.3): the national club registry, `data/field-hockey/national-clubs.json` (§56),
ties each TourneyMachine team to a club by hand, and

```
pnpm build-club-rating                    # the latest season: data/field-hockey/club-rating/<season>.json
pnpm build-club-rating --season 2025-26   # another season
pnpm build-club-rating --check            # the forward-chain test: each event predicted from the season's games before it,
                                          # its win odds, and the rank ranges (about 30 s a season; --season 2025-26 for one)
pnpm build-club-rating --odds u19 "WC Eagles" "Windy City"   # a championship game's win chances as of today
pnpm club-forecasts                       # freeze forecasts of the coming events' games, before they are played (§72.3)
pnpm club-forecasts --score               # how the frozen forecasts did
```

writes every ranked club of each age group, best first, with rank ranges, and names the clubs seen and not ranked with why (§73). A range is where a club stands today, as unsure as the games so far leave it
(§64.3, §65), not where it will finish. A club is rated by its championship side, or, before that side
has played, by its teams' average level plus what its depth (the teams it fielded at its two deepest events, averaged,
an indoor team counting 0.8 of an outdoor one and a second event not yet played as one team) expects of its best (DESIGN §60, §66). A team that keeps its name from one showcase or indoor event to the next carries part of its
level with it (§61), and since §76 so does what a club calls a team ("Ruby", "1", "red"), at every age group and into the next season; the club's best named
team, and how far its championship sides beat expectations last season, are part of what is expected of its championship side. Since §70 the rating also reads 7v7 divisions, girls' and co-ed, and co-ed indoor ones, from U-14 up: they tell about a club's level and
not its depth, and 7v7 games count toward the four a club needs to be ranked (flagged `7v7` where it has too few others). `/rankings` shows the latest season's (below). A new event is added to
`src/domain/club-rating/rated-events.ts` (a 7v7, 6v6 or co-ed division with its `kinds`), and its new team names tied in `data/field-hockey/national-clubs.json` (`tests/data/club-rating-file.test.ts`
names any that are not, and any one-word name, such as "Thunder", tied at other events and not yet checked at this one).

**What `/rankings` shows** (DESIGN §78) is two files:

- `data/field-hockey/club-rankings.json`: each club's place overall, at high school ages and at each age group, with its likely places and last season's. Never edited by hand:
  `pnpm build-club-rating` writes it with the latest season's rating file, so commit the two together. A new season's first events do not touch it: it moves on
  once 40 clubs have an overall place, and the script says so until then. `--check` prints how honest the overall and HS ages ranges
  were in each past season, under the age groups'.
- `data/field-hockey/club-places.json`: where each club is, by hand, with the page that says so (DATA-SOURCES §1.16p). A club ranked for the first time needs a row, or a line under
  `unplaced` that says why it has none: the build names it, and `tests/data/club-places-file.test.ts` fails until it has one. Then build again, as the first file holds the spot.
  A Canadian club's row has its province as `state` (DESIGN §79).

**A volleyball club rating** (DESIGN §77) is built the same way from files of its own, `data/volleyball/ranking-results/<id>.json`, one an event
(DATA-SOURCES §1.20, which lists the season's coming events and their numbers):

```
pnpm fetch-volleyball-results --tm2sign 2585    # or --sportwrench <key>, --aes <key>: a request a second; a league again as it goes on
pnpm build-volleyball-rating                    # the latest season: data/volleyball/club-rating/<season>.json, and the lists printed
pnpm build-volleyball-rating --check            # each day of a season predicted from the days before it (about a minute)
```

`tests/data/volleyball-rating-file.test.ts` holds the rating files to the results, so commit both together. A club met under a new code or
with no code is tied by hand in `src/ingest/volleyball-rating/home-clubs.ts`. No page shows it.

**Rosters** (DESIGN §45): a division's `rosters` list a team's players as an organizer, a club or a report published
them, a name and a shirt number each, and only in a division whose `age` is U14 or older (open, adult, U19, U18, U16,
U14). The file check refuses a roster in a U12 or younger division, or in one with no age given; never add a grade,
school, position or contact.

## The college rankings' files

`/college-rankings` (DESIGN §83) is made of four kinds of file in `data/field-hockey/`. The steps are in DATA-SOURCES §1.22.

- `college-results/<year>.json`, a season's games, and `college-rankings.json`, the list: written by `pnpm fetch-college-results` and `pnpm build-college-rating`, never by hand. Commit them together
  (`tests/data/college-rankings-file.test.ts` holds one to the other).
- `college-schools.json`, by hand: what each school of the latest season is called, the other names a search finds it by, its town and its point on the map. The build names a school that is missing, and the test one that is no longer needed.
- `college-corrections.json`, by hand: games the NCAA's boards have without a score, on another day or with the sides swapped, each with the page that says so. Read the season again after a change.
- The conferences' names are in `src/ingest/college-rating/conferences.ts`; the build stops at an id that has none.

## Corpus and capture

`tests/fixtures/corpus/all-2026-10-02/` is a recorded copy of one real run: every MaxPreps
response for all four leagues, the si.com pages that matter, the SCVAL PDF texts and the official
revision hashes, with a `manifest.json` naming each file. `pnpm fetch-data --fixtures
tests/fixtures/corpus/all-2026-10-02 --out /tmp/x.json` rebuilds a whole snapshot from it with no
network, and `tests/fixtures/corpus/variants/` holds overlays for the failure cases (a league on
the wrong season, an empty table, a 503 feed, a revised official schedule, a finals regression,
MCAL postseason games). It was not extended for the EAL: under it the EAL is "not fetched in this
run". `tests/fixtures/corpus/eal-2026-10-04/` is a second corpus, captured live on 2026-10-04 with
`--leagues eal` (19 files, 9 MaxPreps and 9 si.com requests), that drives the EAL's pipeline and view
tests and a second copy-honesty pass (`EAL_CORPUS` in `tests/support/helpers.ts`).
`tests/fixtures/corpus/socal-2026-10-06/` is a third, captured live on 2026-10-06 with `--leagues
sunset,city,north-county,metro --no-official --no-ccs --no-vnn` (65 MaxPreps requests: 1 + 2 × 7 + 50;
8.2 MB), that drives `tests/ingest/pipeline/socal.test.ts`: Valley's skipped table, the membership counts per
division, Mission Bay's cross-division games and the eight San Diego shootout finals. Tests that assert
league-specific values build their snapshot from a corpus
(`corpusSnapshotPath('all-2026-10-02')` in `tests/support/helpers.ts`); tests over the bundled
`data/field-hockey/snapshot.json` assert invariants only, because that file changes every run.
`tests/fixtures/corpus/variants/finals-regression/previous-snapshot.json` is frozen as a four-league
file, so the pipeline tests keep proving that a snapshot written before a league existed loads.

To make a new corpus, run `pnpm fetch-data --capture tests/fixtures/corpus/<name>` once on a
workstation; it is a normal live run that also writes each response and the manifest. Capturing
is the only reason to run a live fetch by hand.

## Official fixtures

The EAL and the four Southern California leagues publish none, so they have no bundled file. BVAL, PCAL and MCAL publish their schedules as
documents, so their league fixtures are bundled in
`data/field-hockey/official/{bval,pcal,mcal}-2026.json`, written by `pnpm build-official-fixtures` from the
transcriptions under `tests/fixtures/official/source/` and never hand-edited (`pnpm
build-official-fixtures --check` exits 1 if a file differs). The cron compares each document's hash
with the bundled one. A revised BVAL document (a Google Doc) is then read live through its text export with the
same parser the transcription uses, and its fixtures are used for that division with no warning. Any other
difference, or a BVAL document that does not read, is published as one warning, a "revised upstream" reason and
an issue, and the bundled fixtures are still used until someone re-transcribes them (the runbook is in
`docs/DATA-SOURCES.md`).

## Box scores entered under the wrong game

`src/domain/corrections/box-scores.ts` lists, by sport, the box scores a coach entered under another game's page on MaxPreps,
each with what shows it. Its header says how to add one and when an entry ends; [Player stats](../people/player-stats.md)
says what it does.

## Postseason bracket files

Two small JSON files are the switches for the brackets the sections publish and no feed carries in a form the
pipeline reads (2026-10-29/30; DESIGN §31.3, §31.5). Both were committed as placeholders
(`{ "season": "2026-27", "retrievedOn": null, "source": null, "divisions": [] }`) and both were filled on
2026-11-03; they are bundled at build time and validated by a Zod schema whose header comment shows the filled
shape:

| File | Filled by the owner | From | Schema / reader |
|---|---|---|---|
| `data/field-hockey/sds-brackets-2026.json` | after the San Diego Section's Sat Oct 31 seeding meeting (about 20 minutes) | the Section's bracket sheet, linked from cifsds.org/sports/fh/index | `src/domain/postseason/sds-brackets-schema.ts` / `src/domain/postseason/sds-bracket.ts` |
| `data/field-hockey/ccs-bracket-2026.json` | after the CCS seeding meeting, Mon Nov 2 at 1 PM (about 10 minutes) | the MaxPreps CCS tournament page (`CCS.bracketUrl`), each division numbered 1-8 | `src/domain/postseason/ccs-bracket-schema.ts` / `src/store/postseason/ccs-bracket.ts` |

**Run `pnpm test` before committing a bracket file.** The suite runs the files' tests (wrong counts, a repeated
or out-of-league school, seeds 9-16, a play-in on an 8-team field, rounds outside the playoffs' dates and an Open
Division school outside Division I are refused) and a bad file fails the build. A filled San Diego file draws the Section's brackets on `/playoffs#sds-bracket`
with MaxPreps' results joined to them; a filled CCS file puts seeds and pairing cards on `/playoffs#bracket`. The
CCS bracket's games come from the team feeds either way: MaxPreps' bracket fields on a row (`Game.bracket`) and
the CCS tournament id tag it `ccs`, and `playoffs.games` is derived from the tagged games (`docs/DATA-SOURCES.md`
§1.4). Neither section's sheet or page is parsed: no published MaxPreps bracket page has been captured, and
docs.google.com has never been read from Actions, so each file is only as current as its last hand edit.
