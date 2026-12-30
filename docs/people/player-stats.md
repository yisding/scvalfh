# Player stats

All nine leagues and the five independents, like the rosters it joins to: `fetch-player-stats` iterates the 102-team registry,
and every team page has a Player stats section.

`data/field-hockey/player-stats.json` holds each team's season player stats as the coach entered them on
MaxPreps — games, goals, assists, points, and where the coach tracks them shots, shots on goal,
game-winning goals, steals, minutes and goalkeeping — built by `pnpm fetch-player-stats` from the
JSON behind each team's MaxPreps `/stats/` page and joined to `data/field-hockey/rosters.json` on the career id
in each row's player link (where MaxPreps gives one id to several of a team's players, the name the sheet shortens settles
which, then the number, else the line is joined to nobody). A stat is kept only where the team tracks it (its team total is above
zero and at least one player holds some of it), so a 0 is a real zero and an untracked stat is null; per-game and percentage columns are
dropped. Where MaxPreps leaves the total blank or 0 above a column with numbers in it, the players' own numbers give it.
On 2026-10-03, 28 of the 43 teams had published stats (312 players, 41 goalkeepers: SCVAL 10 of
15 teams, BVAL 8 of 12, PCAL 3 of 7, MCAL 7 of 9); on 2026-10-04, with the six EAL teams, 33 of the 49
(404 players, 63 goalkeepers; five EAL teams, Corning none); on 2026-10-06, with the 50 Southern
California teams, 62 of the 99 (758 players); on 2026-10-06, with the three independents,
63 of the 102 (776 players; Harvard-Westlake's 18, Glendora and Thousand Oaks none); where MaxPreps answers "No data was found" the file says `status: "none"`, and a team no
run has covered yet is `status: "pending"`. `src/store/players/player-stats.ts` is the read API; each team page
renders it in a Player stats section (`src/site/features/teams/TeamPlayerStats.tsx`, built by
`src/site/features/teams/player-stats-view.ts`), which says when MaxPreps last updated and how many games
the team has played since. See `docs/DATA-SOURCES.md` §1.1k.

The same file holds each team's **box scores**, one per final its coach entered stats for, which the
game page shows in its Game stats section (`src/site/features/game/GameStats.tsx`, built by
`src/site/features/game/game-stats-view.ts`): per followed side, the players with a goal, assist, shot,
shot on goal or steal in the game, most goals first, and the goalkeepers' saves, goals against,
shots on goal against and minutes, only the columns that game's entries track, a dash where a
tracked stat has no entry. Points and game-winning goals are left out (in one game they repeat the
goals beside them), and where the goals a coach credits to players do not add up to the side's score
the section says so; the score stays the site's (a game whose score may leave out or include a
tiebreak gets one sentence saying the two need not agree instead). A followed side with nothing to
show says whether its coach entered nothing or its stats could not be read, and a game with no table
on either side (a box score can list a lineup alone) gets no section. Goals, assists and saves a
coach wrote in the game's note instead (see "Stats in the game note" in `docs/DATA-SOURCES.md`) are
added on the game page exactly as on the team page: the credits `src/domain/players/note-stats.ts` keeps after its
guards go into the player's line (or a line of their own, so a side with no box score can have a
table from its note alone), each such row is marked, and the note is quoted under the tables. For each team with stats, `fetch-player-stats` also
reads MaxPreps' per-game team table (`team-season-game-stats/rollup/v1`, one call) and, for each
final of the team's in the snapshot whose row there has a count above zero, the team's box score
for that game (`team-contest-player-stats/v1?teamId=&contestId=`, `src/ingest/sources/maxpreps/box-score.ts`),
read with the season rollup's rules. Each stored box score keeps a digest of the row it was read against
(`rowKey`) and the version of the reader that read it (`reader`, absent for version 1), and is read again only when the
row changes or the reader has (below), so a run reads the games coaches entered or
edited since the last one: about 170 calls and 30 seconds on 2026-10-24, against about 850 calls and
seven minutes to read all 846 box scores (`--all-box-scores`). A failed table or box score call
fails the team only where a stored box score comes off its season (below). Otherwise the stored box
scores are kept (a table that lists no game counts as failed), and one
kept after its own read failed is read again on the next run. A kept box score keeps the names it
was read with, so after a `pnpm fetch-rosters` that renamed or added players, run
`pnpm fetch-player-stats --all-box-scores`.

