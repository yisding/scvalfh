# Rolling over to a new season

Two parts: the steps to take, in order, and how `pnpm discover-season` finds the new ids.

## Rolling a build to a new season

Each build rolls on its own: field hockey and volleyball in August, the winter builds in November. Nothing has rolled
over yet, so the steps below have been checked by tests, not by a real rollover.

A season's years are written in one place per sport, the season object (`FIELD_HOCKEY_GIRLS_SEASON` in
`src/catalog/sports/field-hockey.ts`, and `SOCCER_GIRLS_SEASON`, `BASKETBALL_BOYS_SEASON`, `VOLLEYBALL_GIRLS_SEASON` and
`VAL_SOCCER_GIRLS_SEASON` in the same folder): `year` ('26-27') is the season, `archive` ('2025-26') the finished
season the archive page shows. `src/catalog/sports/current-season.ts` derives every label, id and the archive's address
from the build's object, and `src/catalog/sports/all-seasons.ts` computes what is named after a season from any sport's.

1. **Change the season object**: `year`, the MaxPreps ids (`pnpm discover-season` prints field hockey's paste block;
   see below) and the label. Leave `archive` alone until step 6.
2. **The home page** (volleyball only; the rollover of August 2027). Since December 2026 volleyball's `/` is the
   club season's hub, not the score view (DESIGN §40). In the commit that makes step 1:
   - set volleyball's entry of `SPORT_HOMES` in `src/catalog/sports/home-switch.ts` to `'scores'`, and volleyball's
     entry of `COMMITTED_HOME` in `tests/site/prefs/home-switch.test.ts` to the same. That entry is the one test line
     that names the committed value: every other test of the switch forces it (`tests/support/home-build.ts`), so both
     states stay tested. With `'scores'` there, `/` is the score view again, the header loses "Club season" and the More
     sheet its first row, `/schedule`'s canonical address is `/` again and "Find your team" is back on `/`.
     `/club-season` stays a page at its own address (`SPORT_FEATURES.clubHub`), linked from `/club-calendar`;
   - delete `tests/site/shell/sitemap-club-home.test.ts`, `tests/fixtures/volleyball/sitemap-before-club-home.json` and that
     file's section of `tests/fixtures/volleyball/README.md` (the folder's history fixtures stay). They hold every
     address of the 2026-27 build to its page across the December switch, and that season's days, games and
     archive address leave the build in steps 6 and 9, so the test fails at the rollover whatever the switch says.

   To make the club season the home page again, set the two words to `'club-season'`. Nothing here decides when.
3. **Run `pnpm exec vitest run tests/architecture/season-names.test.ts`.** It fails at each place that still names the old
   season, and those are the next steps.
