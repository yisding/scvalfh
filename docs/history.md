# Last season's tables and brackets

## Last season's standings in the soccer and basketball builds

`SCVAL_SPORT=soccer pnpm build-history` (or `basketball`, or `volleyball`) writes `data/<sport>/history-2025-26.json`:
SCVAL's entry, BVAL's from the league's own standings sheet (`src/ingest/history/bval-sheet.ts`), and those
transcribed from a league's own pages: the WCAL's, the WBAL's and the AAA's in all three builds and the PAL's in soccer
and basketball (the three sections after this one). SCVAL's comes from two inputs (`src/ingest/history/scval-documents.ts`):

- the standings PDF on `https://www.scval.com/standings/` ("SCVAL 2025-26 Girls' Soccer Standings.pdf", "SCVAL
  2025-26 Boys' Basketball standings.pdf"), read by field hockey's parser; `--from
  tests/fixtures/<sport>/scval-history` reads its saved `pdftotext -layout` text instead and rebuilds the
  committed file byte for byte (`tests/ingest/history/history-other-sports.test.ts`);
- `data/<sport>/official/scval-all-league-2025-26.json`, a hand transcription of the sport's all-league PDFs
  (girls soccer: one per division; boys basketball: one per division and level), with each PDF's URL, read
  2026-11-11. Each row is kept as printed; the build turns the year into a grade and the school into its slug,
  and fails on any it cannot read. The documents are laid out differently from field hockey's (basketball names
  a third team, which the schema's optional `thirdTeam` holds), and the De Anza girls soccer PDF's text comes
  out of pdftotext with letters split from their words, so no parser reads them.

## PAL, WCAL and WBAL last season in the winter builds

Transcribed on 2026-11-21 into `data/{soccer,basketball}/official/pal-2025-26.json` and
`data/basketball/official/{wcal,wbal}-2025-26.json`, and built by `src/ingest/history/league-documents.ts`, as the
soccer and volleyball WCAL and WBAL archives are (`tests/store/history/history-league-documents.test.ts` and
`tests/store/history/history-basketball-leagues.test.ts`). Standings only, varsity and JV: no all-league teams.

- **PAL**: the varsity and JV standings PDFs linked from pal.smcoe.org/standings ("2026 GIRLS VARSITY BAY SOCCER
  STANDINGS", "2026 BOYS JV OCEAN BASKETBALL STANDINGS", …), kept with the PDFs' own ranks (which repeat for teams
  ranked level) and uppercase names. The divisions are 2025-26's, and Oceana, an Ocean team then and in the PSAL now,
  is kept by name with no slug: a transcription names such a school in `leftBuild`, and any other name that keys to
  no team still fails the build.
- **WCAL boys basketball**: the varsity and JV tables of its 2025-2026 standings archive (wcalsports.org/standings/),
  League and Season columns; with no place column, a row's place is its order.
- **WBAL boys basketball**: hs.wbalsports.org/2025-2026/bbstb.html, one varsity and one JV table; a blank place takes
  the one above it, and the JV table's two blank places below 4th (Crystal and Harker, both 1-5) are both 5th.

## WCAL and WBAL last season

The soccer and volleyball builds' `data/<sport>/history-2025-26.json` has the WCAL's and the WBAL's 2025-26 final
standings, varsity and JV, and their all-league teams, from each league's own documents, transcribed on 2026-11-16
into `data/<sport>/official/{wcal,wbal}-2025-26.json` (each row as printed, checked against the documents row by
row) and built by `src/ingest/history/league-documents.ts` (`pnpm build-history` reads the files; nothing is
downloaded for them, and `tests/ingest/history/history-other-sports.test.ts` rebuilds both archives byte for byte):

- **WCAL**: the 2025-2026 standings archive PDF linked from wcalsports.org/standings/ (girls soccer tables of Feb
  18, 2026; girls volleyball of Oct 29, 2025) and the 2025-26 all-league PDF linked from
  wcalsports.org/awardsrecords/ (players of the year, first and second teams and honorable mention, each with year
  and position). The PDF prints no place column, so a row's place is its order; Overall is its season record. Its
  freshman tables are not stored. Archbishop Riordan's varsity soccer row is 1-11-1, a game more than anyone's,
  and its JV row prints 5 points for 1-10-1; both are kept as printed.
- **WBAL**: the 2025-26 standings pages and all-league pages its history page links (2025-2026/socstg.html,
  alsocg2526.html; 2025-2026/vbstg.html, alvbg25.html). Its tables give a place to the first of two level teams and
  leave the next row's blank; the schema lets such a row repeat the place above (1, 2, 2, 4), the page prints both
  and says so, and a team page reads "tied for 2nd". It prints no overall record, and no year or position on the
  all-league teams. Only Foothill had a soccer JV table (the page comments out Skyline's).
- **Division membership is 2025-26's.** Notre Dame San Jose was in soccer's Foothill then; in volleyball Crystal
  Springs Uplands and Notre Dame San Jose were in Foothill and The King's Academy in Skyline. The page says who
  moved, as for BVAL.
- **Presentation changed leagues.** It played in the WCAL in 2025-26 (7th in both sports) and is in the WBAL's
  Foothill now. Its WCAL rows and all-league players keep its slug (the transcription's `formerMembers`; the
  schema accepts a slug of another league of the build only for the WCAL and the WBAL, and the builder only for a
  school so named), so its team page reads last season's WCAL line, and the WCAL card says it moved to the WBAL.
  The WBAL transcription lists it as `joinedSince`, the one team of the league in none of its 2025-26 tables.
- **Volleyball records are W-L with t 0**, as SCVAL's are: a match cannot end level, so the schema lets a sport
  with no ties store a two-part record without a ties field (a soccer record must have one).

## AAA last season

`data/{soccer,basketball,volleyball}/official/aaa-2025-26.json` has the AAA's two varsity tables, from
cifsf.org/standings (read 2026-12-07; volleyball's 2026-12-13), built by `src/ingest/history/league-documents.ts` too.
The page prints no place, so a row's place is its order, and rows level in league record share one. No JV table is kept
(soccer has none, and the other two repeat varsity records) and no all-league team is transcribed. Divisions are
2025-26's; a school that is no team of the build now keeps its name with no slug (`leftBuild`).

## Last season's CCS and CIF State brackets in the soccer, basketball and volleyball builds

`data/<sport>/history-brackets-2025-26.json` holds `published` (added 2026-11-16): the 2025-26 CCS championship,
every division, and every CIF State division (added 2026-11-29: the ones no team of ours played in too), read whole from MaxPreps' tournament pages
by the parser `/playoffs` reads the current season's with (`src/ingest/sources/maxpreps/tournament.ts`), in its shape
(`src/model/postseason.ts` TournamentBracket), and validated by `PublishedBracketsSchema` (`src/domain/history/history-brackets-schema.ts`:
one tree per division, every game decided, every winner going on). The pages were found from last season's team
schedules (each bracket game's `tournamentCanonicalUrl` under the prior `sportSeasonId`), the other CIF State divisions
from the championship's division list (MaxPreps' select page), and read one division at a time; the file's `notes`
list each page. /history/2025-26 opens on them (`#ccs`: every division's champion, then every division's bracket,
drawn by `src/site/shared/brackets/PublishedBrackets.tsx`; `#cif`: each division's NorCal regional and the state final),
so last season's bracket reads as this
season's does. Every school is in it, ours or not: a side is keyed by MaxPreps' school id and the registry names
ours. The 2025 girls volleyball pages print no round headers, so each round's name comes from its place in the
tree and its day from the games' own dates in last season's schedules (or, where no team of ours played that
round, the same round's day in the other divisions); the `notes` say which. Nothing refreshes the file.

## Every CCS division and NorCal regional

Owner decision, 2026-11-29: the postseason pages of the soccer, basketball and volleyball builds, this season's
(/playoffs) and last season's (/history/2025-26), draw every CCS division and every CIF State division's NorCal
regional, whether or not a team of ours is in it (field hockey and the VAL are unchanged).
`src/site/shared/brackets/published-brackets-view.ts` draws every bracket it is given: a CIF State bracket as its
NorCal regional and the state final, the NorCal half being the one holding a team of ours or a school of a CCS
bracket (else the half MaxPreps' page puts first, which is the NorCal one on every page read so far); a NorCal-only
bracket ('NorCal Division VI') whole; a SoCal-only one not at all. Step 09 finds the divisions: from the first CIF
State page our games name, it reads the championship's division list (`tournament-divisions`, MaxPreps'
`/tournament/select.aspx?ssid=<sport season>&tournamentid=<tournament>`, corpus path
`maxpreps/tournament-divisions/<tournament id>`; each row's link carries the bracket's id, a GUID in URL-safe
base64), then every other division's page, a bracket not yet posted being skipped and a bracket not read keeping
its previous copy. The 2026 volleyball snapshot's CIF State Division IV and NorCal Division VI were read the same
way on 2026-11-29 and added to `data/volleyball/snapshot.json` by hand (no volleyball refresh runs after the season).

Boys basketball's CCS Open Division is a round robin, not a bracket: two pools of four, three games each, then the
pool winners' final (MaxPreps: 'Open Division - Pool Play', a block the bracket parser skips as `pool play`).
`src/site/shared/brackets/round-robin-view.ts` draws it (`RoundRobin.tsx`, `#ccs-open-division-round-robin`): each pool
a table of records, ordered by record then point difference (the CCS's own tiebreaks are its bylaws'), and its
games, then the final, found as the latest day's game joining two pools. This season its games come from the team
feeds (a CCS game whose MaxPreps bracket name says pool play; `uncoveredBracketGames` leaves them to it, and their
"Bracket" link reads 'CCS round robin'); last season's 13 are `roundRobins` in
`data/basketball/history-brackets-2025-26.json`, and the archive names the Open Division's champion with the other
divisions'.

Last season's results seed the Elo rating (see [How Elo ratings are computed](ratings.md#how-elo-ratings-are-computed)), and unlike its
standings they are on MaxPreps: the schedule read takes a season id, and each team's
`team-context/v1` lists every season it has played. Once the new season is in
`src/catalog/sports/field-hockey.ts`, run `pnpm fetch-prior-season` once to replace `data/field-hockey/prior-season.json`
with the season just finished (a test fails until the file is the season before `SEASON_YEAR`):

```bash
pnpm fetch-prior-season                  # the season before SEASON_YEAR: 1 season lookup + 102 schedules
pnpm fetch-prior-season --year 24-25     # another season
pnpm fetch-prior-season --dry-run        # fetch and report, write nothing
```

Before any of this overwrites `data/field-hockey/rosters.json`, run `pnpm build-players` so the season just finished
is in the player registry, and afterwards `pnpm fetch-prior-players` for its stat sheets (see [The player registry](people/registry.md#the-player-registry)).

It writes every final between two registry teams, adds the results a league published and MaxPreps lacks
(`data/<sport>/official/<league>-results-<season>.json`; the AAA's girls soccer so far), and writes nothing at all if a
feed fails, a live row is dated outside the season, or two teams' feeds disagree on a game (a
deleted row dated outside the season is listed and counted as deleted instead). Behind a
proxy that Node's fetch does not read, run it with `NODE_USE_ENV_PROXY=1`.
