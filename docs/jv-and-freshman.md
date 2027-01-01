# JV and freshman games

## JV games

Every team page has a "JV games" section (`#jv`) and every day page a JV block after the varsity
games; `/jv` is the JV hub and `/jv/<league>` a league's whole JV season by date (see [The JV pages](#the-jv-pages)
below). They are the school's junior varsity games, **kept apart from varsity**. No varsity standings table,
record, form strip, leader board, Elo rating or postseason picture reads them; they have JV tables
of their own on `/jv` (see [JV standings](#jv-standings)), and a team page's JV header names the team's JV
place when its table is shown and links it.

### The JV pages

Added 2026-11-10 for every sport's build, because a JV parent had three places to look and no way to see a
league's JV week at once:

- **`/jv`, the hub** (`app/jv/page.tsx`; in the desktop nav as "JV"). Per league: its JV tables, then
  "Latest JV results" (the last seven days' finals, or the latest day with one) and "Next JV games" (the
  coming seven days, or the next day with a game), at most twelve rows each by whole days
  (`src/site/features/levels/pages/`, `buildLeagueJvHubView` in `src/site/features/levels/jv-view.ts`), then a link to
  `/jv/<league>`, then every school of the league as its JV team: its JV record once it has one, its next
  JV game, and a link to the school's JV section.
- **`/jv/<league>`, the JV calendar** (`app/jv/[league]/page.tsx`, `src/site/features/levels/LevelCalendar.tsx`): every JV
  game with a side in the league, a group per date with its own anchor, oldest first, with a jump link to
  the next JV game day. A day page (`/scores/<date>`) exists only for a date with a varsity game, so this is
  where a JV-only date is (in 2026-27: SCVAL basketball's Monday Feb 15 JV round, field hockey's Aug 18).
- **A team page's JV header** gives the JV team's record over the finals listed, beside the counts.
- **A JV table lists its teams before any league game is played**, unranked and without a record
  (`JvTableView.preseason`), instead of an empty box; it ranks them once the 60% rule below is met.

### JV game pages

Added 2026-11-21. Every listed JV game (after every merge layer below, so a game listed from a league's
schedule or a school's own site has one too) has a page, `/jv/game/<slug>` (`app/jv/game/[id]/page.tsx` and its
`opengraph-image.tsx`, built by `src/site/features/levels/jv-game-view.ts`), and every JV row links it: a team page's JV
games, a day page's JV block, the `/jv` hub and `/jv/<league>`. It is the varsity game page cut to what a JV
game has, and kept apart from varsity the same way:

- **The slug** is the varsity rule's (`assignGameSlugs` in `src/domain/games/game-urls.ts`): the date,
  then away `at` home, `-2` on a same-day pair's second game by start time then contest id. The JV file stores
  no slugs, so a JV game has no aliases: one moved to another day is at its new date's URL and the old one 404s
  unless `src/store/redirects/jv-games.ts` says where it leads. A game given the other school as its host has a redirect
  without an entry there: its old address is worked out from the correction (`rehostedSlugs` in
  `src/domain/levels/level-hosts.ts`). So has a row against "Non JV Opponent" that repeats a named game (`copySlugs` in
  `src/domain/levels/level-rows.ts`). The freshman level's addresses work the same way, but for such rows, which it lists.
  A JV page is under `/jv/game/`, so a JV game and the varsity game of the same pair and day never share a URL.
- **The records under the names** are each JV team's record over its listed JV finals, after this game on a
  final and going in otherwise (the team page's JV header counts the same rows). York, in Santa Catalina's
  PCAL JV slot, has its own record and a line saying whose slot it plays.
- **What it counts for** is src/domain/levels/jv-standings.ts' classification in words (a JV league game and the JV
  table it counts in, linked; non-league and why; or not counted and why).
- **The varsity game played beside it** (`jvVarsityTwins`: the same two schools' varsity game nearest the JV
  date within three days, the counterpart rule the JV tables use) is named and linked, and that varsity game's
  page links back to the JV game ("JV game"). A varsity game goes with its nearest JV game only, so a second meeting
  days later names none, and only a one-to-one pair links back: a varsity game with two JV games equally near links
  neither.
- **Game stats** (added 2026-11-27): on a final, each school's JV box score as its coach entered it on MaxPreps, drawn
  by the varsity page's own section (`src/site/features/game/GameStats.tsx` over `getJvGameStatsEntry` in
  `src/store/levels/jv.ts`; `JvGameStats` in `src/site/features/levels/JvGameSections.tsx`) with the same tables, notes
  and legend; a side's strip links the school's JV games. Only where at least one side has a table, and never on a game
  whose MaxPreps score was its varsity game's and is withheld (its entries may be the varsity game's too). A game whose
  score is withheld as part of the game's keeps its box score. JV games have
  no game-note credits. Few JV coaches enter stats: on 2026-11-27, 12 field hockey schools, 8 volleyball, 5 basketball
  and 4 soccer had a JV per-game table on MaxPreps. See "JV box scores" below.
- **Details** says on whose word a game has another host or another day than MaxPreps gives it
  (`src/site/features/levels/LevelGameSections.tsx`; "Corrections" below).
- **No form strip, no bracket, no rating**: the JV feeds carry none of them.

### Games between two levels

MaxPreps files a game between one school's varsity and a team that is not a varsity team (a JV, frosh-soph or club
side), or one school's JV and a team that is not a JV team, against a placeholder team of its own, never against the
other school's team at the other level: "Non Varsity Opponent" (`4fc9dcd1-…`) in a varsity schedule, "Non JV Opponent"
(`d1bd084e-…`) in a JV one, the same ids in every sport (read 2026-11-21: Burlingame's and Woodside's varsity soccer
games of Nov 19 and Dec 21, and nine JV games in soccer, field hockey and basketball; Piedmont Hills' 0-0 JV row of
Nov 17 against "Non JV Opponent" was its Milpitas scrimmage and is left out, see "Corrections" below). `src/domain/games/cross-level.ts` is how the site shows one:

- the placeholder is named in words, "Non-varsity team", "Non-JV team" or "Opponent not named" (below), as `src/store/season/snapshot.ts` and `src/store/levels/jv.ts` load the
  games, so no list, title or card prints MaxPreps' placeholder as a school; on a scoreboard the line under it says
  "Not named on MaxPreps", and the game page says what the game is and what it counts for;
- it counts in the school's overall record (varsity) or JV record, as on MaxPreps, and in nothing else: it is outside
  the registry, so it is never a league game or a JV league game, and the ratings count only games between two
  registry teams;
- two such games are never one season series, and the placeholder has no "Last 5 games" row: it is a different team
  each time;
- a JV row against the placeholder that repeats a JV game with a named opponent is not listed: the same team has both at
  the same minute, and the placeholder row has no score or the same one (`withoutPlaceholderCopies` in
  `src/domain/levels/level-rows.ts`). On 2026-12-24 that is 23 basketball rows and 8 soccer rows. Both stay when the
  scores differ or only the placeholder row has one.

A school's freshman team is filed as its JV on some rows. Where the school's own schedule or MaxPreps' own venue note
shows it, that side of the game becomes the placeholder (`opponentFixes` with no slug in
`src/domain/levels/jv-corrections.ts`): the opponent keeps the game and its score, the school's JV has neither, the line
under the name says "From Saint Francis" and the game page says why. Seven games on 2026-12-24: five against Saint
Francis' field hockey freshmen (its own JV schedule reads 14-0 without them) and two against Woodside's girls soccer
freshmen. Their old addresses redirect (`src/store/redirects/jv-games.ts`).

"Varsity Opponent" (`23bae8a4-…`) is a varsity team the coach did not pick from MaxPreps' list, so both sides are varsity.
It is shown the same way, as "Opponent not named", and the game counts in the school's overall record. Boys basketball
has three (read 2026-12-24): Soledad's of Dec 15 and Apostles Lutheran's of Jan 14, whose location notes name the
opponent and are printed as notes, and Silicon Valley International's of Jan 8. A fourth row, with no date, is an empty
slot and is excluded.

"Tournament Opponent" (`b6e1f3f8-…`) is a different placeholder, an unset tournament slot, and stays a ghost
(`src/catalog/leagues/config/data-quality.ts` on varsity, `UNSET_OPPONENT_IDS` in `src/domain/levels/level-rows.ts` on the
levels below).

### JV games from the league's own schedule

Coaches enter JV schedules on MaxPreps far less completely than varsity ones: on 2026-11-10 the 15 SCVAL
boys basketball JV feeds held 9 to 24 games each, where a JV team plays 12 or 14 league games alone. Where a
league's schedule document sets the JV round itself, each official fixture carries a JV slot
(`OfficialFixture.jv`, `jv` on a bundle fixture, `Game.official.jv` on the varsity game the fixture matched),
and `src/domain/levels/jv-official.ts` (`mergeJvOfficial`, the fourth JV layer, after the school sites) makes every slot
a JV game: MaxPreps' own row where one exists for the two schools within three days of the slot's date (or,
with the same host, on any other day: the game moved), and otherwise a game with the schedule's date, time and
host and no score, contest id `official-jv:<fixture id>`, tagged **SCHED** in every list and classified a league
game without a varsity counterpart. Before its day it is scheduled; after it, "score not reported", as a varsity
fixture no source lists is, unless its varsity game is now set for a day still to come. It is gone the day MaxPreps lists the game. A
MaxPreps JV game on the slot's date with its time still TBA takes the schedule's time. A JV game on the day the
fixture's varsity game is played (`JvSlot.playedOn`) is as near as one on the slot's own date, whatever that day is:
Lynbrook at Saratoga, volleyball, was played at both levels on Aug 31, before El Camino's first JV slot, so it is the
JV game of the pair's Sep 23 fixture.