**When the reader changes.** A fix to how a box score is read reaches the stored ones by its version: raise
`BOX_SCORE_READER` (`src/ingest/sources/maxpreps/box-score.ts`) with it, and each run reads up to 300 box scores of an
older reader again (`OUTDATED_PER_RUN`, about two and a half minutes; `src/ingest/team-files/box-scores.ts`), varsity and
JV each, until none is left. The run prints how many are. No scheduled run reads stats outside a sport's season, so then
read its box scores again by hand: `pnpm fetch-player-stats --force --all-box-scores` and
`pnpm fetch-jv --force --all-box-scores --no-sblive`, with `SCVAL_SPORT`. The season's own lines are read whole every run.

A coach's edit that moves a goal from one player to another without changing any of the game's
team totals is not noticed until something else in the row changes. On 2026-10-24: 846 box scores,
4,811 player lines on 69 teams, about 58 KB of gzip JSON in the Worker bundle (which moved the Worker budget, DESIGN §24.6).

**What the site corrects.** The file holds what MaxPreps says; `src/store/players/player-stats.ts` corrects it as the
site loads it, so an entry added to a list below needs no refetch where the file holds the box scores it is about.

MaxPreps' season totals add up every box score, so a game it lists as two contests, with the stats entered on both,
counts twice in them. Where the corrections ledger names the second contest (`maxprepsDuplicates`,
[the fixture ledger](../data-sources/data-model.md#41-the-fixture-ledger-this-sites-own-record-of-a-game)), the script
reads and keeps its box score too, and `src/domain/players/duplicate-games.ts` takes it back off the season lines and
team totals as the site loads the file: The King's Academy's volleyball match with American on 2026-10-10 is the first.
If either box score cannot be read, the team keeps its last read whole (`carried-forward`) until the next run.
Torrey Pines' field hockey game of Oct 6, 2026 and Harvard-Westlake's of Oct 22 are the others. It needs the second box
score, so it corrects a season once the stats have been read with the entry in the ledger. Games played is exact only for
the players the box score lists and those in every game: it lists only players with a stat, and MaxPreps does not say who
else it counted in it, so a Harvard-Westlake player with no stat that day may show one game too many.

The team also keeps its last read whole when a stored box score that comes off its season, for this or a reason below,
may be older than the season totals just read: the per-game table was not read, or the game's row has moved and its box
score was not read. The coach may have put the game right, and it would come off totals that no longer hold it
(`refuseOlder` in `scripts/refresh/fetch-player-stats.ts`).

- **A contest that is no game** (the ledger's `rejected`: a scrimmage). The script reads its box score though the snapshot
  does not list the contest, and the same module takes it off the season, a game played with it. A rejected row for a match
  that was played, only not against the school MaxPreps names, stays in: `REJECTED_BUT_PLAYED` in
  `src/domain/corrections/box-scores.ts` lists it, with why.
- **A box score entered under the wrong game.** `src/domain/corrections/box-scores.ts` lists them by hand, each with what
  shows it: a second copy of another game's box score, whole or in the stats named, or another game's added on top of the
  game's own. `src/domain/players/box-score-fixes.ts` takes the other game's part off the season and off the game's page,
  and a page with nothing left says the stats entered are another game's, not that none were. The games played stay, since
  the game was played, but where only some stats came off, a per-game rate of one is over the games that still count it
  (`overCountedGames` in `src/domain/players/stat-rates.ts`), and the team page and `/leaders` say so. An entry holds while
  the box score's `rowKey` is the one it names, so it ends when the coach corrects the game. On 2026-12-24: 15 volleyball
  matches of 12 schools and one JV match, a basketball game of Priory's in all but its points, makes, field goal attempts
  and free throw attempts, and Westview's field hockey game of Aug 22.
- **A game the players' lines leave out.** MaxPreps can publish team totals that count every box score beside player lines
  that are one game behind. Where one box score, and no other, is exactly what every player is short by, it is added to
  the lines (`withMissedGame` in `src/domain/players/duplicate-games.ts`: Del Mar's volleyball season). Where the totals
  are behind too, the season is an older read and is left.
- **A player with two MaxPreps records** whom the roster holds as one has one line, the two added up, in the season and in
  each box score, under the one name and number (`src/domain/players/split-lines.ts`).
- **A box-score line under the sheet's short form** ("A. Smith", where the read joined it to nobody) gets the name of the
  roster player with that initial and last name, or of the only player on its number where the initial is theirs and the
  last name a letter from theirs (`src/domain/players/short-lines.ts`).

**What the site works out.** A percentage is made over attempted, and some coaches enter what a player made in a game and
not the attempts. A game whose line has more made than attempted (in volleyball, more kills and errors than attempts) is
left out of that player's percentage (`overAttemptedGames` in `src/domain/players/stat-rates.ts`). The box scores say
which games those are, so where the season has makes that no box score has and too few attempts to go with them, or fewer
makes than the box scores hold, the percentage is a dash, as is one of any counts that cannot go together. The
game-winning goals column is left out for a team whose players hold more of them than it has played games.

The same file feeds the player boards on `/leaders` (`src/site/features/leaders/player-boards.ts`): most
points, Elo-adjusted points (see [Elo-adjusted goals and points](../ratings.md#elo-adjusted-goals-and-points)), assists, saves and clean sheets
(MaxPreps' goalkeeper "shutouts"), one set of boards per region.
A player can only appear where the coach tracks that stat, so each board says how many teams it
covers and names the ones it leaves out, a 0 never makes a board, and the page names every team
with no stats and every team whose totals are behind its finals (the team page's "games since"
rule, shared through `gamesSinceUpdate`). The school boards on the same page come from the snapshot
instead and cover all 102 teams, again per region (the independents are on every SoCal school board, the league record included: their table is their league): overall and league records are the `Standing` rows the standings
print, clean sheets and goals per game are counted from the finals with forfeits left out, and a
record or a rate needs at least half the median team's number of results (the teams below that
are named). Boards rank 1, 2, 2, 4 and list up to 10th place with every row tied for it; a player
board opens to 25th the same way.

Stats change after every game, so `update-data-sport.yml` runs this twice a day in season, right after
`fetch-data`, and commits the file with the snapshot when it changed. A failed stats fetch never
stops the score refresh: the step may fail, and a team whose call failed keeps its previous rows
(`carried-forward`). When nothing but the run's stamp would change, the script leaves the file
exactly as it was, so there is nothing to commit. Like `fetch-data`, it writes nothing outside the
Aug 1 - Nov 28 Pacific window unless given `--force`, and takes `--leagues` (a league outside the run
keeps its previous rows; the workflow's manual `leagues` input reaches it too). Failures are scoped
to the team: one league's outage never blocks another league's stats, and the previous file is
salvaged row by row exactly as for rosters. The run exits 1, still writing the file, when a team it
covered failed or a team outside it lost its previous row. The call volume is the MaxPreps client's own
(≤3 concurrent, ≥500 ms between starts): 102 small calls (about 25 seconds when it was 43).

```bash
pnpm fetch-player-stats                                      # live: 102 rollups → data/field-hockey/player-stats.json
pnpm fetch-player-stats --leagues bval,pcal                  # only these leagues; the others keep their rows
pnpm fetch-player-stats --fixtures tests/fixtures/maxpreps   # offline, from the captured JSON (SCVAL's: add --leagues scval)
pnpm fetch-player-stats --capture <dir>                      # live, and save each response body, as received, as <dir>/stats-<slug>.json
pnpm fetch-player-stats --all-box-scores                     # live, reading every box score again (about 850 calls)
pnpm fetch-player-stats --dry-run                            # parse and report, write nothing
```