4. **The bracket files.** Add `data/<sport>/ccs-bracket-<year>.json` and `sds-brackets-<year>.json` for the new year (an
   empty bracket until the section publishes one: see
   [Postseason bracket files](operations/curated-files.md#postseason-bracket-files)), delete the old year's, and change
   the sport's import in `src/store/bundled/ccs-bracket.ts` and in `src/store/bundled/sds-brackets.ts`. The pages' files
   are static imports, because a Worker has no filesystem and a bundler needs the name spelled out.
5. **The leagues' schedules.** A league's transcribed schedule is `data/<sport>/official/<league>-<year>.json`. The path
   is computed (`officialSchedulePath`), in the league's config and in the script that writes the file, so after step 1
   both name the new year's file; until it is written a refresh marks those divisions degraded and carries on. The
   documents are transcribed by hand each season: the builders (`scripts/season/build-official-fixtures.ts`,
   `build-scval-basketball-fixtures.ts`, `build-scval-volleyball-fixtures.ts`, `build-bval-winter-fixtures.ts`) still
   name their source captures, each document's hash and its date corrections, which are that season's. Delete the old
   year's file once the new one is written.
6. **The archive**, when the finished season's standings are published: `scripts/season/build-history.ts` and its inputs
   (`src/ingest/sources/scval/requests.ts` `SCVAL_HISTORY_PDFS`, `src/ingest/sources/bval-sheet.ts`
   `BVAL_SEASON_SHEETS`, `src/ingest/history/*.ts`) name the season they read and need that season's documents. Write
   `data/<sport>/history-<season>.json` and `history-brackets-<season>.json`, delete the old pair, change the sport's
   import in `src/store/bundled/history.ts` and in `src/store/bundled/history-brackets.ts`, and set the season object's
   `archive`. The page is `app/history/[season]/`, so its address follows `archive` (`/history/2026-27`), and every link
   to it reads `ARCHIVE_PATH`. Two gate scripts cannot import that and write the address out:
   `scripts/checks/lib/a11y/routes.mjs` and `scripts/checks/smoke-server.sh`. The archive holds one season: the old
   address becomes a 404. In the volleyball build the NCVA event files move with it:
   `src/domain/club-season/ncva-events.ts` names each event by season slot (`current`, `archive`), so each entry's
   `eventId` is changed to the event its slot names in the new season, the files are fetched under their new names and
   the old ones deleted. A plain `pnpm fetch-ncva` reads only the `current` entries, so the event just archived is
   fetched by name, `pnpm fetch-ncva --event power-league --season archive` (each `archive` entry's key), and the new
   current event by the plain `pnpm fetch-ncva` once its results are public (until then it writes nothing). Nothing
   imports them. Their names follow from the season (`ncvaEventFileNames` in
   `src/domain/club-season/ncva-event-files.ts`), and step 3's test fails on a file of another name.
7. **The season's dates and league facts**: each section's `seasonWindow` (the refreshes' days: it ends some days after
   the last game the site draws, the state finals included) and key dates and each league's config
   (`src/catalog/leagues/config/**`; MaxPreps' league ids change every season), and the months of the refresh workflow's
   crons, which `tests/operations/workflows/season-refreshes.test.ts` holds to the config's window. The fixture ledgers (`src/domain/corrections/`) hold one
   season's games and are checked against the window as they load, so empty them with the window.
8. **Last season's results**, `data/<sport>/prior-season.json`: the ratings' starting point. `pnpm
   fetch-prior-season` reads it from MaxPreps for the four builds MaxPreps carries; the VAL's file is an empty
   placeholder, and the script writes nothing in that build. `/rankings` has a season of its own (field hockey):
   `pnpm build-club-rating` writes `data/field-hockey/club-rankings.json` for the new one once 40 clubs have an overall
   place in it, and says until then that the file stays at the finished season (DESIGN §78.11). Until then a correction to the
   finished season, or to `club-places.json`, is built with `--season`. `/college-rankings` (field hockey) is a fall's too, and no job reads it: after
   September 20 `pnpm fetch-college-results --season <year> --boards <folder>`, then `pnpm build-college-rating`, which keeps the finished season until half of each
   division's teams have a place, and names each school that `data/field-hockey/college-schools.json` does not have and each conference without a name. Again after the
   title games in December, with the games it prints without a score looked up
   ([The college rankings' files](operations/curated-files.md#the-college-rankings-files)).
9. **The snapshot** needs no step. `data/<sport>/snapshot.json` holds one season. The first refresh after step 1 finds
   the finished season's file there, sees that its `season.year` is another season's, and starts from nothing
   (`src/ingest/pipeline/run-files.ts` `readPrevious`); the bootstrap step still aborts rather than write a season whose
   ids are not the constants'. The finished season's file is then left only in git history: copy it aside first if a
   later page is to read it.

What the test in step 3 does not find, because it is a season's own research and not a name: the JV season id and
the tournament page's path in the season object, the CCS bracket ids in `src/catalog/leagues/config/sections.ts`, the
festival and upcoming-event configs (`src/domain/tournaments/`), the club-roster scripts' season constants (the fetch's
`LEAGUES`, and so the weekly roster check's December dates, which fire on whatever weekday they fall until the league
list is rolled), and volleyball's home page switch and the sitemap fixture of step 2. **Rolling volleyball's `LEAGUES`**
drops a league whose teams the committed copy lists, so the weekly roster check refuses every refresh after it as short
until a person refreshes by hand once and commits the copy
([The weekly volleyball roster check](operations/runbook.md#the-weekly-volleyball-roster-check), "When a refresh is
refused": the commands are there and in the issue).

## Next-season bootstrap

MaxPreps' season ids are **never hardcoded into more than one place** — they live in `FIELD_HOCKEY_GIRLS_SEASON` in
`src/catalog/sports/field-hockey.ts` (`src/catalog/sports/current-season.ts` derives its constants from it, and
`tests/catalog/sports/sports.test.ts` pins each value), and the MaxPreps league ids (and every other league fact) in
`src/catalog/leagues/config/`; both are re-asserted on every `fetch-data` run. The season ids are global, but
**MaxPreps' league ids change every season**: the nine leagues have 15 divisions and 14 MaxPreps league ids, because the
San Diego Section's Valley division has no MaxPreps table (`maxprepsLeagueId: null`); the independents' group is a
sixteenth division with none either. When the season rolls over:

```bash
pnpm discover-season
pnpm discover-season --ssid <sportSeasonId>   # pin explicitly if needed
pnpm discover-season --help                   # usage; makes no request
```

`scripts/season/discover-season.ts` reads the new `sportSeasonId`/`allSeasonId`/`genderSport`/ `teamLevel` from
MaxPreps' state hub page, resolves each division's league id through `team-context/v1` on one representative team per
league division (15 teams) and on each of the three independents (each sits alone in its own all-sports league, so the
script lists their leagues and asks for a check by hand that each is still its league's only field hockey team), asserts
they agree with `leagues/{id}/v1`, reports whether a member of a null-table division (Valley) now carries a league, and
prints a diff against the season constants and `src/catalog/leagues/config/` plus a ready-to-paste constants block. **It
never writes a file** — a human reviews the diff and edits `FIELD_HOCKEY_GIRLS_SEASON` in
`src/catalog/sports/field-hockey.ts` (and the values `tests/catalog/sports/sports.test.ts` pins) and
`src/catalog/leagues/config/`, because a wrong season id would silently publish last year's table under this year's URL.
The official schedules, by-laws and fixture files are re-transcribed by hand each season (see `docs/DATA-SOURCES.md`).
So are the JV season id (`jvSportSeasonId` in `src/catalog/sports/field-hockey.ts`, which `discover-season` does not
print) and the postseason pieces: the MaxPreps tournament page's path (`ccsBracketPath` in
`src/catalog/sports/field-hockey.ts`), the CCS tournament and division bracket ids (`CCS.tournament` in
`src/catalog/leagues/config/sections.ts`, from that page's URL keys), and two new owner files,
`data/field-hockey/ccs-bracket-<year>.json` and `data/field-hockey/sds-brackets-<year>.json`, which the imports in
`src/store/bundled/ccs-bracket.ts` and `src/store/bundled/sds-brackets.ts` name (see
[Postseason bracket files](operations/curated-files.md#postseason-bracket-files)).

Once a season is finished, its final standings are only available from each league's own end-of-season documents (a
MaxPreps league URL's year segment is cosmetic and always serves the current season). `pnpm build-history` was run once,
by hand, after 2025-26's were published, and generated `data/field-hockey/history-2025-26.json`
(`data/<sport>/history-2025-26.json` with `SCVAL_SPORT` set to soccer, basketball or volleyball; the VAL build's archive
is not this script's, which refuses that build). The script is 2025-26's: its inputs and its default output name that
season, so another season's archive needs both changed (`--out` only moves the file). SCVAL from the two PDFs on
`https://www.scval.com/standings/`, BVAL from the Google Sheet and the two all-league documents linked from
`https://bval.org/standings/` and `https://bval.org/all-league/`
(`pnpm build-history --from tests/fixtures/scval --bval-from tests/fixtures/bval --retrieved-on 2026-10-03` rebuilds the
committed file offline; `--retrieved-on` is required with `--bval-from`). The script validates the result against the
schema in `src/domain/history/history-schema.ts` and writes nothing if it fails or any school does not resolve. It is a
record-only file (final W-L-T, and BVAL's overall record, as published; no recomputed points, since neither source has
game-level data to recompute from), has one entry per league (`available`, or `unavailable` with the reason: PCAL, MCAL,
EAL, Sunset, City, North County, Metro and the independents for 2025-26), and is committed to the repo, not regenerated
by the cron.