Three sports have JV slots. On 2026-12-24 boys basketball has 230 (SCVAL and BVAL: 213 matched a listed JV game, 1 was
found moved and 16 are listed from the schedule), volleyball 244 (SCVAL and BVAL: 231 matched, 13 listed) and girls
soccer 340 (BVAL and PCAL: 203 matched, 137 listed, 42 of them Santa Lucia's). SCVAL basketball's two schedule PDFs give the
starting times (JV 5:30 before a 7:00 varsity game; on a quad day the boys JV at 3:00 or 4:30, by the `B` or
`G` beside the day's games) and move the last JV round to Monday Feb 15, and its By-Laws make the JV round a
double round robin (Article V §2). The SCVAL soccer schedules give starting times by site format only, and
no field hockey document schedules a JV round, so neither has slots; a league gets them by adding `jv` to
its bundle's fixtures.

A fifth JV layer, `src/domain/levels/jv-added.ts` (`mergeJvAdded`), lists the JV game of a varsity game no feed lists
(the fixture ledger’s listings, src/domain/corrections/, with a `jv` field) until MaxPreps lists a JV game of the pair within three days of
it: today the JV games of Jefferson and South San Francisco on Jan 15 and Feb 5, both at 3:15, from the PAL's schedule (see
docs/LEAGUE-RULES.md, "A game reported before its day").

### JV standings

`src/domain/levels/jv-standings.ts` builds one JV table per division, in three steps, and `/jv` prints them, one
section per league (`app/jv/page.tsx`, `src/site/features/levels/JvStandings.tsx`, built by
`src/site/features/levels/jv-standings-view.ts`). They are a page of their own, linked from each
`/standings/<league>` page and from team pages, because the SCVAL standings page is at its weight
budget and the JV tables are a different kind of claim, stated once at the top of `/jv`:

- **Which JV games are league games.** MaxPreps' JV league flag (`contestType`) is not usable (it
  disagrees with the varsity game of the same day and pairing on 116 of 200 such games), so a JV game
  takes the classification of its varsity counterpart, the varsity game between the same two schools
  within ±3 days (the nearest; two equally near decide nothing; with none, a varsity game the fixture ledger moved is
  read on the day MaxPreps lists it, since a school that entered the wrong day entered it for both levels): it counts for that division's JV table
  when the varsity game counts for its varsity table, and is non-league when the varsity game is. One varsity game
  decides only its nearest JV game (two on the same day, a doubleheader, both keep it): a tournament meeting two days
  after the league date does not count because the league game is near it. With
  no varsity game, a fixture on the league's official schedule that no varsity contest matched counts
  the same way. A game between two schools of different divisions, or against a school outside the
  registry, is non-league; one between two schools of one division with no counterpart at all is not
  counted, and its own page says so. JV rows carry the matching league or NL chip; an uncounted
  game carries none. On 2026-10-05: 197 league games (195 by varsity game, 2 by official fixture), 70
  non-league, 5 uncounted. On 2026-12-24: 347 league games (340 by varsity game, 7 named in
  `JV_CORRECTIONS.leagueGames`), 196 non-league, 13 uncounted.
