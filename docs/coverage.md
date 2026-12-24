# Coverage: which teams each site has, and how each league joined

## The five sites

Scores, standings, schedules and playoff pictures for the 49 girls varsity field hockey teams of
Northern California's five leagues: SCVAL, BVAL and PCAL in the CIF Central Coast Section, MCAL in
the North Coast Section and the Northern Section's EAL. The site also covers Southern California's
53 teams (the Southern Section's Sunset field hockey league, the San Diego Section's City, North
County and Metro conferences, and the Southern Section's five independents, Bonita, Chaminade,
Glendora, Harvard-Westlake and Thousand Oaks, schools in no field hockey league) behind a NorCal/SoCal toggle whose
default is NorCal, because the owner keeps the NorCal focus (2026-10-06); the browser remembers the
choice, and without JavaScript both regions show, NorCal first. Every California team we found with
a 2026 varsity game on MaxPreps (2026-10-06) is covered; other teams appear only as opponents (this is the site's scope
note, `SITE_SCOPE_NOTE` in `src/site/metadata/site.ts`). A static Next.js site rebuilt from one JSON
snapshot, refreshed twice a day in season by a scheduled GitHub Actions job. The same source also
builds and serves on vinext (Vite), on Node and as a Cloudflare Worker; see [Deploy notes](deployment.md#building-and-deploying).

**Girls soccer (every CCS league: SCVAL, BVAL, WCAL, WBAL, PAL, SCCAL, PCAL and PSAL; two CCS independents; and the San Francisco Section's AAA, 2026-27).** The same code builds
a second site, NorCal High School Girls Soccer, when `SCVAL_SPORT=soccer` is set: the SCVAL's 15 girls soccer teams (De
Anza 7, El Camino 8), the BVAL's 26 (Mt. Hamilton 8, Santa Teresa 8, West Valley 10), the WCAL's 6, the WBAL's 13
(Foothill 7, Skyline 6), the PAL's 16 (Bay 7, Ocean 9), the SCCAL's 6, the PCAL's 27 (Gabilan 7, Mission 7, Cypress 6,
Santa Lucia 7), the PSAL's 14 (Bay 7, Central 7), the AAA's 13 (Division I 6, Division II 7) and two CCS independents,
Oakwood and Luis Valdez Leadership Academy, 138 teams, winter 2026-27, from the data under `data/soccer/`. The
WCAL and the WBAL were added on 2026-11-14 (see [WCAL and WBAL in the soccer build](#wcal-and-wbal-in-the-soccer-build)), the PAL and the SCCAL on
2026-11-21 (see [PAL and SCCAL in the winter builds](#pal-and-sccal-in-the-winter-builds)), the PCAL and the PSAL on 2026-11-25 (see [PCAL and PSAL in the winter builds](#pcal-and-psal-in-the-winter-builds)), the AAA on 2026-12-07 (see [AAA and CCS independents in the winter builds](#aaa-and-ccs-independents-in-the-winter-builds)), the two independents on
2026-12-15 (see [CCS independents in the soccer build](#ccs-independents-in-the-soccer-build)). It has the recruiting
pages too (/clubs, /commits, /recruiting), from research
of 2026-11-21. See [Girls soccer](sports/soccer.md#girls-soccer) and [Girls soccer and boys basketball: recruiting](research/soccer-and-basketball.md#girls-soccer-and-boys-basketball-recruiting).

**Boys basketball (every CCS league: SCVAL, BVAL, WCAL, WBAL, PAL, SCCAL, PCAL and PSAL; the CCS independents; and the San Francisco Section's AAA, 2026-27).** The same code
builds a third site, NorCal High School Boys Basketball, when `SCVAL_SPORT=basketball` is set: the SCVAL's 15 boys
basketball teams (De Anza 7, El Camino 8), the BVAL's 26 (Mt. Hamilton 7, Santa Teresa 6, Almaden Valley 6, West
Valley 7), the WCAL's 8, the WBAL's 8, the PAL's 16 (Bay 8, Ocean 8), the SCCAL's 6, the PCAL's 31 (Gabilan 7, Mission
8, Cypress 8, Santa Lucia 8), the PSAL's 23 (Bay 6, Coast 6, North 5, South 6), the AAA's 17 (Division 1 10, Division
2 7) and the eight CCS independents, 158 teams, winter 2026-27, from the
data under `data/basketball/`, with tables ordered on the league record and a JV schedule read from SCVAL's and BVAL's
own documents. BVAL was added to both winter builds on 2026-11-13 so the ratings count SCVAL's many non-league games
against BVAL schools (see [BVAL in the winter builds](#bval-in-the-winter-builds)); the WCAL, the WBAL, the PAL and the SCCAL on 2026-11-21 (see
[PAL and SCCAL in the winter builds](#pal-and-sccal-in-the-winter-builds)); the PCAL and the PSAL on 2026-11-25 (see [PCAL and PSAL in the winter builds](#pcal-and-psal-in-the-winter-builds));
the AAA and the CCS independents on 2026-12-07 (see [AAA and CCS independents in the winter builds](#aaa-and-ccs-independents-in-the-winter-builds)). It has the
recruiting pages too (/clubs, /commits, /recruiting), from research of 2026-11-21. See
[Boys basketball](sports/basketball.md#boys-basketball) and [Girls soccer and boys basketball: recruiting](research/soccer-and-basketball.md#girls-soccer-and-boys-basketball-recruiting).

**Girls volleyball (every CCS league, the CCS independents and the AAA, 2026).** The same code builds a fourth site, NorCal High School Girls
Volleyball, when `SCVAL_SPORT=volleyball` is set: the SCVAL's 15 girls volleyball teams (De Anza 7, El Camino 8),
the BVAL's 26 (Mt. Hamilton 6, Santa Teresa 6, Almaden Valley 6, West Valley 8), the WCAL's 6 and the WBAL's 13
(Foothill 7, Skyline 6; both leagues added 2026-11-14, see [WCAL and WBAL in the volleyball build](#wcal-and-wbal-in-the-volleyball-build)); and since
2026-12-13 the PAL's 16, the SCCAL's 7, the PCAL's 31, the PSAL's 24, the AAA's 13 and the CCS independents' 9 (see
[The rest of the CCS and the AAA in the volleyball build](#the-rest-of-the-ccs-and-the-aaa-in-the-volleyball-build)), 160 teams, fall 2026, from the data
under `data/volleyball/`, with a match's score read as its sets won, tables ordered on the league record and
player stats per set. Its /playoffs draws one bracket per division, read whole from MaxPreps' tournament pages
(`playoffs.brackets`): every CIF State division (its NorCal regional, then the state final), then every CCS
division, the Open Division and Divisions 1-5 (see [Every CCS division and NorCal regional](history.md#every-ccs-division-and-norcal-regional)). It has field hockey's recruiting pages too (/clubs,
/commits, /recruiting), from research of 2026-11-13 and 2026-11-14 (commitments again on 2026-11-22; the 100 teams added on 2026-12-13 the same day). See [Girls volleyball](sports/volleyball.md#girls-volleyball) and [Girls volleyball: recruiting](research/volleyball.md#girls-volleyball-recruiting).

**Middle school girls soccer: the Valley Athletic League (VAL, 2026-27).** The same code builds a fifth site, VAL Middle
School Girls Soccer, when `SCVAL_SPORT=val-soccer` is set: the eleven middle schools of the Cupertino Union, Los Altos,
Mountain View Whisman and Sunnyvale school districts, winter 2026-27 (Dec 14 - Feb 4), from the data under
`data/val-soccer/`. It is the first build whose games do not come from MaxPreps, which carries none of these schools:
its pipeline's primary source is the league's own site, valleyal.org (TeamSideline), whose 7th/8th grade schedule
page is the site's tables, schedule and playoffs, and whose 6th/7th grade page is its second level, on the pages the
high school sites use for JV. The site names no player. See [Middle school girls soccer: the VAL](sports/val-soccer.md#middle-school-girls-soccer-the-val).

Unofficial. Not affiliated with SCVAL, BVAL, PCAL, MCAL, EAL, the Sunset, City, North County or Metro
leagues, CIF-CCS, CIF-NCS, CIF-NS, CIF-SS, CIF-SDS, the San Diego Field Hockey Officials
Association, MaxPreps or Sports Illustrated. See "Attribution and legal posture" below.

## Leagues and teams

| League | Region | Section | Divisions (teams) | Teams |
|---|---|---|---|---|
| SCVAL — Santa Clara Valley Athletic League | NorCal | CCS | De Anza (7), El Camino (8) | 15 |
| BVAL — Blossom Valley Athletic League | NorCal | CCS | Mt. Hamilton (6), Santa Teresa (6) | 12 |
| PCAL — Pacific Coast Athletic League | NorCal | CCS | one division (7) | 7 |
| MCAL — Marin County Athletic League | NorCal | NCS | one division (9) | 9 |
| EAL — Eastern Athletic League | NorCal | NS | one division (6) | 6 |
| Sunset — Sunset field hockey league | SoCal | SS | one division (8) | 8 |
| City — City Conference | SoCal | SDS | City Western (6), City Eastern (6) | 12 |
| North — North County Conference | SoCal | SDS | Avocado (6), Palomar (7), Valley (6) | 19 |
| Metro — Metro Conference | SoCal | SDS | Metro Mesa (5), Metro South Bay (4) | 9 |
| LA — LA independents | SoCal | SS | one table (5): Bonita, Chaminade, Glendora, Harvard-Westlake, Thousand Oaks | 5 |

102 teams in all, 49 in Northern California and 53 in Southern California, in nine leagues and one group of
independents. The North County Conference's short name is "North" (owner decision, 2026-10-06: "North County" made its
chip too wide); where the short name would stand alone as a control's target or a sentence's subject it reads "North
County" (`standaloneName`), so it never reads as a direction ("Jump to North County ↓"). The LA independents are not a
league: five Los Angeles-area Southern Section schools in no field hockey league, grouped by this site (short name "LA",
`independents: true` in `src/catalog/leagues/config/field-hockey/independents.ts`; the id and URL stay `independents`).
Glendora, Harvard-Westlake and Thousand Oaks are each the only field hockey team in their all-sports league on MaxPreps
(the Palomares League, League B and the Marmonte League); Bonita and Chaminade sit in MaxPreps' and si.com's Sunset
tables, but MaxPreps marks none of their games against the five Orange County Sunset teams as a league game and both
play every other independent home and away, so they are independents here (owner decision, 2026-10-06). The group has a
table of its members' games against each other (`classification: 'membership'`, ordered by this site's 3-1-0 points; no
ladder or postseason), and every count of leagues names it apart ("nine leagues and five independents", never "ten
leagues"). PCAL, MCAL, EAL and the Sunset are single-division leagues, so the site shows no division picker and no
division label for them. A San Diego conference is a league here and the Section's leagues are its divisions (the
Section's 2026-27 League Alignment; the division names are ours). Every league fact (ids, MaxPreps ids, rules, tiebreak
chains with their citations, postseason ladders, official sources, data-quality lists) lives in
`src/catalog/leagues/config/`: one file per league, named as its registry file, beside `sections.ts` (the regions, the
sections and the CCS block), `sds.ts` (what the San Diego leagues share), `data-quality.ts` and `shape.ts` (the types).
What this site records of a single game (a row that is no game, another day or host than MaxPreps has, a result from a
better source, a game no feed lists) is one fixture in `src/domain/corrections/`, the fixture ledger, with the sources'
rows that are that game (docs/DATA-SOURCES.md §4.1). `src/catalog/leagues/leagues.ts` holds `LEAGUES`, this build's
leagues, and the lookups (`getLeague`, `regionOf`, …), and `assertLeagues()` (`src/catalog/leagues/assert-leagues.ts`)
checks the config as it loads; the teams live in
`src/catalog/teams/registry/field-hockey/{scval,bval,pcal,mcal,eal,sunset,city,north-county,metro,independents}.ts`,
assembled by `src/catalog/teams/teams.ts`. A registry file lists a league's teams as short entries (the school's slug,
the division, and what is the team's own in that sport: its si.com team, an abbreviation or aliases that differ); what
is the school's (MaxPreps id, names, mascot, city, colors, MaxPreps path, si.com school id, VNN site, campus address) is
written once, in `src/catalog/schools/table/` (one file per section; `src/catalog/teams/registry/seed.ts` `teamSeeds`
joins the two, and `tests/catalog/teams/school-table.test.ts` holds them together). Where a section below says a league's
cities and addresses are MaxPreps', a row whose comment names another source is the exception: the California Department
of Education's school directory or the school's own site, read 2026-12-24. To add a team for a school the table
has, add one entry to the sport's registry file; for a new school, add its record to its section's table file first. The
CCS holds a 16-team championship fed by SCVAL (7 berths), BVAL (4), PCAL (2) and three at-large berths; the NCS holds no
field hockey championship, so MCAL's own six-team tournament is its postseason; the Northern Section's EAL postseason is
the Super Regional (Oct 30-31, the top six qualify, no format published; the NFHS Network lists its games at Pleasant
Valley, Chico on Sat Oct 31), which the site draws as a bracket from the day's game schedule (`#eal-bracket` on
/playoffs: the first round, semifinals and final, then the third- and fifth-place games; no seed is printed). The Sunset
and the LA independents share one postseason, the Tournament of Champions (Oct 22-29), which the Los Angeles Field
Hockey Association runs because the Southern Section holds no field hockey championship; the San Diego Section playoffs
(Nov 2-14, Open 8, Division I 12, Division II 12) are placed by the Section from its power rankings, a designated league
champion is guaranteed at least a play-in, and the site states that rule and never projects a seed; the owner
transcribed the Section's published brackets into `data/field-hockey/sds-brackets-2026.json` on 2026-11-03, and the site
draws them (see [Postseason bracket files](operations/curated-files.md#postseason-bracket-files)). The 2025-26 history
covers SCVAL (official PDFs) and BVAL (official Google Sheet and all-league documents); PCAL, MCAL, EAL, the Sunset,
City, North County and Metro are marked unavailable on the page, with the reason (we found no official 2025-26 final
standings: PCAL's site stops at 2024-25, MCAL posts none of its own, the EAL posts none, no Sunset document exists that
we could find, and the San Diego Section's power rankings are not league standings), and nothing third-party is shown in
their place; the independents' card says they played as independents in 2025-26 too (MaxPreps' 2025-26 Palomares, League
B and Marmonte tables each list one field hockey team), so there was no table to publish. MCAL's card links the league's
official 2025 all-league team without reproducing it. The page opens, before any league, on the 2025 section playoff
brackets with every result: the CCS's two divisions (from the CCS's own bracket pages and its field hockey history) in
NorCal, and the San Diego Section's Open, Division I and Division II (from the Section's bracket sheet and Record Book)
and the 2025 Tournament of Champions in SoCal (`#toc`: Harvard-Westlake 4-0 Newport Harbor in the final; no bracket or
seeds were published, so the bracket is assembled from the Harvard-Westlake Chronicle and MaxPreps' 2025-26 schedules,
prints no seed, and is laid out as `/playoffs` lays out the 2026 event, the third-place game a card under the final), so
the SoCal half has last season's results even though no SoCal league published standings. Rosters and player stats cover
all 102 teams.

The EAL has no schedule or standings document of its own: its rules come from the CIF Northern
Section's Field Hockey Guidelines 2026-28, its league games are the games MaxPreps marks as league
games (as SCVAL's are), and Red Bluff, still a 0-0-0 row in MaxPreps' table, is not fielding a
varsity team in 2026 and is left out. Davis and Bella Vista are Sac-Joaquin Section schools that
play field hockey in the EAL, so the site prints that note wherever it lists the EAL's schools under a
league heading.

None of the four Southern California leagues publishes a schedule, standings or a points rule that we
could find, so the site orders their tables by its own 3-1-0 points and says so on every page. The
Sunset is a field-hockey-only grouping of eight Southern Section schools in Orange and
Riverside counties (not the all-sports Sunset League); its eight teams play a single round robin, one league game for
each pair and seven a team; where a pair met twice the league game is the later meeting, which both schools
list as a league game on cifsshome.org, whatever MaxPreps marks (owner decision, 2026-11-14), and no schedule
is published, so the site shows games played without "of N". In the San
Diego Section every pair of division-mates is scheduled twice except, on 2026-10-05 (Pacific), Metro
Mesa's Bonita Vista and Helix, who meet once, and a game counts for a division when both sides are its
members, whatever MaxPreps' league flag says (the flag misses many of them). Under the Section's
officials' procedures a level varsity game outside a tournament goes to overtime and then a shootout;
MaxPreps records many of these as a level score marked W and L, and the site counts the flagged team's
win but prints no decider tag and never says a shootout decided it (no box score carries a tally, and
si.com and the Section's power rankings record some of these games with the shootout goal added). See
"How standings are computed".

People pick what they want to see in three ways: a NorCal/SoCal switcher picks the region, the home
page remembers a league (chips and a "Show <league> here" button, applied before first paint, which
also sets its region), and a team finder searches all 102 schools by name, city or mascot and pins one.

## How each league joined

### BVAL in the winter builds

Both winter builds cover the BVAL as well as the SCVAL (added 2026-11-13). The Elo fit counts only games
between two registry teams (`src/domain/ratings/ratings.ts`), and SCVAL's November–December games are mostly against
BVAL schools: on 2026-11-12, 37 of the SCVAL boys basketball teams' games before league play were against BVAL
teams, all of them left out of the fit until BVAL was added. Last season's seed grew with it: 387 boys basketball
finals between registry teams in 2025-26 (114 with SCVAL alone) and 335 girls soccer finals.

- **Membership and rules** are BVAL's own (`src/catalog/leagues/config/basketball/bval.ts, src/catalog/leagues/config/soccer/bval.ts`,
  `src/catalog/teams/registry/basketball/bval.ts, src/catalog/teams/registry/soccer/bval.ts`): the division lists on bval.org/boys-basketball/ and
  bval.org/girls-soccer/, the BVAL Basketball By-Laws (rev. 5/29/26: most wins is champion, six automatic CCS
  berths) and Girls Soccer By-Laws (rev. 3/10/25: 3-1-0 points, no overtime, six automatic berths).
- **League games come from BVAL's schedules**, not MaxPreps' flag: MaxPreps' boys basketball tables do not
  follow BVAL's four divisions (it has no Almaden Valley table: its "Santa Teresa - North" holds the other five teams,
  and Gilroy is in its "Santa Teresa - South"; read 2026-12-24). The two divisions' `knownCause` says so on /standings.
- **The schedules are bundles built by a script**: `SCVAL_SPORT=basketball pnpm build-bval-winter-fixtures` (or
  `soccer`) parses the `pandoc -t plain` text of each division's Google Doc
  (`tests/fixtures/official/source/bval-{basketball-boys,soccer-girls}-*.txt`) into
  `data/<sport>/official/bval-2026.json`: 144 boys basketball fixtures and 202 girls soccer ones, each with its
  varsity time and JV game from the document's game times or the game's own note ("4p/615p", "V 5p/JV 7p"). Soccer's
  Gunderson has no JV team, so its games have no JV game, nor has boys basketball's James Lick since the West Valley
  schedule's revision of 11/16/26 (re-read 2026-11-21; it changed nothing else). BVAL re-issued the girls soccer Mt. Hamilton
  schedule without changing its "10/27/26" revision date: Leigh at Branham on Feb 11 is now JV 4:00 and varsity
  6:45 ("4p/645p"; re-read 2026-11-29, nothing else changed). `tests/scripts/bval-winter-fixtures.test.ts` holds both bundles
  to their texts.
- **Last season**: BVAL publishes its standings as Google Sheets on bval.org/standings/. The owner gave the
  2025-26 girls soccer, boys basketball and girls volleyball sheets on 2026-11-16, and /history/2025-26 shows them
  (`src/ingest/history/bval-sheet.ts`, `src/ingest/sources/bval-sheet.ts` `BVAL_SEASON_SHEETS`; the CSVs are saved in
  `tests/fixtures/<sport>/bval-history/`, and `SCVAL_SPORT=<sport> pnpm build-history --from
  tests/fixtures/<sport>/scval-history --bval-from tests/fixtures/<sport>/bval-history --retrieved-on 2026-11-16`
  rebuilds the file offline). Records only, as field hockey's sheet: no all-league awards (those documents are not
  transcribed). The 2025-26 divisions are the sheets' own (`seasonAlignment`): boys basketball's Santa Teresa North
  and South no longer exist and are filed under ids of their own, girls volleyball had three divisions, not four, and
  the page lists the teams that moved. Places are printed as the sheet ranks them, ties included ("2, 2, 4"; girls
  volleyball's Santa Teresa had co-champions, Lincoln and Pioneer), and a team page says "tied for 2nd". JV is shown
  where the sheet ranks every JV team (basketball, volleyball), not where it ranks three (soccer).
- **Addresses** for the fourteen schools field hockey does not have are MaxPreps' school fields
  (`src/catalog/schools/table`).

### PAL and SCCAL in the winter builds

Both winter builds cover the Peninsula Athletic League and the Santa Cruz Coast Athletic League, and the basketball
build the WCAL and the WBAL too (owner request, 2026-11-21). The soccer registry holds 82 teams, the basketball
registry 79. Every new league's games are read by membership, as soccer's WCAL and WBAL are: a league game is a game
between two members of one division inside its league play (`classification: 'membership'`), and each division's
`official.scheduleUrl` names the league's own schedule, which is not copied.

- **PAL** (`src/catalog/leagues/config/soccer/pal.ts, src/catalog/leagues/config/basketball/pal.ts`, `src/catalog/teams/registry/soccer/pal.ts, src/catalog/teams/registry/basketball/pal.ts`): sixteen San
  Mateo County schools in a Bay and an Ocean division, from the 2027 schedules on pal.smcoe.org/current/schedules
  (PDFs on Google Drive) and the CCS's League Placement and Classification by Sport 2026-27. Girls soccer: Bay 7 and
  Ocean 9, double round robins of 12 and 16 games, Dec 1-8 to Feb 11; 3-1-0 points, no overtime (Soccer Bylaws
  §8.2.1, §13.5). Boys basketball: Bay 8 and Ocean 8 (Half Moon Bay plays in the Bay here, in the Ocean in soccer),
  14 games each, Jan 5 to Feb 12 (the Basketball Bylaws' §1 still says 7 and 10). Ties are broken head-to-head and
  then on the record against each other team from the top down (`record-vs-placed`, §9.2-9.3 and §9.1.2-9.1.3);
  CCS power points, coin flips and blind draws are not computed. Both sports send Bay 1-3 and Ocean 1 to the CCS.
  MaxPreps lists Woodside in its Ocean basketball table (`maxprepsMissing`, `maxprepsExtraRows`) and has neither of
  South San Francisco's basketball games with Jefferson, which the corrections ledger lists from the PAL's schedule. El Camino of
  South San Francisco is `el-camino-ssf`, since SCVAL has an El Camino division.
- **SCCAL** (`src/catalog/leagues/config/soccer/sccal.ts, src/catalog/leagues/config/basketball/sccal.ts`, `src/catalog/teams/registry/soccer/sccal.ts, src/catalog/teams/registry/basketball/sccal.ts`): Aptos,
  Harbor, San Lorenzo Valley, Santa Cruz, Scotts Valley and Soquel (Mount Madonna fields neither team), from the
  2026-27 schedules and the by-laws on sccal.org. Ten games each: soccer Jan 12 to Feb 11 (3-1-0, no overtime,
  Article XL §B.3, §E.1), basketball Jan 8 to Feb 5, then an SCCAL tournament in the week of Feb 8 (not league
  play). Tiebreaks follow the SCCAL Policy Section "Automatic Qualifiers to CCS" §2.d. The champion is the
  league's #1 CCS seed; in basketball the tournament decides the #2 (Article XXXII §E.3: the ladder marks places 2
  and below `play-in`), and no SCCAL document counts the girls soccer berths, so one is marked.
- **WCAL basketball** (`src/catalog/leagues/config/basketball/wcal.ts`, `src/catalog/teams/registry/basketball/wcal.ts`): eight schools,
  the soccer registry's six and two boys' schools, Bellarmine and Junípero Serra (`serra`), from the 2026-27
  composite schedule (14 games each, Jan 5 to Feb 16) and By-Laws Article II – Basketball (two points a win, so the
  table is ordered on wins; head-to-head, then §11.B's later steps not computed). As in volleyball, no WCAL
  document counts the automatic berths: the champion is the league's #1 seed (§12.A).
- **WBAL basketball** (`src/catalog/leagues/config/basketball/wbal.ts`, `src/catalog/teams/registry/basketball/wbal.ts`): one division of
  eight, from hs.wbalsports.org/bbstb.html and its schedule page: ten games each, Jan 12 to Feb 16, not a double
  round robin (every team meets the other seven and three of them twice), so `gamesPerTeam` is `null`. First and
  second place are automatic (By-Laws Article I §108.2).
- **Seeds**: a basketball seed for a school the soccer registry holds is that school's soccer seed on its basketball
  page and its si.com boys basketball team (`src/catalog/schools/table` holds the school, `src/catalog/teams/registry/basketball/` its team: si.com team ids are per sport,
  the school id is the school's). Names, mascots, cities and addresses are MaxPreps' school fields
  on each school's boys basketball schedule row; acronyms and colors its standings rows (read 2026-11-21). The
  mascot tiles are MaxPreps' (`pnpm fetch-mascots --only <slug>`).
- **si.com**: every new team's si.com team id, games-page slug and school id, and its JV team's page
  (`src/domain/levels/jv-teams.ts`), were read on 2026-11-21 from si.com's standings pages for these leagues (`sblive.leagueSlugs`:
  soccer `3887-pal-bay`, `3888-pal-ocean`, `3911-sccal`; basketball `2263-pal-bay`, `2264-pal-ocean`, `2284-sccal`,
  `2326-wbal`, `2327-wcal`) and each team's games page; si.com's PAL tables are last season's, so they serve the id
  harvest only. si.com's team search adds El Camino and Jefferson (both sports) and Serra (basketball) to the
  statewide namesakes (`STATEWIDE_AMBIGUOUS` in `src/ingest/sources/sblive/identity.ts`), which resolve by id alone.
- **Last season**: /history/2025-26 has the PAL's 2025-26 standings (both sports) and the WCAL's and the WBAL's boys
  basketball standings, varsity and JV, from each league's own documents (see
  [PAL, WCAL and WBAL last season in the winter builds](history.md#pal-wcal-and-wbal-last-season-in-the-winter-builds)).
  The SCCAL's card says it publishes no standings (`sccalNoStandings` in `src/ingest/history/other-sports.ts`).
- **Snapshots written before a league was added** load through `addConfiguredLeagues`
  (`src/domain/snapshot/migrations/configured-leagues.ts`), which now also takes the CCS berth table afresh from config,
  so the first refresh after this change carries the previous snapshot instead of starting from nothing.

### PCAL and PSAL in the winter builds

Both winter builds cover the Pacific Coast Athletic League and the Private School Athletic League (owner request,
2026-11-25), so each now holds every league of the CCS: the soccer registry 123 teams, the basketball registry 133.
Both leagues are read by membership, as the PAL and the SCCAL are: a league game is a game between two members of one
division inside its league play (`classification: 'membership'`), and each division's `official.scheduleUrl` names the
league's own schedule, which is not copied.

- **PCAL** (`src/catalog/leagues/config/soccer/pcal.ts, src/catalog/leagues/config/basketball/pcal.ts`, `src/catalog/teams/registry/soccer/pcal.ts, src/catalog/teams/registry/basketball/pcal.ts`): Monterey
  County, San Benito County and south Santa Cruz County schools (and Morgan Hill's Oakwood in basketball) in four
  divisions, from the 2026-27 schedules on pcalathletics.org (one PDF a division, each marked Final), the PCAL Sport
  Rules for soccer (Sep 2022) and basketball (Mar 2024) and the By-Laws (rev. May 2025). Girls soccer: Gabilan 7,
  Mission 7, Cypress 6, Santa Lucia 7, double round robins Jan 4-5 to Feb 11-12; 3-1-0 points, no overtime (§1.6.3-4);
  seven CCS berths (§1.9): the Gabilan's top four, the Mission's and the Cypress's champions, and the winner of the
  Tue Feb 16 play-in, the Mission's #2 at the Santa Lucia's #1 (`postseasonFrom` Feb 16). Boys basketball: Gabilan 7,
  Mission 8, Cypress 8, Santa Lucia 8 (a school's division can differ from its soccer one), ordered on the league
  record; eight berths (§1.9): the Gabilan's top four, the Mission's top two, the Cypress and Santa Lucia champions.
  Ties follow By-Laws §23.3 (head-to-head, then the record against the teams placed above and below, `record-vs-placed`;
  CCS points and the coin flip are not computed). MaxPreps' PCAL tables hold the same teams except girls soccer's
  Gabilan and Santa Lucia (read 2026-12-24; `maxprepsMissing`, `maxprepsExtraRows`, `knownCause`). The field hockey registry's slugs are kept for the schools it
  holds (Carmel, Greenfield, Hollister, Monterey, Salinas, Santa Catalina, Stevenson); Marina is `marina-mariners`
  (field hockey's `marina` is Huntington Beach's), and Watsonville's St. Francis `st-francis-watsonville`. The WCAL's
  Saint Francis no longer carries the "St. Francis" spellings: that name is Watsonville's now.
  Since 2026-12-13 the girls soccer PCAL's league games are the fixtures of its four schedules (`classification:
  'official-fixtures'`), bundled in `data/soccer/official/pcal-2026.json` by `pnpm build-pcal-soccer-fixtures` from
  the PDFs' text (`tests/fixtures/official/source/pcal-soccer-girls-*-2026.txt`): 156 fixtures, each with its JV game at
  4:00 before the 5:45 varsity ("Back to Back"), except at Watsonville (JV 5:00, varsity 6:45) and Pajaro Valley (varsity 3:00, JV "to follow", no time). MaxPreps lacked 26 of them and had 8 on other dates
  that day; the missing ones are listed from the schedule. `rules.notFixtures` keeps MaxPreps' Dec 12 King City at
  North Salinas, a preseason game, from being taken for the Jan 22 fixture 41 days away. Santa Catalina (`CAT`) and
  York (`YOR`) are two Santa Lucia members with 12 games each; York's JV-only pairing with Santa Catalina is field
  hockey's alone (see [JV games](jv-and-freshman.md#jv-games)), and soccer's old York JV addresses redirect to Santa Catalina's (`src/store/redirects/jv-games.ts`).
- **PSAL** (`src/catalog/leagues/config/soccer/psal.ts, src/catalog/leagues/config/basketball/psal.ts`, `src/catalog/teams/registry/soccer/psal.ts, src/catalog/teams/registry/basketball/psal.ts`): small
  private and charter schools from Pacifica to San Jose, from the league's Google Sheets of 2026-27 schedules and its
  Constitution, both linked from sites.google.com/almaheights.org/psal. Girls soccer: Bay 7 and Central 7, Jan 6 to
  Feb 12; 3-1-0 points, no overtime (§1402-1403); two berths (§1409): the Bay champion, and the winner of a play-in
  between the Bay's #2 (host) and the Central champion on the schedule's play-in days (`postseasonFrom` Feb 15). Boys
  basketball: Bay 6 (Jan 14 to Feb 16), Coast 6, North 5 and South 6 (Jan 5 to Feb 11), ordered on the league record.
  No PSAL document gives the basketball berth count, so each division's champion is marked (as the SCCAL's girls
  soccer champion is). Ties are broken head-to-head (§406, §406.B); the play-in and the later steps are not computed.
  Division ids are `psal-<division>`, since the PAL has a Bay. Oceana, the PAL's in 2025-26, is a PSAL team now, so
  the PAL's 2025-26 transcriptions list it under `formerMembers` and its rows link its page.
- **Registries**: a basketball seed for a school the soccer registry holds is the same school record on its basketball page
  (`src/catalog/schools/table`). Names, mascots, cities, acronyms, colors and paths are each team's own
  row of MaxPreps' schedule payloads (read 2026-11-25); Monterey Bay Academy and Cindy Avitia carry one color there, so
  their badges have the neutral placeholder pair. Thomas More, which MaxPreps calls "More", has the league's name.
  Addresses are MaxPreps' school fields (`src/catalog/schools/table`; Rancho San Juan's from the CDE school directory).
- **si.com**: every new team's si.com team id, games-page slug and school id, and its JV team's page
  (`src/domain/levels/jv-teams.ts`), read 2026-11-25 from each team's own games page, found through si.com's team search by name
  and city. si.com's PCAL and PSAL tables (`sblive.leagueSlugs`) are older alignments and serve the id harvest and the
  league scoreboards only. The search adds Marina, St. Francis, Cristo Rey and The Nueva School (both sports) and
  Oakwood and Trinity Christian (basketball) to the statewide namesakes (`STATEWIDE_AMBIGUOUS` in `src/ingest/sources/sblive/identity.ts`).
- **Last season**: neither league publishes standings (pcalathletics.org lists division champions, through 2024-25;
  the PSAL's site lists champions and all-league teams), so /history/2025-26 marks both unavailable, with what was
  checked (`pcalNoStandings`, `psalNoStandings` in `src/ingest/history/other-sports.ts`).
- **Other sports**: `src/catalog/schools/other-sports.ts` now reads every winter league, so a team page links the same school
  on the other sites wherever it plays (a field hockey PCAL school links its soccer and basketball pages).

### AAA and CCS independents in the winter builds

Both winter builds cover the Academic Athletic Association, the San Francisco Section's one league, and the basketball
build also covers the CCS's associate members, which are in no league (owner request, 2026-12-07). The soccer registry
now holds 136 teams and the basketball registry 158. The AAA is the first league of a second section,
`sfs` ("San Francisco Section", short name SFS; `SectionId` and the snapshot schema gained it), whose block in
`src/catalog/leagues/config/soccer/sections.ts, src/catalog/leagues/config/basketball/sections.ts` cites the Section's Bylaws (`src/catalog/leagues/config/sfs-sources.ts`). The
league switcher groups its leagues under the Section's name. The new schools are in `src/catalog/schools/table/sfs.ts` (18
records) and `src/catalog/schools/table/ccs.ts` (eight associate members). Names, mascots, cities, colors, addresses and
paths come from MaxPreps' team-context, read 2026-12-07, and the mascot tiles were fetched with `pnpm fetch-mascots
--only`. San Francisco's Lincoln is `lincoln-sf`, named "Lincoln (San Francisco)" (MaxPreps' own disambiguation) so
its aliases never collide with San Jose's Lincoln.

- **AAA** (`src/catalog/leagues/config/soccer/aaa.ts, src/catalog/leagues/config/basketball/aaa.ts`, `src/catalog/teams/registry/soccer/aaa.ts, src/catalog/teams/registry/basketball/aaa.ts`): sourced from
  the AAA's 2026-27 varsity schedules (Google Sheets linked from cifsf.org's Schedule & Dates page, not bundled) and the
  "AAA/CIF San Francisco City Section Bylaws". It is read by membership, as the PAL is: a league game is a game
  between two members of one division inside its league play.
  - Boys basketball: Division 1 has 10 teams, in Blue and Gold groups of five, 13 games a team (twice against its
    own group, once against the other's), so `gamesPerTeam` is null. Division 2 has 7 teams in a double round robin
    of 12 games. Both run Dec 7 to Feb 11-12. The schedule as edited Dec 22 has June Jordan forfeiting its first two
    Division 2 games and playing none of the other ten, so each other team of the division has one or two fewer games
    left than the table counts. Two Division 1 rows on MaxPreps are second games the schedule does not have (Galileo at
    Lowell Jan 30, Lincoln at Lowell Feb 6) and count in no table.
    Tables are ordered on the share of games won (Part I §31(B)). Eight
    teams make the City Section playoffs (Part XII §3): Division 1's top six and Division 2's top two, with a play-in
    on Feb 16 and the final at Kezar Pavilion on Feb 25.
  - Girls soccer: Division I has 6 teams (10 games, Jan 8 to Feb 17) and Division II has 7 (12 games, Jan 6 to Feb
    19). Points are 3-1-0 (Part I §31(A)), with soccer's tiebreakers from Part XII §13(K). Seven teams make the
    playoffs, Division I's top five and Division II's top two; the final is at Negoesco Stadium on Feb 27.
  - The AAA's schedules call one team RASOTA: Ruth Asawa San Francisco School of the Arts, `ruth-asawa-sota`. Until
    2025-26 its McAteer campus (555 Portola Dr) also held The Academy - San Francisco, a separate school with its
    own team. SFUSD's letter of Oct 1, 2025 moves The Academy to Wallenberg's campus for 2026-27, keeps athletics at
    McAteer and shifts the CIF license to Ruth Asawa SOTA
    ([SFUSD](https://www.sfusd.edu/school/ruth-asawa-san-francisco-school-arts/announcements/2025-10-01-update-about-academy-program-2026-27)).
    MaxPreps and si.com have not renamed the team: it is still "The Academy - San Francisco" there, and its games
    match the AAA's RASOTA games (Burton at TASF, Dec 8). So the record keeps their ids and colours, takes the
    Section's name and mascot (the Dragons, its tile the school's athletic logo), and keeps "The Academy - San
    Francisco" as an alias. The AAA's 2025-26 "The Academy" is the school that left: the history transcriptions
    list it in `leftBuild` and Ruth Asawa SOTA in `joinedSince`. Each league's `membershipNote` says so.
  - MaxPreps' tables are compared as for every league:
    - Basketball "Academic 1" also lists Ruth Asawa SOTA (as The Academy).
    - Basketball "Academic 2" lacks it.
    - Soccer's one "Academic Athletic Association" table covers both divisions, plus KIPP SF and Wallenberg, which
      have no girls soccer team in the AAA's schedule. So Division II has no MaxPreps table of its own (the
      `maxprepsMissing` and `maxprepsExtraRows` entries say this).
- **The playoff field by division**: the AAA's field draws from both divisions in fixed numbers. So the unbracketed
  postseason kind (`src/catalog/leagues/config/shape.ts`) gained three optional fields:
  - `qualifiersByDivision`: each division's berths. They sum to `qualifiers`, and the ladder rungs are checked per
    division (`unbracketedQualifiersOf` in `src/catalog/leagues/stages.ts`; `assertLeagues`, rule 2b).
  - `published`: the field and format as the AAA states them. The team page's postseason line and the /playoffs
    sentence use it in place of "the top N schools".
  - With no bracket published, a team's line is its last result in the event's days, and the one game of the last day
    is the final (`unbracketedFinish`, `src/site/features/playoffs/unbracketed-view.ts`).
  - `sourceLabel`: the source link's label, which had been field hockey's "Guidelines (PDF)".
- **CCS independents** (`src/catalog/leagues/config/basketball/independents.ts`, `src/catalog/teams/registry/basketball/independents.ts`):
  the CCS's 2026-27 League Placement lists 13 associate members in no league. Eight have a boys varsity basketball
  team on MaxPreps: Apostles Lutheran, Calvary Christian Academy, Chesterton Academy of St. James, Granada Islamic,
  Hillbrook, Khan Lab, Rise University Prep and Silicon Valley International. A ninth, Stratford Prep, plays in the
  PSAL. They are a group like field hockey's LA independents (`independents: true`; "the CCS independents" where the
  name stands alone):
  - a table of their games against each other in the CCS's league season (Nov 23 to Feb 16), ordered on the share of
    games won;
  - no MaxPreps table and no postseason, since the CCS's document names no playoff route for an associate member;
  - not counted as a league.

  None has girls soccer. The soccer build's own CCS independents, two league schools with no girls soccer league,
  came later (see [CCS independents in the soccer build](#ccs-independents-in-the-soccer-build)).
- **si.com**: every new team's si.com team id and JV page (`src/domain/levels/jv-teams.ts`) were read 2026-12-07 through
  si.com's team search by name and city.
  - si.com has no team for Calvary Christian Academy or Chesterton Academy (`noSblive` in `tests/support/sblive-winter.ts`).
  - The independents have no si.com league (`leagueSlugs: []`).
  - Marshall, Washington and Burton join the statewide namesakes (`STATEWIDE_AMBIGUOUS_NAMES` in
    `src/ingest/sources/sblive/`).
- **Hudl**: the new teams were searched as in docs/DATA-SOURCES.md §1.12a (2026-12-07). Burton's, Lincoln's,
  Mission's and Washington's varsity boys basketball pages are linked. Every other team is listed in `unmatched`
  with the reason.
- **Last season**: the AAA's 2025-26 varsity standings come from cifsf.org's standings page, read through the JSON
  the page draws them from. They are transcribed into `data/{soccer,basketball}/official/aaa-2025-26.json` and
  built like the PAL's (`src/ingest/history/league-documents.ts`).
  - The page prints no rank, so rows with the same league record share a place.
  - Its one boys basketball "JV" table repeats varsity records row for row, so no JV table is kept.
  - The girls soccer games of 2025-26 seed the AAA's Elo ratings since 2026-12-24; `data/soccer/prior-season.json`
    had been read before the AAA joined, so its teams had started at average. MaxPreps has 46 finals between two AAA
    teams and 3 against the PAL and the WCAL. Another 16 come from cifsf.org's Schedules and Scores page
    (`data/soccer/official/aaa-results-2025-26.json`), which `pnpm fetch-prior-season` adds. Only those 3 games link the
    AAA to the other leagues last season, so where the AAA as a whole sits on the scale is rough until this season's
    games against them add up. The same file lists what was left out and why (forfeits, and a score two sources
    disagree on).
  - The boys basketball games of 2025-26 seed the AAA's 17 teams and the 8 CCS independents that joined with them, since
    2026-12-24. MaxPreps has nearly all of them: of 1,617 finals in `data/basketball/prior-season.json`, 212 came with
    those teams and 2 come from cifsf.org (`data/basketball/official/aaa-results-2025-26.json`). Replaying 2026-27 through
    2026-12-23 day by day, the ratings miss the margin by 14.9 points where they missed by 15.7, and by 16.6 where they
    missed by 19.9 in the 78 games with one of those teams.
  - The CCS independents' 2025-26 card is unavailable: MaxPreps listed seven of them as "Freelance" and Chesterton
    in no league (`ccsIndependentsNoTable` in `src/ingest/history/other-sports.ts`).

### CCS independents in the soccer build

The soccer build covers two CCS schools whose leagues field no girls soccer team for them, Oakwood (Morgan Hill) and
Luis Valdez Leadership Academy (San Jose), as the CCS independents (owner request, 2026-12-15), a group like the
basketball and volleyball builds'. The soccer registry now holds 138 teams. Between them they played 13 games against
the build's teams by Dec 15 (Oakwood 5, Luis Valdez 8), which the Elo fit left out while they were outside the
registry, and they meet each other twice (Nov 30, Dec 2).

- **Why independents** (`src/catalog/leagues/config/soccer/independents.ts`, `src/catalog/teams/registry/soccer/independents.ts`): Oakwood
  is a PCAL school (Gabilan in basketball, Santa Lucia in volleyball) and Luis Valdez a PSAL school (South in
  volleyball). But the girls soccer page of the CCS's 2026-27 League Placement places neither in any league, and
  neither is on its league's girls soccer schedule. MaxPreps puts Luis Valdez in no league. It still lists Oakwood in
  its "PCAL - Santa Lucia" table and marks Oakwood's games with Marina (Dec 7) and Anzar (Dec 10) as league games, but
  the PCAL's schedule has neither, so they count for no table here. The PCAL's `maxprepsExtraRows` entry for Oakwood
  stays.
- **The table** counts every game between the two inside the CCS's league season (Nov 23 to Feb 17), ordered by this
  site's 3-1-0 points, as the LA independents' is. No MaxPreps table, no postseason, not counted as a league.
- **si.com**: Oakwood's girls soccer team is 360109 and Luis Valdez's 487615, read 2026-12-15 through si.com's team
  search by name and city. Oakwood has no si.com JV team; Luis Valdez's is 624881. si.com also has the Oakwood Owls of
  North Hollywood, so Oakwood joins soccer's statewide namesakes, as it is in basketball. Luis Valdez's school record
  gained its si.com school id (39446).
- **Hudl** (`data/soccer/hudl-teams.json`, 2026-12-15): neither has a girls soccer team there. Oakwood is Hudl's
  organization 79598, whose one team is a varsity basketball team. Luis Valdez is not on Hudl under its own name,
  "Luis Valdez Leadership Academy" or "LVLA".
- **Recruiting** (2026-12-15, the rules of [Girls soccer and boys basketball: recruiting](research/soccer-and-basketball.md#girls-soccer-and-boys-basketball-recruiting)). Luis Valdez has no
  MaxPreps roster yet, varsity or JV, so it had nobody to look up. For Oakwood's 16 varsity players the sweep read
  their MaxPreps career pages (twice), ran Hudl's athlete search by name, looked up NCSA by name (bare address and
  suffixes 1 and 2), and probed SportsRecruits (100 addresses) and PrepSoccer (16 addresses, all 404). Neither
  school's girls soccer page on NCSA lists an athlete. Kept, each read twice: 4 pages for 3 players.
  - Jocelyn Velasco's and Sophia Wong's claimed MaxPreps career pages and Nalani Goulart's NCSA volleyball profile,
    which the volleyball build had already linked.
  - Goulart's Hudl volleyball profile, linked under the 2026-12-03 rule: its North Coast 17 Orange team is her tied
    volleyball club's, and it is located in Morgan Hill.
  - Not linked:
    - SportsRecruits pages that show at most a class year.
    - A Jocelyn Velasco on NCSA at a Colorado Springs school.
    - Maria Ti's career page, which shows another person's name.
  - No soccer club tie was found. The only club entries are volleyball clubs (North Coast, Legacy Sports Academy), and
    no Oakwood name is on the kept girls soccer club rosters.
  - No commitment was found: no kept page states one, and web searches for the two seniors (Goulart, Kate
    Praserthdam) turned up nothing.
- **Last season**: the card is unavailable. MaxPreps listed Luis Valdez in no league in 2025-26, and Oakwood in its
  PCAL Santa Lucia table with one game (`ccsIndependentsNoTable` in `src/ingest/history/other-sports.ts`).

### WCAL and WBAL in the soccer build

The soccer build also covers the West Catholic Athletic League and the West Bay Athletic League (owner request,
2026-11-14); the basketball build has had them since 2026-11-21 (see [PAL and SCCAL in the winter builds](#pal-and-sccal-in-the-winter-builds)). The
soccer registry held 60 teams with them, 82 with the PAL and the SCCAL.

- **WCAL** (`src/catalog/leagues/config/soccer/wcal.ts`, `src/catalog/teams/registry/soccer/wcal.ts`): six teams in one table, Archbishop
  Mitty, Archbishop Riordan, Sacred Heart Cathedral, Saint Francis, St. Ignatius and Valley Christian, the columns
  of the league's 2026-27 composite schedule (wcalsports.org/schedules/). Rules from WCAL By-Laws Article VII –
  Soccer (updated 2024-2025): 3-1-0 points (§11), no overtime in league games (§4.H), head-to-head and then points
  among the tied teams (§13.B.1-2; the later steps are not computed), two automatic CCS berths (§14.A). League play
  is a double round robin, ten games a team, Jan 6 to Feb 17, 2027.
- **WBAL** (`src/catalog/leagues/config/soccer/wbal.ts`, `src/catalog/teams/registry/soccer/wbal.ts`): Foothill (Castilleja, Crystal
  Springs Uplands, The King's Academy, Menlo, Notre Dame Belmont, Presentation, Sacred Heart Prep) and Skyline
  (Eastside College Prep, Harker, Mercy Burlingame, Notre Dame San Jose, Pinewood, Priory), the varsity tables on
  hs.wbalsports.org/socstg.html. Rules from WBAL By-Laws Article VI – Soccer: 3-1-0 points (§604.2), a level game
  is a tie (§604.7), and four CCS berths (§607.2): Foothill's first three, and the winner of a one-game playoff
  between Foothill's fourth-place team and the Skyline winner, at the Skyline winner. The league publishes no date
  for that playoff, so the ladder marks the two places and no pairing is drawn. Foothill plays twelve league games
  a team (Dec 18, then Jan 5 to Feb 15), Skyline ten (Jan 7 to Feb 12).
- **League games are read by membership, not from a bundled schedule.** The WCAL says its schedules "are
  constantly changing" and the PDF's address changes when it is replaced; the WBAL edits its schedule pages in
  place. So neither is transcribed: a league game is a game between two members of one division inside its league
  play (`classification: 'membership'`, as for the San Diego field hockey leagues), and each division's /about card
  says so.
  `official.scheduleUrl` on a mode-'none' division marks a league whose schedule exists but is not copied, so no
  page says it "publishes no schedule" (`publishesNoSchedule` in `src/catalog/leagues/official-documents.ts`).
- **Castilleja has no JV team** (the WBAL's JV Foothill table lists six schools), and MaxPreps answers its JV
  roster address with another season's page, so `pnpm fetch-rosters --level jv` records an error for it and exits 1;
  the refresh job's roster step is not fatal.
- **MaxPreps** keeps Presentation's girls soccer team in no league, so its West Bay Foothill table has six rows
  (`maxprepsMissing`); its WCAL and West Bay Skyline tables match the leagues'.
- **Last season**: /history/2025-26 has both leagues' 2025-26 final standings and all-league teams, from their own
  documents (transcribed 2026-11-16; see [WCAL and WBAL last season](history.md#wcal-and-wbal-last-season)). Until then both cards were marked
  unavailable; an earlier version of the WBAL card said the site kept no standings archive, which was wrong and
  was corrected the same day.
- **Addresses** for the nineteen schools are MaxPreps' school fields (`src/catalog/schools/table`), and the fourteen
  schools no other registry holds have MaxPreps' mascot tiles in `public/mascots/`.

### WCAL and WBAL in the volleyball build

The volleyball build covers the same two leagues (owner request, 2026-11-14), with volleyball's own divisions and
rules. The registry holds 60 teams.

- **WCAL** (`src/catalog/leagues/config/volleyball/wcal.ts`, `src/catalog/teams/registry/volleyball/wcal.ts`): the same six schools as
  soccer (each volleyball seed is the school's soccer seed on its volleyball page, so the registry is not copied), the columns of the league's 2026 composite schedule and the rows of its final standings (Archbishop
  Mitty 10-0, October 28, 2026). Rules from WCAL By-Laws Article XII – Volleyball and Article III (both updated
  2024-2025): two points a win and none a loss, so the table is ordered on league wins (§13.A); head-to-head and
  then wins among the tied teams (§15.B.1-2; the later steps are not computed); no girls' league playoff. No WCAL
  document counts the league's automatic CCS berths: §17.A makes the round robin's winner its #1 seed and Article
  III §17.D enters the rest as at-large entries in order of finish, so one place is marked. League play was a
  double round robin, ten matches a team, Sep 22 to Oct 28, 2026.
- **WBAL** (`src/catalog/leagues/config/volleyball/wbal.ts`, `src/catalog/teams/registry/volleyball/wbal.ts`): Foothill (Harker, The
  King's Academy, Menlo, Mercy Burlingame, Notre Dame Belmont, Presentation, Sacred Heart Prep) and Skyline
  (Castilleja, Crystal Springs Uplands, Eastside College Prep, Notre Dame San Jose, Pinewood, Priory), the varsity
  tables on hs.wbalsports.org/vbstg.html. These are not soccer's divisions. Rules from WBAL By-Laws Article X –
  Volleyball: the round robin's winner is champion (§1007.1) and the table is ordered on the match record; ties
  are broken on head-to-head and then the set difference among the tied teams (§1007.4 steps 1-2, `h2h-goal-diff`:
  a volleyball score is sets), and stay level from step 3, the points in those sets. §1007.4 is "For CCS
  Advancement only", and the league's own table prints such teams tied (T4 in both divisions in 2026); the site's
  table applies the steps and cites them. Four automatic CCS berths (§1008.1): Foothill's top three and the
  Skyline top finisher, unless Foothill's fourth-place team, below .500 in and out of league, needs a playoff with
  it. Foothill played twelve league matches a team (Sep 9 to Oct 27), Skyline ten (Sep 22 to Oct 27).
- **League matches are read by membership**, as in the soccer build and for the same reason: a match between two
  members of one division inside its league play that MaxPreps does not type as a tournament game. On 2026-11-14
  every team's computed league record matched its league's own final standings and MaxPreps' table.
- **Recruiting**: the 2026-11-13 sweep for recruiting pages, clubs and commitments covered the SCVAL and BVAL
  schools only; the round of 2026-11-14 searched the nineteen WCAL and WBAL schools by the same methods ("Girls
  volleyball: recruiting").
- **Last season**: /history/2025-26 has both leagues' 2025 final standings and all-league teams, from their own
  documents (transcribed 2026-11-16; see [WCAL and WBAL last season](history.md#wcal-and-wbal-last-season)).
- **The test corpus** (`tests/fixtures/corpus/volleyball-2026-11-14/`) was recaptured on 2026-11-14 with all four
  leagues.

### The rest of the CCS and the AAA in the volleyball build

The volleyball build covers the same leagues as the winter builds (owner request, 2026-12-13): the PAL, the SCCAL, the
PCAL and the PSAL, so every CCS league; the CCS independents; and the San Francisco Section's AAA, with the Section's
block in `src/catalog/leagues/config/volleyball/sections.ts`. The registry holds 160 teams. The season was over when they were
added, so the first refresh was run with `--force`. Each league is read by membership, as the winter builds read
them: a league match is a match between two members of one division inside its league play that MaxPreps does not
type as a tournament or postseason contest. Membership is the league's own where its schedule could be read, and
otherwise the CCS's League Placement and Classification by Sport 2026-27 ("Updated: 9/29/2026", girls volleyball page).

- **PAL** (`src/catalog/leagues/config/volleyball/pal.ts`): Bay and Ocean, eight teams each, a double round robin of 14 matches,
  Sep 10 to Oct 27. pal.smcoe.org answers scripts with 403, so its volleyball schedule and Volleyball Bylaws were not
  read. The four automatic berths (Bay 1-3, Ocean 1) are the PAL's rule in its basketball and soccer bylaws, and the
  config says so. No tiebreak is computed (`no-rule`). MaxPreps lists 53 of the Ocean's 56 league matches.
- **SCCAL** (`src/catalog/leagues/config/volleyball/sccal.ts`): seven teams, Mt. Madonna among them (new to the school table),
  a double round robin of 12 matches, Sep 8 to Oct 22, then the SCCAL tournament (Oct 26-28, the top six). Two
  berths: the champion and the tournament's winner (Article XLV §E, §K).
- **PCAL** (`src/catalog/leagues/config/volleyball/pcal.ts`): Gabilan, Mission and Cypress (eight each, 14 matches) and Santa
  Lucia (seven, 12 matches). Chartwell, which the CCS placed in Santa Lucia, is dropped from the league's revised
  schedule and is not here. Seven berths (Sports Rules – Girls Volleyball §1.9). MaxPreps' Cypress table leaves out
  Everett Alvarez and Greenfield, and its PCAL records are short of the schedules.
- **PSAL** (`src/catalog/leagues/config/volleyball/psal.ts`): Bay, Coastal, North and South, six teams each, ten matches.
  The Bay's top two are automatic qualifiers; the PSAL tournament (Oct 26 and 28) gives the other two berths. MaxPreps'
  records include the tournament, so they run ahead of ours.
- **CCS independents** (`src/catalog/leagues/config/volleyball/independents.ts`): the nine associate members with a girls
  volleyball team (Apostles Lutheran, Calvary Christian, Granada Islamic, Hillbrook, Khan Lab, Rise University Prep,
  Silicon Valley International, St. Abraham's and Waldorf School of the Peninsula; the last two are new to the school
  table). Chesterton fields no team, Stratford plays in the PSAL, and German International and Oxford Day appear on no
  schedule. Their table is their matches against each other, as in basketball.
- **AAA** (`src/catalog/leagues/config/volleyball/aaa.ts`): Division 1 (seven teams, 12 matches, Sep 1 to Oct 23) and Division
  2 (eight teams, 14 matches, Sep 2 to Oct 21), from the AAA's schedule sheet and Bylaws Part XII §19. The City
  playoffs take Division 1's top four and Division 2's top two (final Nov 3 at City College of San Francisco). MaxPreps
  carries none of CAL Academy's or Sterne's league matches, so neither is in the registry: both are in
  `DATA_QUALITY.notCovered`, and Division 2's records here leave out matches against them. Ruth Asawa SOTA fields only
  a JV team. Division 1's records match the Section's own final table.
- **Schools new to the table** (`src/catalog/schools/table/ccs.ts`): Luis Valdez Leadership Academy, Mt. Madonna, St.
  Abraham's and Waldorf School of the Peninsula, from MaxPreps' team-context. MaxPreps has no mascot for Mt. Madonna or
  Waldorf, so their tiles come from the schools' own sites (`SOURCE_OVERRIDES` in `scripts/season/fetch-mascots.ts`).
  Mid-Peninsula takes the abbreviation PD in this build, since Mercy Burlingame holds MB.
- **Last season** (`data/volleyball/history-2025-26.json`): the AAA's 2025 standings come from the San Francisco
  Section's own table (`data/volleyball/official/aaa-2025-26.json`). The PAL's are on pal.smcoe.org, which answers
  scripts with 403, and the SCCAL, PCAL and PSAL publish none, so those leagues and the independents carry a card saying
  why. KIPP San Jose's prior-season player stats are not read: its MaxPreps stat sheet contradicts itself.
- **Renamed JV games**: a JV game's address names both schools, so 45 JV games against schools that are now in the
  registry changed address. `src/store/redirects/jv-games.ts` lists each old address and `next.config.ts` answers it with a 308
  to the new one, as `src/domain/games/game-urls.ts` already does for varsity games.
- **Hudl** (`data/volleyball/hudl-teams.json`): 35 of the 100 new teams have a varsity girls volleyball page on Hudl's
  fan site, found the same way as the first 60's and opened in a browser on 2026-12-13, so 80 of the 160 teams link
  one. The other 65 are in `unmatched` with the reason.
- **Recruiting** (since the same day): the 100 teams were swept for recruiting pages, clubs and commitments; see [Girls volleyball: recruiting](research/volleyball.md#girls-volleyball-recruiting).