- **How a table is ordered.** As the league's varsity table is (`LeagueRules.orderBy`,
  `src/domain/standings/order.ts`): on the league record where the league's record orders its tables (SCVAL
  basketball: the column is PCT), and otherwise on 3 points a win and 1 a tie (the league's own points in the five
  NorCal leagues; the Southern California leagues publish none, so it is this site's 3-1-0), which is how
  SCVAL ordered its published 2025-26 JV tables. No league publishes a JV tiebreak, so teams level on
  points share a place. A school is in the table when it has at least one JV league game; a school
  with none is named under it.
- **When a table is shown.** Only once 60% of the division's JV league games already played (final,
  or dated before the file's day and not postponed) have a score (`JV_STANDINGS_MIN_REPORTED_SHARE`),
  so a table never ranks teams on whichever coaches enter scores; otherwise the page says how many do.
  On 2026-10-05: El Camino 12 of 18, MCAL 36 of 45 and the EAL 13 of 16 are shown; De Anza (8 of 16),
  Mt. Hamilton (0 of 4) and PCAL (7 of 15, all si.com's) are not; no Santa Teresa school has a JV league
  game.

`data/field-hockey/jv.json` is built by `pnpm fetch-jv` (`scripts/refresh/fetch-jv.ts`) from two sources, and keeps what
each said:

- **MaxPreps** (`games`): the same `schedule-calculated` call as the varsity feed, with the JV
  season id (`JV_SPORT_SEASON_ID` in `src/catalog/sports/current-season.ts`, read from `maxpreps.com/ca/field-hockey/jv/`)
  and the school's own registry id; each row becomes a `Game` through `src/ingest/sources/maxpreps/games.ts`, exactly
  as a varsity row does, except that a level JV final is never read as a shootout win (the San
  Diego shootout procedure is varsity only). On 2026-10-05: 260 games for 45 of the 49 schools, 91
  with a score (Del Mar, Live Oak, Sobrato and Silver Creek have none). On 2026-10-06, with the
  Southern California schools: 531 games for 91 of the 99, 208 of them final; with the three
  independents (Glendora 8 games, Harvard-Westlake 13, Thousand Oaks none), 533 games for 93 of the
  102, 209 of them final.
- **si.com** (`sblive`): each school's JV team page (all 102 schools; Marin Academy's, 575146, since 2026-11-03),
  scored finals only. A JV side is one of ours only by its si.com JV team id (`src/domain/levels/jv-teams.ts`,
  read from each varsity page's level switcher), never by name.
- **JV box scores** (`teams[].stats`, `teams[].boxScores`, added 2026-11-27): MaxPreps' per-game JV stats table
  for each school (`team-season-game-stats/rollup/v1` with the JV season id and the school's id) and, for each
  MaxPreps JV final of the school's whose row there has a count above zero, its box score
  (`team-contest-player-stats/v1`, which answers with the JV season id), read exactly as the varsity box scores in
  `player-stats.json` are (`src/ingest/team-files/box-scores.ts`, shared with `fetch-player-stats`): read again only when
  the row's digest or the reader changes, lines named from `jv-rosters.json` then `rosters.json` on the career id, and on
  the name and number too where MaxPreps gives one career id to several players
  (`src/ingest/sources/maxpreps/player-stats-roster.ts`). A line under MaxPreps' form text ("P. Name") whose career id is
  several players' is nobody's and is not kept: Riordan's basketball JV had six box scores of one such line each, removed on
  2026-12-24. The pages show each line under the name the school's JV roster shows, else its varsity roster
  (`src/domain/levels/jv-box-names.ts`), as the varsity pages do: a short form ("A. Smith") gets its full name, and MaxPreps'
  spelling gives way to the official one (on 2026-12-24, 117 short forms and 97 other lines). One more
  call per school a run, plus one per new or edited game (about 120 field hockey box scores on a first read). A
  failure never fails the school or the run: a table that cannot be read, or that lists no game any more, keeps the
  previous box scores of the games the school still has (`stats` `carried-forward`; one MaxPreps moved to another level
  loses its own), and a final whose box score could not be read and has none kept is in `unreadBoxScores`,
  so the page says its stats could not be read rather than that none were entered. The freshman level reads none.

What the pages show is `mergeJv` (`src/domain/levels/jv-merge.ts`) over the two, decided again on every build
from the file's own `fetchedAt`. **MaxPreps comes first**; si.com only supplements it, for a game
between two registry schools matched by pair and date (±1 day): it fills a past game MaxPreps has no
score for, and adds a game MaxPreps does not list when MaxPreps has no JV game of that pair within
±14 days (both marked †, as a varsity backfill is); where the two disagree on a final, MaxPreps'
score stays and si.com's is noted under the row. A game si.com lists twice with different scores,
or two si.com games equally near one MaxPreps game, is never used; nor is a si.com row the corrections name
(`excludedSbliveGameIds`: six on 2026-12-24, a freshman game, a scrimmage or another school's game entered as this one's), nor a
basketball score where neither side has more than two points: si.com carries 2-0 for games MaxPreps scores 31-25 and
43-33, so it says only who won. On 2026-10-05 si.com filled 7
scores, added 12 games (mostly PCAL, where MaxPreps had one JV score) and disagreed on 3.
Three basketball schools (KIPP Esperanza, Apostles Lutheran and Granada Islamic) have a si.com JV team page and no games
page, so the team page's "si.com JV page" link goes to the first (`jvSblivePageUrl` in `src/domain/levels/jv-teams.ts`).
Around that merge, three hand-checked layers (audit of 2026-11-03, `docs/DATA-SOURCES.md` §1.7):

- **Corrections** (`src/domain/levels/jv-corrections.ts`, before the merge, by contest id): field hockey names 24 MaxPreps JV
  rows to leave out (23 on 2026-12-24, since MaxPreps has deleted one). 11 are a second copy of a game, 10 of them entered
  against the wrong school of the same name (the boys'
  Stuart Hall for Convent & Stuart Hall, another Stevenson, St. Francis or Santa Clara), which would show as
  phantom unscored non-league games; 7 are league games si.com shows as cancelled (Salinas' with Stevenson Sep 11
  and Oct 12, Greenfield Sep 18 and Oct 16, Carmel Oct 21 and Hollister Oct 27, and Carmel at Monterey Oct 19), left out, as MaxPreps'
  deleted rows are, instead of reading as played games with no score; 3 are left over from a reschedule; 2 are
  Saratoga's, which has no JV team; and 1 is a freshman game. Two games are moved: St. Ignatius at Los Altos,
  which MaxPreps still dates Sep 9, to Oct 8, when St. Ignatius' schedule says it was played, and Homestead's game with
  Cupertino of Sep 9 to Sep 11 (Homestead's weekly update). Basketball moves one, North Salinas at Soledad, from Feb 3 to
  Feb 2, by the PCAL's schedule and the game's NFHS listing, and withholds one score (`scoresWithheld`): MaxPreps' 42-21
  for Summit Shasta at South San Francisco of Dec 19 is of the first two quarters.
  Leland at Gunn of Dec 23 starts at 5:30, by Gunn's own schedule, where MaxPreps has 11:30 PM (`timeFixes`).
  Basketball leaves out 19 rows (and 15 freshman ones), girls soccer 10 and volleyball 7: second copies, a game entered
  against a school of a like name, rows left over from a schedule since redrawn, and scrimmages, by MaxPreps' note, a
  school's ticket or own schedule, or a day before the season's first. Harbor's girls soccer game with "Fremont" of Dec 19,
  entered against another school of the name, is Fremont's; Cupertino's basketball game with "Los Altos" of Jan 2, entered
  against Los Altos of Hacienda Heights, is Los Altos'.
  A second copy, or a row left over from a reschedule, names the row it repeats (`copies`) and is left out only while
  MaxPreps lists that one. Left alone it is the game, and `fetch-jv` logs a `WARN` that the entry needs a look.
  Girls soccer's (from Piedmont Hills' own 2026-27 schedule, given by the owner on
  2026-11-21): Piedmont Hills' Nov 17 JV row, a 0-0 "final" against MaxPreps' "Non JV Opponent", is its scrimmage with
  Milpitas ("Milpitas (Scrimmage) 5pm/7pm") and is left out; and its Jan 30 JV game with Leland, which MaxPreps had at
  5:30, starts at 5:00 (`timeFixes`, "Leland 5pm/7pm"), marked confirmed. MaxPreps took that fix itself on 2026-11-30;
  a time fix MaxPreps has taken keeps the game confirmed and is not reported unused, so it never fails a test. Its Nov 19 scrimmage with Independence ("JV &
  Var combined @ 6pm") needs nothing: Piedmont Hills deleted both MaxPreps rows. Every other game on that schedule
  (dates, hosts, the neutral Menlo game at Monta Vista, the JV-only and varsity-only days, the 5/7, 4/6 and 4/6:15
  start times) already matched.
- **The host** (`src/domain/levels/level-host-fixes.ts`, by contest id, applied first of the corrections by
  `src/domain/levels/level-hosts.ts`): 169 JV games are at the other of the two schools than MaxPreps lists (read
  2026-12-24): 129 in volleyball, 36 in field hockey, 3 in girls soccer and 1 in basketball, besides 1 freshman basketball
  game. A stream is on the channel of the school that hosts and a school sells the tickets of its own gate, so either
  names the host. Each entry gives its evidence, which the game page prints: the NFHS stream, beside the varsity game of
  the day or the league's schedule where they say the same, or, with no stream, a schedule or a ticket page with the varsity
  game. Left as MaxPreps has them: a game whose ticket and stream name different schools, a tournament game (its ticket is
  the tournament's), and a game that only its varsity game places. No rule could do this: in SCCAL basketball a pair's
  JV and varsity teams play the same evening at opposite schools. The entry holds while MaxPreps lists the wrong host; the redirect stays.
- **Rows that are not a game as they stand** (`src/domain/levels/level-rows.ts`, by rule, after the corrections; the first
  two also on the freshman level). A row whose opponent is MaxPreps' "Tournament Opponent" or "Freshman Opponent", or
  that has no date (MaxPreps stores 1900 or 1901), is not listed until MaxPreps sets it: three basketball rows on
  2026-12-24. A start before 7:00 in the morning or after 9:30 at night is an AM/PM slip, so the game keeps its day and
  its time reads "Time TBA": one basketball game and two soccer games. No source gives the right hour, so none is
  guessed. The third rule, a second copy against "Non JV Opponent", is under
  [Games between two levels](#games-between-two-levels).
- **JV scores that are the varsity score** (`src/domain/levels/jv-copied-scores.ts`, after the corrections and before the
  merge): a MaxPreps JV final scored exactly like the same day's varsity final of the same two schools may be the
  varsity result entered on the JV row. It loses its score before the merge, so si.com's JV page or a school's own site
  fills it where it has the game. Where neither does, MaxPreps' score is shown again if at least 3% of its other JV
  finals ended with it, and otherwise the game reads "score not reported" and counts in no JV table; a note beside it
  says which. Two kinds of match are never touched: a forfeit, and a score one side's own JV box score adds up to.
  - **Why 3%** (measured 2026-12-24): of the 451 field hockey and soccer JV finals beside a varsity final, 39 had its
    score, and chance alone gives about 25. The rest is 3-4% of the rows, so a match is likelier chance than a copy
    once JV games end with that score at least that often. si.com, where it has the game, agrees: 17 of 19 such common
    scores are the JV game's, and 3 of 7 rarer ones. In basketball a match is all but impossible by chance, and MaxPreps
    itself has since corrected one (Andrew Hill at More, Dec 7: the varsity 75-53, then 58-33).
  - **Known copies**: Los Gatos at Santa Clara, Sep 15 (12-0 in Santa Clara's own JV results and on si.com; MaxPreps had
    the varsity 7-2), and Canyon Hills over Great Oak, Sep 2 (5-0 on si.com and 5 goals in Canyon Hills' JV box score;
    MaxPreps has the varsity 9-0).
  - **Before**, every match with no second source was withheld, double forfeits included. Of the 20 such games on
    2026-12-24, 15 are shown now: 8 common scores (7 field hockey, 1 soccer), 4 field hockey scores with a JV box score
    behind them, and 3 volleyball double forfeits. Five are not: Lassen 1-7 Pleasant Valley (field hockey), South San
    Francisco 0-8 Mills (soccer), Andrew Hill 49-55 Overfelt and Sacred Heart Prep 39-55 Los Gatos (basketball), and
    Scotts Valley 0-3 Pacific Grove (volleyball, where JV matches are best of three).
- **Level finals in a sport with no ties** (`src/domain/levels/tied-scores.ts`, after the corrections and before the copied
  scores; also on the freshman level, `src/store/levels/freshman.ts`). In basketball and volleyball (`Sport.scoring.allowsTies`
  false) a MaxPreps JV or freshman final level on the scoreboard, whatever its W/L/T flags, is no result: it loses its
  score exactly as a copied score does, so another source fills it where it has the game, and otherwise it reads
  "score not reported" and counts in no JV table, with a note saying MaxPreps listed it as, say, a 0-0 final. A
  forfeit, a tiebreak win (`SO`) and a score that is not MaxPreps' own are left alone. Added 2026-11-27 in place of
  excluding such rows one by one in `src/domain/levels/jv-corrections.ts`: MaxPreps left two JV basketball games, Hollister at
  Gonzales (Nov 21) and Hollister at St. Francis (Watsonville) (Nov 23), as 0-0 "finals" both rows mark T, and each
  had been left out by hand after the basketball build's copy check caught its "Tie".
- **York in Santa Catalina's JV slot** (field hockey only; `JV_OUTSIDE_TEAMS` in `src/domain/levels/jv-teams.ts`). PCAL's
  field hockey schedule, Note 1:
  "Santa Catalina is Varsity only. York is JV only. They are paired together in this schedule as CAT/YOR."
  So York holds the PCAL JV table row in Santa Catalina's place (name only, no page), a JV row MaxPreps or
  si.com files under Santa Catalina is York's, a York game is classified by Santa Catalina's varsity game
  of the day, and Santa Catalina's team page says it fields no JV team. York is matched by its si.com JV
  id and MaxPreps id (5 si.com finals added). Its two Stevenson games, played on the schedule's dates
  after the varsity games moved, are named league games in `JV_CORRECTIONS.leagueGames`. York's 4-0-1 is
  its si.com league record; with the cancellations left out the PCAL JV table is shown (18 of 27).
  York's row carries York's own athletics logo (york.org), drawn into `public/mascots/york-<px>.webp` by
  `pnpm fetch-mascots --only york`.
- **School athletics sites** (`src/domain/levels/jv-school-sites.ts`, after the si.com merge, same rules; the rows are in
  `src/domain/levels/school-sites/`, one file per sport). Field hockey: Saint
  Francis' and St. Ignatius' JV schedule pages list results, transcribed on 2026-11-03 once JV league
  play had ended. They fill 11 scores and add 3 games (marked †, "Score via the school's athletics
  site"), and disagree with MaxPreps once (St. Ignatius at Homestead, Sep 21: 6-0 against MaxPreps'
  5-0; MaxPreps' score is shown and the other noted). With them the De Anza JV table is shown (29 of 30).
  Homestead's athletic director's weekly update (read 2026-11-15) is a third: it adds Homestead's JV games at
  Leigh (Sep 15) and at Los Altos (Oct 7), played with no score reported (rows with `score: null`, never used
  to fill or contradict a score), and disagrees with MaxPreps once (Los Gatos at Homestead, Sep 2: 3-1 against
  MaxPreps' 3-2).
  Fremont's athletics site (its schedule sheet, read 2026-11-15) is a fourth: it fills 5 of Fremont's JV
  scores (at Cupertino Aug 28 and Sep 16, Prospect Sep 23, Cupertino Oct 16, at Palo Alto Oct 19) and adds
  its 2-0 JV win over Carmel on Oct 2, which no other source lists. Its varsity scores match MaxPreps' on all
  22 games. Two JV rows are left out because they disagree with the opponent's page, which stays shown:
  Saint Francis on Sep 9 (4-0 there, 5-0 on Saint Francis') and St. Ignatius on Sep 28 (6-0 there, 7-0 on
  St. Ignatius').
  Santa Clara's athletics site (its Home Campus JV schedule & results page, read 2026-11-16) is a fifth: it scores
  all 13 of Santa Clara's JV games. MaxPreps agrees on 11; on the other two, at Monta Vista on Sep 10 (4-0 there,
  3-0 on MaxPreps) and Los Gatos at Santa Clara on Sep 15 (12-0 to Los Gatos there, 7-2 on MaxPreps), si.com agrees
  with Santa Clara, so a score fix in `src/domain/levels/jv-corrections.ts` (`scoreFixes`, by contest id, applied only while
  MaxPreps still has the score it names) shows the school's score, marked †.
  The other sports (read 2026-12-25): the schools of every past JV and freshman game with no score were looked up, and
  only the games MaxPreps has no score for were transcribed. Volleyball has 10 schools' pages, which give 49 finals (44
  fill a MaxPreps row and 5, Yerba Buena's, are on no feed but the league's schedule); basketball six pages and 6 JV
  finals, and eight and 12 for the freshmen; girls soccer one of each. Each page was held against the games MaxPreps does
  score before it was used, and a page's entry says how far they agree. A page with a second team at the level (Saint
  Francis' Brown and White freshmen) is an entry of its own, and where two schools meet twice in a day the start tells the
  games apart. A game against a school outside the registry (Redwood, Las Lomas, De La Salle, California of San Ramon) is
  scored by that school's MaxPreps team id, and is never added.

`src/store/levels/jv.ts` is the read API; `src/site/features/levels/jv-view.ts` builds both lists
(`src/site/features/levels/TeamJvGames.tsx`, `src/site/features/levels/LevelDayGames.tsx`).

`update-data-sport.yml` runs it after `fetch-player-stats`, on the same terms: it may fail without
stopping the run, writes nothing outside the season window unless `--force`, leaves the file alone
when only its stamps would change, takes `--leagues`, and scopes failures to the team and the
source (a failed MaxPreps feed or si.com page keeps that school's previous rows, `carried-forward`).
The previous file is salvaged row by row, as for rosters and stats: each team row, game and si.com row
is held to its own schema and one that fails costs only itself, so a registry that grew (which fails
the whole-file schema) no longer sends every team outside a `--leagues` run to `pending`. Cost per run: 102 small MaxPreps calls through the MaxPreps client's gate and up to 102 si.com pages,
one at a time, 1 s apart (about a minute for the 48 NorCal pages; the 102 now take at least 101 seconds of that spacing alone). A day page exists only for a date with a varsity game, so
a JV-only date (Aug 18 in 2026) is on the team pages alone.

```bash
pnpm fetch-jv                                   # live: 102 MaxPreps JV feeds + 102 si.com JV pages → data/field-hockey/jv.json
pnpm fetch-jv --leagues bval,pcal               # only these leagues; the others keep their rows
pnpm fetch-jv --no-sblive                       # MaxPreps only; si.com rows are carried
pnpm fetch-jv --fixtures tests/fixtures/jv --leagues pcal   # offline, from the PCAL captures
pnpm fetch-jv --capture <dir>                   # live, and save every response as <dir>/jv-sched-<slug>.json / jv-sblive-<slug>.html
pnpm fetch-jv --dry-run                         # parse and report, write nothing
pnpm fetch-jv --all-box-scores                  # live, reading every JV box score again
pnpm fetch-jv --fixtures tests/fixtures/jv-stats --leagues scval --no-sblive   # offline, Monta Vista's JV box scores
```

## Freshman games

Added 2026-11-25 for girls soccer and boys basketball (owner decision): the freshman level is the third level, after
varsity and the JV. Coaches enter freshman schedules on MaxPreps under a season of their own, so
`pnpm fetch-jv --level freshman` reads each registry school's MaxPreps schedule feed with that season's id
(`freshmanSportSeasonId` in `src/catalog/sports/soccer.ts` and `src/catalog/sports/basketball.ts`, read from Saint Francis' season list
on MaxPreps) into `data/<sport>/freshman.json`, a file of the JV file's shape (`src/domain/levels/level-file-schema.ts`). The same run
rules hold: one call per school through the MaxPreps client's gate, a failed school keeps its previous games
(`carried-forward`), a `--leagues` run keeps the other leagues' rows, and the file is rewritten only when its content
changed. MaxPreps is the file's only source: si.com is `unavailable` for every school, and the league schedules have no
freshman games. Since 2026-12-25 a school's own page fills a score MaxPreps lacks, by the JV's rules (School athletics
sites, above): 12 basketball games, marked †. Its rows take the same hand corrections as the JV's
(`FRESHMAN_CORRECTIONS` in `src/domain/levels/jv-corrections.ts`): on 2026-12-24 three basketball games have the other
school as host, and Burlingame at San Mateo of Jan 22 is left out, a second copy of the pair's Jan 23 game at Capuchino.
`update-data-soccer.yml` and `update-data-basketball.yml`
run it after the JV fetch, allowed to fail.

`src/store/levels/freshman.ts` is the read API. It keeps the level **apart from varsity and the JV**: nothing reads it
for a standings table, a record, a leader board, a rating or a postseason picture of either level, and the site
keeps **no freshman tables** (owner decision, 2026-11-25). On 2026-11-25 MaxPreps had 42 girls soccer freshman
games for 20 of the 123 schools (the PAL, the WCAL, the WBAL and three SCVAL schools) and 453 boys basketball
freshman games for 75 of the 133, in every league.

**Freshman rosters (since 2026-12-15).** A school's own freshman list is transcribed into
`data/<sport>/freshman-rosters-school-sites.json`, in the JV school lists' shape (`src/domain/levels/school-site-rosters-schema.ts`,
`FreshmanSiteRostersFileSchema`) with one field more, `squad`, the team's own name where a school fields two
("Freshman A", "Freshman B"; null where it fields one). `pnpm build-players` reads each list as it reads a JV list
(`src/ingest/player-registry/school-lists.ts` `freshmanSchoolList`) and files every listed player under the freshman level in
`data/players.json`, the observation's source `school-freshman-roster`. The first lists are Mitty's, from
the owner's screenshots of the school's athletics app (mitty.com publishes no roster page): girls soccer's freshman
team and boys basketball's Freshman A and Freshman B. The same screenshots gave Mitty's girls soccer and boys
basketball JV lists, in each sport's `jv-rosters-school-sites.json` (soccer's first; basketball's second, after
Cupertino's scorebook list). A team manager the app lists is left out. Cupertino's girls soccer JV list (2026-12-19)
is the school page's name-and-year list, given by the owner because the page answers automated reads with a Cloudflare
check: 10 players, all on MaxPreps' JV roster, whose rows take its grades. Its grade 11 for Brianna Sulocha
corrected the school field hockey page's grade 9, at the owner's call; its grade 9 for Miraya Vardhan was corrected
to 10, also at the owner's call, since SCVAL's 2025-26 JV all-league list names her a freshman. A player on a list in two sports is two
registry records until a person joins them: a name is never joined across sports (`same-name-other-sport` in the
registry's review list).

On 2026-12-15 the schools' own athletics sites were read in a browser for the rest. Boys basketball: 20 schools'
lists, four of them two teams each (Bellarmine, Sacred Heart Cathedral, Saint Francis, St. Ignatius), from Sidearm
roster pages, Home Campus and 5 Star sites (5 Star's level menu loads a roster fragment, `readUrl`), Hillsdale's
rosters tab, the CIF-CCS roster Mountain View embeds, Branham's Google Doc and the Santa Cruz boosters' page. Girls
soccer: Sacred Heart Cathedral's and Saint Francis'. The file's notes name the schools looked at that list nobody.
On 2026-12-22 Saint Francis' site had all three girls soccer rosters: its JV list (18 players) was added to
`data/soccer/jv-rosters-school-sites.json`, and its freshman list, re-read, was the same 18.

**2026-12-23 (owner's ask): the levels a school's site has and ours lacked.** The school posted Sacred Heart Cathedral's girls
soccer JV list, and the owner asked for the other schools where one level's roster came from the school's site and the
rest were missing. Every such school's site that answers a plain request or a headless browser was read, for all three levels, and each
list kept was read twice. A
list was added where our page showed nobody for the level, or where the school names more players than MaxPreps:

- *Girls soccer.* JV: Sacred Heart Cathedral 24, Burlingame 17, Hillsdale 19, Monta Vista 30 (MaxPreps 28), Presentation
  19, Riordan 20, Santa Cruz 24, Scotts Valley 17, Valley Christian 19. Freshmen: Burlingame 23. Varsity: Riordan 18.
- *Boys basketball.* JV: Bellarmine 15, Everett Alvarez 8, Gunn 16, Monta Vista 12, Overfelt 5, Palma 15, Riordan 16
  (MaxPreps 13), Saint Francis 14, St. Francis of Watsonville 8, St. Ignatius 15, Santa Clara 14 (MaxPreps 13), Saratoga
  11, Scotts Valley 11, Serra 15. Freshmen: Riordan's Frosh A 9 and Frosh B 13, Serra's Freshman Blue 12 and Freshmen
  Gold 13, St. Francis of Watsonville 4.
- *Girls volleyball.* JV: Aptos 13, Everett Alvarez 10, Half Moon Bay 13, Riordan 17, St. Ignatius 14, Salinas 12, San
  Mateo 15, Santa Cruz 14, Scotts Valley 10 (MaxPreps 9), Valley Christian 11. Varsity: Scotts Valley 13. Many of these
  sites have a freshman list too, but the volleyball and field hockey builds have no freshman level.
- *Field hockey.* JV: Huntington Beach 19, La Jolla Country Day 12, Lynbrook 16.

The counts are the schools'; a player also on the varsity is shown there. What was left out, and why, is in each
`*-rosters-school-sites.json` file's notes. The new players have not been searched for recruiting pages, club ties or
commitments. The same day the owner asked for the schools where MaxPreps lists very few players: every varsity of the
four builds with under 10 (basketball, volleyball) or 13 (soccer, field hockey) was looked up on its school's site.
Three have a fuller list there and are read from it (`listOfRecord`, [The rosters the pages read](people/rosters.md#rosters)). The rest
publish none that could be read (DATA-SOURCES, "Schools with a level missing, 2026-12-23"), Overfelt's boys basketball
page names four to MaxPreps' eight, and Watsonville's girls volleyball page is empty.

**MaxPreps' freshman roster pages (since 2026-12-15).** `pnpm fetch-rosters --level freshman` reads every registry
school's MaxPreps freshman roster page (`<freshman team URL>roster/`, read with the freshman season id, src/catalog/sports/current-season.ts
`FRESHMAN_SPORT_SEASON_ID`) into `data/<sport>/freshman-rosters.json`, with the varsity parser and the varsity file's
contract, as the JV level is read. A build with no freshman season (the fall sports, the VAL) writes nothing. Most
schools have no freshman team page on MaxPreps at all, and its 404 is read as an empty roster, as a page served for
another season is: on 2026-12-15, 23 of the 158 boys basketball schools listed freshman players (273) and 1 of the 136
girls soccer schools (Menlo-Atherton, 15). The refreshes of the two sports read it weekly after the JV pages
(`update-data-sport.yml` "Fetch rosters", where the sport has the freshman level), and it rides with the other
roster files: rebuilt into the registry, held back and committed with them. The registry files each row under the
freshman level, the observation's source `maxpreps-freshman-roster`.

**The freshman roster on a team page (since 2026-12-15).** `pnpm build-players` publishes a freshman squad for every
team of a build that has the level (`data/<sport>/team-rosters.json` `freshman`, `src/ingest/player-registry/team-rosters/`):
MaxPreps' freshman page or the school's own list, by the JV rule (the list that names more freshman players, the
school's on a tie), each less the players on the team's varsity and JV squads, who are counted rather than repeated
(Oakwood's MaxPreps freshman page lists its whole JV squad). A MaxPreps JV or freshman row that is only MaxPreps'
stand-in ("Player #11", or the form text "Player Name" a coach left, Riordan's) and that no source names is left off
the list: below varsity no stat line joins to it. A school's two freshman lists (Mitty's "Freshman A" and
"Freshman B") are one list whose lines name their team (`squadName`). `src/store/levels/freshman-rosters.ts` is the read
API, and the team page shows the list after the JV roster, in the JV roster's section (`src/site/features/levels/TeamLevelRoster.tsx`,
`view.level` 'freshman'), under a heading for each of a school's freshman teams where it fields two. Only a school some
source lists freshman players for has the section. Its rows link a player's own recruiting pages where
`data/player-accounts.json` has them; most freshman players have not been searched for one by one (the 2026-12-22
round matched whole Hudl and NCSA school lists against them; only Saint Francis' girls soccer freshmen were looked up by
name, the same day), and the footnote says so.

The pages (`src/site/features/levels/`, built on the JV lists' rows and kept as plain as the level's data). What the two
levels' lists work out the same way (a list's days, the hub's two windows and its row cap, a team's next game, a
list's counts) is one module that knows neither level, `src/site/features/levels/level-list-view.ts`; each level passes it
its own games and its own row builder:

- **`/freshman`, the hub** (`app/freshman/page.tsx`): what the level is and where it comes from (`#about`), then one
  section per league with a listed freshman game: its latest results and next games (the JV hub's windows: the last
  and the coming seven days, at most twelve rows each), a link to its whole freshman season, and its schools with
  freshman games, each with its freshman record. Linked from `/jv` and from team pages, **not from the top
  navigation** (owner decision).
- **`/freshman/<league>`**: every freshman game of the league by date, as `/jv/<league>` is for the JV; a date with
  a varsity game links its day page. Every league has the page; that of a league with no listed freshman game is empty,
  so the hub does not link it, the sitemap leaves it out and it is `noindex`.
- **`/freshman/game/<slug>`**: one game's page, the JV game page cut to what the level has (no varsity twin, no
  table): the scoreboard with each freshman team's record over its listed finals, the date, the notes, the season
  series and the Details rail. It takes the root OG card.
- **A team page's "Freshman games"** (`#freshman`, after the JV games), only for a school with a listed freshman game,
  and **a day page's freshman block** (`#freshman`, after the JV blocks), with a slice per league for the league tabs.
- No row carries a league or non-league chip, since there are no freshman tables. A build without the level renders
  none of these (the hub is a 404, the two families have no params).

- **"Non Freshman Opponent"** (`505c1a99-…`) is MaxPreps' placeholder in a freshman schedule for a varsity, JV or
  club side it does not name, as "Non JV Opponent" is in a JV one (see [Games between two levels](#games-between-two-levels)); it is named
  "Non-freshman team".
- **"Freshman Opponent"** (`b51244ab-…`, city "Intl") stands for an opponent not set yet, as "Tournament Opponent"
  does: a game against either is not listed on the JV or the freshman level (`UNSET_OPPONENT_IDS` in
  `src/domain/levels/level-rows.ts`; Westmoor's three basketball rows of Dec 28-30 on 2026-11-25).
- **Field hockey and girls volleyball** have no freshman level yet: their 2026 seasons were over when it was added,
  and they get it from the 2027 season. Their freshman season ids are noted beside `freshmanSportSeasonId: null`, and
  `--level freshman` reads nothing in those builds (nor in the VAL's).

```bash
SCVAL_SPORT=soccer pnpm fetch-jv --level freshman                 # live: 138 MaxPreps freshman feeds → data/soccer/freshman.json
SCVAL_SPORT=basketball pnpm fetch-jv --level freshman             # data/basketball/freshman.json
SCVAL_SPORT=soccer pnpm fetch-jv --level freshman --fixtures tests/fixtures/freshman --leagues wcal   # offline
```
