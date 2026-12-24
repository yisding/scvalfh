# NorCal High School Field Hockey (repo: scvalfh)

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
builds and serves on vinext (Vite), on Node and as a Cloudflare Worker; see "Deploy notes".

**Girls soccer (every CCS league: SCVAL, BVAL, WCAL, WBAL, PAL, SCCAL, PCAL and PSAL; two CCS independents; and the San Francisco Section's AAA, 2026-27).** The same code builds
a second site, NorCal High School Girls Soccer, when `SCVAL_SPORT=soccer` is set: the SCVAL's 15 girls soccer teams (De
Anza 7, El Camino 8), the BVAL's 26 (Mt. Hamilton 8, Santa Teresa 8, West Valley 10), the WCAL's 6, the WBAL's 13
(Foothill 7, Skyline 6), the PAL's 16 (Bay 7, Ocean 9), the SCCAL's 6, the PCAL's 27 (Gabilan 7, Mission 7, Cypress 6,
Santa Lucia 7), the PSAL's 14 (Bay 7, Central 7), the AAA's 13 (Division I 6, Division II 7) and two CCS independents,
Oakwood and Luis Valdez Leadership Academy, 138 teams, winter 2026-27, from the data under `data/soccer/`. The
WCAL and the WBAL were added on 2026-11-14 (see "WCAL and WBAL in the soccer build"), the PAL and the SCCAL on
2026-11-21 (see "PAL and SCCAL in the winter builds"), the PCAL and the PSAL on 2026-11-25 (see "PCAL and PSAL in the
winter builds"), the AAA on 2026-12-07 (see "AAA and CCS independents in the winter builds"), the two independents on
2026-12-15 (see "CCS independents in the soccer build"). It has the recruiting
pages too (/clubs, /commits, /recruiting), from research
of 2026-11-21. See "Girls soccer" and "Girls soccer and boys basketball: recruiting" under "Local development" and
docs/MULTI-SPORT.md.

**Boys basketball (every CCS league: SCVAL, BVAL, WCAL, WBAL, PAL, SCCAL, PCAL and PSAL; the CCS independents; and the San Francisco Section's AAA, 2026-27).** The same code
builds a third site, NorCal High School Boys Basketball, when `SCVAL_SPORT=basketball` is set: the SCVAL's 15 boys
basketball teams (De Anza 7, El Camino 8), the BVAL's 26 (Mt. Hamilton 7, Santa Teresa 6, Almaden Valley 6, West
Valley 7), the WCAL's 8, the WBAL's 8, the PAL's 16 (Bay 8, Ocean 8), the SCCAL's 6, the PCAL's 31 (Gabilan 7, Mission
8, Cypress 8, Santa Lucia 8), the PSAL's 23 (Bay 6, Coast 6, North 5, South 6), the AAA's 17 (Division 1 10, Division
2 7) and the eight CCS independents, 158 teams, winter 2026-27, from the
data under `data/basketball/`, with tables ordered on the league record and a JV schedule read from SCVAL's and BVAL's
own documents. BVAL was added to both winter builds on 2026-11-13 so the ratings count SCVAL's many non-league games
against BVAL schools (see "BVAL in the winter builds"); the WCAL, the WBAL, the PAL and the SCCAL on 2026-11-21 (see
"PAL and SCCAL in the winter builds"); the PCAL and the PSAL on 2026-11-25 (see "PCAL and PSAL in the winter builds");
the AAA and the CCS independents on 2026-12-07 (see "AAA and CCS independents in the winter builds"). It has the
recruiting pages too (/clubs, /commits, /recruiting), from research of 2026-11-21. See
"Boys basketball" and "Girls soccer and boys basketball: recruiting" under "Local development" and docs/MULTI-SPORT.md.

**Girls volleyball (every CCS league, the CCS independents and the AAA, 2026).** The same code builds a fourth site, NorCal High School Girls
Volleyball, when `SCVAL_SPORT=volleyball` is set: the SCVAL's 15 girls volleyball teams (De Anza 7, El Camino 8),
the BVAL's 26 (Mt. Hamilton 6, Santa Teresa 6, Almaden Valley 6, West Valley 8), the WCAL's 6 and the WBAL's 13
(Foothill 7, Skyline 6; both leagues added 2026-11-14, see "WCAL and WBAL in the volleyball build"); and since
2026-12-13 the PAL's 16, the SCCAL's 7, the PCAL's 31, the PSAL's 24, the AAA's 13 and the CCS independents' 9 (see
"The rest of the CCS and the AAA in the volleyball build"), 160 teams, fall 2026, from the data
under `data/volleyball/`, with a match's score read as its sets won, tables ordered on the league record and
player stats per set. Its /playoffs draws one bracket per division, read whole from MaxPreps' tournament pages
(`playoffs.brackets`): every CIF State division (its NorCal regional, then the state final), then every CCS
division, the Open Division and Divisions 1-5 (see "Every CCS division and NorCal regional"). It has field hockey's recruiting pages too (/clubs,
/commits, /recruiting), from research of 2026-11-13 and 2026-11-14 (commitments again on 2026-11-22; the 100 teams added on 2026-12-13 the same day). See "Girls volleyball" and "Girls volleyball: recruiting"
under "Local development" and docs/MULTI-SPORT.md.

**Middle school girls soccer: the Valley Athletic League (VAL, 2026-27).** The same code builds a fifth site, VAL Middle
School Girls Soccer, when `SCVAL_SPORT=val-soccer` is set: the eleven middle schools of the Cupertino Union, Los Altos,
Mountain View Whisman and Sunnyvale school districts, winter 2026-27 (Dec 14 - Feb 4), from the data under
`data/val-soccer/`. It is the first build whose games do not come from MaxPreps, which carries none of these schools:
its pipeline's primary source is the league's own site, valleyal.org (TeamSideline), whose 7th/8th grade schedule
page is the site's tables, schedule and playoffs, and whose 6th/7th grade page is its second level, on the pages the
high school sites use for JV. The site names no player. See "Middle school girls soccer: the VAL" under "Local
development" and docs/MULTI-SPORT.md.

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

102 teams in all, 49 in Northern California and 53 in Southern California, in nine leagues and one
group of independents. The North County Conference's short name is "North" (owner decision,
2026-10-06: "North County" made its chip too wide); where the short name would stand alone as a
control's target or a sentence's subject it reads "North County" (`standaloneName`), so it never reads
as a direction ("Jump to North County ↓"). The LA independents are not a league: five
Los Angeles-area Southern Section schools in no field hockey league, grouped by this site (short name "LA",
`independents: true` in `src/catalog/leagues/config/field-hockey/independents.ts`; the id and URL stay `independents`). Glendora, Harvard-Westlake and Thousand Oaks are each the
only field hockey team in their all-sports league on MaxPreps (the Palomares League, League B and the
Marmonte League); Bonita and Chaminade sit in MaxPreps' and si.com's Sunset tables, but MaxPreps marks
none of their games against the five Orange County Sunset teams as a league game and both play every
other independent home and away, so they are independents here (owner decision, 2026-10-06). The group
has a table of its members' games against each other (`classification: 'membership'`, ordered by this
site's 3-1-0 points; no ladder or postseason), and every count of leagues names it apart ("nine
leagues and five independents", never "ten leagues"). PCAL, MCAL, EAL and the
Sunset are single-division leagues, so the site shows no division picker and no division label for
them. A San Diego conference is a league here and the Section's leagues are its divisions (the
Section's 2026-27 League Alignment; the division names are ours). Every league fact (ids, MaxPreps
ids, rules, tiebreak chains with their citations, postseason ladders, official sources,
data-quality lists) lives in `lib/league-config/`: one file per league, named as its registry file, beside
`sections.ts` (the regions, the sections and the CCS block), `sds.ts` (what the San Diego leagues share),
`data-quality.ts` and `shape.ts` (the types). What this site records of a single game (a row that is no game,
another day or host than MaxPreps has, a result from a better source, a game no feed lists) is one fixture in
`src/domain/corrections/`, the fixture ledger, with the sources' rows that are that game (docs/DATA-SOURCES.md §4.1). `src/catalog/leagues/leagues.ts` assembles them into `LEAGUES` and holds the
lookups (`getLeague`, `regionOf`, …) and `assertLeagues()`; the
teams live in `src/catalog/teams/registry/field-hockey/{scval,bval,pcal,mcal,eal,sunset,city,north-county,metro,independents}.ts`, assembled
by `src/catalog/teams/teams.ts`. A registry file lists a league's teams as short entries (the school's slug, the division, and what
is the team's own in that sport: its si.com team, an abbreviation or aliases that differ); what is the school's
(MaxPreps id, names, mascot, city, colors, MaxPreps path, si.com school id, VNN site, campus address) is written once,
in `src/catalog/schools/table/` (one file per section; `src/catalog/teams/registry/seed.ts` `teamSeeds` joins the two, and
`tests/catalog/teams/school-table.test.ts` holds them together). To add a team for a school the table has, add one entry to the
sport's registry file; for a new school, add its record to its section's table file first. The CCS holds a 16-team championship fed by SCVAL (7 berths), BVAL (4), PCAL (2)
and three at-large berths; the NCS holds no field hockey championship, so MCAL's own six-team
tournament is its postseason; the Northern Section's EAL postseason is the Super Regional (Oct
30-31, the top six qualify, no format published; the NFHS Network lists its games at Pleasant Valley,
Chico on Sat Oct 31), which the site draws as a bracket from the day's game schedule (`#eal-bracket` on
/playoffs: the first round, semifinals and final, then the third- and fifth-place games; no seed is printed). The
Sunset and the LA independents share one postseason, the Tournament of Champions (Oct 22-29), which the
Los Angeles Field Hockey Association runs because the Southern Section holds no field hockey championship;
the San Diego Section playoffs (Nov 2-14, Open 8,
Division I 12, Division II 12) are placed by the Section from its power rankings, a designated league
champion is guaranteed at least a play-in, and the site states that rule and never projects a seed; the
owner transcribed the Section's published brackets into `data/field-hockey/sds-brackets-2026.json` on 2026-11-03, and the
site draws them (see "Postseason bracket files").
The 2025-26 history covers SCVAL (official PDFs) and BVAL (official
Google Sheet and all-league documents); PCAL, MCAL, EAL, the Sunset, City, North County and Metro are
marked unavailable on the page, with the reason (we found no official 2025-26 final standings: PCAL's
site stops at 2024-25, MCAL posts none of its own, the EAL posts none, no Sunset document exists that we
could find, and the San Diego Section's power rankings are not league standings), and nothing
third-party is shown in their place; the independents' card says they played as independents in
2025-26 too (MaxPreps' 2025-26 Palomares, League B and Marmonte tables each list one field hockey
team), so there was no table to publish. MCAL's card links the league's
official 2025 all-league team without reproducing it. The page opens, before any league, on the 2025 section
playoff brackets with every result: the CCS's two divisions (from the CCS's own bracket pages and its field hockey
history) in NorCal, and the San Diego Section's Open, Division I and Division II (from the Section's bracket
sheet and Record Book) and the 2025 Tournament of Champions in SoCal (`#toc`: Harvard-Westlake 4-0 Newport Harbor
in the final; no bracket or seeds were published, so the bracket is assembled from the Harvard-Westlake Chronicle
and MaxPreps' 2025-26 schedules, prints no seed, and is laid out as `/playoffs` lays out the 2026 event, the
third-place game a card under the final), so the SoCal half has last season's results even though no SoCal league
published standings. Rosters and player stats cover all 102 teams.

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

## Live routes

Every route is static. Dynamic routes list their params in `generateStaticParams` and set
`dynamicParams = false`, so an unknown param is a 404; nothing reads `searchParams`.

Region scoping: every index page (`/`, `/standings`, `/teams`, `/schedule`, `/playoffs`, `/leaders`,
`/jv`, `/history/2025-26`, `/about`) renders both regions, NorCal first, inside `data-region-scope`
blocks, and shows one after hydration. The region switcher ("NorCal" / "SoCal") sits at the start of
the home page's scope row and directly under the page header elsewhere. An id that a region block
repeats gets `-socal` on the Southern California copy (`#latest-every-league-socal`, `#elo-rating-socal`),
so NorCal's ids are unchanged, and a link to an anchor inside the hidden region opens that region.
Per-league pages show their own region's league chips.

| Route | What it shows |
|---|---|
| `/` | The Scores page for today's Pacific date (DESIGN §33, "Home is Scores"): the score day view `/schedule` and `/scores/<date>` print (`src/site/features/schedule/ScoreDay.tsx`), with a date bar, a calendar of every game day and the region and league scopes. On a first visit, "Find your team" (one finder over every team) sits at the top; in field hockey's build, a notice links each club tournament around its dates. In the volleyball build, from December 2026 to its August rollover, `/` is instead the club season's hub, the page of `/club-season` (`SPORT_HOME` in `src/catalog/sports/current.ts`; DESIGN §40) |
| `/standings` | Every division as a compact full table, grouped region → section → league → division; `#norcal`, `#socal`, `#de-anza`, `#el-camino`, `#bval`, `#mcal`, `#ns`, `#eal`, `#ss`, `#sds`, `#sunset`, `#independents`, `#city`, `#north-county`, `#metro`, `#city-western`, `#palomar` and the other division anchors resolve with no JavaScript (`#independents` is the group's table of their games against each other). Kept for links; the nav's Teams page carries the same tables |
| `/standings/[league]` | One league's full standings page (10 pages: `scval`, `bval`, `pcal`, `mcal`, `eal`, `sunset`, `city`, `north-county`, `metro`, `independents`), with PTS, W-L-T, GF/GA/GD, GP, games left and the most points a team can finish with (the Sunset and the independents, with no fixed schedule, show GP alone); a pill links its JV tables on `/jv`. `/standings/independents` is the group's table of their games against each other, with the group's note and the no-postseason card |
| `/jv` | The JV hub: every league's JV tables (`#scval`, …; `#de-anza`, … in a multi-division league), computed and unofficial, each ranking its teams once enough of its JV league games have a score (before that it lists them unranked); under each league's tables its latest JV results, its next JV games, a link to its whole JV season and every school's JV team |
| `/jv/[league]` | One league's whole JV season by date (one page per league): results, games with no score reported and games to come, a group per date (`#d-<date>`), including the dates only JV teams play |
| `/jv/game/[id]` | One JV game's page (one static page per listed JV game; OG card per game), at the slug a varsity game of the same facts would have: `/jv/game/2026-09-15-los-gatos-at-santa-clara`. The JV competition (its JV table on `/jv`, or the league's JV season), the scoreboard with each JV team's record over its listed JV finals as of the game, the date (linking the day's `#jv` block, or the league's JV season on a JV-only date), what it counts for in words, the varsity game played beside it, the two JV teams' season series, on a final a Game stats section (`#game-stats-kicker`) with each school's JV box score where its coach entered one on MaxPreps, and the Details rail. See "JV game pages" under "JV games" |
| `/schedule` | The Scores page for today, exactly like `/` (its canonical URL is `/`) in every build whose home is Scores; in volleyball's, while `/` is the club season's hub, it is its own canonical URL and carries "Find your team" on a first visit. The calendar gives every game day an `id="YYYY-MM-DD"`, so old `/schedule#YYYY-MM-DD` links keep landing; a league's whole season is `/schedule/<league>` |
| `/schedule/[league]` | One league's whole season, filterable client-side (10 pages; `/schedule/independents` is "LA teams: schedule and results", every contest involving the independents; their games against each other count for their table) |
| `/scores/[date]` | One day's scoreboard (one static page per date with a game; OG card per date), the regions kept apart: `#norcal` ("Northern California": its leagues in config order, each counting its league and postseason games apart, "MCAL · 1 postseason game"; then an event group for a postseason game no league owns, "CCS", "San Diego Section playoffs" or "Tournament of Champions", `#postseason-<slug>`; then its Non-league games), then, on a day that has one, `#between-regions` ("NorCal vs SoCal", shown in both views), then `#socal` (its repeated ids suffixed, `#non-league-socal`); a region with no game says so in one sentence. Then the day's JV games, one block per region (`#jv`, `#jv-socal`), kept apart from the varsity counts. The header counts each region when both have a game ("NorCal: 6 games" … "SoCal: 9 games") |
| `/game/[id]` | One game's detail page (one static page per game; OG card per game), at the game's slug: `/game/2026-10-06-santa-catalina-at-greenfield` (the date, then away `at` home, `vs` at a neutral site, `-2` on a same-day rematch). See "Game URLs" under "Deploy notes". On a final, a Game stats section (`#game-stats-kicker`) shows each followed side's box score as its coach entered it on MaxPreps, where one did: scorers, assists, shots and goalkeeping (see "Player stats"). A game whose score came from si.com has an id like `sblive-123`; one that MaxPreps later published is a stub that links to it |
| `/teams` | Teams and standings: all 102 teams, a search box, and each division's compact standings table, the independents' included (place, team, GP, W-L-T, PTS, the ladder line, a link to the full league table), grouped region → section → league → division. The search filters the tables' rows in place and searches both regions |
| `/teams/[slug]` | One team's record, Elo rating (collapsed, `#elo`, with its place on its own region's board), the school's street address with a Map link (`#school`, from `src/catalog/schools/table`), schedule, results, splits and postseason line, then the school's JV games (`#jv`, kept apart from the varsity counts; in field hockey Santa Catalina's are York's, which plays its PCAL JV slot, each read from York's side, with York's JV table line), its player stats and roster, then its JV roster where one was found (`#jv-roster`) (102 pages, all nine leagues and the five independents; an independent's "league" figures are its games against the other four); a player a public page ties to a club gets a club line linking that club's page (in the volleyball build also the NCVA team her tie cites, with its season) |
| `/clubs` | "Which clubs do players here play for?" The 28 youth field hockey clubs by region, each region's section scoped to its half of the site under the NorCal/SoCal switcher; for each, how many players on the tracked varsity rosters a public page ties to it (current and earlier counted separately) and from which schools, then how a player is matched (`#how-matched`). All 102 teams' schools have been swept for clubs. In the volleyball build each club also gives its count of teams in the NCVA league, and one line counts the league's clubs with no record here, which are not listed |
| `/clubs/[slug]` | One club (28 pages, a club with no tied player included): what it is, the players from the tracked varsity rosters a public page ties to it, each with a status and the pages it rests on, its teams and programs, and its own roster pages, then the tournaments and leagues it hosts or its own pages list, each linking `/club-calendar`. In the volleyball build (since 2026-12-12) it is also the club's one page in the NCVA league: after its links, one section per season of the event files ("2025-26 teams"), each team once, by age group, oldest first, each by its page's title linking its season page with its standing in each age group, its next day of play when its page lists one to come and how many tracked players its page lists; the players a team's league roster names are listed under that team, name and school, each linking her row (the team page's own list), and the rest follow under "No team page" (DESIGN §17.7) |
| `/club-calendar` | "When and where do Northern California club teams play?" The club tournaments, league days and national events of `data/field-hockey/club-events.json`, as the organizers' own pages listed them on the day it was read (the header prints it): a league part-way through its season that day (`#under-way`), then one section per month with an event coming up (`#month-2026-12`; each event its own anchor, `#<event id>`), with its dates, place, who plays, host club and the clubs whose own pages list it, and links to the event page, its fixtures and results, and registration; then the recurring events whose next dates are not posted (`#not-announced`), where club fixtures are posted (`#where-posted`: the association calendars, tournament sites and the national events calendar), the events already over (`#earlier`) and how the list is made (`#how-made`). Field hockey and volleyball, each from its own `data/<sport>/club-events.json` (volleyball's since 2026-12-06: the NCVA's girls' events) |
| `/club-season` | The club season's hub (DESIGN §40, §41.9): "High school season" first (links to the final scores at `/schedule`, standings, playoffs and teams); then, with the league on, "Your teams" (one sentence on how to follow; once a followed team is stored in this browser, a stylesheet swaps it for a link to `/club-season/your-teams`) and one block per league: where the league stood on the day its file was read (no result shown, before the first day, a day of play, between days, finished, or past its shown days with some rounds withheld; every sentence is about the read, never the reader's clock; with any round withheld it never says finished and names only the days with public results, whatever days the withheld round's matches are on), its next and most recent day when read, a link to every day with a page, each age group with the top three of its standings and a link to the age group's page; then the season calendar (`/club-calendar`'s coming events, each its own anchor) and the local clubs by area, each linking its club page. `/` renders the same page while the club season is the build's home, and its canonical URL is then `/`. Volleyball only; a 404 elsewhere |
| `/club-season/your-teams` | Volleyball build only (`clubLeague`, DESIGN §41.8). The club teams the reader follows: a card for each team and season with a page (name, age groups, club, its next or most recent day of play when the scores were read, or "Day of play when read" for the day the file was read; where the cards were read on more than one day each says its own read, "Next day of play when read on Jan 5, 2027:") ships hidden and a generated stylesheet shows the followed ones before first paint; with none followed it says how to follow, and with only teams that have no page here stored it says that. One page for the one list a browser keeps, across seasons. `noindex`, not in the sitemap. A small client piece, imported only in the volleyball build, drops stored teams the build does not have and rewrites a former slug to the current one, in the list as stored when it writes (so a team followed in another tab meanwhile is kept) |
| `/club-season/[season]/[key]/[ageGroup]` | Volleyball build only (`clubLeague`, DESIGN §41). One age group of an NCVA league, built from the committed event file (`/club-season/2025-26/power-league/14`; 7 pages for the 2026 Power League: 13s to 16s, 17 Championship, 18 Championship, 18/17 League; two names that slug alike get two addresses, the earlier keeping the plain one): the NCVA's season standings in its order, with place, finish and league points per round as given (fractions as given, no tiebreak recomputed), then a link per round with its pools, brackets and matches counted. A round whose results the NCVA has not made public is listed with a note and has no page. Stamped "Scores as of …, from the NCVA's results on TM2Sign" |
| `/club-season/[season]/[key]/[ageGroup]/[round]` | One round of an age group (`…/14/round-1`; 44 pages): each group, then its pools (seed, team, matches and sets won and lost counted from the matches, and a finish only where later seats' tracking labels state a whole order of the pool's teams and the pool is complete) and its matches, then its brackets drawn from the tracking labels (each seat's source in words: "Winner of match 1", "2nd in Pool 3"; a source in a round whose results are not public reads only "From <round>"), with court, site and start time (PT). A split match prints "1-1" |
| `/club-season/[season]/day/[date]` | Volleyball build only (`clubLeague`, DESIGN §41.7). A day of play (`/club-season/2025-26/day/2026-05-09`; one page for every day of the archived Power League that has a match, 20 pages): the matches of the local clubs' teams (teams that have a page on this site) on that day, from every event file of that season, grouped by age group, then site, then time (PT), each team linking its season page and each match its round's page, with the set scores as given. It says on the page that it lists local clubs' teams only, how many other matches the day has, and links the pages of the age groups with a public match that day (local or not), which hold every match. A "Teams you follow" block (hidden until a followed team is stored) lists the followed teams that play that day, and a followed team is starred in the rows (no script: a stylesheet reveals them). Stamped like the age group pages |
| `/clubs/[slug]/[season]/[team]` | One club team's season (422 pages for 2025-26, every team of the file whose club slug has a record in the clubs file; `/clubs/enspire-volleyball-club/2025-26/g18enspr1nc`; one page a season, with a section per event when a team is in two): its standing in each age group it played, its matches day by day (round, pool or bracket, opponent, sets and points from its side, court, site, start PT), and "Players from tracked high school rosters", the players a public league roster ties to the team, each linked to her row on her school's roster (a JV player to the school's JV roster, whose rows have no anchors). It is not the team's roster, and its title and description name no player. No coach, official or work assignment. A team with no page is plain text wherever it is named. A team's former slugs (`formerSlugs`) forward to it (308) |
| `/tournaments` | Every tournament this site has pages for (field hockey only; DESIGN §57, §58), with an "On this page" row: the events under way or just played, latest first, then those coming, soonest first, each with its dates, place and a status line from its own data (never the reader's clock); then last season's results (`#last-season`, what `/club-results` was: each archived edition by region, `#norcal`, `#socal`, `#national`, each its own anchor by file id, with dates, place, counts, champions and the local clubs' teams with their finish), the clubs with teams in it (`#by-club`), the events with no results found (`#not-found`) and how the results were gathered (`#how-made`); then the ranking-only editions by series, each year linked (`#more-results`). `/tournaments/<series>` lists a series' editions, live and archived, newest first, an archived one with its champions (`/tournaments/festival`, `/tournaments/rcc-region-3`); each edition is at `/tournaments/<series>/<edition>` with a breadcrumb back up. The old addresses redirect: a series' short name (`/festival`, `/shootingstar`, `/winterescape`, `/sunshine`, `/nitq`) is a 307 to its current edition, an old deep link (`/festival/schedule`, `/nitq/brighton/u16`) a 308 to the same page of its edition, and `/club-results` a 308 to `/tournaments`, each past edition's `/club-results/<id>` and its divisions a 308 to the edition's pages here (`src/domain/tournaments/redirects.ts`) |
| `/tournaments/festival/2026` | The 2026 National Hockey Festival (USA Field Hockey, Nov 26–28, Naples, Fla.), from TourneyMachine's public results (`data/field-hockey/festival.json`, refreshed while games are on; DESIGN §35): a status line from the data ("Day 2 of 3 · 143 of 295 games final"), "Your teams" (the teams you follow, saved in this browser only), the California teams (Northern, then Southern California), the latest results, what is up next, every division, the clubs and how the results are read. Times are venue time, labelled ET, with PT beside them in slot headings. Field hockey only |
| `/tournaments/festival/2026/schedule` | Every festival game by day and time slot, with links to jump to each day, each slot headed in ET and PT; an "Only my teams" filter (no JavaScript shows every game) |
| `/tournaments/festival/2026/clubs` | The clubs at the festival A–Z, the California clubs first (Northern, then Southern California), each with its hometown where known (this site's region for a California club), its teams, their combined record and the other festival clubs that are the same club here (HTC and HTC CA) |
| `/tournaments/festival/2026/clubs/[club]` | One festival club (one page per club): its teams with their records and pool places, "Follow all", one schedule of every team's games merged by time (what a parent juggling fields needs), then one section per team with its games, pool table and Saturday placement paths; a club this site has a page for links `/clubs/<slug>`, which links back |
| `/tournaments/festival/2026/teams/[team]` | One festival team (one page per team, `/tournaments/festival/2026/teams/u16-san-francisco-hawks`): record, points, pool place, next game, its games with results, its pool table and its placement path; Follow |
| `/tournaments/festival/2026/[division]` | One festival division (`u10`, `u12`, `u14-coed`, `u14-7v7`, `u14-11v11`, `u16`, `u19`, `adult`): its pool tables, its placement bracket as the feed lays it out, and its schedule |
| `/tournaments/shootingstar/2026` (and `/schedule`, `/clubs`, `/clubs/[club]`, `/teams/[team]`, `/[division]` under it) | Shooting Star Thanksgiving 2026 (Performance Sport Events, Nov 27–29, Glen Allen and Midlothian, Va.), the same pages as the festival's from TourneyMachine (`data/field-hockey/shootingstar.json`, DESIGN §37): pool play only, each game's site beside its field, crossover games between pools marked; its own followed teams. Field hockey only |
| `/tournaments/nitq/2026-27` | USA Field Hockey's 2026-27 National Indoor Tournament Qualifiers, the season hub (fourteen sites, six weekends, Dec 12–Jan 18; U-16 and U-19 girls; DESIGN §49.8): the weekend under way or last played and the next, each site's status; "Qualified for the NIT", every team gone on so far by age group and site, marked Official once USA Field Hockey lists the site (`data/field-hockey/nitq-qualified.json`); California teams; every site. Field hockey only |
| `/tournaments/nitq-[site]/2027` (and `/schedule`, `/clubs`, `/clubs/[club]`, `/teams/[team]`, `/[division]` under it) | One qualifier site, the same pages as the festival's from TourneyMachine's HTML pages (`data/field-hockey/nitq.json`, one entry per site, DESIGN §49): pools, then crossovers fed from pool places (never called finals); "Qualified for the NIT" under the hub's status line and on each division page (each pool's winner and each 2nd v 3rd crossover's winner, or USA Field Hockey's list once posted; DESIGN §49.7), a qualify line on every team card and page; its California teams; followed teams from the season's one list. A site gets pages once its schedule is posted. The old `/nitq/<site>/…` pages, and the single-site `/nitq/schedule`, `/nitq/u16` and the like, redirect to the site's pages here (Brighton's for the single-site ones). Field hockey only |
| `/tournaments/winter-escape/2027` (and `/schedule`, `/clubs`, `/clubs/[club]`, `/teams/[team]`, `/[division]` under it) | The NFHCA Winter Escape Showcase (Jan 15–17, 2027, Boombah Sports Complex, Sanford, Fla.; the NFHCA with Performance Sport Events), the same pages as the festival's from TourneyMachine's HTML pages (`data/field-hockey/winterescape.json`, DESIGN §54): an Open 11v11 division of pool play alone (five games a team, no pool winners) and 7v7 divisions for U10, U12 and U14 with placement games (never called finals); no points or tiebreak rule is claimed, since the club packet states none; HTC CA, Myto, RUSH Devils and NorCal Wolves in its California section; its own followed teams. Field hockey only |
| `/tournaments/sunshine-showcase/2027` | USA Field Hockey's Sunshine Showcase (Jan 22–24, 2027, Kissimmee, Fla.) before its schedule is posted: dates, place, divisions, format, game hours and the list of college coaches from the organizer's page, and the site's clubs entered, each fact quoted (`src/domain/tournaments/upcoming-events.ts`, DESIGN §38; re-checked 2026-12-12, §38.4). It becomes the festival's family of pages once TourneyMachine has the schedule, as the Winter Escape's did on 2026-12-20 (§38.5). Field hockey only |
| `/tournaments/[series]/[edition]` (an archived edition) and `/[division]` under it | A finished edition of `data/field-hockey/past-results` (16, last season's, DESIGN §44) or `data/field-hockey/ranking-results` (90 more, kept for the club rating, DESIGN §50), at its series and its file's id without the series (`/tournaments/cal-cup/2026`, `/tournaments/festival/2025`, `/tournaments/rcc-region-3/u14-2026`; DESIGN §58): the breadcrumb, a tab row (Overview, one tab per division), where and when it was played, the local clubs' teams and how they finished, each division with its champion, the series' other years and the sources quoted. A division page has its places, pool tables as the source ranks them, every game by day and the rosters a source published (U14 and older, DESIGN §45). A ranking-only edition ties no team to a club and says so. Read at build time, never bundled. Field hockey only |
| `/national-clubs` | Every club that played a tournament this site has pages for (field hockey only; DESIGN §59): California's first, then by state A to Z, then the clubs with no state, each with its hometown where known and its number of events. `/national-clubs/[club]` is one club's page (224): its region, website and description as the club registry has them, a link to its `/clubs` page where it has one, then every tournament it played here, newest first by season, each team with its division, record and finish as the event's or the archive's page prints them, linked there. A program's teams are on its parent's page; a joint squad (RUSH Devils) has its own page and is listed on each member's. No player is named |
| `/commits` | "Who here has committed to play in college, and where?" The players on the tracked varsity rosters (all 102 teams' have been swept) a public page says have committed to (or signed with) a college team, in field hockey or any other sport, split NorCal/SoCal by the region toggle, each region by class year (`#norcal-class-2027`), each with the college, the sport, its level and the pages it rests on, then that region's colleges (`#norcal-colleges`); then how a commitment is matched (`#how-matched`). A team page's roster links each committed player's row |
| `/recruiting` | "Who here has a recruiting profile, a club or a college commitment?" Every school's recruiting data on one page, under the NorCal/SoCal switcher: region → league (`#scval`, …) → school (`#<team slug>`), each listed player with the commitment line, club line and recruiting-profile links their team page's roster shows (the same rows and words), then how the page is built (`#how-matched`). Only schools with a listed player appear: a school with none is not named or counted. Every team roster with a listed player links its school's block |
| `/playoffs` | "Playoffs", one block per region. Every league has a section of the same shape (DESIGN §32). `#norcal`: the CCS intro and `#bracket` under it (one path per proven CCS division, "CCS Division 1" and "CCS Division 2", from the games MaxPreps lists, with seeds and pairing cards from `data/field-hockey/ccs-bracket-2026.json`; before seeding, one sentence), then `#scval #bval #pcal` (each league's crossover and play-in cards first, `#<league>-pairings`, with their results, then its division tables), the at-large berths, the key dates with each round's site in the CCS calendar's words, `#mcal` (the tournament's next round or champion, linking `/playoffs/mcal`) and `#eal` (the Super Regional's dates, the top-six rule, the listed site and streams, the Guidelines and the results by day as MaxPreps posts them; no bracket). `#socal`: the San Diego Section playoffs (the qualification rule, the round dates (`#sds-round-dates`) and links to the Section's brackets sheet, the officials' calendar and the Section's field hockey page; `#sds-bracket`, the Section's published brackets with MaxPreps' results, from `data/field-hockey/sds-brackets-2026.json`; never a projected place or a seed word), with `#city`, `#north-county` and `#metro` cards giving each team's playoff division (I or II), and a `#sunset` card (with the Tournament of Champions, `#toc`, the postseason for both the Sunset and the LA independents) and an `#independents` card pointing to it |
| `/playoffs/[league]` | League tournaments: `/playoffs/mcal` is the MCAL six-team tournament (the only league that has a bracket; `/playoffs/eal`, `/playoffs/sunset`, `/playoffs/city` and `/playoffs/independents` are 404s). Once it is under way it reads the results, the bracket before the seeds: a `#headline` block ("Next" with the next round, "3 Redwood at 1 Tamalpais", or "Champion"), each seed's outcome in the Status column, the winner of each decided game marked, the final's venue, Directions link and admission, and the same headline in its title and OG card |
| `/leaders` | Season leaders per region (`#schools`, `#players` for NorCal; `#schools-socal`, `#players-socal` for SoCal; and one anchor per board, suffixed the same way): the schools with the best overall and league records, the most goals per game (raw and Elo-adjusted, `#adjusted-goals`) and fewest allowed, the most clean sheets and, last, the highest Elo rating (top 10, `#elo-rating` / `#elo-rating-socal`; one rating scale across all nine leagues and the five independents, who are on every SoCal board, league record included), from every final in the snapshot; then the players with the most points (raw and Elo-adjusted, `#adjusted-points`), assists, saves and clean sheets, from the coaches' MaxPreps stats (top 10, opening to 25) |
| `/history/2025-26` | Opens on the postseason, before any league. Field hockey: the 2025 CCS bracket (`#ccs`, NorCal: each division's champion, then `#ccs-division-1` and `#ccs-division-2`), the San Diego Section's (`#sds`, SoCal) and the 2025 Tournament of Champions (`#toc`, SoCal, laid out as `/playoffs` lays out the 2026 event: its dates in the heading, `#toc-bracket` with the third-place game as a card under the final, unseeded; the Sunset and LA cards link it). Then the prior-season final standings by league (`#scval #bval #pcal #mcal #eal #sunset #city #north-county #metro #independents`): SCVAL (official PDFs, 15 teams) and BVAL (official sheet, 12 teams) as record-only tables plus all-league awards; the other seven leagues shown as unavailable, with the reason, and the independents' card saying they had no league table in 2025-26 either. (The soccer, basketball and volleyball builds: the 2025-26 CCS championship, `#ccs` (every division's champion, then every division's bracket, drawn as `/playoffs` draws the current season's), and every CIF State division's NorCal regional and state final, `#cif`, both read whole from MaxPreps' tournament pages into `data/<sport>/history-brackets-2025-26.json` `published`; then SCVAL's two divisions, `#de-anza #el-camino`, varsity and JV final standings and the all-league teams; in the soccer and volleyball builds the WCAL's (`#wcal`) and the WBAL's (`#foothill #skyline`) likewise, from their own documents; and BVAL marked unavailable.) |
| `/about` | Per-league rules (`#rules-scval`, … `#rules-metro`), per-league health (`#health`), sources, the cross-checks (MaxPreps' tables, si.com scores and cifsshome.org scores, `#cross-check`), every si.com backfill (`#backfills`), how JV games are sourced and shown (`#jv`) and every dropped contest (`#dropped`) |

Every prerendered game, date, team and league page also has a generated `opengraph-image` route
(the clubs pages take the site's root card), and the site publishes `sitemap.xml`, `robots.txt` and
a web manifest (`app/sitemap.ts`, `app/robots.ts`, `app/manifest.ts`). The phone tab bar has five
cells (Scores, Standings, Playoffs, Teams, More) and the header six links (Scores, Standings, Playoffs, Teams,
Leaders, JV; DESIGN §33). In the volleyball build, while the club season is its home, the header gains a seventh,
"Club season", and the More sheet a first row for it, above the reader's team (DESIGN §40.4). After hydration Scores, Teams and Playoffs follow the league you are
looking at or have chosen (Teams to that league's tables, `/teams#<league>`). `/clubs` is in
neither: it is linked from `/teams`, from the Roster section of every team page and from `/about`.
`/club-calendar` is not in the nav either: it is linked from `/clubs`, from every club page with an event and,
in the volleyball build, from `/club-season`, which it links back.
`/tournaments` is one row of the phone bar's More sheet (last season's results are on it, DESIGN §58), and the home page points to each live
event's edition around its dates; each festival club this site has a club page for is linked from that page, and the
club calendar links an entry that is an edition here to its page (field hockey only; DESIGN §57).
Nor is `/commits`: it is linked from `/teams`, from `/about` and from the roster of every team page
with a committed player. Nor is `/recruiting`: it is linked from `/teams`, `/clubs`, `/commits` and the roster of every
team page with a listed player. The `/clubs`, `/clubs/[slug]`, `/commits` and `/recruiting` rows hold for every high
school build, each from its own `data/<sport>/` files (volleyball since 2026-11-13, soccer and basketball since
2026-11-21); the VAL's middle school build renders them as 404s, and `/club-calendar` is field hockey's and volleyball's.

## How data flows

```
MaxPreps ghost API    ──┐
si.com (SBLive)       ──┤
scval.com PDFs (live) ──┼──► scripts/refresh/fetch-data.ts ──► data/field-hockey/snapshot.json ──► next build ──► static site
data/field-hockey/official/*.json  ──┤     (lib/pipeline/*)         data/field-hockey/snapshot.meta.json   or vite build (vinext)
cifccs.org / VNN .ics ──┤                              data/field-hockey/claims.json (read by the next run only)
cifsshome.org         ──┘  (cross-check only)
```

1. **`scripts/refresh/fetch-data.ts`** is the cron entry point, a thin CLI over `lib/pipeline/` (see
   `docs/DATA-SOURCES.md` for every endpoint, JSON path and gotcha). It runs a **131-request
   MaxPreps sweep**: 1 bootstrap, 14 league metadata checks, 14 standings tables and 102 team
   schedules, at most 3 at a time and at least 500 ms apart. There are 15 divisions, but North
   County's Valley division has no MaxPreps table, so its metadata and table are never requested
   (never a `/leagues/null/v1` URL) and its cross-check is reported as skipped; the Southern Section
   independents have no MaxPreps table either, so only their five schedules are read. Failures are scoped, so one league
   never blocks the others:
   - **Run abort** (exit 1, nothing written, the previous snapshot and claims file stay): the season ids changed,
     the league or team registry is inconsistent, the assembled snapshot fails validation, or
     there is a systemic outage (under 80% of the previous game count, 60% or more of the feeds
     failed, or every league frozen).
   - **League freeze**: one league's data cannot be trusted (a league page moved to another
     season, half its team feeds failed, or counted finals suddenly dropped by 3 or more). That
     league's games and table come from the previous snapshot, with its reasons published on the
     site, and the other leagues publish fresh.
   - **Source stale**: one source failed (a MaxPreps standings table, a team feed, an official
     PDF, an official-schedule revision check, si.com). Its previous contribution is carried, the
     league is marked partial and a `SourceStatus` row says so, never a blank section.

   Official schedules come from three places: SCVAL's two PDFs are parsed live; BVAL, PCAL and
   MCAL fixtures are bundled under `data/field-hockey/official/` (validated at load) and each run only checks
   upstream by hash, never applying a change on its own. The EAL has no official schedule at all:
   its league games are the games MaxPreps marks as league games, and "a league result is missing"
   means a game MaxPreps counts for the league, dated before today, with no counted result (the
   umpires' grid for the EAL, which equalled MaxPreps' 30 league games on 2026-10-04, is a
   cross-check only and is never called official). The four Southern California leagues have none
   either: a Sunset league game is one between two Sunset teams inside league play, and a San Diego
   division game is one between two members of the division (the Section's 2026-27 League Alignment),
   whatever MaxPreps' flag says (`classification: 'membership'`). The same holds for the independents: a
   game between two of the five counts for their table, and every other game they play is non-league. Secondary sources (si.com, the two VNN
   `.ics` feeds, the CCS calendar and bracket poll) are optional and failure-tolerant. So is the
   third score cross-check, cifsshome.org (the CIF Southern Section's schedule-and-score widget, which
   carries every Section our teams play in): schools enter their own rows there, so it never
   changes a score; each run compares its scored rows with MaxPreps and lists every disagreement, every
   score MaxPreps lacks and every scored game MaxPreps has no contest for on `/about#cross-check`
   (`docs/DATA-SOURCES.md` §1.2a; `--no-cifss` skips it).
2. It writes **`data/field-hockey/snapshot.json`** (the full normalized `Team[]`/`Game[]`/`Standing[]`/
   per-league health/dropped contests/`SourceStatus[]`), **`data/field-hockey/snapshot.meta.json`** (counts,
   timestamps, a per-league summary: what the update-data workflow uses for its commit message and
   job summary) and **`data/field-hockey/claims.json`**, the claims file beside them. The pipeline keeps what
   each source says about a game as claims, one per source row, on fixtures of its own
   (`lib/claims/`), and the snapshot's games are folded from them, stage by stage. The claims file
   is the next run's starting point: a MaxPreps feed or another source that is not read is carried
   from it, while what is about the previous run itself (a frozen league, league health, the carried
   reports, slugs and content dates) is still read from the previous snapshot. The site, the
   snapshot loader and `next build` never read it (`docs/DATA-SOURCES.md` §4.2). With no claims file
   that matches the previous snapshot, a run seeds the claims from the snapshot.
3. **`next build`** (or `vite build` under vinext) reads the `data/` JSON files the read APIs
   import (`data/field-hockey/snapshot.json` via `src/store/season/snapshot.ts`, plus the files listed under "Local
   development") and prerenders every route — there is no request-time fetch, no database and no
   `searchParams` anywhere. "Today" for rendering purposes is always derived from the snapshot's
   `fetchedAt`, never `Date.now()`, so a given commit builds byte-identically no matter when
   `next build` runs.
4. Standings are **computed from game rows**, not taken from MaxPreps' own numbers — see "How
   standings are computed" below. MaxPreps' reported row is kept alongside for cross-check and
   shown as a flagged mismatch when the two disagree (visible on `/about` and on the standings
   rows themselves).

### The cron

`.github/workflows/update-data.yml` runs `pnpm fetch-data` on a schedule, **only in season**: twice
a day through the season (cron `0 14 * 8-11 *` and `0 5 * 8-11 *` — 7:00 AM and 10:00 PM Pacific
during PDT), and **once a week** since 2026-11-21, with the season over (cron `0 14 * 8-11 6`, Saturday
6:00 AM Pacific; owner decision: one more run, Nov 28, then the window closes). The crons are restricted
to Aug-Nov so they rarely fire out of season; the cron's months are UTC, and the last in-window run,
Nov 28 6:00 AM Pacific, is still November in UTC. A new season restores the two daily crons. A fire
outside the window stops at the workflow's own `window` job, before the checkout, the install and the
tests; its `SEASON_START` and `SEASON_END` are held to the sections' windows by
`tests/operations/workflows.test.ts`. The season itself is bounded by the scripts' own Aug 1 - Nov 28 Pacific window guard
(`inSeasonWindow` in `src/ingest/pipeline/steps/window-step.ts`, over the sections' season windows in
`src/catalog/leagues/config/sections.ts`; `fetch-player-stats` imports the same function): a run outside it exits without
writing anything. Right after `fetch-data` it runs `pnpm fetch-player-stats` (all 102 teams; see
"Player stats" below) and then `pnpm fetch-jv` (see "JV games" below), each allowed to fail without
stopping the run. It runs the refresh tests (`tests/refresh`; see "Tests") against what it just wrote; if they fail, it tests
again without this run's `data/field-hockey/jv.json`, then (keeping the new JV file) without this run's
`data/field-hockey/player-stats.json`, and only then without either, so a JV or stats file the tests refuse never
blocks the snapshot commit and never costs the other file's refresh (the job Summary says when a file
was restored). It then commits `data/field-hockey/snapshot.json` +
`data/field-hockey/snapshot.meta.json`, `data/field-hockey/player-stats.json` and `data/field-hockey/jv.json` **only where they changed**,
in one commit; `data/field-hockey/claims.json` goes with the snapshot, and when only the run's timestamp moved it is
reverted with it. The commit is what triggers
your hosting provider's rebuild — that's the entire point of the job, so it deliberately does not
carry `[skip ci]`. The job fails, and commits nothing, only on a run abort or when the refresh tests still
fails after this run's JV and stats files are restored; a frozen or partial
league still publishes (with its reasons on the site). After a successful run it opens or updates
one issue per official schedule revised upstream and one per league frozen in this run and the
previous one, never more than one open issue per title.

A manual **Run workflow** (`workflow_dispatch`) takes the same switches as inputs: `force` (run
outside the season window), `skip_sblive` (`--no-sblive`), `leagues` (`--leagues`) and
`accept_regression` (`--accept-regression`, for a finals drop you have checked is real).

For this to work on a deployed copy of this repo:
1. **Push the repo to GitHub** with Actions enabled.
2. Under **Settings → Actions → General → Workflow permissions**, select **"Read and write
   permissions"** (the job needs `contents: write` to commit the refreshed snapshot back to the
   branch — already declared in the workflow, but the repo-level default must allow it).
3. Connect your host (see "Deploy notes") to redeploy automatically on push to `main` — most
   static hosts do this without any extra configuration once the repo is linked.

### The festival refresh

`.github/workflows/update-data-festival.yml` keeps `/tournaments/festival/2026` (the 2026 National Hockey Festival, Nov 26-28, Naples,
Fla.) current while games are on: `pnpm fetch-festival` reads TourneyMachine into `data/field-hockey/festival.json`,
`tests/data/festival-file.test.ts`, `tests/ingest/sources/tourneymachine/feed-event.test.ts` and `tests/store/tournaments/festival-clubs.test.ts` run on it, and the
file is committed (`data: refresh festival <day> · <finals> of <games> games final`) only when its content changed.
Games start on the hour and last 55 minutes, so it runs every 10 minutes from 12 to 62 minutes after each slot ends
(:07, :17, :27, :37, :47 and :57 past the next hour, UTC crons; each run stops after a ~30-byte version check when
nothing changed upstream) and once more 2 h 15 min after each day's last slot. The crons are derived from the
festival's slots: `pnpm festival-crons` prints them for the committed file (`src/domain/tournaments/event-crons.ts`).
`tests/operations/workflows.test.ts` holds the workflow's lines to the derivation over a frozen copy of the slots as first
published (`tests/fixtures/festival/slots-2026.json`), so a slot TourneyMachine moves never fails the suite (which
also gates field hockey's Saturday refresh, ci and the deploy); instead the job's "Schedule drift check" step warns
on the run, with the lines to paste, when the fetched file's crons differ from the workflow's.

Each run first checks, with nothing checked out, that the Eastern date is Nov 26-28 and that TourneyMachine's
~30-byte version stamp differs from the committed file's `sourceVersion`; when they are equal the refresh job is
skipped, so a quiet run costs one tiny request. Any error in that check refreshes anyway. The job has its own
concurrency group, `update-data-festival`, so it never waits behind the other refreshes. A manual **Run workflow**
with `force` runs outside the dates and reads the whole feed whatever its version. Schedules run only from the
default branch.


### The Shooting Star refresh

`.github/workflows/update-data-shootingstar.yml` does the same for `/tournaments/shootingstar/2026` (Shooting Star Thanksgiving 2026,
Nov 27-29, Glen Allen and Midlothian, Va.): `pnpm fetch-festival --event shootingstar` writes
`data/field-hockey/shootingstar.json`, the festival's tests plus `tests/data/shootingstar-file.test.ts` run on it, and it
commits `data: refresh shootingstar <day> · <finals> of <games> games final` only on a content change, in its own
concurrency group. Its crons are `pnpm festival-crons --event shootingstar` over the slots as first published
(`tests/fixtures/shootingstar/slots-2026.json`). Like every scheduled workflow it runs only from `main` (DESIGN §37).

`.github/workflows/update-data-nitq.yml` keeps `/tournaments/nitq/2026-27` and its sites current through the qualifier season (DESIGN §49.8):
`pnpm fetch-nitq` reads each site playing within a fortnight from TourneyMachine's HTML pages, since the JSON feed is
closed for these tournaments (DATA-SOURCES §1.16d), into its entry in `data/field-hockey/nitq.json`, finding a site new
to the file in TourneyMachine's search; `--official` also reads USA Field Hockey's qualified-teams page into
`data/field-hockey/nitq-qualified.json` (DATA-SOURCES §1.16j). It runs every 10 minutes through each game day, reading only when a
playing site's version stamp moved, and daily through December and January to find newly posted sites and lists.
`tests/data/nitq-file.test.ts` runs on what it read, and it commits `data: refresh nitq …` only on a content change.

`.github/workflows/update-data-winterescape.yml` does the same for `/tournaments/winter-escape/2027` (the NFHCA Winter Escape Showcase,
Jan 15-17, 2027, Sanford, Fla.): `pnpm fetch-festival --event winterescape` reads TourneyMachine's HTML pages (the
tournament page and the four divisions shown; the showcase divisions are skipped; DATA-SOURCES §1.16i) into
`data/field-hockey/winterescape.json`; `tests/data/winterescape-file.test.ts` runs on it, and it commits `data: refresh
winterescape …` only on a content change. Its crons are `pnpm festival-crons --event winterescape` over the slots as
first published (`tests/fixtures/winterescape/slots-2027.json`): every 10 minutes from the first game's end to about an
hour after the day's last (DESIGN §54.5).

### Last season's club results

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
alone. The same folder holds the 2024-25 season (the 2024 Festival,
the 2025 Sunshine Showcase, NIT, regionals and NCC: `src/ingest/tournament-captures/rating-history-editions.ts`, DATA-SOURCES §1.16h) and
the indoor qualifiers of 2024-25 to 2026-27 (`src/ingest/tournament-captures/nitq-editions.ts`, §1.16g), captured the same way, the
qualifiers and the one regional posted as PDF sheets by `pnpm fetch-nitq-sheets` (DESIGN §71), and the National Indoor Festivals of Virginia Beach and
Ocean City (`src/ingest/tournament-captures/nif-editions.ts`, §1.16k; DESIGN §55), checked by `tests/data/nif-results-file.test.ts`; and since DESIGN
§68, the 2025 Winter Escape and clubs' own tournaments (`src/domain/club-rating/club-event-editions.ts`) and Junior Premier
Hockey's leagues (`src/domain/club-rating/jph-editions.ts`), read by `pnpm fetch-jph-results`: run it with `--edition jpil-2027`, then
`pnpm build-club-rating`, after each playing day until Feb 13, 2027. **Events still to capture: DESIGN §68.4.**

**A national club rating** (DESIGN §52, §53, §55, §60, §61, §64, §65, §66, §68, §69, §70, §71, §72, §73; where it stands, §66.4; against the 2026 NCC, §67), built from those games, the archive's, the indoor qualifiers' and the National Indoor Festivals' (weighed a quarter of an outdoor game, §55.3): the national club registry, `data/field-hockey/national-clubs.json` (§56),
ties each TourneyMachine team to a club by hand, and

```
pnpm build-club-rating                    # the latest season: data/field-hockey/club-rating/<season>.json
pnpm build-club-rating --season 2025-26   # another season
pnpm build-club-rating --check            # the forward-chain test: each event predicted from the season's games before it,
                                          # its win odds, and the rank ranges (about 25 s; --season 2025-26 for one season)
pnpm build-club-rating --odds u19 "WC Eagles" "Windy City"   # a championship game's win chances as of today
pnpm club-forecasts                       # freeze forecasts of the coming events' games, before they are played (§72.3)
pnpm club-forecasts --score               # how the frozen forecasts did
```

writes every ranked club of each age group, best first, with rank ranges, and names the clubs seen and not ranked with why (§73). A range is where a club stands today, as unsure as the games so far leave it
(§64.3, §65), not where it will finish. A club is rated by its championship side, or, before that side
has played, by its teams' average level plus what its depth (the teams it fielded at its two deepest events, averaged,
an indoor team counting 0.8 of an outdoor one and a second event not yet played as one team) expects of its best (DESIGN §60, §66). A team that keeps its name from one showcase or indoor event to the next carries part of its
level with it (§61). Since §70 the rating also reads 7v7 divisions, girls' and co-ed, and co-ed indoor ones, from U-14 up: they tell about a club's level and
not its depth, and 7v7 games count toward the four a club needs to be ranked (flagged `7v7` where it has too few others). No page shows it. A new event is added to
`src/domain/club-rating/rated-events.ts` (a 7v7, 6v6 or co-ed division with its `kinds`), and its new team names tied in `data/field-hockey/national-clubs.json` (`tests/data/club-rating-file.test.ts`
names any that are not, and any one-word name, such as "Thunder", tied at other events and not yet checked at this one).

**Rosters** (DESIGN §45): a division's `rosters` list a team's players as an organizer, a club or a report published
them, a name and a shirt number each, and only in a division whose `age` is U14 or older (open, adult, U19, U18, U16,
U14). The file check refuses a roster in a U12 or younger division, or in one with no age given; never add a grade,
school, position or contact.

### The weekly volleyball roster check

`.github/workflows/update-club-rosters-volleyball.yml` (2026-12-12; docs/MULTI-SPORT.md, club volleyball, item 2b) re-reads
the NCVA Girls Power League's rosters while the 2027 league's fill, and tells a person what the new copy turned up. It runs
Tuesdays at 10:23 UTC (2:23 AM Pacific): December 15, 22 and 29 and every Tuesday of January and February, 11 runs from
Dec 15 2026 to Feb 23 2027, and no other month in any year (the lines carry no year, so a later winter fires the same
dates until the fetch's league list is rolled, and finds nothing new). Its steps:

- `pnpm fetch-club-rosters:volleyball` (about 1,190 requests, a second apart: 20 to 25 minutes) rewrites
  `data/volleyball/club-rosters.json`;
- `pnpm moved-club-ties:volleyball --write` stores in the copy, as `staleCitations`, every problem that
  `src/ingest/club-rosters/moved-ties.ts` `checkCitations` (the one rule for "the copy backs this citation") finds with a citation of
  one of its rosters, by a tie of any status, kind for kind (the key is left out when there are none, so today's file is
  unchanged). The fetch writes no such list, so **run `--write` after a fetch you run by hand too**. It is for after a
  fetch (and for the pull-request skew below), never after a hand edit of `clubs.json`: it prints each entry it adds under
  a warning, and `ci` fails a pull request that stores an entry for a tie it adds or edits (below);
- `pnpm club-rosters-changed <committed> <refetched>` decides whether the copy changed. The fetch dates the read, so a
  week with no roster change still writes different bytes: the copy is judged by its content key (everything but
  `fetchedAt` and the dates in the notes, so the stored list and each team's `carriedForward` are in it: a team newly
  carried is a change, the same team carried the next week with the same `lastListed` and `since` is not,
  `src/ingest/club-rosters/club-rosters-change.ts`, as the festival fetch's key leaves out its read's time), and when only the dates
  differ the committed bytes are put back and nothing is committed. A league the source answered short for is refused:
  more than a tenth of the teams it listed in the committed copy (not counting those already carried there) are not
  listed now, absent or carried forward as `gone` (the fetch carries a dropped team that had players, so the count of
  teams would hardly move). A wave of rosters the source lists with nobody on them is not refused: that is clubs emptying
  their rosters for a new season, which the carry rule is for (owner decision, 2026-12-12); the commit line says how many
  were newly carried and why;
- **the gate is the whole suite**, `pnpm test`, on exactly the tree to be committed (the branch's tip and the new copy;
  3 to 5 minutes). Only a copy that passes is committed, so a commit by this workflow cannot turn `pnpm test` red on
  `main`. `tests/data/club-rosters-file.test.ts` asks the copy for every problem `checkCitations` finds to be stored, so a player
  who moved, a roster that spells her name otherwise, a team renamed or now another club's are recorded and committed,
  never refused; a tie a person adds that the copy does not back still fails, a stored citation excuses only its own kind
  (a stored `not-listed` never excuses a wrong club) and never the tie's own quote and fields, and a person who moves a tie
  runs nothing (a stored entry that is no longer a finding is allowed; the next weekly run drops it). Every test that reads
  the live copy asks only what holds of any copy the run can commit (`tests/support/club-rosters-expectations.ts`, which
  `tests/scripts/moved-club-ties.test.ts` also runs on copies built the way the run builds them). A red suite holds the copy, and
  the issue names the tests that failed;
- the two reports: `pnpm compare-club-rosters:volleyball` (a high school player a league roster lists who has no tie
  to that club yet) and `pnpm moved-club-ties:volleyball` (below), both written to the run's summary;
- the copy is committed (`data: refresh volleyball club rosters <day> · <teams and players, rosters changed>`) and
  pushed with the festival's retried push (pull with rebase, three tries) only when it changed and passed. A person or a
  merged pull request can change the ties during the half hour a run takes, so after a rebase that moved the base the
  run writes the stored list again (amending its commit when it changed), compares the copy with the new base's again (a
  refusal, or no change left, holds it: nothing to push) and runs the whole suite again: what is pushed has passed on
  exactly the tree pushed, and if the suite fails there nothing is pushed and the copy is held. Both reports then run
  again on that tree, for the summary and the issue. If the rebase dropped the run's commit because the branch already
  held the same change, the refresh counts as pushed and the summary and the issue say so (a stored list that then
  changed is a commit of its own, never an amend of the branch's commit);
- one issue, "Club roster check: volleyball" (`scripts/refresh/roster-check-issue.sh`, after `scripts/refresh/held-back-issues.sh`),
  found by its exact title in any state, is opened when a current tie's citation is not backed or a match waits for a tie
  (not for the ties resting on carried rosters, nor for past ties' stored citations), or when the copy was not refreshed,
  committed or pushed; only a run on the default branch writes it (a manual run on another branch reports in its summary
  alone); it is edited in place by every later run, closed with a comment by the first run that finds both reports
  empty, and reopened, never opened a second time, by the next run that finds something. The reports carry names from a
  public site, so the issue and the summary fence them with `scripts/refresh/fenced-block.sh` (a fence longer than any run of
  backticks in the text, control characters stripped, a long report cut on a line boundary, saying so).

When the fetch fails, the list cannot be written, the copy is refused as short, or the whole suite fails on it, the
committed copy is put back, nothing is committed, and the summary and the issue say why; the run stays green, as the
held-back refreshes do. It ends red only for a push that fails three times (the issue then says the refresh was committed
in the run but not pushed, shows the unpushed copy's reports, and does not close), a `git commit` that fails (said in the
issue the same way; it never closes it), a report that crashed, or an issue that could not be written. One skew this workflow cannot close: a pull request whose checks ran before the weekly commit and
that merges after it is a tree nobody tested. If it adds or edits a tie on a roster the commit changed, `ci` on `main`
goes red on `tests/data/club-rosters-file.test.ts` ("… not in staleCitations"); a person runs `pnpm moved-club-ties:volleyball
--write` and commits the copy (or fixes the tie), or waits for the next weekly run, which stores the citation.

**`--write` is no way past the suite.** A tie a person adds or edits that the copy does not back fails
`tests/data/club-rosters-file.test.ts`; `--write` run after that edit would store the citation and make the test pass. So
`--write` prints every entry it adds ("newly stored, so now excused from the test suite (N): …", one line per entry with
the player's name), and `ci`'s "Stale citations" step (`pnpm stale-citations-check --base origin/main`,
`scripts/checks/stale-citations-check.ts`, the rule `src/ingest/club-rosters/moved-ties.ts` `staleEntriesForEditedTies`) fails a pull request
that stores an entry for a tie source the same change adds or edits (its club, club team, status or the source itself),
and an entry the base already stored for a tie the change edits while that entry still excuses a finding (an edit to
another wrong club cannot ride on the old club's entry). It compares with the first parent of the pull request's merge
commit, so a tie edited on `main` meanwhile is not put on the pull request. An entry for a tie the change leaves as it
was is allowed: that is the skew above, the copy moved under the tie; so is an entry that excuses nothing now. After a
hand edit, fix the tie until the suite passes; never store its citation.

**When a refresh is refused, or fails every week.** The issue's first block says why and what to do:

- *Refused as short* ("… not listed now"). A short answer from the source, a list cut off for a week: do nothing; the
  next weekly run reads again. If it repeats because the league's event is really gone, or because the fetch's `LEAGUES`
  was rolled to a new season (the 2026 league's teams are then all "not listed now"), refresh by hand, check, and commit:

  ```sh
  pnpm fetch-club-rosters:volleyball
  pnpm --silent moved-club-ties:volleyball --write
  git show HEAD:data/volleyball/club-rosters.json > /tmp/committed.json
  pnpm club-rosters-changed /tmp/committed.json data/volleyball/club-rosters.json   # still prints refused: read its counts
  pnpm test
  git add data/volleyball/club-rosters.json && git commit -m 'data: refresh volleyball club rosters by hand'
  ```

  There is no per-league override: one hand refresh is the decision that the league's answer is real.
- *The fetch fails* every week with a 404 on a league's team list: the event is gone. Remove it from `LEAGUES` in
  `scripts/refresh/fetch-club-rosters-ncva.mjs` (and its ties' citations go `roster-gone` once a hand refresh is committed as
  above).

**A club renamed at the source.** The copy maps a league's club to its `clubs.json` record through `clubSlugs`, kept by
hand. The fetch keeps an entry only while a team of the copy (a carried one included) names the club, and prints the
entries it drops and the new names no record is mapped to; the commit line and the issue say "N club names no longer in
the league: …; M new club names with no record mapped: …". The ties on the renamed club's teams turn up as
`club-differs`, whose row names the team's club now and says whether that name is mapped to no record (the club renamed,
or a new club) or to another record. The remedy is a hand edit: add the new name (`"tm2-<club name>": "<slug>"`) to
`clubSlugs` in `data/volleyball/club-rosters.json` and commit it; the copy then holds a team of that name, so the suite
passes, the next fetch keeps the entry, and the next `--write` drops the stored `club-differs` entries the map now backs.

**The first weekly run commits once** even if no roster changed: the 2026 league's note in the committed copy was edited
by hand (its count of second rows), and the fetch writes the note again. The content key keeps the notes' words (only
their read dates are left out), so that one week reads as a change; every week after that with no roster change commits
nothing.

The workflow writes no tie: a person adds or moves each one in `data/volleyball/clubs.json`. It has its own concurrency
group (`update-club-rosters-volleyball`), `contents: write` and `issues: write`, and needs no secret but the default token.
The file is under `data/volleyball/`, so a commit of it builds the volleyball Worker and no other; no page imports or
reads it, so the site it builds is the one already live.

### The NCVA league refresh

`.github/workflows/update-data-ncva.yml` (2026-12-12; docs/MULTI-SPORT.md, club volleyball, item 8; DESIGN §42) keeps the
volleyball build's club season current: twice a day it reads the 2027 NCVA Girls Power League (TM2Sign event 2585,
Jan 9 – May 23, 2027) whole with `pnpm fetch-ncva`, and commits `data/volleyball/ncva-power-league-2026-27.json` only
when a fact of the file changed (`ncvaContentKey`: everything the file holds but the read's time, so a fact no page shows,
such as a court or a label, counts too). The commit is the deploy: it is under `data/volleyball/`, so Workers Builds
rebuilds the volleyball Worker and no other. The file's "as of" time (`fetchedAt`) is the time of the last read that
changed a fact, not of the last read: a read that changed nothing writes nothing.

**The registry.** `src/domain/club-season/ncva-events.ts` holds two entries: `power-league` `archive` (event 2136, the finished 2026 league,
the committed `ncva-power-league-2025-26.json`) and `power-league` `current` (event 2585, the 2027 league, ages 14s to
18s). The current entry has **no file yet**: its results are not public (on 2026-12-12 its flag was off, its age groups
`[]` and its matches 0, DATA-SOURCES §1.18), and no 2026-27 file is committed before they are. A current entry may have no
file (`ncvaFileMayBeAbsent`): the loader (`src/store/club-season/ncva.ts`) skips it, so the pages, the join and the sitemap show the
archive alone until the first file lands, and the tests allow it (`tests/data/ncva-file.test.ts`, `tests/architecture/season-names.test.ts`).
An archive entry's missing file still fails the build, and so does a missing `data/volleyball/`.

**What a run does.** Two fixed lines a day, 13:20 and 07:20 UTC (5:20 AM and 11:20 PM Pacific standard time), months
December to May. A "League window" job, with nothing checked out and no permissions, lets a run through only before
`2027-05-24T12:00:00Z` (the 07:20 run on May 24 is the night read of May 23, the league's last day) and only on the default
branch. After that date every run reads nothing, prints a warning ("NCVA league window passed") and says so in its
summary, until a person turns the registry and the date over (below). Then `scripts/refresh/ncva-refresh.sh` runs the fetch (no
`--event`: the registry's current entries, never the archive) and decides from the fetch's `--status` file and git, never
from its log, which holds the source's names. On a file that changed it runs **the gate** (`scripts/refresh/ncva-gate.sh`): the
whole suite (`pnpm test`), then the volleyball Worker, the build Workers Builds deploys, and the four checks ci's
volleyball job runs on it, with ci's env (`SCVAL_SPORT=volleyball`: `pnpm build:cloudflare`, `assert:vinext --cloudflare`,
`assert:budgets --vinext`, `assert:copy --vinext`, `assert:text-runs --vinext`). It
puts back whatever it does not commit. The gate is the suite and the volleyball Worker with those four checks, and nothing
else: it does not run the typecheck, the lint, the smoke test or the axe pass, so it does not stand in
for everything ci would have caught (below). The workflow commits the event file (`data: refresh NCVA <day> · a fact of
the file changed · power-league 2026-27: <scored> of <matches> matches scored`; `<day>` is the Pacific date five hours
before the run's start as the window job read it, so the night read, 00:20 PDT from Mar 14, is dated the league day it
follows, however long the gate took) and pushes it with the festival's retried push (`scripts/refresh/ncva-push.sh`: pull with
rebase, three tries, never a force; the gate again, once, after a rebase that moved the base, with `pnpm install
--frozen-lockfile` first when the rebase changed `package.json` or `pnpm-lock.yaml`; a base that moves again after that
gate holds the push), writes the run's summary and keeps one issue,
"NCVA league refresh" (`scripts/refresh/ncva-refresh-issue.sh`). Its own concurrency group is `update-data-ncva`; its permissions
`contents: write` and `issues: write`; no secret. One bound, `SUITE_TIMEOUT` (25 minutes, ci's test job has 20), holds
the suite in every gate, and `BUILD_TIMEOUT` (25 minutes) the Worker and its checks. The refresh step's timeout (130 minutes) fits the
fetch and two gates (the whole read, then the withdrawal alone, below); the push step's (70) fits one install and one
gate; a test ties them together.

**What the NCVA withdraws leaves the site on the next build, and only that skips the gate.** A read that finds a public
flag turned off (the fetch's status: an event `written` with `flagsTurnedOff` above 0; its exit 3 alone decides nothing)
writes the file without those results, and the fetch also writes that event's *withdrawal alone*: the committed file with
just the newly withheld results and standings taken out and the flags as the source now has them, nothing else of the read.
If the gate passes on the whole read, the whole read is committed (`flag-off`). If it fails, the whole read is held, the
withdrawal alone is gated, and it is committed and pushed whatever that gate says (`withdrawn`): holding it back would keep
withdrawn results published. New scores, new or renamed teams and rows whose club is unmapped wait for the next run's
gate, and the issue says so. The same holds per event file with two current events: another event's new read waits, and
another event's refused read never holds a withdrawal back. After a rebase, a failed gate (or a base that moved again)
pushes the withdrawal alone and nothing else, unless the withdrawal's event file itself changed on the branch during the
run: the withdrawal alone was built from the file as checked out and would undo that change, so nothing is pushed and the
next run reads again. When a gate failed on what went out, and no later gate passed on the tree pushed, the issue says
the branch may be red until a person fixes it. A failed, empty or cut answer, a server error or an answer that does not parse fails the read
(the flag is read as a strict boolean), so it is never taken for a withdrawal. If the volleyball build itself fails, the
deploy fails and the site keeps the old pages until that is fixed.

**What is not gated.** The typecheck and the lint (ci's gates job), the smoke test and the axe pass are ci's, and a commit pushed with the workflow's token starts no ci run. A failed deploy shows as
the Workers Builds check on the commit (the commit's checks on GitHub, and the Cloudflare dashboard's build log); nothing
else reports it.

| The run finds | It writes | The run ends | The issue |
|---|---|---|---|
| the flag never on (today) | nothing (one request) | green | closed (or never opened) |
| the flag on, no 14s–18s age group listed yet | nothing (two requests) | green | open: the NCVA turned the results on before listing the age groups |
| no fact of the file changed (only the read's time) | nothing: the file is byte for byte as committed | green | closed |
| a fact changed, the gate passes | the file, committed and pushed | green | closed |
| a fact changed, the gate fails or times out | nothing: the file is put back | green | open, with the gate's failure |
| a flag that was on turned off, the gate passes on the whole read | the file, committed and pushed | green | open, naming the flags by id |
| a flag that was on turned off, the gate fails on the whole read (or another event's read was refused) | the withdrawal alone, committed and pushed whatever its own gate says; the rest waits | green | open; "the branch may be red" when the gate failed after the rebase, or on the withdrawal alone with no passing gate after a rebase |
| a round never public (its flag off since the league began) | as above, its results left out | green | no issue for it: the summary lists it |
| the fetch fails or times out, or reads no event, or gives an outcome the script does not know | nothing: the old file stays | green | open, with the fetch's last lines |
| the fetch refuses the read (a scored match dropped, more lost than a live season loses) | nothing | green | open: a person reads it and reruns by hand (below) |
| the push held after a rebase (the gate or the install before it failed on the rebased tree, or the base moved again after the one gate; a withdrawal goes out alone instead, unless its event file changed on the branch during the run or its withdrawal alone could not be made) | the commit stays in the run only | green | open, with the reason |
| the rebase conflicted (a person committed the event file during the run) | nothing pushed; not retried | green | open: the branch's file stands, the next run reads again on top of it |
| the push rejected three times | the commit stays in the run only | red | open |
| past the last day, or a manual run on another branch | nothing: the refresh job is skipped | green (a warning past the day) | untouched |

**The issue.** One issue, its kind in a marker at the end of its body (the last marker is the one read, and `<!--` in the
fenced reason is broken first, so no name can forge it). Only an issue the workflow's own identity opened is written; an
issue a person opens under the same title is left alone. It opens on a failure, a hold, a refused read, a flag that
turned off in this run or a push that went wrong; a round that was never public opens nothing. While it is open, a new run
of the same kind edits its body; a different kind (worse, or new) also comments, which notifies. A run that ends clear
closes it with a comment. A person may close it: the same kind again, run after run, leaves it closed, and a different
kind reopens it. A clear run also marks a closed issue `clear` (an edit, no comment), so the next finding of any kind,
the old one included, reopens it and notifies.

**The first file.** The workflow lands before the NCVA makes the results public; its first run after the flag turns on is
the first fetch and publishes the file once the gate passes on it. A person can make that first fetch by hand instead, or
check one, from the repository's root on an up-to-date `main`:

```sh
pnpm fetch-ncva --dry-run --capture /tmp/ncva-2585.json   # what the read would write; nothing written (about 5 minutes)
pnpm fetch-ncva                                          # writes data/volleyball/ncva-power-league-2026-27.json
pnpm test                                                # the gate's first half
SCVAL_SPORT=volleyball pnpm build:cloudflare             # its second, the Worker, then each of these with SCVAL_SPORT=volleyball:
                                                         # pnpm assert:vinext --cloudflare, assert:budgets --vinext,
                                                         # assert:copy --vinext, assert:text-runs --vinext; look at /club-season
```

What to check on that first file, by hand or in the first run's summary and commit:

- the run printed `private` (flag still off: nothing to do) or wrote a file; `--status <file>` says the same as JSON;
- the age groups are the 14s to 18s, and, for a run that committed, the counts in the commit line are plausible for the
  first weekend (some matches scored, the rest not). A held run commits nothing and has no commit line: its summary and
  the issue give the reason;
- the sets the fetch prints with a side over 99 (a typing error at the source, printed "score mistyped at the source");
- the gate passes. The first 2026-27 file, and every later one, is committed only once every 2026-27 citation in
  `clubs.json` resolves to a team at the tie's club (`tests/domain/clubs/club-teams.test.ts`, "no exemption"): one row the NCVA has
  not listed, or one club name `clubSlugs` does not map, holds every result of the season until a person settles it,
  and the issue names it. If `tests/domain/clubs/club-teams.test.ts` fails, a tie in `data/volleyball/clubs.json` cites a row of the
  new file that does not hold: either no team of the event file has that row (the first 2026-27 file must hold the 10 rows of
  event 2585 that 36 citations in `clubs.json` cite; a row the NCVA has not listed yet is a wait, a row it renumbered is a
  citation to correct), or the row's club does not map to the tie's club (add the club's TM2Sign name to `clubSlugs` in
  `data/volleyball/club-rosters.json`, run `pnpm fetch-ncva --rejoin`, no request, and `pnpm test` again, and commit
  both);
- a refused read (exit 1, the reason printed): look at the dropped scores or the losses it lists, and if the source
  really changed them, run `pnpm fetch-ncva --allow-dropped-scores` or `--allow-losses` once, then the gate, and
  commit. Exit 3 means written with a flag that was on now off: the issue lists the event or round by id.

The fetch's log, which the run prints with workflow commands stopped and the summary and the issue show fenced, carries
the source's text unsanitized in one more place: `runCli`'s `FAILED: <message>` line (`scripts/lib/cli.ts`), which is safe
only because of that stop and that fence. The run's one annotation for a flag turned off is a `::warning` that
`scripts/refresh/ncva-refresh.sh` prints after the log, from the status (event ids and counts, each checked as digits).

A person who commits the event file by hand while a run is in progress (07:20 and 13:20 UTC, up to about three hours at
worst) makes that run's rebase conflict: the run pushes nothing, says so in its summary and the issue, and does not
retry; the hand-made file stands and the next run reads the source again on top of it.

**Turning the season over.** For the 2028 league: a new `current` entry in the registry (and the 2027 one becomes
`archive` when the build rolls, "Rolling a build to a new season"), and `NCVA_READ_BEFORE` in the workflow moved to the
day after the new league's last day. Once the 2027 entry is `archive`, neither the workflow nor a plain `pnpm fetch-ncva`
reads it again (both read only `current` entries): its file under the archive's name is fetched by name, `pnpm
fetch-ncva --event power-league --season archive`, and the plain `pnpm fetch-ncva` reads the new current event. Rewrite the NCVA block of `tests/operations/workflows.test.ts` with them: it hard-codes the 2027
dates (it reads the last `event_dates` entry from the captured event 2585 record) and the event-2585 fixture its refresh
tests run on.

### Self-hosting the cron

If you're not using GitHub Actions, run the same commands (`fetch-player-stats` and `fetch-jv` are
optional, hence `|| true`) from any scheduler that can reach the internet on your host, twice a day
during the season:

```cron
0 7,22 * 8-11 * cd /path/to/scvalfh && pnpm fetch-data && (pnpm fetch-player-stats || true) && (pnpm fetch-jv || true) && pnpm build
```

Or by hand, any time:

```bash
pnpm fetch-data   # refresh data/field-hockey/snapshot.json, data/field-hockey/snapshot.meta.json and data/field-hockey/claims.json
pnpm build        # rebuild the static site from the new snapshot
pnpm start         # or redeploy the .next output to your host
                   # (vinext: pnpm build:vinext && pnpm start:vinext, or pnpm deploy:cloudflare
                   # for the Worker; see "Deploy notes")
```

Flags on `fetch-data` (`pnpm fetch-data --help` prints them, as does the header of
`scripts/refresh/fetch-data.ts`):

| Flag | Effect |
|---|---|
| `--fixtures <dir>` | run entirely offline against a manifest-driven corpus (see "Corpus and capture") |
| `--variant <dir>` | with `--fixtures`, overlay a variant corpus on top (repeatable) |
| `--capture <dir>` | live run that also records every response into a new corpus at `<dir>` |
| `--leagues scval,bval` | fetch only these leagues; the others are carried from the previous snapshot, frozen |
| `--accept-regression bval` | skip the finals-regression guard for these leagues, this run only |
| `--discard-previous` | start from nothing when the previous snapshot cannot be loaded. Without it such a run stops and writes nothing, because it would carry no league forward and could not see a final that went missing. A previous snapshot of another season is never carried, with or without the flag |
| `--out <path>`, `--dry-run`, `--fetched-at <iso>` | write elsewhere (the meta file and the claims file go beside it: `<name>.meta.json`, `<name>.claims.json`, or `claims.json` for a `snapshot.json`); validate and report without writing (captures included); pin the run's stamp |
| `--force` | bypass the Aug 1 - Nov 28 season-window guard |
| `--no-sblive`, `--sblive-full` | skip si.com; or also read every si.com team page (manual, never the cron default) |
| `--no-official` (alias `--no-scval`), `--no-ccs`, `--no-vnn`, `--no-cifss` | skip individual secondary sources (`--no-cifss`: the cifsshome.org cross-check) |

The fetch scripts (`fetch-data`, the other `fetch-*` scripts, `build-history` and
`discover-season`) identify themselves with one descriptive User-Agent that carries a contact
address (`POLITE_USER_AGENT` in `src/ingest/sources/http.ts`; si.com, which refuses a non-browser one, gets
a browser User-Agent instead). The club-roster fetches are apart: volleyball's sends it (since
2026-12-06, through `src/ingest/sources/http.ts`), soccer's reads through a local browser, basketball's two send
Node's default and field hockey's a browser's. Set `SCVAL_CONTACT=<email>` in the scripts' environment to put your
own deployment's address there. Only the scripts read it, at fetch time: it is not a build-time
file override, and the build and the site never use it.

### Corpus and capture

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

### Official fixtures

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

### Postseason bracket files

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

### Rosters

`data/field-hockey/rosters.json` holds every team's player list — name, jersey number, grade, position(s),
height and captain flag, whatever the coach entered on MaxPreps — built by `pnpm fetch-rosters`
from the 102 MaxPreps roster pages (every registry team, all nine leagues and the five independents; one entry per team) and
committed, like the history file, rather than refreshed by the cron (rosters change a few times a
season; run it by hand or weekly). The page encodes each athlete as a 38-element positional array (37 until
MaxPreps added `isClaimed` in November 2026; the parser reads both layouts and nothing else; since MaxPreps moved the page to the Next.js App Router, found 2026-12-12 when every roster read of that day's refresh failed, the same `pageProps` is read from the page's flight stream, `self.__next_f`, where there is no `__NEXT_DATA__`), so
`src/ingest/sources/maxpreps/roster.ts` decodes it with MaxPreps' own column list and cross-checks every
row against the page's rendered table, failing the team rather than publishing a wrong grade beside
a name. Blanks are `null`, never guessed; soft-deleted rows are dropped; the "null Player #4" rows
MaxPreps' stat entry creates for a number nobody is rostered under read "Player #4" unless another source names her (docs/DATA-SOURCES.md); a team whose fetch fails
keeps its previous rows with `status: "carried-forward"`. Failures are scoped to the team, and
`--leagues scval,bval` scopes a run to leagues, as `fetch-data --leagues` does: a league outside the
run keeps its previous rows, and one league failing never stops another being read. A team no run
has covered yet is `status: "pending"` (nothing fetched, nothing claimed): the file was seeded that
way for BVAL, PCAL and MCAL until the first run read them. The previous file is salvaged row by
row: a row that no longer validates on its own (a slug gone from the registry, a changed id or
division, a broken status) is dropped and named in the log, and that team alone has nothing to
keep: `pending` if the run does not cover it (the league line says so and the run exits 1), `error`
if the run covers it and the fetch fails. A previous file from another season is ignored as if
absent (last season's rows are never kept or carried forward), and one that is not JSON stops the
run: exit 1, nothing written. A file with fewer teams than the registry still counts; the teams it
lacks are pending.

`data/field-hockey/rosters-enrichment.json` is what other public sources add to that — the schools' own
athletics-site rosters, one roster PDF, school and local papers, MaxPreps career and JV pages —
gathered by hand and joined on the MaxPreps athlete id. It has one entry per team (102): SCVAL was
swept on 2026-10-02 and BVAL, PCAL and MCAL on 2026-10-03; the six EAL entries (2026-10-04) hold
recruiting profiles only, with no coaches or sources, until someone sweeps the schools' athletics
sites; so do the 53 Southern California entries (2026-10-06), so those teams' pages say we have not
checked other public sources. On 2026-10-12 the schools with ungraded rows were swept for grades
alone (MaxPreps' career and earlier-season pages, then school athletics sites, papers and news);
heights, numbers, positions and coaches are still not swept there. On 2026-10-07 `data/field-hockey/rosters.json`
holds 1,702 players, on 88 of the 102 teams (BVAL and MCAL were re-read that day: Marin Academy's 18
players now appear on MaxPreps, Westmont gained 3 and Tamalpais lost one; 1,682 on 87 teams on
2026-10-06, when the three independents' were read: Glendora 19, Harvard-Westlake 25, Thousand Oaks 21). On 2026-11-13
every roster was read again (the roster reader had been failing since MaxPreps added a column; see DATA-SOURCES
§1.1j): 1,803 players, on 90 of the 102 teams. The overlay was reconciled with it by hand that day: coaches had entered 48 of
the grades it supplied, each the same value, so those notes went; four players' records changed (a name spelled
differently, a jersey, a position, a grade), two rows left MaxPreps (one a duplicate whose record moved to the
player's other row), one profile accepted only while a row had no grade was unlinked, and six JV-list players
who joined their varsity rosters took their recruiting pages with them (the file's 2026-11-13 reconciliation note lists each). The
rows MaxPreps added that day were swept for recruiting pages and clubs on 2026-11-26 (75 rows at 22 schools,
Sobrato's 20 having been searched on 2026-11-13): 19 pages for 14 rows and club ties, each re-opened by an
independent refuter; they have not been swept for commitments. The same day Marina's and Newport Harbor's 40
listed players were searched by the same rule (a page must name the school, as they have no grade): 15 pages for 13
players, shown on their listed rows, and VCRD ties (in `clubs.json`'s memberships, by person: since 2026-11-26
each listed player is a registry person) and shown on their rows and VCRD's page. Every entry lists
what was looked at. What a team with no MaxPreps players may say about other sources is recorded
per team (`otherRosters`: `none`, `partial` with what the source lists and a link, as for Marin
Academy's first-name-and-initial list, or `listed`: a source's whole current varsity list, transcribed as
written (a name and position, and a number, grade, height or captain's mark where the list gives one), which is the
team's roster while MaxPreps lists nobody, shown under its own note and link ("The rosters the pages read", below), as for
Marina's athletics site and Newport Harbor's team site since 2026-11-26, and since 2026-11-28 Serra's boys basketball
and Sacred Heart Cathedral's, Hillsdale's and Scotts Valley's girls soccer, and since 2026-12-05 Saint Francis' girls
soccer, from the roster graphic its team Instagram posted (21 players with positions; the post's numbers and grades are
kept in the team's notes, as a listed player has no field for them, and its coaches are the team's; since 2026-12-22 the list is
read from the school's own page instead, 20 players with numbers, grades, positions and heights), and since 2026-12-15
Santa Cruz', King City's and Castilleja's girls soccer, from the team's own Hudl roster (owner decision that day: a Hudl
roster is the list while MaxPreps lists nobody where its class years are all current ones, as Hudl copies a roster into
the next season; 22, 19 and 16 players with numbers, class years read as grades, and positions where given; Castilleja's
Aria Feitelberg, class of 2026, a graduate Hudl carried over, is left out), and since 2026-12-19 Harbor's girls
volleyball by the same rule (owner's word that day; 15 players, classes of 2027 to 2029; eight of them, found on NCVA
club rosters, now carry their club ties and the club-person records they had are theirs), and since 2026-12-18 St. Ignatius' girls
soccer, from the team's own SportsRecruits page (owner's word that day: build a roster where 10 or more players are
found with high probability; 15 returning varsity players with class years read as grades, each confirmed on her own
profile and on the school's 2025-26 roster; see the 2026-12-18 entry under "Girls soccer and boys basketball:
recruiting"), and since 2026-12-19 Sacred Heart Prep's and Aptos' girls soccer, lists this site put together
(`assembledHere`; owner's decisions that day: ten players at SHP and fifteen at Aptos whom game stories, the school
paper, last season's roster and the players' own pages place on the team; its summary says on the page that the list
is put together and why; same entry), and since 2026-12-22 Notre Dame Belmont's, Christopher's, Westmont's and The
King's Academy's girls soccer the same way (15, 13, 15 and 10 players; "2026-12-22 (owner's ask): five soccer teams with
no roster" there) and five field hockey teams' (Fountain Valley 14, Bonita Vista 11, Fallbrook 10, Monterey 8, Santa
Catalina 6; "Partial lists for field hockey", below). Since 2026-12-23 Riordan's girls soccer (18 players) and Scotts
Valley's girls volleyball (13) are read from the schools' own pages. A list put together here is read as its own source, `assembled-roster`, never as the
school's: each row names only the player and the page that places her, and every grade and position is a
`listedFills` entry with its own page, kind and, for a grade worked out from another season, `derived`; Overfelt basketball's four names and,
since 2026-12-22, Palo Alto girls soccer's six and Silver Creek field hockey's three are `partial`); a team without it says "we have not checked other public sources" rather than claim there are none.
Separately, every team of the four recruiting builds records where its school publishes its own varsity roster
(`schoolRoster`, owner decision 2026-11-28, swept that day): the page's URL, the season it shows (an older season
or none is kept and said), whether it lists anyone yet (`listsPlayers`), or `none` with what was looked at. Of 418
teams, 152 have a page (122 for the current season, 28 of them set up with nobody on it yet) and 266 none. It is
where to look the day MaxPreps empties a roster; it is never rendered and never a source of names on its own. By default the overlay only fills a blank; where a source disagrees
with MaxPreps, MaxPreps stays and the disagreement is recorded; where sources disagree with each
other on a grade MaxPreps leaves blank, the grade stays blank and each source is recorded the same
way, under the player's `conflicts`. A person can say otherwise in three ways, each recorded with its reason. Since
2026-11-21 a grade conflict may be marked `rosterBehind`: the cited page shows that MaxPreps' roster still carries
last season's grade, so `other` is exactly `kept` + 1 (one such conflict a player, on a grade MaxPreps shows). Since
2026-12-05 the roster shows the corrected grade, marked †, and prints MaxPreps' own beside the row as the
disagreement; a class year a profile, club-tie or commitment source states may be either grade's ("Girls soccer and
boys basketball: recruiting"). Since 2026-12-05 a conflict on any field may be marked `preferred`, with a `note`
saying why the cited page is the right one: the roster shows the page's value and prints the list's own as the
disagreement, for as long as MaxPreps shows the value it was marked against (`kept`); once MaxPreps changes it the
mark lapses, the list's value shows again and `pnpm roster-drift` says a person should re-read it. And a team may
name which list its roster is read from (`listOfRecord`, below). A conflict may also cite, for a grade only, a
player's recruiting profile (`recruiting-profile`) or a scouting site's page for the player (`scouting-site`), two
kinds that never fill a value. Every value carries its source URL, kind and a confidence.

**Grades for a school list's players (`listedFills`, since 2026-12-13).** The overlay's records are joined on a
MaxPreps row, so a player only a school's own list names (`otherRosters` `listed`) had nowhere to take a grade
from another page. A team's `listedFills` records one, by the list's own first and last name, with the same
`grade` shape (value, derived, kind, source, confidence, note); the loader refuses a name the list does not have
or names twice (`src/store/players/rosters.ts`), and `pnpm build-players` reads it as the overlay's grade for that
player (`src/ingest/player-registry/registry-sources.ts`), so it fills only a blank and a grade the list states is kept, the
recorded one becoming the disagreement (`tests/ingest/player-registry/team-rosters-build.test.ts`). First used for nine of Newport
Harbor's listed players, from the class years on the team's 2025-26 Hudl roster, the same day 17 MaxPreps rows
took a grade from their schools' Hudl rosters (San Dieguito Academy 16, Berkeley 1): 141 ungraded varsity rows
became 115 (docs/DATA-SOURCES.md §1.1j, 2026-12-13).

**Partial lists for field hockey (2026-12-22, owner's ask).** The owner asked for partial rosters for the field hockey
teams with none, made the way soccer's were ("2026-12-19 (CodeRabbit on #382; the owner's leads)", below). Ten teams
listed nobody. A list was put together where recent public pages place at least eight players on a team, and for Santa
Catalina on the owner's leads; a smaller find is recorded and not listed. Every page cited was read twice.

- **Fountain Valley, 14.** The players Baron News, the school paper, names in its two stories of this season's games,
  13 of them with the grade a story gives.
- **Bonita Vista, 11.** The ten non-seniors of MaxPreps' 2025-26 roster, four of them seen at the school this fall
  or winter (the Crusader, the school paper; MaxPreps' 2026-27 soccer and basketball rosters), and Makena Edwards, whom
  the Crusader has as a freshman on varsity. Two grades are blank, as MaxPreps and Hudl give different classes.
- **Fallbrook, 10, and Monterey, 8.** The non-seniors of MaxPreps' 2025-26 rosters. No free-to-read page names either
  team's players this season, and each list says so on the page. Monterey's Rory Wilson is one record with the JV
  soccer row, which has the same MaxPreps career (`player-identity.json`).
- **Santa Catalina, 6.** The players John Devine of the Monterey Herald names in three posts on X about this season's
  games, all the owner's leads. The owner decided the same day that such a post may be cited: a post by a reporter named
  in `src/domain/clubs/reporter-posts.ts` (Devine alone so far, each one added on the owner's word) may place a player on a
  list put together here, by the post's own address, and a game's result in the fixture ledger may cite one (Santa
  Catalina's three, docs/DATA-SOURCES.md §4.1). The build refuses any other social media there, and the rule for
  club ties and commitments is unchanged. Five of the six are one record with their soccer row, which gives the grade.
- **Silver Creek, `partial`.** The league's 2026-27 all-league list names three players; the page says who.
- **No list: San Pasqual, Del Mar, Chaparral, El Capitan** (`none`). San Pasqual has one player, from a 2024-25
  roster, the others nobody. Each team's notes in the file say what was read.
- **Not used:** stories only a subscriber can read (the Monterey Herald's weekly preps notes, the San Diego
  Union-Tribune's preseason story), The Village News, which refuses automated reads, any other social media, and names only a
  recruiting page or an undated Hudl list gives.

**The rosters the pages read (since 2026-12-05).** No page reads MaxPreps' capture, a school's list or the overlay's
values directly. `pnpm build-players` builds `data/<sport>/team-rosters.json` from the player registry and those
files (`src/ingest/player-registry/team-rosters-build.ts`; the contract is `src/domain/players/team-rosters-schema.ts`), and
`src/store/players/rosters.ts` serves it: one varsity and one JV squad per team, each row a registry person (keyed by her
`playerId`; MaxPreps' unnamed "Player #11" and a name two players of one list share are rows of nobody, keyed
`row:…`). Each squad is read from a *list of record*: for varsity, MaxPreps where it lists anyone, else the school's
own list (`otherRosters` `listed`); for JV, whichever of MaxPreps' JV page and the school's JV list names more
players once the varsity players are taken out, the school's on a tie. The other list, and what a person recorded
in the overlay, fill what the list of record leaves blank and are printed as disagreements where they differ. A
player a list names twice is one row, and what her second row says differently is printed as the list disagreeing
with itself; a player on the varsity squad is never also on the JV one; a row a school
source marks JV on a MaxPreps varsity page that carries the whole program (Los Gatos) is on the JV squad. Where a
team's MaxPreps roster is the worse one, a person says so in the overlay, per team and level:

```json
"listOfRecord": { "varsity": "school", "basis": "MaxPreps lists last season's 14; the school's page lists this season's 22 (read 2026-12-05)." }
```

Four varsities are set so: Scotts Valley girls soccer (2026-12-05), and since 2026-12-23, by the owner's decision that
the school's list is the roster where MaxPreps lists very few players and the school's is more complete, Everett
Alvarez girls volleyball (the school's 14 players, MaxPreps' one), KIPP San Jose Collegiate girls volleyball (12, nine)
and St. Francis of Watsonville girls soccer (13, nine). Each of the three school lists names everyone MaxPreps does.

(`varsity` and `jv` each `maxpreps` or `school`; a list that names nobody is not taken, and the build warns.) MaxPreps'
rows then fill and disagree as the school's would have. A school's list is one thing to the build whichever file it
was transcribed into (`src/ingest/player-registry/school-lists.ts`): a varsity list (`otherRosters` `listed` in the overlay) and a JV
list (`jv-rosters-school-sites.json`) are read as the same rows under the same rule, that a name a list gives two
players under two numbers names neither. `getEnrichedTeamRoster(slug)` is the varsity squad with
per-field provenance (`'list'` for the list of record, else the page), conflicts, coaches, and which list it is
(`record`, `lists`); `getJvSquad(slug)` the JV one; `sortedPlayers(team)` the display order. The raw captures are read
only by the build, the scripts and the tests (`src/ingest/player-registry/roster-captures.ts`). Because the pages depend on this
build, a refresh never lets it block: what the overlay says that the lists no longer support is published as
`unplaced` and reported by `pnpm roster-drift`, not thrown. Every team
page, in all nine leagues and the five independents, renders it in a Roster section (`src/site/features/teams/TeamRoster.tsx`,
built by `src/site/features/teams/roster-view.ts`): varsity only, a † on every value that did not come
from the squad's list of record, the coaches, every recorded disagreement and a link to each source. A team with no
list says why instead of showing an empty card: MaxPreps lists no players, the last update failed
with nothing to fall back on, or no update has covered the team yet; its coaches and their sources
still show below. A team whose roster is its school's list says that MaxPreps lists nobody and names and links the list.

The same overlay links players' own recruiting pages — NCSA, SportsRecruits, Hudl and FieldLevel
profiles (`profiles` on each record; 401 for 316 players as of 2026-10-07). NorCal: 134 for 114 (SCVAL 70
for 56, BVAL 14 for 14 (two of them Westmont's Kaylee and Lexi True, from the 2026-10-07 sweep of the rows MaxPreps added), PCAL 3 for 3, MCAL 14 for 12, EAL 33 for 29: Chico 16 for 13, Pleasant Valley 11
for 11, Davis 5 for 4, Lassen 1 for 1, none for Bella Vista or Corning; 25 NCSA, 58 SportsRecruits, 51
Hudl). Southern California, swept 2026-10-06: 267 for 202 (134 Hudl, 64 NCSA, 55 SportsRecruits, 14
FieldLevel), the most at Bishop's (37 for all 24 rows), Harvard-Westlake (25 for 22), Torrey Pines (24
for 13), San Dieguito Academy (18 for 16) and University City (16 for 13); 17 of the 53 teams have none,
eight of them because MaxPreps lists no players. Each SoCal page was re-read by a checker and,
separately, by a refuter, and kept only when both kept it. Since 2026-10-12 a profile in any sport is
linked, naming its sport ("SportsRecruits lacrosse profile"): that day's SportsRecruits address probe
in every sport, over all 1,673 rows, added 118
pages for 116 players (52 NorCal, 66 SoCal): 91 lacrosse, 15 softball, 6 field hockey, 5 soccer and 1 track
and field, so the file holds 519 for 410 players. A page is linked only when it names the player and a
sport and either names the school or shows the class year the roster shows plus a California hometown
(for the 2026-10-12 pages, a hometown in the school's own area), and a stated class year must
agree with the row's grade, or with the grade above it on a row marked `rosterBehind` (checked at load).
On 2026-10-13 every row's MaxPreps career page was
read for MaxPreps' own claimed flag (`isClaimed`, a page the player or a parent has claimed): the 260
claimed pages, on 73 teams, are linked as "MaxPreps profile" (`platform: "maxpreps"`, always the row's
own `careerUrl`, checked at load), 159 of them for players with no other profile, so the file held
779 profiles for 569 players. On 2026-11-03 another SportsRecruits address probe in every sport, over
all 1,673 rows, linked 30 more pages for 30 players (26 lacrosse, 3 field hockey, 1 soccer; 14 NorCal,
16 SoCal), each re-read by an independent refuter, and re-linked two lacrosse pages whose addresses had
moved: the file then held 809 profiles for 583 players. On 2026-11-06 a sweep of NCSA's field hockey
school pages (for the schools with JV rosters) linked seven more NCSA pages, each naming the player's
school and re-read by an independent refuter (Saint Francis' Abby Scharrenberg and Carolyn Cordoni, Monta
Vista's Ruhee Bhatnagar, Santa Clara's Bintu Deen, Greenfield's Evelyn Jaimes, Glendora's Evalina MacLennan,
whose page says "Evie Maclennan" and fits both of Glendora's Maclennan seniors, so it is linked on the
owner's word, and Los Gatos' Colette von Klemperer, a row the school marks JV): 816 profiles for 588
players. On 2026-11-13 every school's field hockey team rosters on Hudl (read through Hudl's public
GraphQL endpoint) and NCSA's field hockey school pages for all 102 schools linked 78 Hudl and 4 NCSA pages
for varsity-file rows, each listing a field hockey team at, or naming, the player's school with a class
year that agrees, and each re-read by an independent refuter (Christopher 15, University 15, Saint Francis
13, Gilroy 9, Valley Christian 7, Convent 5, Mitty 5, St. Ignatius 4, Berkeley 5, one of them Sage Murphy,
on the JV list when the sweep ran and on the varsity roster after the same day's roster refresh, and one each at
Lynbrook, Bishop's, Marin Catholic and Pleasant Valley): 903 profiles for 634 players. The same day every linked
SportsRecruits page was re-read (all answer), and a search of four schools (Sobrato, Cupertino, Lynbrook and
Homestead, 116 players, every platform and sport) linked six more pages for five players, each naming the school
and re-read by an independent refuter: 909 profiles for 639 players. The claimed-MaxPreps read was not
repeated (MaxPreps answered 403). The roster shows them as a line of links under the
player's facts. Recall is partial: see `docs/DATA-SOURCES.md` §1.1j, which also has the column map,
the per-school sources and the overlay's rules.

```bash
pnpm fetch-rosters                                      # live: 102 roster pages → data/field-hockey/rosters.json
pnpm fetch-rosters --leagues bval,pcal                  # only these leagues; the others keep their rows
pnpm fetch-rosters --fixtures tests/fixtures/maxpreps   # offline, from the captured pages (SCVAL's: add --leagues scval)
pnpm fetch-rosters --capture <dir>                      # live, and save each page read as <dir>/roster-<slug>.html
pnpm fetch-rosters --dry-run                            # parse and report, write nothing
pnpm fetch-rosters --level jv                           # the 102 MaxPreps JV roster pages → data/field-hockey/jv-rosters.json
```

#### JV rosters

A team page lists the school's JV roster in a "JV roster" section (`#jv-roster`) after its varsity
roster, where one was found: 48 schools on 2026-11-06 (`src/store/levels/jv-rosters.ts`, shown by
`src/site/features/levels/TeamJvRoster.tsx`). Two files feed it:

- `data/field-hockey/jv-rosters.json`: each school's MaxPreps JV roster page (`<team URL>jv/roster/`, the JV sport
  season), read by `pnpm fetch-rosters --level jv` with the varsity parser and the varsity file's contract,
  by hand like the varsity rosters. On 2026-11-06 it lists 508 players for 34 of the 102 schools.
- `data/field-hockey/jv-rosters-school-sites.json`: the 2026-27 JV lists 32 schools publish on their own athletics
  sites (or a page the school links as its roster, or its athletics app), transcribed on 2026-11-06 (Mitty's on 2026-12-15; Lynbrook's,
  Huntington Beach's and La Jolla Country Day's on 2026-12-23) with the evidence for each
  list's season: Sidearm (Saint Francis, St. Ignatius), 5 Star (Los Gatos, Palo Alto, Helix, Bonita), 14
  homecampus sites (`/lower/field-hockey-junior-varsity/roster/?selected_year=2026`), and one page each
  for Fremont (a Google Sheet), Branham (a Google Doc), Cupertino and Bishop's (Finalsite), Lick-Wilmerding
  and Marin Catholic (Blackbaud), Great Oak (SportsEngine) and Poway (its program's site); Mitty's, which no web page
  carries, from the owner's screenshots of the school's athletics app (no address, as with Cupertino basketball's
  scorebook list). 553 players.

A player on the varsity roster the page shows is not repeated on the JV list, which counts them: several
MaxPreps JV pages carry the whole program (Marin Academy's lists its 18 varsity players with their
varsity numbers; Huntington Beach's 13 are all on its varsity roster, so its section says so in place
of a list). MaxPreps rows match the varsity roster by career id or name, a school's list by name. Where
both sources list a school, the page shows the one with more JV players once those are taken out (the
school's own on a tie: 25 school lists and 23 MaxPreps lists are shown) and names the other with its
count. A JV player's own recruiting pages are linked under their row, by the varsity rule
(filed by person in `data/player-accounts.json` since 2026-11-26, shown through `src/store/levels/jv-profiles.ts` on the row whose name
the player index ties to the person; a Los Gatos row the varsity overlay marks JV shows its person's pages there too), and `/recruiting` lists those players after each
school's varsity rows, marked "JV": on 2026-11-13, 35 JV players at 15 schools (27 SportsRecruits pages from the
2026-11-06 address probe of the 746 JV players, 26 of them lacrosse, one NCSA page, and seven Hudl pages from the
2026-11-13 sweep of the schools' Hudl team rosters, at Bonita, Great Oak and Harvard-Westlake; the pages of six JV
players who joined their varsity rosters on 2026-11-13 moved to the varsity overlay), plus the three Los Gatos rows.
JV players feed nothing else: not the clubs or the commitments. York, which plays
Santa Catalina's PCAL JV slot, has no roster on MaxPreps (its JV roster page lists nobody) or york.org
(a schedule only), so Santa Catalina's page has no JV roster.

### Player stats

All nine leagues and the five independents, like the rosters it joins to: `fetch-player-stats` iterates the 102-team registry,
and every team page has a Player stats section.

`data/field-hockey/player-stats.json` holds each team's season player stats as the coach entered them on
MaxPreps — games, goals, assists, points, and where the coach tracks them shots, shots on goal,
game-winning goals, steals, minutes and goalkeeping — built by `pnpm fetch-player-stats` from the
JSON behind each team's MaxPreps `/stats/` page and joined to `data/field-hockey/rosters.json` on the career id
in each row's player link. A stat is kept only where the team tracks it (its team total is above
zero and at least one player holds some of it), so a 0 is a real zero and an untracked stat is null; per-game and percentage columns are
dropped. On 2026-10-03, 28 of the 43 teams had published stats (312 players, 41 goalkeepers: SCVAL 10 of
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
read with the season rollup's rules (a stat is tracked when the game's team total is above zero and
a player holds some of it). Each stored box score keeps a digest of the row it was read against
(`rowKey`), and is read again only when the row changes, so a run reads the games coaches entered or
edited since the last one: about 170 calls and 30 seconds on 2026-10-24, against about 850 calls and
seven minutes to read all 846 box scores (`--all-box-scores`). A failed table or box score call never
fails the team: the stored box scores are kept (a table that lists no game counts as failed), and one
kept after its own read failed is read again on the next run. A kept box score keeps the names it
was read with, so after a `pnpm fetch-rosters` that renamed or added players, run
`pnpm fetch-player-stats --all-box-scores`.
A coach's edit that moves a goal from one player to another without changing any of the game's
team totals is not noticed until something else in the row changes. On 2026-10-24: 846 box scores,
4,811 player lines on 69 teams, about 58 KB of gzip JSON in the Worker bundle (which moved the Worker budget, DESIGN §24.6).

The same file feeds the player boards on `/leaders` (`src/site/features/leaders/player-boards.ts`): most
points, Elo-adjusted points (see "Elo-adjusted goals and points"), assists, saves and clean sheets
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

Stats change after every game, so `update-data.yml` runs this twice a day in season, right after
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

### JV games

Every team page has a "JV games" section (`#jv`) and every day page a JV block after the varsity
games; `/jv` is the JV hub and `/jv/<league>` a league's whole JV season by date (see "The JV pages"
below). They are the school's junior varsity games, **kept apart from varsity**. No varsity standings table,
record, form strip, leader board, Elo rating or postseason picture reads them; they have JV tables
of their own on `/jv` (see "JV standings" below), and a team page's JV header names the team's JV
place when its table is shown and links it.

#### The JV pages

Added 2026-11-10 for every sport's build, because a JV parent had three places to look and no way to see a
league's JV week at once:

- **`/jv`, the hub** (`app/jv/page.tsx`; in the desktop nav as "JV"). Per league: its JV tables, then
  "Latest JV results" (the last seven days' finals, or the latest day with one) and "Next JV games" (the
  coming seven days, or the next day with a game), at most twelve rows each by whole days
  (`src/site/features/levels/JvHub.tsx`, `buildLeagueJvHubView` in `src/site/features/levels/jv-view.ts`), then a link to
  `/jv/<league>`, then every school of the league as its JV team: its JV record once it has one, its next
  JV game, and a link to the school's JV section.
- **`/jv/<league>`, the JV calendar** (`app/jv/[league]/page.tsx`, `src/site/features/levels/JvSchedule.tsx`): every JV
  game with a side in the league, a group per date with its own anchor, oldest first, with a jump link to
  the next JV game day. A day page (`/scores/<date>`) exists only for a date with a varsity game, so this is
  where a JV-only date is (in 2026-27: SCVAL basketball's Monday Feb 15 JV round, field hockey's Aug 18).
- **A team page's JV header** gives the JV team's record over the finals listed, beside the counts.
- **A JV table lists its teams before any league game is played**, unranked and without a record
  (`JvTableView.preseason`), instead of an empty box; it ranks them once the 60% rule below is met.

#### JV game pages

Added 2026-11-21. Every listed JV game (after every merge layer below, so a game listed from a league's
schedule or a school's own site has one too) has a page, `/jv/game/<slug>` (`app/jv/game/[id]/page.tsx` and its
`opengraph-image.tsx`, built by `src/site/features/levels/jv-game-view.ts`), and every JV row links it: a team page's JV
games, a day page's JV block, the `/jv` hub and `/jv/<league>`. It is the varsity game page cut to what a JV
game has, and kept apart from varsity the same way:

- **The slug** is the varsity rule's (`src/domain/games/game-slug.ts`, `assignGameSlugs` in `src/domain/games/game-urls.ts`): the date,
  then away `at` home, `-2` on a same-day pair's second game by start time then contest id. The JV file stores
  no slugs, so a JV game has no aliases: one moved to another day is at its new date's URL and the old one 404s.
  A JV page is under `/jv/game/`, so a JV game and the varsity game of the same pair and day never share a URL.
- **The records under the names** are each JV team's record over its listed JV finals, after this game on a
  final and going in otherwise (the team page's JV header counts the same rows). York, in Santa Catalina's
  PCAL JV slot, has its own record and a line saying whose slot it plays.
- **What it counts for** is src/domain/levels/jv-standings.ts' classification in words (a JV league game and the JV
  table it counts in, linked; non-league and why; or not counted and why).
- **The varsity game played beside it** (`jvVarsityTwins`: the same two schools' varsity game nearest the JV
  date within three days, the counterpart rule the JV tables use) is named and linked, and that varsity game's
  page links back to the JV game ("JV game"). Only a one-to-one pair links back: a varsity game two JV games
  sit beside links neither.
- **Game stats** (added 2026-11-27): on a final, each school's JV box score as its coach entered it on MaxPreps,
  drawn by the varsity page's own section (`src/site/features/game/GameStats.tsx` over `getJvGameStatsEntry` in
  `src/store/levels/jv.ts`, `JvGameStats` in `src/site/features/levels/JvGameSections.tsx`) with the same tables, notes and legend; a
  side's strip links the school's JV games. Only where at least one side has a table, and never on a game whose
  MaxPreps score was its varsity game's and is withheld (its entries may be the varsity game's too). JV games
  have no game-note credits. Few JV coaches enter stats: on 2026-11-27, 12 field hockey schools, 8 volleyball, 5
  basketball and 4 soccer had a JV per-game table on MaxPreps. See "JV box scores" below.
- **No form strip, no bracket, no rating**: the JV feeds carry none of them.

#### Games between two levels

MaxPreps files a game between one school's varsity and a team that is not a varsity team (a JV, frosh-soph or club
side), or one school's JV and a team that is not a JV team, against a placeholder team of its own, never against the
other school's team at the other level: "Non Varsity Opponent" (`4fc9dcd1-…`) in a varsity schedule, "Non JV Opponent"
(`d1bd084e-…`) in a JV one, the same ids in every sport (read 2026-11-21: Burlingame's and Woodside's varsity soccer
games of Nov 19 and Dec 21, and nine JV games in soccer, field hockey and basketball; Piedmont Hills' 0-0 JV row of
Nov 17 against "Non JV Opponent" was its Milpitas scrimmage and is left out, see "Corrections" below). `src/domain/games/cross-level.ts` is how the site shows one:

- the placeholder is named in words, "Non-varsity team" or "Non-JV team", as `src/store/season/snapshot.ts` and `src/store/levels/jv.ts` load the
  games, so no list, title or card prints MaxPreps' placeholder as a school; on a scoreboard the line under it says
  "Not named on MaxPreps", and the game page says what the game is and what it counts for;
- it counts in the school's overall record (varsity) or JV record, as on MaxPreps, and in nothing else: it is outside
  the registry, so it is never a league game or a JV league game, and the ratings count only games between two
  registry teams;
- two such games are never one season series, and the placeholder has no "Last 5 games" row: it is a different team
  each time.

"Tournament Opponent" (`b6e1f3f8-…`) is a different placeholder, an unset tournament slot, and stays a ghost
(`src/catalog/leagues/config/data-quality.ts`).

#### JV games from the league's own schedule

Coaches enter JV schedules on MaxPreps far less completely than varsity ones: on 2026-11-10 the 15 SCVAL
boys basketball JV feeds held 9 to 24 games each, where a JV team plays 12 or 14 league games alone. Where a
league's schedule document sets the JV round itself, each official fixture carries a JV slot
(`OfficialFixture.jv`, `jv` on a bundle fixture, `Game.official.jv` on the varsity game the fixture matched),
and `src/domain/levels/jv-official.ts` (`mergeJvOfficial`, the fourth JV layer, after the school sites) makes every slot
a JV game: MaxPreps' own row where one exists for the two schools within three days of the slot's date (or,
with the same host, on any other day: the game moved), and otherwise a scheduled game with the schedule's
date, time and host and no score, contest id `official-jv:<fixture id>`, tagged **SCHED** in every list and
classified a league game without a varsity counterpart. It is gone the day MaxPreps lists the game. A
MaxPreps JV game on the slot's date with its time still TBA takes the schedule's time.

Only SCVAL boys basketball has JV slots today (98 fixtures; on 2026-11-10, 83 matched a MaxPreps JV game, 1
was found moved and 14 are listed from the schedule, 12 of them El Camino's). Its two schedule PDFs give the
starting times (JV 5:30 before a 7:00 varsity game; on a quad day the boys JV at 3:00 or 4:30, by the `B` or
`G` beside the day's games) and move the last JV round to Monday Feb 15, and its By-Laws make the JV round a
double round robin (Article V §2). The SCVAL soccer schedules give starting times by site format only, and
no field hockey document schedules a JV round, so neither has slots; a league gets them by adding `jv` to
its bundle's fixtures.

A fifth JV layer, `src/domain/levels/jv-added.ts` (`mergeJvAdded`), lists the JV game of a varsity game no feed lists
(the fixture ledger’s listings, src/domain/corrections/, with a `jv` field) until MaxPreps lists a JV game of the pair within three days of
it: today the JV game of Santa Teresa at Cupertino, Tue Nov 24 at 5:30, from Cupertino's own schedule, given by the owner on 2026-11-14 (see
docs/LEAGUE-RULES.md, "A game reported before its day").

#### JV standings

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
  when the varsity game counts for its varsity table, and is non-league when the varsity game is. With
  no varsity game, a fixture on the league's official schedule that no varsity contest matched counts
  the same way. A game between two schools of different divisions, or against a school outside the
  registry, is non-league; one between two schools of one division with no counterpart at all is not
  counted and is named under the table. JV rows carry the matching league or NL chip; an uncounted
  game carries none. On 2026-10-05: 197 league games (195 by varsity game, 2 by official fixture), 70
  non-league, 5 uncounted.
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
  the row's digest changes, lines named from `jv-rosters.json` then `rosters.json` on the career id. One more
  call per school a run, plus one per new or edited game (about 120 field hockey box scores on a first read). A
  failure never fails the school or the run: a table that cannot be read keeps the previous box scores (`stats`
  `carried-forward`), and a final whose box score could not be read and has none kept is in `unreadBoxScores`,
  so the page says its stats could not be read rather than that none were entered. The freshman level reads none.

What the pages show is `mergeJv` (`src/domain/levels/jv-merge.ts`) over the two, decided again on every build
from the file's own `fetchedAt`. **MaxPreps comes first**; si.com only supplements it, for a game
between two registry schools matched by pair and date (±1 day): it fills a past game MaxPreps has no
score for, and adds a game MaxPreps does not list when MaxPreps has no JV game of that pair within
±14 days (both marked †, as a varsity backfill is); where the two disagree on a final, MaxPreps'
score stays and si.com's is noted under the row. A game si.com lists twice with different scores,
or two si.com games equally near one MaxPreps game, is never used. On 2026-10-05 si.com filled 7
scores, added 12 games (mostly PCAL, where MaxPreps had one JV score) and disagreed on 3.
Around that merge, three hand-checked layers (audit of 2026-11-03, `docs/DATA-SOURCES.md` §1.7):

- **Corrections** (`src/domain/levels/jv-corrections.ts`, before the merge, by contest id): 12 MaxPreps JV rows are left
  out, 10 of them a second copy of a game entered against the wrong school of the same name (the boys'
  Stuart Hall for Convent & Stuart Hall, another Stevenson, St. Francis or Santa Clara), which showed as
  phantom unscored non-league games; 6 Salinas league games si.com shows as cancelled (Stevenson Sep 11
  and Oct 12, Greenfield Sep 18 and Oct 16, Carmel Oct 21, Hollister Oct 27) are left out, as MaxPreps'
  deleted rows are, instead of reading as played games with no score; and St. Ignatius at Los Altos,
  which MaxPreps still dates Sep 9, is moved to Oct 8, when St. Ignatius' schedule says it was played.
  Girls soccer's (`SOCCER_JV_CORRECTIONS`, from Piedmont Hills' own 2026-27 schedule, given by the owner on
  2026-11-21): Piedmont Hills' Nov 17 JV row, a 0-0 "final" against MaxPreps' "Non JV Opponent", is its scrimmage with
  Milpitas ("Milpitas (Scrimmage) 5pm/7pm") and is left out; and its Jan 30 JV game with Leland, which MaxPreps had at
  5:30, starts at 5:00 (`timeFixes`, "Leland 5pm/7pm"), marked confirmed. MaxPreps took that fix itself on 2026-11-30;
  a time fix MaxPreps has taken keeps the game confirmed and is not reported unused, so it never fails a test. Its Nov 19 scrimmage with Independence ("JV &
  Var combined @ 6pm") needs nothing: Piedmont Hills deleted both MaxPreps rows. Every other game on that schedule
  (dates, hosts, the neutral Menlo game at Monta Vista, the JV-only and varsity-only days, the 5/7, 4/6 and 4/6:15
  start times) already matched.
- **JV scores that are the varsity score** (`src/domain/levels/jv-copied-scores.ts`, after the corrections and before the
  merge): a MaxPreps JV final scored exactly like the same day's varsity final of the same two schools loses its
  score, so si.com's JV page or a school's own site fills it where it has the game, and otherwise it reads "score
  not reported" and counts in no JV table; a note beside it says what MaxPreps had and what is shown. Some coaches'
  JV rows carry the varsity result: Santa Clara's own JV results and si.com have Los Gatos at Santa Clara, Sep 15,
  12-0 where MaxPreps' JV row has the varsity 7-2. Over the 2026-11-21 files: 30 field hockey JV finals (2 now
  si.com's different score, Canyon Hills 5-0 over Great Oak where MaxPreps had the varsity 9-0, and La Jolla 3-0 at
  Cathedral Catholic for the varsity 1-0; 16 the same score from si.com; 12 not shown, with no other source) and
  volleyball's KIPP San Jose Collegiate at Andrew Hill, Oct 16, a "0-0" like its varsity row. No JV table's status
  changed; the EAL's is at 17 of 28 reported.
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
  its si.com league record; with the cancellations left out the PCAL JV table is shown (18 of 28).
  York's row carries York's own athletics logo (york.org), drawn into `public/mascots/york-<px>.webp` by
  `pnpm fetch-mascots --only york`.
- **School athletics sites** (`src/domain/levels/jv-school-sites.ts`, after the si.com merge, same rules): Saint
  Francis' and St. Ignatius' JV schedule pages list results, transcribed on 2026-11-03 once JV league
  play had ended. They fill 12 scores and add 3 games (marked †, "Score via the school's athletics
  site"), and disagree with MaxPreps once (St. Ignatius at Homestead, Sep 21: 6-0 against MaxPreps'
  5-0; MaxPreps' score is shown and the other noted). With them the De Anza JV table is shown (26 of 30).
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

`src/store/levels/jv.ts` is the read API; `src/site/features/levels/jv-view.ts` builds both lists
(`src/site/features/levels/TeamJvGames.tsx`, `src/site/features/levels/JvDayGames.tsx`).

`update-data.yml` runs it after `fetch-player-stats`, on the same terms: it may fail without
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

### Freshman games

Added 2026-11-25 for girls soccer and boys basketball (owner decision): the freshman level is the third level, after
varsity and the JV. Coaches enter freshman schedules on MaxPreps under a season of their own, so
`pnpm fetch-jv --level freshman` reads each registry school's MaxPreps schedule feed with that season's id
(`freshmanSportSeasonId` in `src/catalog/sports/soccer.ts` and `src/catalog/sports/basketball.ts`, read from Saint Francis' season list
on MaxPreps) into `data/<sport>/freshman.json`, a file of the JV file's shape (`src/domain/levels/jv-schema.ts`). The same run
rules hold: one call per school through the MaxPreps client's gate, a failed school keeps its previous games
(`carried-forward`), a `--leagues` run keeps the other leagues' rows, and the file is rewritten only when its content
changed. MaxPreps is the only source: si.com is `unavailable` for every school, and none of the JV file's other
sources (school sites, league schedules) has the level. `update-data-soccer.yml` and `update-data-basketball.yml`
run it after the JV fetch, allowed to fail.

`src/store/levels/freshman.ts` is the read API. It keeps the level **apart from varsity and the JV**: nothing reads it
for a standings table, a record, a leader board, a rating or a postseason picture of either level, and the site
keeps **no freshman tables** (owner decision, 2026-11-25). On 2026-11-25 MaxPreps had 42 girls soccer freshman
games for 20 of the 123 schools (the PAL, the WCAL, the WBAL and three SCVAL schools) and 453 boys basketball
freshman games for 75 of the 133, in every league.

**Freshman rosters (since 2026-12-15).** A school's own freshman list is transcribed into
`data/<sport>/freshman-rosters-school-sites.json`, in the JV school lists' shape (`src/domain/levels/jv-site-rosters-schema.ts`,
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
Three have a fuller list there and are read from it (`listOfRecord`, "The rosters the pages read", above). The rest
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
team of a build that has the level (`data/<sport>/team-rosters.json` `freshman`, `src/ingest/player-registry/team-rosters-build.ts`):
MaxPreps' freshman page or the school's own list, by the JV rule (the list that names more freshman players, the
school's on a tie), each less the players on the team's varsity and JV squads, who are counted rather than repeated
(Oakwood's MaxPreps freshman page lists its whole JV squad). A MaxPreps JV or freshman row that is only MaxPreps'
stand-in ("Player #11", or the form text "Player Name" a coach left, Riordan's) and that no source names is left off
the list: below varsity no stat line joins to it. A school's two freshman lists (Mitty's "Freshman A" and
"Freshman B") are one list whose lines name their team (`squadName`). `src/store/levels/freshman-rosters.ts` is the read
API, and the team page shows the list after the JV roster, in the JV roster's section (`src/site/features/levels/TeamJvRoster.tsx`,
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
  a varsity game links its day page.
- **`/freshman/game/<slug>`**: one game's page, the JV game page cut to what the level has (no varsity twin, no
  table): the scoreboard with each freshman team's record over its listed finals, the date, the notes, the season
  series and the Details rail. It takes the root OG card.
- **A team page's "Freshman games"** (`#freshman`, after the JV games), only for a school with a listed freshman game,
  and **a day page's freshman block** (`#freshman`, after the JV blocks), with a slice per league for the league tabs.
- No row carries a league or non-league chip, since there are no freshman tables. A build without the level renders
  none of these (the hub is a 404, the two families have no params).

- **"Non Freshman Opponent"** (`505c1a99-…`) is MaxPreps' placeholder in a freshman schedule for a varsity, JV or
  club side it does not name, as "Non JV Opponent" is in a JV one (see "Games between two levels"); it is named
  "Non-freshman team".
- **"Freshman Opponent"** (`b51244ab-…`, city "Intl") stands for an opponent not set yet, as "Tournament Opponent"
  does on varsity: a game against it is not listed (`FRESHMAN_PLACEHOLDER_IDS`; Westmoor's three basketball rows of
  Dec 28-30 on 2026-11-25).
- **Field hockey and girls volleyball** have no freshman level yet: their 2026 seasons were over when it was added,
  and they get it from the 2027 season. Their freshman season ids are noted beside `freshmanSportSeasonId: null`, and
  `--level freshman` refuses to run in those builds (and in the VAL's).

```bash
SCVAL_SPORT=soccer pnpm fetch-jv --level freshman                 # live: 123 MaxPreps freshman feeds → data/soccer/freshman.json
SCVAL_SPORT=basketball pnpm fetch-jv --level freshman             # data/basketball/freshman.json
SCVAL_SPORT=soccer pnpm fetch-jv --level freshman --fixtures tests/fixtures/freshman --leagues wcal   # offline
```

### Clubs

`data/field-hockey/clubs.json` holds the youth field hockey clubs around the 43 schools swept on 2026-10-03, plus any other club a
rostered player is tied to, plus three clubs met near the EAL teams' schools on 2026-10-04 (D-City in Davis and
Roseville FHC, in the Sacramento area, and Chico Hotshots, in the North State; neither area was searched for every
club), plus the twelve clubs around the 53 Southern California teams' schools swept on 2026-10-06, and the ties themselves: which players on the tracked varsity rosters
a public page ties to which club (`memberships`, filed by person since 2026-11-26: the player index finds the
person's row this season, and the loader serves the tie as that row's `affiliation`, or its `jvAffiliation` or
`listedAffiliation`). A club record has its name and the shorter name the site shows, city, region,
website, founding year, one factual sentence, the teams and programs it lists (each with the page
it was read from), its own public roster pages and its sources. It names no individual: no
coaches, no directors. An affiliation has the club team when a source gives one, a `status`
(`current`, `past` or `unknown`) with the date or season the source gives (`asOf`), a
`confidence` (`high` or `medium`), and its sources: URL, kind, a verbatim quote of at most 300
characters, and the school, class year and date the page states. `basis` says, for maintainers,
what the match rests on.

The rules:
- **The linking rule is the recruiting-profile rule** (see "Rosters"): a public page must name the
  player and a field hockey club, and either name the player's high school, or give a class year
  that agrees with the roster grade together with a location in the school's half of the state,
  Northern or Southern California ("CA", or a hometown with no state, is not enough). A name alone
  never makes a match, and a class year that disagrees rules one out. A nickname or given-name
  form of the roster's first name counts when the page otherwise meets the rule and something
  beyond the name backs it (a second page, the player's own page naming the same club, or a club
  she is already tied to); such a match is medium confidence unless a page names the school
  (revised 2026-10-06; before, a nickname counted only on a page naming the school). Lacrosse, soccer and ice
  hockey clubs do not count.
- **Only players already on the tracked varsity rosters are named** (rows the overlay marks JV
  are out), each under the roster's own spelling. A club's own roster lists many more players; the
  club's page links that roster instead of naming them.
- **Quotes and bases are kept, never rendered.** A page shows each source as a link labelled by
  its kind and host ("SportsRecruits profile", "club roster", "Gilroy Dispatch").
  `pnpm assert:copy` fails the build if any built page shows a basis, a quote fragment, or an
  excerpt of one whose text is not just public names (`affiliationLeaks` in `scripts/checks/lib/copy-rules.ts`,
  with `scripts/checks/lib/public-terms.ts`), because both can name people who are not on the rosters.
- **No social media**: no source or website on Instagram, Facebook, TikTok, X (Twitter), Threads,
  YouTube, Snapchat or LinkedIn, or their short links (`BANNED_HOSTS` in `src/domain/clubs/clubs-schema.ts`),
  and every URL is https. One exception (owner decision, 2026-11-28): a club tie may cite a YouTube video, by the
  video's own address only (`isTieSourceVideo`: `/watch?v=`, `/shorts/`, `youtu.be/`; never the home page or a
  channel), such as a school team's own channel posting a player's highlight video that names
  her club; a club's website or record and a commitment still may not. (Rosters and
  game results have one of their own: a named reporter's post, "Partial lists for field hockey" above.) A club's official Instagram account is linked from its page, but it lives in
  `data/field-hockey/instagram.json`, not here, and is never a source (see "Instagram accounts").
- **`unknown` is never called current.** A club a source names without saying whether the player
  is still with it reads "Listed by NCSA, 2025" (the date or season the source gives) on the club
  page and "Listed club" on the roster; a `past` one reads "Earlier".

Checked at load, so a bad file fails `pnpm test` and the build (`src/domain/clubs/clubs-schema.ts`, then the
join in `src/store/clubs/clubs.ts`): club slugs are unique, every affiliation names a club, and
(team, athlete, club) is unique; https only, never social media; at least one source per club and
per affiliation; `asOf` is a date, a month, a year, a season (`2025-26`) or a range (`2015-2018`);
the file's `season` is `data/field-hockey/rosters.json`'s; every affiliation joins a row of that team under the
row's own `fullName`, and the row is not JV; every stated class year agrees with the row's grade
(MaxPreps', else the overlay's, or the grade above it on a row marked `rosterBehind`; a row with no grade has
nothing to check).

Coverage: **28 clubs** (2026-10-07). NorCal: 16 clubs (San Francisco 2, South Bay 7, East Bay 2, Marin 1, the
Sacramento area 2, the North State 1, and HTC, now filed under San Diego, where its California program
trains; none on the Peninsula or the Central Coast, both searched; the Sacramento area and the North
State were not searched for every club); the 2026-10-07 sweep of the rows MaxPreps added since (Marin Academy's,
and Westmont's) found one more tie, Kaylee True to Fly FHC. Southern California (2026-10-06): 12 more clubs (San Diego: RUSH, Coastal Clash, Myto
and the San Marcos Knights; Ventura County: the Ventura County Red Devils and Bulldogs; Los Angeles: West
Coast Riptide and the LA Tigers; Orange County: the Royals, the Huntington Beach Surfers, the SoCal
Strikers and the Orange County Field Hockey Club; none found in the Inland Empire, all five areas
searched). One tie (Abigail Karlander, Torrey Pines, to RUSH) rests on the revised nickname rule: both pages say "Abby".
"Rush Devils" is a joint squad of RUSH and VCRD players, so a page that names only "Rush Devils"
ties a player to neither club. The schools of the six EAL teams were swept on 2026-10-04 with the same rule,
which tied players at Davis and Pleasant Valley: Davis players to NorCal Impact (current, the NFHCA's
2026-08-27 watchlist) and to D-City (`unknown` from the 2025 watchlist, which the 2026 one
contradicts, and `past` from a player's own NCSA profile), and Pleasant Valley players to
Chico Hotshots (current, from the club-teams block of their own MaxPreps career pages). The sweep also
added three club records for clubs it met: D-City (Davis), Roseville FHC and Chico Hotshots. On
2026-10-05 every linked recruiting profile was re-read for the clubs it lists (SportsRecruits pages in a
browser, since their club block is rendered by script, and NCSA pages), which added ties for
players whose own profile lists a club the file did not tie them to, all to clubs already in the file.
Two pages are cited under two URLs each: Stick Together's 2025 all-league page with and without its trailing
slash, and Gabrielle Moll's MaxPreps career page under two name slugs. A club with no tied player has a page
with an empty state.

**It is research, not a script.** Like the roster overlay, it was gathered by hand from club
directories, the clubs' own sites, recruiting profiles, MaxPreps career pages, the NFHCA's high
school watchlists, MAX Field Hockey's club pages and local news. Every tie of the 2026-10-03 sweep
was checked twice that day: a checker re-opened each source, then an independent refuter tried to
break the match. The ties the 2026-10-04 EAL sweep added were each confirmed by two
independent checks that re-opened their sources, and so were the ties of the 2026-10-05
recruiting-profile pass (the pass itself, then an independent refuter), the ties of the 2026-10-06
Southern California sweep (a checker, then an independent refuter; only ties both kept) and its twelve
club records (each re-read from the club's own site).
Nothing refreshes it, and re-running it is research. Recall is partial: see `docs/DATA-SOURCES.md`
§1.1j2 for the sources, the gotchas and the count by school.

**When a roster refetch breaks it.** If `pnpm fetch-rosters` drops or respells a tied player's row, or the
overlay marks that row JV, the tie is roster drift (`src/domain/players/roster-drift.ts`): `src/store/clubs/clubs.ts` leaves
it out of what the site shows and reports it as `clubs: <team> / <player> (<club>): <what>`, so one departed
player never holds back a refresh's other roster changes. `pnpm roster-drift` lists the drift of every curated
file; the refreshes turn each line into a warning on the run page, and CI fails a pull request only for drift on
records the pull request itself added or edited. A player index of another season than the rosters' still
throws at import (rebuild the registry). Re-check a drifting membership's sources, then edit or drop it by hand.
Never prune it automatically. A membership names the player by her registry id (see "The player registry"),
which does not change with the season: a rollover needs no re-keying, and a person on no row this season keeps
her ties, shown nowhere.

`src/store/clubs/clubs.ts` is the read API: `getClubs()` and `getClubSlugs()` in display order (region, then
most tied players, then name), `getClub(slug)`, `getClubAffiliations(slug)`,
`getTeamClubAffiliations(team)` and `getPlayerClubs(team, athleteId)` (current, then listed, then
earlier). `src/site/features/clubs/club-view.ts` builds every view and chooses every word the pages say
about a tie. The gates know the pages: `assert:prerender` and `assert-vinext-prerender.ts` expect
`clubs/<slug>` for exactly the file's slugs, `smoke-server.sh` counts them in the sitemap and
expects `/clubs/nope` to be a 404, and `a11y-axe.mjs` checks `/clubs`, the first club page and the
first club page with no tied player.

### Club calendar

Two builds have a club calendar (`HAS_CLUB_CALENDAR`), each from its own file: field hockey's
`data/field-hockey/club-events.json` and, since 2026-12-06, volleyball's `data/volleyball/club-events.json` (below).
The loader (`src/store/clubs/club-events.ts`) folds the build's literal, so each file stays out of every other Worker.
`data/field-hockey/club-events.json` holds the club tournaments, play days, leagues, pickup sessions and national
events that Northern California club teams play in, for `/club-calendar` (DESIGN §34) and the
"Tournaments and leagues" section of each club page. It is research by hand, read on 2026-11-13 from
the organizers' own pages and the 15 Northern California clubs' event and schedule pages, each quote
then re-checked against its page (again on 2026-11-29 and 2026-12-12, its `capturedAt`); nothing refreshes it
(`docs/DATA-SOURCES.md` §1.9).

An event has an id (its anchor), its name and organizer, the host club and the clubs whose own pages
list it (each a slug in `data/field-hockey/clubs.json`), its kind and who plays, its dates and how sure they are
(`confirmed` from the organizer, `tentative` when only a club's page or a save-the-date gives them,
`expected` when it recurs with no dates posted: then no dates at all, when it usually runs and when it
was last held), where, a sentence, the event page, the fixtures and results page and the
registration page, and its sources (a page and what it is, and a verbatim quote kept for maintainers
and never rendered). `resources` are the standing pages where club fixtures are posted.

Checked at load (`src/domain/clubs/club-events-schema.ts`, then `src/store/clubs/club-events.ts`): unique ids;
https only and never social media (the clubs file's banned hosts); at least one source per event; an
end on or after the start, league days in order and inside the dates; an expected event with no dates
and a "usually" line; and every club slug in the build's `clubs.json`. A bad file fails `pnpm test` and the
build.

Coverage on 2026-11-13: **34 events** (1 under way, 16 coming up, 11 with no dates posted, 6 already
over). Re-checked on 2026-11-29 (`capturedAt` moved to that day), which added links and one event: the
2026 National Hockey Festival's schedule and results (TourneyMachine), the Region 11 Nexus registration
page, the UC Davis 11v11's own tournament page, the 2027 4Goals Challenge's registration page (which
gives the year, so its dates are now `confirmed`), Cal Cup's notice that the tournament is on hold while
it looks for a venue, and Cal's Tiny Tourney, a 6v6 play day for U8 to U12 teams at Berkeley with no
2027 date posted. The same day the 2026 editions of the Cal 6s, Stanford 6s, UC Davis 7s and Region 11
Regional Club Championship were added as earlier entries, read from the 2026 schedules of the clubs that
have no 2026-27 schedule of their own (NorCal Impact's tournaments page and Chico Hotshots' TeamLinkt
schedule; Fly FHC's and Roseville FHC's pages list some of them too), so that a club page shows last
season's tournaments when nothing newer is posted. Lightning's and Infinity's spring 2026 lists were
added the same way, with two more earlier entries from Lightning's calendar: the Rippers' spring play
day (Mar 8) and the 2026 Bay Area Hawks Cup (Apr 18). Coverage on 2026-11-29: **41 events** (none
under way, 14 coming up, 12 with no dates posted, 15 already over) and **6 places where fixtures are posted** (the Stick Together community calendar and its feed,
SF Hawks' tournament list, the NCFHA calendar, USA Field Hockey's events calendar and future dates, and
Cal Cup's standings). What is left out, and why, is in the file's `notes`. To refresh it, re-read the
pages its `sources` and `resources` cite (the SF Hawks list and the Stick Together calendar find most
new events), edit the file by hand, move `capturedAt` to the day you read them, and run `pnpm test`.

**Volleyball's file** (2026-12-06) holds the NCVA's girls' events of the 2026-27 club season that the plan lists
(docs/MULTI-SPORT.md, "Club volleyball on the volleyball build"): **9 events** (the Girls' Power League with its 28
days, the Premier League, the Golden State Challenge, Presidents Day, the Girls 18s Sierra National Qualifier, March
Madness, the Girls' Far Western National Qualifier with its nine days in Reno, the Bid Tournament and the Sunset Cup) and **4 places** (the NCVA's calendar of
events, its Power League and Premier League pages and its venues page). It was read by hand on 2026-12-06 from
TM2Sign's public list of the NCVA's events (`https://tm2sign.com/api/public/events?filter[company_id]=11&limit=100`,
pages 1 and 2, and events 2580 to 2582 and 2584, the Far Western's three weekends and the Sierra qualifier, which
the list leaves out) and from ncva.com's calendar and each event's own page (`docs/DATA-SOURCES.md` §1.18). Its rules, in the file's `notes`: no club is named on an event (`hostClub` null,
`clubs` empty: the NCVA runs them all), so no club page gains a "Tournaments and leagues" section; the NCVA's dates
are `confirmed`, and `tentative` where its page and its TM2Sign listing disagree (the Premier League, whose league
days are then left out); no `tm2sign.com/app/` address is read or linked, and no registration or results page is
linked (each event's NCVA page carries them); the NCVA's boys' events and the beach events are left out. Its rendered words keep to volleyball's copy rule (no
"boys", no tie words, no other sport's name). To refresh it, re-read the NCVA pages it cites, TM2Sign's two list
pages (`...&page=1` and `&page=2`: an event can move between them) and events 2580 to 2582 and 2584, which the list leaves out
(`api/public/events/<id>`), one request at a time, edit it by hand, move `capturedAt`, and run `pnpm test`. An event
reads as coming up until `capturedAt` passes its first day, so re-read it once the Power League starts on Jan 9, 2027.

### College commitments

`data/commitments.json` (one file for every build since 2026-11-26; field hockey's research was
`data/field-hockey/commits.json`) holds which players a public page says have committed to play a sport in college
(their own sport, or any other), and those colleges. A commitment (`commitments`, filed by the person's registry id,
one per person, shown on her varsity row in every build she is on) has
the college, the `sport`, a `status` (`committed`, or `signed` only where a source says so), `asOf` (the earliest date a kept
source gives for it: a day, a month or a year, never after `capturedAt`), a `confidence` (`high` or
`medium`) and its sources: URL, kind, a verbatim quote of at most 300 characters, and the school,
class year and date the page states. `basis` says, for maintainers, what the match rests on. A
college record (`colleges`) has its name and display name, city and state, one `programs` entry per
sport a player here committed to it in (the NCAA division, or NAIA, or since 2026-11-21 NJCAA or
CCCAA, that team plays in, its
conference and its page on the college's athletics site: a college's teams can sit in different
divisions and conferences), and the pages each fact was read from; the file holds only colleges and
programs somebody committed to.

The rules are the clubs' (see "Clubs"): the same linking rule (the page names the player and the
college in the context of one sport, and either the high school, or a class year that agrees with the
roster grade plus a location in the school's half of the state), the same privacy posture (only tracked varsity
rows, by the roster's spelling; quotes and bases kept, never rendered, and `pnpm assert:copy` fails
on a leak through `commitmentLeaks` in `scripts/checks/lib/copy-rules.ts`). Unlike the clubs, a social-media
post counts when an official account posted it (since 2026-10-12): a college's athletics or team
account, the player's high school's, or a club's, cited as an `official-social` source naming that
account and a non-social page proving it is the owner's. A player's own post never counts, which
costs recall: many commitments are announced only on a player's own Instagram, and those are not
listed. A page drawn by a script (a SportsRecruits profile's TEAMS block or "Committed to … on" date, a
club's `/committed/` page) may be cited since 2026-11-13, quoting what it shows once rendered, when two
separate rendered reads agree, as the club ties have been read since 2026-10-05. College
interests, offers, visits, camps and watchlists are not commitments, and neither is a place on a
college's club team. A commitment in another sport counts (since 2026-10-04): the site is about
field hockey, but its players commit to lacrosse, soccer and other college teams too, and every
page names the sport.

Checked at load (`src/domain/players/commits-schema.ts`, then the join in `src/store/players/commits.ts`): college slugs are
unique, every commitment names a college that has a program in its sport, every college and every
program has a commitment, a college has one program per sport, one commitment per player; https only, never social media except an `official-social` source that is a post by the account it names; a source for every college and commitment; the file's
`season` is `data/field-hockey/rosters.json`'s; every commitment joins a non-JV row of that team under its own
`fullName`; every stated class year agrees with the row's grade (or the grade above it on a row marked
`rosterBehind`), or, for a row with no grade, the sources agree with each other on a class a high school roster of
the season can hold.

Coverage on 2026-11-25, counted from the file: **39 commitments, 39 players at 23 of the 102 schools, to
30 colleges (33 programs); one, Phoebe Miller's, signed.** The 2026-11-25 round, over all four builds (see below),
added no field hockey row; it gave Lola Conway's (Michigan) and Emerson Davis's (Harvard lacrosse) commitments their
first school-side source, The Tower, Bishop's student paper (Nov 23, with each one's class, '28); cited eleven
players' own MAX Field Hockey pages, already linked as their profiles, which show the commitment with the high
school; raised Kendall Gann's (Temecula Valley, Barton) to high, her own FieldLevel page now showing it with her
school; and follows FH College Path's UC Davis count (now 4 commits) in Ryan Hemeon's quote. Now 36 high, 3 medium. The 2026-11-22 round (see below) added one, Abby
Feldman, Torrey Pines, class of 2027, to Macalester in soccer (NCAA Division III, MIAC; high: TopDrawerSoccer's
own profile page names her high school, and its Recruiting Roundup of Nov 16, 2026 lists the commitment). It also
gave eight commitments another source: St. Ignatius' athletics site (Nov 19) names Storey Lewis, Maggie Magnano,
Sofie Stiefel, Cate Cecchini and Gigi Colant among the 19 seniors honoured for their college commitments on Nov
10; MAX Field Hockey's California table names Ava Hauer's and Rylie Storm's high schools; and Frankie Lemieux's
own SportsRecruits profile now shows Dartmouth. The 2026-11-13 round, two days after the class of
2027's fall signing day (see below), added one, McKenzie Rackleff, San Marcos, class of 2027, to Lock Haven in
field hockey (high: her own SportsRecruits profile, already linked on her row, now shows it; Lock Haven is a
Division II school whose field hockey team plays Division I as an Atlantic 10 affiliate), and marked Phoebe
Miller's San Diego State lacrosse commitment `signed`: San Diego State's own release of Nov 11 names her with
Redwood High School. It also gave five commitments another source: MAX Field Hockey's player pages name Reese
Roldan's, Sami Lee's and Frankie Lemieux's schools (Roldan and Lee stay medium, since MAX takes the
commitments its users report), and STEPS California's page names Gianna Rinaldi's and Campbell Trocha's.
The 2026-11-06 round (see below) added two, both in field hockey and both
high, from Stick Together's issue of Nov 5, 2026, which names each player's school: Hailey Moncada,
Gilroy, class of 2027, to Mercyhurst (NCAA Division I, Northeast Conference), and Evie Ferrini, Saint
Francis, class of 2027, to Wellesley (NCAA Division III, NEWMAC). The same issue names Frankie Lemieux's
and Clara Froemming's schools, so both went from medium to high, and gives Carolyn Cordoni's Bates
commitment a second, first-hand source. The 2026-11-03 round added two, both in field hockey: Frankie
Lemieux, Lick-Wilmerding, class of 2028, to Dartmouth (NCAA Division I, Ivy League; medium then: one line
on the SF Hawks' committed-players table, matched by the class year and the San Francisco club she is
already tied to), and Clara Froemming, Leigh, class of 2027, to Wellesley (NCAA Division III, NEWMAC;
medium then), published on the owner's confirmation from an Instagram post, when the only page the file
could cite was Play College Field Hockey's sheet line, which names no school or place. It also raised Rylie Storm (Canyon Hills, Harvard) to high: her
own SportsRecruits profile now shows the commitment. The 2026-10-22 round (see below) added two: Kendall Gann, Temecula
Valley, class of 2027, to Barton College (NCAA Division II, South Atlantic Conference) in field hockey
(medium: MAX Field Hockey's player page, now served as HTML, names her school and the college, but MAX
takes the commitments its users report and nothing else confirms it), and Kaye Zilinskas, St. Ignatius,
class of 2028, to UC Davis in lacrosse (high: her own SportsRecruits lacrosse profile names her school;
the earlier probes read only her field hockey one). It also raised Ryan Hemeon (Christopher, UC Davis)
from medium to high: Stick Together's issue of Oct 6, 2026 names her school. The 2026-10-12 round added three. Two are from Northern California:
Shyla Paredes, Valley Christian, to Cal Baptist in softball (medium: her travel club Cal Nuggets'
commitment list and roster, tied to her by her own MaxPreps page naming the club), and Molly Waltz,
Archbishop Mitty, to UC Davis in lacrosse (high: ADVNC Lacrosse's commits page names her school, and
her own SportsRecruits profile shows the commitment). The third, from that day's SportsRecruits
probe in every sport, is Campbell Trocha, Cathedral Catholic, to Florida Tech (NCAA Division II) in
lacrosse (high: her own profile, with her NCSA field hockey page naming the school). Southern California's twelve, from the 2026-10-06 round over its 842 rows,
are ten in field hockey (Sami Lee, Canyon Hills, to Columbia; Dylan Rietti, Torrey Pines, to Richmond; Ava Hauer, Torrey Pines, to Johns
Hopkins; Lola Conway, Bishop's, to Michigan; Margaux Schlumberger, Harvard-Westlake, to Harvard;
Samantha Ippolito, Scripps Ranch, to Michigan State; Eva Allen, Canyon Hills, to Cal; Rylie Storm,
Canyon Hills, to Harvard; Reese Roldan, Canyon Hills, to UC Davis; Ella Rennie, San Dieguito Academy, to
Muhlenberg) and two in lacrosse (Emerson Davis, Bishop's, to Harvard; Lia Palecek, Cathedral Catholic,
to Oregon): seven from 2027 and five from 2028, ten to Division I and two to Division III (Johns Hopkins
and Muhlenberg). Nine are high confidence (each player's own SportsRecruits profile names the school and
the college) and three medium (Storm, Roldan and Lee: one FH College Path line plus the class year and
their San Diego club, RUSH; Lee's line and RUSH's page call her Samantha, and her own MaxPreps page
naming RUSH backs the match under the revised nickname rule). Four carry a date (Sep 22, 2025, Jun 19,
Jul and Sep 16, 2026). They rest on 38 source entries on 31 URLs. Harvard holds two programs (field hockey and lacrosse, both Ivy League), and
Cal gained a field hockey one (ACC). The NorCal figures that follow are as of 2026-10-04 (the six EAL
teams' schools were swept that day for field hockey commitments and then in the every-sport round, and
none was found): 16 commitments, 16 players at 9 of the 49 schools, to 14 colleges (15 programs). By sport, 7 in field hockey, 7
in lacrosse, 1 in soccer (St. Lawrence) and 1 in basketball (Bryn Mawr). SCVAL 9 (St. Ignatius 6, Los Altos, Saint Francis and Saratoga 1
each), BVAL 2 (Christopher), PCAL 1 (Stevenson), MCAL 4 (Redwood 2, Berkeley, Marin Catholic), EAL none. By class
13 from 2027 and 3 from 2028; by level 9 to NCAA Division I programs, 1 to Division II and 6 to
Division III. The field hockey seven: UC Davis 2, Colgate, Iowa (Division I), Maryville (II), Bates
and Ithaca (III); the lacrosse seven: Cal, San Diego State, Marist, Bucknell and UC Davis (I),
Trinity and Vassar (III). UC Davis is the one college with two programs here, field hockey in the
MPSF and lacrosse in the Big 12. All are `committed`: no source said any player had signed. 15 are
high confidence and 1 medium (a single line on a compiled class list, matched by class year and a
Gilroy club). Seven carry a date (Feb 2026, Feb 4, Apr 23 twice, Aug 6, Sep 18 and Oct 1, 2026).
They rest on 43 source entries on 36 URLs: SportsRecruits 23 (fourteen of the players' own profiles
and nine of SportsRecruits' college pages), news 7 on 6 URLs (two Stick Together issues, The Talon,
two Marin IJ stories and The Saratoga Falcon), club sites 7 on 3 (the SF Hawks table, STEPS
California's and ADVNC Lacrosse's commitment pages), compiled lists 5 on 3 (FH College Path's class
lists and Lacrosse Masters) and St. Ignatius's athletics site 1.

**It is research, not a script.** Fourteen sweeps ran on 2026-10-03: four by source family
(commitment lists and recruiting aggregators; NorCal clubs and field hockey media; school and local
news for SCVAL and BVAL, then for MCAL and PCAL) and ten player by player, which looked up 609
players on the 37 teams with roster rows: every junior, senior and ungraded row, and any younger
player with a linked recruiting profile. They converged on the same seven
candidates, each found by two to five of them. Every candidate was then re-opened by a checker and,
independently, by a refuter trying to break it; all seven survived, and only sources both passes
confirmed were kept. A completeness critic read every sweep's coverage and planned five follow-ups
(unread club commitment lists, unopened NCSA and Hudl profiles, school sites that had failed, the
watchlisted seniors, and one spreadsheet lead), which found no new commitment and two more dated
sources for existing ones (St. Ignatius athletics' Oct 1 report and a Feb 4 Stick Together issue),
each kept only after a hand re-read and a final audit that re-opened every source in the file.
A second round on 2026-10-04 widened the rule to any sport and swept again for field hockey: every
"Committed Athletes" entry on SportsRecruits' field hockey, lacrosse and soccer college pages (with
the California profiles behind them), a SportsRecruits profile probe and a search of its athlete
index for all 716 rows on the 43 teams then tracked, the field hockey, lacrosse and soccer commitment lists and databases, every
2025-26 story on 18 student papers and 8 local papers, and the club-tied players one by one. It found nine commitments in other sports
and no new field hockey one that meets the rule; a checker and an independent refuter re-opened each
(both kept the nine, and the refuter dropped a field hockey "planning to continue" that is a plan,
not a commitment), and a final audit found every quote in the file on its page. Later that day the
round was taken to the six EAL teams' schools, whose 95 rows had been swept for field hockey only:
the same field hockey, lacrosse and soccer college pages and lists, ClubLax, TopDrawerSoccer and
SoccerWire, NorCal club lists in five sports, a search of each of the 95 names since January 2025
on five local papers' sites (the first 20 results on four of them) with full crawls of two papers'
high school sections, two student papers, and two web searches for each junior and senior; the same
day's recruiting-profiles research ran a SportsRecruits profile probe for all 95 in every sport and
NCSA and FieldLevel probes for field hockey. It found no commitment in any sport; SportsRecruits'
athlete search was not run for these rows and their freshmen and sophomores got no web searches, so
EAL recall is lower than the other leagues'. On 2026-10-06 the round was taken to the 53 Southern
California teams' schools (842 rows): SportsRecruits' field hockey college pages and the commits API
behind them (35,060 records), its lacrosse, soccer, volleyball, basketball, water polo and softball
college pages, FH College Path, Play College Field Hockey, the SoCal clubs' own pages, TopDrawerSoccer,
SoccerWire, ClubLax and other lists, the San Diego Union-Tribune, the OC Register and the student
papers that answered, a SportsRecruits profile probe in every sport for every row, and web searches for
840 of the 842 rows: one for each junior and ungraded row of the first pass and two for each senior, then
two for each of the freshmen and sophomores and 86 of the 88 ungraded rows it had not reached (a second
pass, 456 searches). The two rows never searched are Samantha Ippolito and Ella Rennie, whose commitments the list
sweeps had already found. A checker
and an independent refuter re-opened each of the eleven it found, and both kept all eleven (and, under
the revised nickname rule, a twelfth: Sami Lee to Columbia, kept by a fresh checker and refuter);
SportsRecruits' athlete search was not run for these rows. Recall is partial: see `docs/DATA-SOURCES.md` §1.1j3
for the sources, what was rejected and why, and the gaps.
The round of 2026-10-22 went over every row again: SportsRecruits' commits feed for every college
program (87,015 records in every sport, matched to the rosters by name, every match's profile opened)
and a profile-address probe in every sport for the 1,406 class-of-2027, class-of-2028 and ungraded
rows; the field hockey and other-sport lists and club commitment pages, read whole and matched
against every row; local, student and school news since August; and one extended web search for each
of the 1,375 class-of-2027, class-of-2028 and ungraded rows not already in the file. It found Kendall
Gann (re-read by hand and by an independent refuter, who kept it as medium) and Kaye Zilinskas (found
separately by a web search and by the SportsRecruits sweep, and re-read by hand), and no signing or
decommitment.
The round of 2026-11-03 went over every row again: SportsRecruits' commits feed read whole (87,494
records; the feed is ordered by sport, then class, so every page was read) and a profile-address probe
in every sport for all 1,673 rows; the field hockey and other-sport lists and the clubs' commitment
pages, read whole and matched against every row; news since mid-October; and web searches school by
school for all 102 schools, with name searches where they surfaced recruiting news (no extended name
search for every row, as 2026-10-22 ran). It found Frankie Lemieux and Rylie Storm's profile change; Clara
Froemming was added on the owner's word; Sophie Sant (Torrey Pines, Bowdoin) stays a near miss on the
same sheet; no signing or decommitment (the class of 2027's fall signing day is Nov 11).
The round of 2026-11-06 re-read the lists and the clubs' commitment pages whole (FH College Path's
classes 2027 to 2031, MAX Field Hockey's California table, Play College Field Hockey's sheet, the SF
Hawks', RUSH's, HTC's and NorCal Impact's pages, STEPS, ADVNC, Lacrosse Masters, TopDrawerSoccer's
California classes of 2027 and 2028, Cal Nuggets, Extra Inning Softball, MileSplit), Stick Together and
school and local news since Oct 30, matched against all 1,702 varsity rows and, for the first time, the
746 JV players the team pages list; SportsRecruits' commits feed was not re-read (SportsRecruits answered
this machine with HTTP 429). It found the Nov 5 Stick Together issue's two commitments and its school
names for Lemieux and Froemming; no JV player's commitment; no signing or decommitment.
The round of 2026-11-13, after the fall signing day, read the colleges' November signing-class releases
(every college in the file, every Division I and II field hockey program, about 130 Division I women's
lacrosse programs and 56 West Coast schools' programs in other sports), re-read the lists and clubs'
commitment pages and the news since Nov 5, re-read every linked SportsRecruits profile and read
SportsRecruits' commits feed for program ids 1 to 1,044, matching all of it against every varsity row and
JV player. It found McKenzie Rackleff's commitment, Phoebe Miller's signing and the five sources above; no
field hockey program had posted a fall signing class, and no decommitment was found. The rest of the feed and
the SportsRecruits address probe were not run (both ran whole on 2026-11-03). The round matched the rosters as they stood before the same day's roster refresh (1,702 varsity rows, now 1,803): of the 107 rows that refresh added (and 6 it removed), 47 are players the round had matched under the same name (JV-list players who joined their varsity rosters, and rows MaxPreps re-created), and the other 60, most of them at Sobrato (20), Hollister (17) and Corning (14), teams with no MaxPreps players before, are players who were not searched for commitments or profiles. A separate search the same day covered Sobrato's 20 among
all 116 players of Sobrato, Cupertino, Lynbrook and Homestead, for commitments, recruiting pages and club ties: no
commitment and no new club tie, six recruiting pages (`docs/DATA-SOURCES.md` §1.1j).
The round of 2026-11-22 went over the rosters as refreshed on 2026-11-13 (1,775 varsity rows and the 860 JV
players the team pages list), so the 60 rows that refresh added were matched for the first time. It read the
lists and the clubs' commitment pages whole (MAX Field Hockey's table is now 73 pages and 1,752 rows; Stick
Together has posted nothing since Nov 5), 4,050 stories on 964 college athletics sites' news feeds (418 of them
signing releases dated Nov 9 or later), 11,728 posts of Nov 4 to 22 on 44 Northern California student and local
papers' sites, ten Southern California student papers and the local outlets that answered, the Orange County
Register's November signing list (from a copy the owner supplied), and every linked SportsRecruits profile, twice.
Sites that refuse a plain request were read in a headless browser where it was shown the page. It found Abby
Feldman's commitment and the eight sources above; no field hockey college in the file had posted a class-of-2027
signing release, and no signing, changed college or decommitment was found. Not done: SportsRecruits' commits feed
was read for program ids 1 to 112, 454 to 474 and 1,045 to 3,700 only (24,179 records; the ids between, most of the
feed, were not read), its address probe reached 208 of the 885 class-of-2027 and class-of-2028 rows with no linked
profile, and no name-by-name web search ran (the 50 searches made returned almost nothing published after Nov 5).
Not read: the San Diego Union-Tribune's article bodies (subscribers only), Harvard-Westlake's, Saint Francis' and
Harvard's sites (a bot check in the browser too), Redwood's and Marin Catholic's commitment ceremonies and San
Diego County's signing event of Nov 12 (374 athletes, no names published). `docs/DATA-SOURCES.md` §1.1j3 has the
rest.

**The round of 2026-12-13, all four sports** (DATA-SOURCES §1.15, last entry) went over every row of the four
builds, varsity and JV (11,357 rows), in every sport. Four new commitments: Sophia Norton (Piedmont Hills, soccer) to
UC Riverside (her own claimed PrepSoccer page and PrepSoccer's California list, 12/10/26; the round wrote Cincinnati,
which the page's older scouting notes still name, and the record was corrected on 2026-12-16 on the owner's word, both
pages then naming UC Riverside); Molly Ogden (Torrey Pines,
field hockey) to Bentley in lacrosse (her own SportsRecruits page, 12/7/2026); Sabina Sutaria (Menlo School, soccer)
signed with UC Irvine in water polo (UC Irvine's release of Nov 23 and Menlo School's own story of Nov 11); Apollonia
Cortese (Thomas More, volleyball) to Denver in lacrosse (Prep Girls Lacrosse's page and list, both naming Thomas
More, and her own SportsRecruits page). Now signed: Claire Johnson (Redwood) with Cal in lacrosse (Cal's release of
Dec 4), Delaney Kumer (Carlmont) with UC Davis in soccer (UC Davis' release of Dec 11 lists her among its signees
with Carlmont, so hers is high now too). USC's release of Dec 2 says Jace Cannon (Serra) has signed in football, but
Serra's basketball roster no longer lists him, so his record is roster drift and stays as it was (`pnpm roster-drift`
holds a change to it). Shyla Paredes (Valley Christian) is high:
Stick Together's NCFH.net awards post of Dec 8 names her school with her Cal Baptist softball commitment.
Bentley and Denver are new colleges, UC Irvine has a water polo program and (since 2026-12-16) UC Riverside a soccer program. Not added: Zuri Brandt's
Washington commitment, removed on 2026-11-25, as MaxPreps' Mitty roster still does not list her; Wyatt Vonblanco
(Serra), committed in Prep Hoops' class of 2026 and on Cal State San Marcos' 2026-27 roster, a graduate's row.
SportsRecruits' commits feed was read whole (88,891 records), and its name-and-class matches outside the file were
all out-of-state namesakes.

**When a roster refetch breaks it.** As for the clubs: a commitment whose player's row `pnpm fetch-rosters`
drops or respells, or the overlay marks JV, is roster drift, left out of the site and reported as
`commits: <team> / <player> (<college>): <what>` (`pnpm roster-drift`, a warning on the refresh's run page). A
player index of another season than the rosters' still throws at import. Re-check the commitment's sources, then
edit or drop it by hand. On a rollover the seniors graduate: their commitments stay in the file, shown nowhere, and
the new season's research adds the new class's.

`src/store/players/commits.ts` is the read API: `getCommitments()` in display order (class, then school, then
name), `getColleges()` (alphabetical by display name), `getCollege(slug)`, `commitProgram(commitment)` (its
college's team in its sport, with that team's level), `getCollegeCommitments(slug)`,
`getTeamCommitments(team)`, `getPlayerCommitment(team, athleteId)` and `commitClassOf(commitment)`.
`src/site/features/commits/commit-view.ts` builds the page and the roster line and chooses every word they
say. `/commits` is one static page (DESIGN §21): one section per class year, then the colleges, then
how commitments are matched; every team page with a committed player shows a commitment line under
that player's facts ("Committed: Colgate", or "Committed: St. Lawrence (soccer)" in another sport),
linking the player's row there. The gates know the
page: `assert:prerender`, `assert-vinext-prerender.ts` and `smoke-server.sh` expect it among the
fixed pages, and `a11y-axe.mjs` checks it.

### Instagram accounts

`data/field-hockey/instagram.json` holds the official Instagram account of each team's field hockey program and of each
club in `data/field-hockey/clubs.json`, where one was found; the team page's Elsewhere row and the club page's link
row link it ("Instagram"). These are links, not sources: the rule that social media is never a source
(`BANNED_HOSTS`, under Clubs and College commitments) still holds, and no fact on the site is read from
an account. A team's account is the field hockey program's own, never the school's or the athletics
department's account for every sport, a booster club's, a club team's or a player's. A team whose JV
squad keeps its own account has a second record (`level: "jv"`), linked as "JV Instagram". Each record
says where the handle was found (`foundAt`: a club's website, a school's athletics page, a student paper;
null when only a search or the site's owner turned it up) and how (`note`, never rendered): a link
from the school's, the program's or the club's own page, a page naming it, a search result whose
profile name and bio are the team's, or the site owner's confirmation. A page of the owner's own linking
the account is not required (owner decision, 2026-11-13). No record means we found no account we could check, not
that there is none.

The file is research, written by hand on 2026-11-13 (its `builtBy` and `notes` say how); nothing
rewrites it. `src/store/links/instagram.ts` validates it at import (lower-case handles, registry team and
club slugs, a team at most once per level, no handle twice, an https `foundAt` off social media), so a bad file fails `pnpm test` and the
build (`tests/data/instagram-file.test.ts`). A second round on 2026-11-14 went back over the 64 teams and 9
clubs without a record and added Tamalpais's and two clubs' (Lightning, the Huntington Beach Surfers); the
owner then gave Los Altos's, Homestead's, Valley Christian's and Lynbrook's, and trying likely handles
(`<school>fieldhockey`, `<school>fockey`, `<school>fh` and the like) found seven BVAL teams'. On
2026-11-15 the owner gave four San Diego teams' (San Marcos, Poway, Bishop's, Canyon Hills): 57 records for
54 of the 102 teams, and 21 of the 28 clubs. On 2026-11-16 the owner gave Davis's (`davisfieldhockey`), in place
of the account a search had found. On 2026-11-27 the owner gave Saratoga's (`togafieldhockey`): 58 records for 55
of the 102 teams. On 2026-12-05 the owner gave Del Mar's (`donsfieldhockey`): 59 records for 56.

On 2026-12-23 every club then without a record was researched, in all four sports: 22 of the 29 field hockey clubs,
55 of the 61 soccer clubs, 67 of the 77 volleyball clubs and 28 of the 58 basketball clubs have an account now. The
same round covered the national clubs of `national-clubs.json`, whose accounts are the field hockey file's `national`
list (129 records; a national club with a `siteClub` reads that club's record in `clubs`): the
/national-clubs pages and the tournaments' club and team pages link them beside the club's website. How each was
checked, and what was turned down: DATA-SOURCES §1.10.

The soccer, basketball and volleyball builds read their own files (`data/soccer/`, `data/basketball/`,
`data/volleyball/`), researched on 2026-11-14 under the same rule for that build's program: the girls
soccer, boys basketball or girls volleyball program's own account, or one the school's boys and girls
teams share (its note says so), never the other gender's alone. Coverage: **68 of the 123 soccer
teams, 26 of the 133 basketball teams and 24 of the 60 volleyball teams** (2026-12-06, after a second round on 2026-11-27 over
the teams the registries had gained and every team then without a record; Instagram showed most profiles that day
only behind its login page, so those records were kept unopened, at the owner's direction, on the page or search
result each note names. A third soccer round requested likely handles as profile pages in a headless browser and
kept 38 more whose profile places them at the school, and the owner placed or gave sixteen more, two of them on 2026-11-28; on 2026-12-05 the owner replaced Aptos's guessed account and on 2026-12-06 gave Westmont's and Sacred Heart Prep's; profiles turned down are kept in the file's `rejected` list: DATA-SOURCES §1.10). Most of these schools' sites
link only the school's or the athletics department's account, and a profile that does not say which
school it is ("Fremont Girls Soccer", "MVHS Girls Volleyball") is left out unless a page of the school's
links it, the profile links the school's own page, or the site's owner confirms it (its note says so).

### Hudl TV broadcasts

`data/field-hockey/hudl-streams.json` (and its siblings under `data/soccer/`, `data/basketball/` and `data/volleyball/`)
holds the Hudl TV broadcast of a game where a covered school streams it on Hudl's fan site, keyed by contest
id: the game page shows it as a "Hudl TV" button beside "NFHS stream" (a final's replay among its result
links), a team's Next card and the bracket cells as a pill, and the home page's next-game card as its stream
chip when MaxPreps has no NFHS stream. MaxPreps never carries a Hudl broadcast, so the links were read from
each school's fan.hudl.com page on 2026-11-14 and matched to the games by sport, varsity team, date and
opponent (docs/DATA-SOURCES.md §1.12). The file is research, written by a script run by hand; nothing in the
data jobs rewrites it. `src/store/season/hudl-streams.ts` validates it at import (each contest once, every link a
fan.hudl.com watch page) and adds each link to its game where `src/store/season/snapshot.ts` reads the snapshot, so a refresh
keeps them; a record whose game has left the snapshot is ignored (`tests/data/hudl-streams-file.test.ts`).

### Hudl team pages

`data/field-hockey/hudl-teams.json` (and its siblings under `data/soccer/`, `data/basketball/`, `data/volleyball/` and
`data/val-soccer/`) holds each team's own page on Hudl's fan site, where its school has one: the varsity team of the
build's sport (girls field hockey, girls soccer, boys basketball, girls volleyball). The team page's Elsewhere row links
it as "Hudl", after MaxPreps and SI.com. Found on 2026-11-29 through Hudl's public GraphQL endpoint for every
registry team's school (docs/DATA-SOURCES.md §1.12a): 244 of the 429 teams are linked (field hockey 37 of 102, girls
soccer 78 of 123, boys basketball 84 of 133, girls volleyball 45 of 60, the VAL none of 11). A team whose Hudl page
has not been used since before 2025 is not linked. Each team not linked is in the file's `unmatched` list with the
reason: its school is not on Hudl under its name, it has no such team there, or the page is unused. The page is a
link, not a source: nothing on the site is read from it, and its roster can be last season's carried over. The file is
research, written by a script run by hand; no data job rewrites it. `src/store/links/hudl-teams.ts` validates it at import
(registry teams only, each once; every link a fan.hudl.com team page whose ids are the record's; no Hudl team twice;
`tests/data/hudl-teams-file.test.ts`).

## Code layout

```
app/                   routes: each page reads data, builds its view and composes components
components/<feature>/  one folder per area of the site; React components (PascalCase .tsx) beside
                       the view models that decide what they show (kebab-case .ts, mostly *-view.ts)
components/{ui,game-row,layout,metadata,prefs,words}/   shared across features (below)
lib/                   data, config and engines; no React
lib/sports/            the sport this build covers (current.ts) and its definition: ids, words,
                       rating constants, stat lines (docs/MULTI-SPORT.md)
src/catalog/sports/home.ts            what `/` is in this build (SPORT_HOME), spelled out for every server module (DESIGN §40)
data/                  the committed JSON the site is built from: data/<sport>/ per sport, and the
                       files kept by person across sports (players.json, player-identity.json,
                       player-accounts.json, commitments.json)
scripts/               the data refresh, the build assertions and dev tools
                       (.ts run with tsx, .mjs with plain node, but for fetch-club-rosters-ncva.mjs, which
                       imports lib/sources and so runs with tsx)
```

Imports run `app/` → `components/` → `lib/`, never back up: nothing in `lib/` imports a component,
and no feature folder imports a route. Inside `components/`, the shared folders import no feature,
with one deliberate exception: `metadata/` draws each feature's OG card and JSON-LD, so it reads the
game's and the standings' view models. Features build on the shared folders and, where one page shows
another's thing, on each other: a team page shows its JV and freshman blocks, a day's game list links
a playoff game to its place in the bracket through `playoffs/bracket-link.ts`, and the archive draws
its brackets with the one drawer (`playoffs/BracketView.tsx`).

**`components/`.** Features: `about`, `club-calendar`, `club-season` (`/club-season`, volleyball's), `clubs`, `commits`, `festival` (the
tournament pages under `/tournaments`), `tournaments` (its index, series pages and breadcrumb), `freshman`, `game`, `history`, `home`, `jv`,
`leaders`, `playoffs`, `recruiting`, `schedule` (also `/scores/<date>`), `search` (the team finder),
`standings`, `teams`. Shared folders:

| Folder | Holds |
|---|---|
| `ui/` | presentational building blocks used by several features (chips, strips, the stretched team-row link and its pin note) and `describe-game.ts`, the game rows' view model |
| `game-row/` | the faces of one game in a list: `GameRow` (a day's row) and `GameLogRow` (a team's log and the season series), and the summary pieces they share |
| `layout/` | the page chrome: header, nav, tab bar, page header, attribution, site constants, the league chips' targets |
| `metadata/` | what crawlers and link previews see: the OG and icon image renderers (kebab-case, like Next's own `opengraph-image.tsx`) and JSON-LD |
| `prefs/` | the remembered league, theme and pinned team: the inline `<head>` scripts that apply them before paint, the client hooks that read them and the controls that change them (league and region switchers, theme toggle, pin) |
| `words/` | copy helpers shared across features: plurals, capitalizing, membership and position words, team short names, pin labels, MaxPreps and source-host labels |

A component used by one feature lives in that feature's folder, not in `ui/`.

**`lib/`.** The modules the rest of the site leans on sit at the root: `types`, `season`, `leagues`
(the league table, its lookups and `assertLeagues`), `teams`, `data` (the one read API over the
snapshot, SPEC §13.3), `data-file` (the bundled-or-override read and validation every data file goes
through), `format`, `classify`, `schema-primitives`, `stable-json`,
`game-id`, `search` and `time-zone` (the IANA zone, an import-free leaf so `format` does not load the
sport definition). The rest is grouped by domain:

| Folder | Holds |
|---|---|
| `league-config/` | each league's facts (one file per league, as in `registry/`), the sections and regions, the config shapes and `DATA_QUALITY` |
| `registry/` | each league's teams, assembled by `src/catalog/teams/teams.ts` |
| `fixtures/` | the fixture ledger: this site's own record of the games it has had to say something about, one file per sport, and the views the pipeline reads it through (as the editor's claims) |
| `claims/` | what each source says about a game: the claims file, the claim store, fixture identity, the per-stage view and resolve, one module per source's claims, and the seeding from a snapshot (build-time only; `tests/ingest/claims/boundary.test.ts` keeps the site and the snapshot loader from reaching it; `docs/DATA-SOURCES.md` §4.2) |
| `snapshot/` | the snapshot's Zod schema, its config invariants, the load path and its migrations, the content hash, the season build and the content dates |
| `standings/` | the tiebreak engine, the playoff-ladder copy, the MaxPreps cross-check, missing official results and postseason pairings |
| `postseason/` | postseason state, rounds and outcomes, and the CCS and San Diego bracket files |
| `jv/` | the JV games file, its merge, corrections and standings |
| `history/` | the 2025-26 archive and last season's records |
| `players/` | rosters, player stats, clubs and college commitments |
| `ratings/` | Elo and Elo-adjusted scoring |
| `schools/` | school addresses, venues and mascots |
| `social/` | teams' (varsity and JV) and clubs' official Instagram accounts |
| `crosscheck/` | the si.com backfill and the cross-checks against si.com and cifsshome.org (build-time only, but for the `cifss-notes` leaf /about prints) |
| `official/` | the official-fixtures bundles and their matching (build-time only) |
| `pipeline/`, `sources/` | the data refresh: the pipeline, its steps and row normalization, and the per-source fetchers and parsers, among them `sources/tm2sign/`, TM2Sign's public API for volleyball's club season (its addresses, paging and row normalization; the club-roster fetch reads through it) (build-time only) |

There are no `index.ts` barrels: several `lib/` modules read a data file or assert their config when
imported, and a barrel would run all of that (and pull in zod) for any one symbol. Three tests hold the
boundaries: `tests/architecture/client-boundary.test.ts` keeps every `'use client'` module to a short allowlist
of client-safe `lib/` modules, `tests/architecture/build-only-boundary.test.ts` keeps `app/`,
`components/` and `proxy.ts` (the Worker's request-time entry) from reaching the build-time-only folders above, and `tests/architecture/data-boundary.test.ts`
freezes the list of `lib/` domain modules that import the `src/store/season/` snapshot singleton (it may
shrink, never grow).

`eslint.config.mjs` adds the direct-import layer rules as lint errors (`no-restricted-imports`), so
they show in the editor: `lib/` never imports `components/`, `app/`, `scripts/` or `tests/` (nor
uses the `@/` alias); `lib/sources/` never imports `lib/pipeline/` or `lib/crosscheck/`;
`lib/crosscheck/` and `lib/official/` never import `lib/pipeline/`; `app/` and `components/` never
import `scripts/`, `tests/` or a build-only `lib/` folder (but for `src/domain/results/cifss-notes`);
and `scripts/` never imports `tests/`. `tests/architecture/lint-boundaries.test.ts` checks that each zone fires.

## Local development

```bash
pnpm install
pnpm dev            # next dev (port 3000)
pnpm typecheck      # next typegen, then tsc --noEmit
pnpm typecheck:scope 'lib/**'   # dev-only, not a CI gate: the same tsc run, failing only on
                                # diagnostics inside the given globs (agents sharing one tree)
pnpm lint           # eslint
pnpm test           # vitest run
pnpm build          # next build — prerenders every route from data/field-hockey/snapshot.json
pnpm start          # next start — serves .next/ on port 3000

pnpm dev:vinext     # vite dev (vinext) on port 3001, so it can run beside `pnpm dev`
pnpm build:vinext   # vite build into dist/ — prerenders every route, as `pnpm build` does
pnpm start:vinext   # vinext start — serves dist/ on port 3000 (-p/--port <n>, or PORT)

pnpm build:cloudflare    # vite build --mode cloudflare — the same prerender, as a Cloudflare
                         # Worker in .cloudflare/output/ (it empties dist/: run build:vinext
                         # again before start:vinext)
pnpm preview:cloudflare  # vite preview --mode cloudflare — runs that build in workerd, port 4173
pnpm deploy:cloudflare   # vinext-cloudflare deploy — rebuilds it and uploads it to Cloudflare

pnpm assert:prerender    # after a build: every route family prerendered, with exact counts from the snapshot
pnpm assert:budgets      # after a build: snapshot, page-weight and first-load JS budgets
pnpm assert:copy         # after a build: copy-honesty scan of the built HTML
pnpm assert:vinext       # after build:vinext (or build:cloudflare, with --cloudflare): the same route families
pnpm build-official-fixtures   # rewrite data/field-hockey/official/*.json (never hand-edit them; --check verifies)
pnpm gate:d              # the full gate: Next, vinext and Cloudflare builds, smoke and axe on each
```

`pnpm build` and `next dev` both read the snapshot already checked into `data/<sport>/`, so you can
develop and build without ever calling a live upstream API. Every build bundles seventeen data files
into its server code, each imported by its read module, so no server reads `data/` at run time:

| File | Read by |
|---|---|
| `data/field-hockey/snapshot.json` | `src/store/season/snapshot.ts` |
| `data/field-hockey/history-2025-26.json` | `src/store/history/history.ts` |
| `data/field-hockey/history-brackets-2025-26.json` | `src/store/history/history.ts` |
| `data/field-hockey/prior-season.json` | `src/store/history/prior-season.ts` |
| `data/field-hockey/player-stats.json` | `src/store/players/player-stats.ts` |
| `data/field-hockey/jv.json` | `src/store/levels/jv.ts` |
| `data/field-hockey/team-rosters.json` (each team's varsity and JV squad, by person; written by `pnpm build-players`), `data/field-hockey/rosters-enrichment.json` (coaches, notes, what other sources showed) | `src/store/players/rosters.ts`, and `src/store/levels/jv-rosters.ts` through it |
| `data/field-hockey/player-index.json` (the recruiting pages of the people on the rosters, and who is gone from one; written by `pnpm build-players`) | `src/store/players/player-index.ts` |
| the JV lists' recruiting profiles (`data/player-accounts.json`, through the player index) | `src/store/levels/jv-profiles.ts` |
| `data/field-hockey/clubs.json` | `src/store/clubs/clubs.ts` |
| `data/commitments.json` (every build's) | `src/store/players/commits.ts` |
| `data/field-hockey/ccs-bracket-2026.json` | `src/store/postseason/ccs-bracket.ts` |
| `data/field-hockey/sds-brackets-2026.json` | `src/domain/postseason/sds-bracket.ts` |
| `data/field-hockey/instagram.json` (teams' and clubs' official Instagram accounts) | `src/store/links/instagram.ts` |

Nor is volleyball's NCVA event file (`data/volleyball/ncva-<key>-<season>.json`, "Girls volleyball"): it is
read with `node:fs` while the pages are prerendered (`src/store/club-season/ncva.ts`) and never imported, so the Worker does not
carry it.

`data/field-hockey/claims.json` is not one of the seventeen, and neither is `data/<sport>/claims.json`. It is the
pipeline's working state, written beside each snapshot by `pnpm fetch-data` and read only by the
next `fetch-data` run (with `node:fs`, in `src/ingest/claims/file.ts`); no build imports it and the site
never reads it, so it has no `.d.json.ts` sidecar and no override variable. Two dev scripts belong
to it (`docs/DATA-SOURCES.md` §4.2):

```bash
pnpm claims-seed                  # rewrite the claims file beside the committed snapshot, seeded from it
pnpm claims-diff                  # dev only, not in CI: every offline run on HEAD and on the working tree
                                  # must write the same snapshot.json and snapshot.meta.json
pnpm claims-diff --rev <commit>   # the same, with the code at <commit> in place of HEAD
```

The vinext scripts read the
same `app/` and `next.config.ts`; vinext adds `vite.config.ts`, `cloudflare.config.ts` for the
Worker, two patches (see "The vinext patch") and its own outputs, `dist/`, `.vinext/` and
`.cloudflare/`, all gitignored and skipped by `eslint.config.mjs`. `--mode cloudflare` is what
switches `vite.config.ts` to the Workers target, and the Vite mode also picks the dotenv files: the
three Cloudflare scripts load `.env`, `.env.local`, `.env.cloudflare` and `.env.cloudflare.local`,
never `.env.production`.

To point at a different snapshot file (e.g. a fixture-built one), set
`SCVAL_SNAPSHOT=/path/to/snapshot.json`; `SCVAL_HISTORY` does the same for
`data/field-hockey/history-2025-26.json`, `SCVAL_PLAYER_STATS` for `data/field-hockey/player-stats.json`, `SCVAL_JV` for
`data/field-hockey/jv.json`, and `SCVAL_TEAM_ROSTERS`, `SCVAL_ROSTERS_ENRICHMENT` and `SCVAL_PLAYER_INDEX` for
`data/field-hockey/team-rosters.json`, `data/field-hockey/rosters-enrichment.json` and `data/field-hockey/player-index.json` (`data/field-hockey/rosters.json`, the JV captures and the schools' JV lists are no longer bundled, so they have none: a test that changes one rebuilds the published file with `publishTeamRosters`, `src/ingest/player-registry/registry-file.ts`). All seven are read with `node:fs` when the module loads, so they work under Next, vitest, tsx and vinext's
Node target, never on a Worker, which has no filesystem to read them from: leave them unset for the
Cloudflare scripts. The other nine files have no override.

`pnpm typecheck` runs `next typegen` first because the global `PageProps`/`LayoutProps` types used
by the dynamic pages, their OG images and `app/layout.tsx` are generated into
`.next/types/routes.d.ts`, which a clean checkout does not have and which vinext's Vite plugin
overwrites with its own declarations; Next stays the type authority.

**Typecheck memory.** Every data/ JSON file the code imports has a `<name>.d.json.ts` sidecar beside
it (`data/field-hockey/snapshot.d.json.ts` for `data/field-hockey/snapshot.json`, …) that types the import `unknown`.
`allowArbitraryExtensions` in `tsconfig.json` makes tsc read the sidecar instead of the JSON.
Bundlers ignore the sidecars, so the build still imports the real file. Without the sidecars, tsc
infers a literal type for each file: 26 MB and ~800,000 lines of JSON across the four sports, put
together into four-way unions by the per-sport ternaries. Measured on 2026-11-14 with `tsc --noEmit
--extendedDiagnostics`, the sidecars cut the typecheck from 2.13 GB of heap and 54 s to 1.07 GB and
18 s. Before that it ran past Node's default ~2 GB heap and crashed in smaller containers. Nothing
used the inferred types: each loader passes the import as `unknown` to its zod schema (or, for an
empty placeholder file, casts it). `resolveJsonModule` stays on because Next requires it and
rewrites `tsconfig.json` when it is off. **A new data JSON import needs a sidecar**: copy any
existing one. `tests/architecture/json-sidecars.test.ts` fails when one is missing, because the typecheck itself
would pass, only slower and heavier.

Imports are relative everywhere (`app/`, `components/`, `lib/`, `scripts/`, `tests/`), never the
`@/` alias that `tsconfig.json` declares: Vitest has no path alias (`vitest.config.mts`), and the
tests import pages, view builders and route modules directly (tests/site/features/schedule/schedule-view.test.ts renders
`app/schedule/page.tsx` with `react-dom/server`), so a module that resolves only through `@/` fails the
moment a test reaches it.

`.github/workflows/ci.yml` runs on every push to `main` and every PR. The `gates` job runs typecheck, lint
and the roster-drift and stale-citation checks, and the `test` job the test suite in two halves side by side
(`pnpm test --shard=1/2` and `2/2`); the `a11y` job, beside them, makes the one field hockey `next build` (skipping
Next's own type check, which `gates` runs: `SCVAL_SKIP_BUILD_TYPECHECK`, `next.config.ts`) and asserts that every
route family actually prerendered (no route should ever fall back to
dynamic rendering — `generateStaticParams` covers every `/game/[id]`, `/scores/[date]` and
`/teams/[slug]`, the per-league `/standings/[league]`, `/schedule/[league]` and
`/playoffs/[league]` pages, and `/clubs/[slug]`, with exact counts read from the snapshot, the
league config and `data/field-hockey/clubs.json`), then
checks the page-weight and first-load JS budgets and a copy-honesty scan of the built HTML. Then it
starts `next start` on that build, holds it to the response contract with `scripts/checks/smoke-server.sh`
(see "vinext" under "Deploy notes"; its thousands of URLs are fetched one shard per core) and runs
`axe-core` against it (`scripts/checks/a11y-axe.mjs`, one page per core at a time) across every route family,
both themes, both a phone and a desktop viewport, failing on any serious/critical accessibility
violation. Before it measures a page, the script lays out every date group (`.sx-dategroup`, which is
`content-visibility: auto` below the fold): axe measures rows the browser has not laid out, and on a slow
runner that once read as two links overlapping on `/schedule/scval`, which no reader sees (2026-12-12).
Two more jobs, one per vinext target, run beside them (not after `gates`, so a vinext
regression shows even when Next is red). On a pull request the axe pass runs once, against the
`vinext start` server, which serves the same vinext prerender the Worker ships, and checks a sample
(`SCVAL_A11Y_SAMPLE=1`, as do the volleyball and VAL Workers' passes on a pull request): every route in both themes and at
both widths but not in all four pairs, and each league's score view in one pair, about half the page loads. A push to
`main` (what the deploy waits for) and a manual run put all three servers through every pair.
`vinext` builds with `pnpm build:vinext`; `cloudflare` first validates the deploy setup with
`vinext-cloudflare deploy --env cloudflare --dry-run`, which needs no credentials, then builds with
`pnpm build:cloudflare` and a non-localhost `SITE_URL`. Each asserts with
`scripts/checks/assert-vinext-prerender.ts` that every route rendered with `revalidate: false`, that the
static pages, metadata routes and Route Handlers are on disk, that the page families and their OG
images are exactly the ones the Next build's assertion expects (standings, schedule, playoffs, game,
date and team, with OG/page parity by name, plus the clubs pages, which have no OG card) and that
the prerendered sitemap lists exactly the prerendered pages; for the Worker it also checks that
every one of them is packaged into the static-assets cache and every file its index lists is there,
that `_headers` is there, and that nothing else ships: no precompressed copy, and nothing at the
top level of the upload but `_headers`, `_next/` and `_vinext/` unless `.assetsignore` keeps it
out. Then each starts its server (`vinext start`, or the Worker in workerd through `vite preview`)
and runs the same `scripts/checks/smoke-server.sh` and axe passes against it (the Worker's axe pass outside a pull
request only). The other sports ship only as Workers, so their jobs build each sport as its Worker alone, whose
prerender is vinext's, and run the build assertions on it: `assert-vinext-prerender.ts --cloudflare` (which also checks
every team page's Roster and Player stats sections, as `assert:prerender` does on the Next build), then
`assert:budgets --vinext`, `assert:copy --vinext` and `assert:text-runs --vinext`, which read the vinext prerender
(`dist/server/prerendered-routes`, `scripts/checks/lib/built-pages.ts`) instead of `.next`. There is no `next build` of a sport
but field hockey. With `--vinext` the budgets measure first-load JS from the page itself (the scripts it loads and their
static imports, `scripts/checks/lib/vinext-first-load.ts`), against the Next line plus what vinext's client runtime weighs over
Next's, and `assert:copy` also reads each page's whole RSC payload (its `.rsc` file), since vinext cuts the payload it
inlines wherever its stream flushed. Volleyball's, the longest, is two jobs side by side, each building the Worker: one
runs the assertions and the smoke, the other the axe pass (the Worker's output is over a gigabyte, too big to hand
between jobs). The VAL's Worker, the smallest build, also gets the axe pass, in the same job as its assertions
(since 2026-12-14; its score view is `/`). Uploading the Worker is Cloudflare Workers Builds' job (see "Cloudflare Workers").

### Girls soccer

One sport per build (docs/MULTI-SPORT.md). `SCVAL_SPORT` picks it: unset (or `field-hockey`) builds this
site; `soccer` builds the girls soccer site (SCVAL, BVAL, WCAL, WBAL, PAL, SCCAL, PCAL and PSAL) from `data/soccer/`. Every command takes it:

```bash
SCVAL_SPORT=soccer pnpm fetch-data --no-vnn               # data/soccer/snapshot.json (VNN is field hockey's)
SCVAL_SPORT=soccer pnpm fetch-rosters                      # data/soccer/rosters.json
SCVAL_SPORT=soccer pnpm fetch-rosters --level freshman     # data/soccer/freshman-rosters.json
SCVAL_SPORT=soccer pnpm fetch-jv                          # data/soccer/jv.json (MaxPreps and si.com JV pages)
SCVAL_SPORT=soccer pnpm fetch-jv --level freshman         # data/soccer/freshman.json (MaxPreps' freshman feeds; "Freshman games")
SCVAL_SPORT=soccer pnpm fetch-player-stats                 # data/soccer/player-stats.json
SCVAL_SPORT=soccer pnpm fetch-prior-season                 # data/soccer/prior-season.json (2025-26, seeds the ratings)
SCVAL_SPORT=soccer pnpm build                              # or pnpm build:vinext / build:cloudflare
SCVAL_SPORT=soccer pnpm exec tsx scripts/checks/assert-prerender.ts   # and assert-budgets, assert-copy
```

What the soccer build has: SCVAL's two divisions from the official 2026-27 girls schedules (transcribed to
`data/soccer/official/scval-2026.json`), the SCVAL Soccer By-Laws' 3-1-0 points, head-to-head tiebreak and
CCS ladder (De Anza 1-3 and El Camino 1 are automatic), standings, schedules, scores, team and game pages,
leaders, JV, /playoffs and /history/2025-26 (SCVAL's 2025-26 final standings, varsity and JV, and all-league
teams, from SCVAL's own PDFs, and the WCAL's and the WBAL's from theirs; see "Last season's standings in the soccer
and basketball builds" and "WCAL and WBAL last season"), and, since 2026-11-21, /clubs, /clubs/[slug], /commits
and /recruiting ("Girls soccer and boys basketball: recruiting"). What it leaves out: /club-calendar, the VNN
calendars and the region toggle. It reads si.com's girls soccer pages as field hockey reads its own: the scores
cross-check MaxPreps' and backfill a missing one under the same rules, except that a MaxPreps 0-0 is never
replaced (a draw is a real soccer result; `SPORT.sblive.replacesZeroZeroTies`), and each school's si.com JV team
page adds JV games. Every team's si.com ids are in `src/catalog/teams/registry/soccer/`, harvested from si.com's league
standings pages and team search and checked against each team's own page (2026-11-21). The CCS dates come
from the CCS 2026-27 Playoff Calendar and Soccer Committee report; the field size, at-large count and hosting
rule (the CCS Soccer Bylaws') are still `null` in `src/catalog/leagues/config/soccer/sections.ts`.

### Middle school girls soccer: the VAL

`SCVAL_SPORT=val-soccer` builds the Valley Athletic League's girls soccer site from `data/val-soccer/` (owner request,
2026-11-21). Its primary source is the league's own TeamSideline site (`src/catalog/sports/val-soccer.ts`: `primary:
'teamsideline'`), so `fetch-data` reads two pages and nothing else:

```bash
SCVAL_SPORT=val-soccer pnpm fetch-data      # data/val-soccer/snapshot.json from the 7th/8th grade page (one request)
SCVAL_SPORT=val-soccer pnpm fetch-jv        # data/val-soccer/jv.json from the 6th/7th grade page (one request)
SCVAL_SPORT=val-soccer pnpm build           # or pnpm build:vinext / build:cloudflare
SCVAL_SPORT=val-soccer pnpm assert:prerender   # and assert:budgets, assert:copy
```

How it differs from the high school builds:

- **The pipeline's primary stage reads the league's page** (`src/ingest/pipeline/primary.ts`, `src/ingest/pipeline/steps/teamsideline-step.ts`):
  the page is parsed whole (`src/ingest/sources/teamsideline/page.ts`), checked to be the configured program and level, and read
  as games (`src/ingest/sources/teamsideline/games.ts`) whose contest ids are `teamsideline:<schedule id>-<away>-at-<home>`
  (one meeting a pair, so a moved game keeps its id) and `teamsideline:<schedule id>-g<n>` for a playoff game. A page
  that cannot be read, or is another program's or level's, freezes the league, which with one league aborts the run:
  the previous snapshot stays. si.com, cifsshome.org, the VNN calendars and the CCS are never read.
- **The league** (`src/catalog/leagues/config/val-soccer/val.ts`): one table of eleven, a single round robin (ten games each,
  `meetings: 1`), 3-1-0 points and the league's playoff seeding tiebreakers (VAL Soccer Rules 18 and T1-T3), and a
  six-team league tournament with byes for 1st and 2nd and a fixed bracket (`semifinals: 'fixed'`: 1st hosts the
  winner of 4th v 5th, 2nd the winner of 3rd v 6th), its final at a field still to be set (`finalSite: null`).
- **No section and no CCS**: the league's section is `none` (`src/catalog/leagues/config/val-soccer/sections.ts`),
  `CCS` is null and the snapshot's `playoffs` is null; /playoffs shows the league's own tournament.
- **The levels are grades** (`src/site/words/level-words.ts`): 7th/8th grade is the main level and 6th/7th grade
  the second, on the /jv pages, which print "6th/7th" wherever a high school build prints "JV".
- **No players**: the build lists no roster, player or player statistic (`SPORT_LISTS_PLAYERS`), and is never read
  into `data/players.json`. Its roster and stats files are placeholders with every team `pending`.
- **Its own About page** (`src/site/features/about/LeagueSiteAbout.tsx`): the sources, rules and playoffs as they are for this
  build, under the anchors the other pages link to.
- **Ids of our own**: a school's id is `val-<slug>`; Cupertino and Sunnyvale Middle School are `cupertino-ms` and
  `sunnyvale-ms`. The league publishes no school colors, so every badge has one neutral pair.
- **Mascot tiles from the schools' own sites**: the league publishes no logos and MaxPreps carries none of these
  schools, so each tile is the logo on the school's own site (`SOURCE_OVERRIDES` in scripts/season/fetch-mascots.ts, read
  2026-11-28; `SCVAL_SPORT=val-soccer pnpm fetch-mascots --only <slug>`). Sunnyvale Middle School's is the Spartan
  helmet cropped from its "sms spartans" lockup; Lawson's site has only a 191×74 "Lawson Lightning" wordmark. Until
  then the tiles were the schools' initials (`scripts/build-initials-tiles.ts`, removed with its last school).

The offline corpus is `tests/fixtures/corpus/val-soccer-2026-11-21/`, and the parser's fixtures are three captured
pages under `tests/fixtures/teamsideline/`. `update-data-val-soccer.yml` refreshes the data twice a day from Nov 21 to
Feb 11. It is served at https://mssoccer.ncfh.net by the Worker `scvalfh-val-soccer` (since 2026-11-21). Not done
yet: comparing the league's own table with the computed one (it is read but not compared), and the boys' season (Season #4, Feb 22 - Mar 25, the same build with the boys' schedule ids).

### Boys basketball

`SCVAL_SPORT=basketball` builds the boys basketball site (SCVAL, BVAL, WCAL, WBAL, PAL, SCCAL, PCAL and PSAL) from
`data/basketball/`. Every command takes it:

```bash
SCVAL_SPORT=basketball pnpm build-scval-basketball-fixtures     # data/basketball/official/scval-2026.json, from the two schedule texts
SCVAL_SPORT=basketball pnpm fetch-data --no-vnn                 # data/basketball/snapshot.json
SCVAL_SPORT=basketball pnpm fetch-rosters                        # data/basketball/rosters.json
SCVAL_SPORT=basketball pnpm fetch-rosters --level jv             # data/basketball/jv-rosters.json
SCVAL_SPORT=basketball pnpm fetch-rosters --level freshman       # data/basketball/freshman-rosters.json
SCVAL_SPORT=basketball pnpm fetch-jv                             # data/basketball/jv.json
SCVAL_SPORT=basketball pnpm fetch-jv --level freshman            # data/basketball/freshman.json ("Freshman games")
SCVAL_SPORT=basketball pnpm fetch-player-stats                   # data/basketball/player-stats.json
SCVAL_SPORT=basketball pnpm fetch-prior-season                   # data/basketball/prior-season.json (2025-26, seeds the ratings)
SCVAL_SPORT=basketball pnpm build                                # or pnpm build:vinext / build:cloudflare
SCVAL_SPORT=basketball pnpm exec tsx scripts/checks/assert-prerender.ts # and assert-budgets, assert-copy
```

What is basketball's own (each from a document read 2026-11-10, cited in
`src/catalog/leagues/config/basketball/scval.ts` and `src/catalog/sports/basketball.ts`):

- **The table is ordered on the league record, not on points** (SCVAL Basketball By-Laws Article VI §1: "A
  team's league record determines their finish in league play"): `LeagueRules.orderBy: 'win-pct'`, so the
  order column is PCT and a 3-0 team is ahead of a 3-1 team while De Anza's seven teams take turns on a bye.
  Ties are broken by head-to-head, then by the record against each other team from first place down
  (`record-vs-placed`), then by a blind coaches' vote and a coin flip, which this site cannot compute, so the
  teams stay level (`coaches-vote`).
- **No game ends level**, so records read W-L (`Sport.scoring.allowsTies`, `recordString` in `src/domain/games/record-words.ts`),
  and the for/against columns are PF, PA and PD.
- **The official schedule is a bundle built by a script**: `pnpm build-scval-basketball-fixtures` parses the
  text of the two schedule PDFs (`tests/fixtures/official/source/scval-basketball-boys-*.txt`) into 98
  fixtures, each with its varsity time and its JV game. Both documents head one column "FRIDAY, FEBRUARY 7";
  February 7, 2027 is a Sunday, when the By-Laws allow no game, so the column is read as Friday Feb 5
  (`DATE_CORRECTIONS`), which is the date MaxPreps has for all seven games.
- **CCS**: De Anza's top three and the El Camino champion are automatic (Article VI §2.1). The playoffs open
  with a first round on Fri Feb 19 (`keyDates.firstRound`, read through `ccsFirstDay`), before the
  quarterfinals, and a second on Sat Feb 20 (`keyDates.secondRound`); the Open Division's final is Fri Feb 26 and Divisions 1-5's Sat Feb 27. The field size and
  at-large count are `null`: the CCS Basketball Bylaws were not read (cifccs.org answers scripts with 405).
- **JV**: see "JV games from the league's own schedule" above.
- **Ratings**: 30 Elo points per point of margin, margins capped at 40, fitted on 2025-26 (a day-by-day replay
  of its 1,403 finals between the 133 teams, 2026-12-03: Brier 0.1448 against 0.1531 at the earlier 25 and 20).
  How much of last season a team carries over is not fitted yet (it needs about 200 of this season's finals),
  so the Elo board still says to read a rating to the nearest 50 (`provisionalNote`). The Elo-adjusted scoring
  boards are not built (`Sport.ratings.adjustedScoring: null`: that model is a Poisson fit of goals).
  `src/catalog/sports/basketball.ts` has the numbers.
- **Player stats**: `Sport.stats.model: 'basketball'`. A player's one line (17 keys: points, field goals,
  three-pointers, free throws, rebounds, assists, steals, blocks, turnovers, fouls, minutes, games) is read
  from the "Shooting" and "Totals" groups of MaxPreps' rollup; there is no goalkeeper group and game notes
  credit nobody. The team page shows four small tables, the game page a box score per side, and /leaders has
  points, rebounds and assists per game, steals, blocks and three-pointers, beside the school boards (record,
  league record, points per game, points allowed, average margin, Elo). No team had 2026-27 stats on
  2026-11-10, so the parsers are tested on Palo Alto's 2025-26 sheets with invented player names
  (`tests/fixtures/basketball/`). A roster's positions read Guard, Forward and Center.
- **Overtime**: a game level after regulation plays extra periods until one team leads; a third overtime
  prints "3 OT".
- **Copy rules**: `scripts/checks/assert-copy.ts` fails a basketball page that says goal, tie, shutout, keeper or
  names another build's program (`NO_TIES_SPORT_CLAIMS` in `scripts/checks/lib/copy-rules.ts`), a tournament's own name
  aside.

Like soccer, it has /history/2025-26 (SCVAL's 2025-26 final standings and all-league first, second and third
teams), and, as soccer has since 2026-11-21, /clubs, /clubs/[slug], /commits and /recruiting ("Girls soccer and boys
basketball: recruiting"). What it leaves out, as soccer does: /club-calendar, the VNN calendars and the region toggle.
Like soccer it reads si.com, under si.com's `basketball` segment (its boys basketball; `boys-basketball`
is a 404), with every team's si.com ids in `src/catalog/teams/registry/basketball/`. The SCVAL fields two official boys teams,
varsity and JV (By-Laws Article II); many schools also field a freshman team, whose games MaxPreps lists under a
season of its own, and the build reads those too, kept apart from both ("Freshman games").

### Girls volleyball

`SCVAL_SPORT=volleyball` builds the SCVAL and BVAL girls volleyball site from `data/volleyball/` (added
2026-11-14, with the 2026 season's league play finished and the CCS finals played). Every command takes it:

```bash
SCVAL_SPORT=volleyball pnpm build-scval-volleyball-fixtures     # data/volleyball/official/scval-2026.json, from the two schedule texts
SCVAL_SPORT=volleyball pnpm build-bval-winter-fixtures          # data/volleyball/official/bval-2026.json, from the four division texts
SCVAL_SPORT=volleyball pnpm fetch-data --no-sblive --no-vnn --no-cifss   # data/volleyball/snapshot.json
SCVAL_SPORT=volleyball pnpm fetch-rosters                        # data/volleyball/rosters.json
SCVAL_SPORT=volleyball pnpm fetch-rosters --level jv             # data/volleyball/jv-rosters.json
SCVAL_SPORT=volleyball pnpm fetch-jv --no-sblive                 # data/volleyball/jv.json
SCVAL_SPORT=volleyball pnpm fetch-player-stats                   # data/volleyball/player-stats.json
SCVAL_SPORT=volleyball pnpm fetch-prior-season                   # data/volleyball/prior-season.json (2025, seeds the ratings)
SCVAL_SPORT=volleyball pnpm fetch-prior-players                  # data/volleyball/prior-players.json
SCVAL_SPORT=volleyball pnpm build-history --from tests/fixtures/volleyball/scval-history   # data/volleyball/history-2025-26.json
pnpm fetch-ncva --event power-league --season archive           # data/volleyball/ncva-power-league-2025-26.json (about 5 minutes)
SCVAL_SPORT=volleyball pnpm build                                # or pnpm build:vinext / build:cloudflare
SCVAL_SPORT=volleyball pnpm exec tsx scripts/checks/assert-prerender.ts # and assert-budgets, assert-copy
```

What is volleyball's own (each from a document or a live response read 2026-11-14, cited in
`src/catalog/leagues/config/volleyball/` and `src/catalog/sports/volleyball.ts`):

- **A score is sets won.** A varsity match is the best of five sets (SCVAL Volleyball By-Laws Article IV §2.1,
  BVAL Girls Volleyball By-Laws §3.7) and MaxPreps records each side's sets, so a final reads 3-1, the for /
  against / difference columns are SW, SL and SD (`Sport.scoring`), and there is no overtime
  (`Sport.scoring.overtime: 'none'`). No match ends level, so records read W-L; a tournament's two-set split
  that MaxPreps marks as a tie is printed as it stands. Site copy still says "game" for a match.
- **Tables are ordered on the league record** in both leagues (`orderBy: 'win-pct'`). SCVAL breaks a tie on the
  matches, then the share of sets, won between the tied teams (`head-to-head`, `h2h-set-ratio`), then on the
  points scored in those sets, which no feed here carries, so the teams stay level (`set-points`). BVAL breaks it
  on head-to-head, sets won head-to-head (`h2h-sets-won`), the record against the division from the top down
  (`record-vs-placed`), then the second-round match (`second-meeting`, not computed).
- **The official schedules are bundles built by scripts**, as basketball's are: SCVAL's two PDFs (98 fixtures;
  De Anza's seven teams take turns on a bye, which the grid prints and the parser checks) and BVAL's four
  Google Docs (146 fixtures). Each fixture carries its JV match. MaxPreps' six league tables hold the same
  teams as the schedules, and on 2026-11-14 every team's computed league record matched MaxPreps' table.
- **CCS**: SCVAL has four automatic berths (De Anza 1-3, El Camino 1) and BVAL six (Mt. Hamilton 1-3, the Santa
  Teresa and Almaden Valley champions, and the winner of a play-in on Wed Oct 28, Santa Teresa's second-place
  team at the West Valley champion: a `bval-play-in` pairing). The championship is an Open Division and
  Divisions 1-5; /playoffs draws every division's games by round, not by division (`ccsDivisions: []`), and
  links MaxPreps' bracket, whose six blocks `CCS.tournament` names. The CCS calendar feed names the Oct 31 and
  Nov 3 rounds the other way round from the CCS Playoff Calendar; the Playoff Calendar's order is used, and the
  run logs the difference.
- **CIF State**: the regional and state rounds after the section finals (Nov 10-21) are listed as postseason
  games of another championship (`postseason.kind: 'other'`, labelled "CIF State"; `src/domain/games/classify.ts` rule 1d),
  never as CCS games; /playoffs draws each division's NorCal regional from MaxPreps' pages (`playoffs.brackets`).
- **Ratings**: the margin is in sets, capped at 3, and a set of expected margin is 225 Elo points, fitted
  2026-12-03 on the finished 2026 season replayed day by day and seeded from 2025 (Brier 0.1392 against 0.1450
  at the earlier rule of thumb of 150; `src/catalog/sports/volleyball.ts` has the numbers). No Elo-adjusted boards
  (`adjustedScoring: null`).
- **Player stats**: `Sport.stats.model: 'volleyball'`. A player's one line (13 keys: sets played, kills, attack
  errors and attempts, aces, serve errors and attempts, solo blocks, block assists, digs, assists, serve
  receptions and reception errors) is read from the six groups of MaxPreps' rollup; the per-set rates and the
  hitting percentage are worked out from the counts. The team page shows four small tables, the game page a
  box score per side, and /leaders has kills, aces, digs and assists per set, kills and solo blocks, beside
  the school boards (record, league record, average margin in sets, Elo). 23 of the 41 teams had entered
  stats on 2026-11-14. A roster's positions read Outside hitter, Middle blocker, Setter, Libero and so on.
- **JV rosters**: MaxPreps' JV roster pages list players for 25 of the 41 schools, and
  `data/volleyball/jv-rosters-school-sites.json` transcribes the 2026-27 JV lists 23 schools publish themselves
  (302 players). Ten were added on 2026-12-23 ("Freshman rosters", above, lists them). The first 13 (173 players) were
  read on 2026-11-14 in a sweep of the then 41 schools' sites: Gunn, Leland, Lynbrook, Monta Vista,
  Santa Clara, Saratoga and Willow Glen (homecampus, `/lower/volleyball-girls-junior-varsity/roster/`), Los
  Gatos and Palo Alto (5 Star), Fremont (its roster page's JV sheet), Cupertino (chs.fuhsd.org's JV tab),
  Branham (a Google Doc its fall sports page links) and Yerba Buena (ybsn.org, the student sports site its
  athletics page links). 27 team pages have a JV roster section: Cupertino and Willow Glen have no MaxPreps
  list, and Leland's and Yerba Buena's MaxPreps lists name two players each. Left out: MacDonald's page (last
  season's list: its Varsity column is MaxPreps' 2025-26 varsity roster) and Ann Sobrato's olinesports JV page
  (no season named, and it lists players in their second varsity season). The other 26 schools' sites publish
  no JV list (Milpitas' 5 Star and Overfelt's homecampus roster pages are empty for 2026-27).
- **A forfeit entered 0-0 with the winner marked** is that side's win, in every sport (`sideOutcome` in
  `src/domain/games/score.ts`): Andrew Hill v KIPP San Jose Collegiate, Oct 16, was the first one any build held.
- **No cifsshome.org cross-check**: a girls volleyball season is past the listing's 60-page cap in every
  Section it reads, so the refresh runs with `--no-cifss` and /about says no comparison has been made.
- **Last season**: /history/2025-26 has SCVAL's 2025-26 final standings and all-league teams from scval.com's
  PDFs (`data/volleyball/official/scval-all-league-2025-26.json`; the De Anza documents print a graduating class
  for a grade, and one El Camino JV row prints "7", stored with no grade), and the WCAL's and the WBAL's from
  their own documents ("WCAL and WBAL last season"). BVAL is marked unavailable, as in the winter builds.

What it leaves out: si.com (the winter builds read it; this one does not yet), the VNN calendars and the region
toggle. /club-calendar is on since 2026-12-06 ("Club calendar").

**The club season's home** (owner, 2026-12-06; DESIGN §40; docs/MULTI-SPORT.md, "Club volleyball on the volleyball
build"). From December 2026 until the build rolls to its next high school season in August, volleyball's `/` is the
club season's hub, not the score view: `SPORT_HOME` is `'club-season'` in `src/catalog/sports/current.ts`, and
`src/catalog/sports/home.ts` spells out what follows from it. The hub's own address is `/club-season` (`SPORT_FEATURES.clubHub`),
which stays a page after August. It holds three blocks: "High school season" first (links to the final scores at
`/schedule`, Standings, Playoffs and Teams), the season calendar (the coming events of the club calendar) and the
local clubs by area. `/schedule` is today's score view at its own canonical address, with "Find your team" on a
first visit, and every link that meant today's scores points there. The header gains "Club season" as a seventh
link, on a tighter row from 768 to 1279px, and the More sheet a first row for it, above the reader's team. Every
other address of the build keeps its page: `tests/site/shell/sitemap-club-home.test.ts` holds every address of the sitemap
from before the switch (`tests/fixtures/volleyball/sitemap-before-club-home.json`) but `/` to a prerendered page
of the same kind. The test and its fixture last until the build rolls to 2027-28 ("Rolling a build to a new
season", step 2). The hub's league blocks, the league's pages and the refresh are later pull requests of the plan.

**The NCVA event file** (2026-12-12; docs/MULTI-SPORT.md, "Ready to build", item 3). `pnpm fetch-ncva` reads one NCVA
event whole from TM2Sign's public API (DATA-SOURCES §1.18) into `data/volleyball/ncva-<key>-<season>.json`: its age
groups, rounds, groups, pools and brackets, sites and courts, teams, matches with each set's points, and the league
standings. Which event a key and a season slot name is `src/domain/club-season/ncva-events.ts`'s registry (`power-league`: the 2026
Power League, event 2136, as the build's archive season 2025-26, and since item 8 the 2027 league, event 2585, as its
current season 2026-27, with no file until its results are public: "The NCVA league refresh"). With no `--event` the
fetch reads the current entries only, never an archive one (`--event power-league --season archive` re-reads 2136), and
`--status <file>` writes what became of each event as JSON, ids and counts only, for the workflow. A flag that is on
with no age group the registry keeps listed yet writes nothing, when no file is committed, and says so (`no-age-groups`). An archive entry keeps the 13s through 18s, a
current one the 14s through 18s: last season's 13s are this season's freshmen, and ties in `clubs.json` cite a
13s row of 2136 (the plan's review, 2026-12-12). The file's name follows from the build's season
(`seasonFileNames(...).ncvaEvents`, `src/catalog/sports/all-seasons.ts`). It reads one request a second as the other TM2Sign
fetch does (`src/ingest/sources/http.ts`): 286 requests and about five minutes for event 2136, a file of 3.5 MB (349 KB
gzip), one record a line. It writes only when what the file shows changes (`ncvaContentKey`), writes nothing for an
event whose public results flag has never been on, leaves out the results of a round or event whose flag is off, and
exits 3 after a write that found a flag turned off. A write is whole or none (a temporary file beside the file,
renamed over it). It refuses (exit 1, nothing written) a read that would drop a
scored match (`--allow-dropped-scores` accepts one once a person has looked), and one that loses a standings line no
flag explains or more matches or team rows than a live season loses, 1 % of the committed file's and at least 5
(`--allow-losses`); fewer lost matches or rows are written and listed. `--dry-run`, `--out` and `--fetched-at` as
the other fetches take them; `--capture <file>` keeps every answer of the read (on a dry run and a failure too; a
`<file>` that is an event file, a registered event's committed file or the run's `--out`, is refused before the read
as a usage error), `--replay <file> --out <path>` builds from such a file with no request (an `--out` that is a
registered event's committed file, by path or realpath, is refused the same way), and `--rejoin` applies
`club-rosters.json`'s `clubSlugs` to the committed file again with no request. The run prints the sets with a side
over 99, a typing error at the source the file keeps as stated (DATA-SOURCES §1.18). A team is a USA
Volleyball code within the event (its slug the code, lowercased), or one row (`<key>-<row id>`) when it has no code
or when one code names two rows of one age group with two different `club_team_id`s; every row id is kept on its team,
and its club record is the one any of its rows' clubs maps to.
**The file is read at build time only** (`src/store/club-season/ncva.ts`, with `node:fs`, never imported), so it is never in the
Cloudflare Worker: a page that shows it is prerendered (`dynamicParams = false`), and on the Worker the loader gives
no events. `tests/data/ncva-file.test.ts` fails on any import of an `ncva-*.json` file.
**The league's pages** (2026-12-12; DESIGN §41; docs/MULTI-SPORT.md, "Ready to build", item 5a), behind
`SPORT_FEATURES.clubLeague` (volleyball only): an age group's page, one page per round of it, and a team's season page
(routes above), a page for every day of play, and on `/club-season` one block per league (item 5b: where the league stands, its days, its age groups with the top of their standings). Every number on them is the file's:
the standings as the NCVA gives them, pool tables counted from the matches, brackets drawn from the matches' tracking
labels (`src/domain/club-season/club-season.ts`, pure; `src/site/features/club-season/league-view.ts` builds what the pages print). The pages
import no data file: they read the loader at build time, so the event file stays out of the Worker
(`assert-vinext-prerender.ts --cloudflare` scans the bundle for the file's strings). To build and check them:

```bash
SCVAL_SPORT=volleyball pnpm build && SCVAL_SPORT=volleyball pnpm assert:prerender && SCVAL_SPORT=volleyball pnpm assert:budgets
SCVAL_SPORT=volleyball pnpm exec tsx scripts/checks/lib/club-season-samples.ts     # the pages smoke and axe sample
SCVAL_SPORT=volleyball bash scripts/checks/smoke-server.sh http://127.0.0.1:3000 next
SCVAL_SPORT=volleyball SCVAL_A11Y_SCORE_VIEW=/schedule node scripts/checks/a11y-axe.mjs
```
**Following club teams** (2026-12-12; DESIGN §41.8; item 5b). A team page's "Follow" button stores the team in its season, `<season>/<slug>` (`2025-26/g16aaa1nc`; the slug is its code in lower case, or `<event key>-<row id>` for a team with no code), in this browser's `localStorage` under `scvalfh.clubTeams`, space-separated, at most 40, the festival's pattern with a list of its own: a head script stamps `<html data-club-follow="…">` before first paint and a generated stylesheet reveals the hub's link to `/club-season/your-teams` (hiding the hub's sentence on how to follow), the cards on that page and the day pages' "Teams you follow" block, and stars the team on every day page, so no page waits for JavaScript and nothing shifts. The season is part of the entry because a club gives a code to another group of players the next season: last season's follow finds last season's team only. An entry of any other form (a bare slug) is dropped where it is read. A slug the team had earlier in its season (`formerSlugs`, in any of the season's events) finds the team too, on every page. With 40 stored, the button is disabled and links "Your teams". The feature ships two small scripts and the head script: the button on team pages and a piece on `/club-season/your-teams` that prunes the stored list (a team the build no longer has stops counting toward the 40; a former slug becomes the current one); a list that holds only teams with no page here shows a line saying so on that page until it is pruned. Both scripts are imported inside a branch folded on `SCVAL_SPORT`, so the other builds carry neither.

**How a tie reaches a team's page** (2026-12-12; "Ready to build", item 4). A tie made from a league roster cites its address
(`…/scheduler-teams/<id>/roster`), and `<id>` is a row id of a team in the event file; `joinClubTeams`
(`src/domain/clubs/club-teams.ts`, pure, given `ncvaEvents()` and the ties) gives `playerId → club teams`, `club team → playerIds`
and the events a club plays, from the row id and the source's `sourceDate` (the club season), never from the free-text club
team and never from `club-rosters.json`. A season with no file (the 2027 league until it has one) links nothing.
`tests/domain/clubs/club-teams.test.ts` holds every citation of a season with a file to a team of it at the tie's club.

**The full roster on a team's page** (2026-12-13; DESIGN §43; the owner's decision). A team's season page ends with
its "Roster": every player the NCVA's public league roster of the team names, by jersey number and name alone, and
each player on this site's tracked rosters whose club tie cites the team in the place of her roster row (and with its
number), with her high school, her grade and position on that school's roster, status and sources. The numbers and
the school position were the owner's second decision of the day (DESIGN §43.5): the NCVA's roster gives no position,
so none is shown for a player with no school. The names come from the kept copy, `data/volleyball/club-rosters.json`, which
`src/store/clubs/league-rosters.ts` reads at build time (as the event files are read: never imported, nothing of it in the
Worker) and finds by the team's row ids; a high school comes only from a tie, never from a name matched on the page.
For that the roster fetch now also keeps the age groups an event file keeps that hold no high school player (the 2026
league's 18s, compared since the same day on the classes of 2027 and 2028, the players who played up on them) and names, on the row it reads, the other row of a team entered
under two codes (`sameRoster`). The weekly roster check's commit therefore changes those pages; its gate is the suite,
which renders every team page's roster (`tests/site/features/club-season/club-team-roster.test.ts`). A team whose club has no record still has
no page, so its roster is shown nowhere.

**Jersey order, recruiting pages and commitments on that roster** (2026-12-13; DESIGN §43.6 to §43.8; the owner's
decisions). The roster is laid out as a school's: by jersey number, each player her number and name, a tracked player
then her school, grade and position with no status or sources (the club's page keeps those), and under any player
her college commitment and her own recruiting profiles. A tracked player's are her school row's. A player of no
tracked roster shows her own public SportsRecruits profile, and the college it says she has committed to, where her
club's public player list names her once under the roster's name with a class her team's age group admits:
`data/volleyball/club-recruiting.json`, written by `pnpm fetch-club-recruiting:volleyball`
(`scripts/by-hand/fetch-club-recruiting.mjs`; which list is which club is kept by hand in the file's `lists`) and read at build
time by `src/store/clubs/club-recruiting.ts`. Five clubs publish such a list (Academy, City Beach, Lakas, Marin, SF Elite);
NCSA and Hudl publish none, so a page there is known only for a tracked player. Roster names typed in capitals or
with none are recased by the rule a MaxPreps roster's are (`src/domain/names/confirmed-spellings.ts`), at the read.

**Club players as people, with their own pages and schools** (2026-12-14; DESIGN §47; the owner's decision: "For club
players in volleyball without a high school link see if you can find evidence of a high school link through
recruiting pages. Link all the recruiting pages you can find for the players. Let's give volleyball club players a
full player record in our data jsons like high school players. If you find links to schools outside of our covered
high schools display them also"). Every player of a club's league roster in the kept copy whose row no club tie cites
is a *club person* of `data/players.json` (`src/ingest/player-registry/club-people.ts`; 5,319 on the committed copy, both club
seasons), with an id that never changes, a stint a club season on her club (level `club`) and the class year her own
pages give. Her recruiting pages are filed under her in `data/player-accounts.json` (round `club`), and what her pages
say of her (her high school, her commitment) in `data/volleyball/club-people.json`; `pnpm build-players` rebuilds the
club people with the registry and writes `data/volleyball/club-player-index.json`, which the team pages read at build
time (`src/store/clubs/club-player-index.ts`). A club person's row on a club team's page shows "High school:" and the
school her pages name: a school this site covers links its page, any other is its name and town. Then her commitment
and her pages, as a school roster's. The pages were found by name on SportsRecruits, Hudl and Prep Dig (a Prep Dig page
only when the player has claimed it, a new platform), each linked only when it names her club or club team, or, naming
no club, gives a class her team admits and places her in the area this site covers as the only page of her name; each
read twice. 2,152 pages are linked for 1,816 club people (1,670 Hudl, 360 SportsRecruits, 122 Prep Dig), with the high schools of 619 of them (175 at schools this site covers, 444 elsewhere) and 20 commitments. Where a page tied a roster row to a player on a covered school's lists, the row became a
club tie of that player in `data/volleyball/clubs.json` instead. NCSA answers only a browser challenge
now and was not read.
Follow-ups the same day, on the owner's reports of players left unlinked (Pearl Chertock, Evonne Hsieh, Samira
Zamora Espinoza, Isabel Qiu, Mia Porcella, Ella Biagi, Alessandra Christine Sioco, Luella Larochelle-Tran, Jac
Greenfield): Prep Dig's school team pages were read for the players they list (a page's address need not be her name:
`pearl-chertok`, `kennedy-whyte-2`), and Hudl's search was read again keeping a name with a middle name or one letter
off; 49 more pages and 17 more schools. The covered schools' past MaxPreps volleyball rosters (freshman, JV and varsity,
2023-24 to 2025-26) were read, since the league-roster comparison reads only this season's lists: a club person the
past rosters name at one covered school, under one career, with a class her team admits, has that school with her
career page as its source (`maxpreps` in `club-people.json`, whose class is a class year of hers; 175 schools, and 56
records gained the class), and where the school player is in the registry (a senior of 2025-26 on a stat sheet) the
row became her club tie. A tie now also cites her older row at the same club, which the comparison sets
aside as an older season (23), and `ONE_PLAYER_NAMES` gained three pairs (a hyphenated surname's first half, a
surname with its particle, a renamed MaxPreps career). A page or roster whose class disagrees with her own page's is
left out (Naomi Garcia, Tatum Titley), as is a namesake on another club (Half Moon Bay's Sophia Serrano is SF Elite's).
The top 25 teams of each age group (2026-12-14, the owner's request after Laguna Creek's Peni (Mina) Brown, a school
this site does not cover; 13s to 18s, from the 2025-26 standings): 1,101 of their 1,842 players had no school. Ten
clubs of those teams had no record in `data/volleyball/clubs.json` (OMNI, SynergyForce, RAGE, Valley Volleyball
Academy, Club Solano, Northern Nevada Juniors, Tstreet Sierra Nevada, Golden State, Dynamix, NCVC), so their
players were no club people; they have records now, mapped in the kept copy's `clubSlugs`. Each player was then
looked for on MaxPreps (its search by name, and the 2025-26 and 2026-27 rosters of 631 Northern California and
Reno-area schools, read whole), Hudl, SportsRecruits, Prep Dig and a web search. A MaxPreps career counts when it
is the only one of her name (or a nickname, middle-name or hyphen form of it) with a class her team's age group
admits at a school in the area (a girl who moved schools is her newest career); a namesake of that class at a
second area school, a page naming another school, or a class her own page contradicts leaves her out. 585 more
club people have a high school (200 high, 385 medium; 17 at schools this site covers, 28 in Nevada), and 299 more
pages are linked, and Cali Tangaan's tie cites her row (Calliope). Four rows whose name is a covered school's
player's are left as they were: Ellie Yang's is on two clubs that season, and Victoria Woo, Aline Grinspan and Shyla
Wang are 2026 graduates whose school rows the pages no longer list, so a tie would hide the row. The 2025-26 event
archive was rejoined (`pnpm fetch-ncva --rejoin`) so the ten clubs' teams link their club pages. A club person's
school may now rest on her club's own page or another public page (`club-site`, `other`; the owner's word: "use
whatever sources make sense"). 511 are still without a school, 255 of them 13s, most in middle school.
The owner's follow-up the same day: four players with two MaxPreps careers at one school (a JV career and a varsity
one, never merged by MaxPreps) have that school now (medium; each cites her newer career), and Benicia's two Kiarra
Vasquez careers are left apart, since their hyphenated surnames differ (-Kingston, -Singson). A second web search over
the 15s to 18s still without a school added 51 more (17 high: a page names her club and her school, among them
NCSA profiles, MaxPreps careers whose club line names her club, OMNI's own commitments page with a college's roster,
and Union Volleyball Academy's podcast page; 34 medium: a school's own roster, her MaxPreps career or a college's
roster that names her school and no club; 21 at schools this site covers, 4 in Nevada). Same-named schools are
settled by city (Sacramento's St. Francis, Woodland's Pioneer and the Lincoln of Lincoln, Placer County are none of
this site's). Two rows became club ties of covered schools' players (Aptos's Hannah Kapadia, whose club roster spells
her Hanna, and Monterey's Katy Gera, whose club roster says Katelyn, a pair added to `ONE_PLAYER_NAMES`). Left out:
Milpitas's Natasha Lacuzong, a 2026 graduate, keeps her club-person record rather than a tie; Gia Johnson of Monte
Vista Christian stays a club person, since a tie would give the school's player two Hudl pages; Malika McKinney's
MaxPreps class (2028) disagrees with her Hudl page's (2029); a Riordan roster lists Alexis Sales among its managers;
four names with several namesakes in the area, and a beach roster with no class, are left as they were.
**Several pages on one site** (2026-12-15, the owner's decision: "allow people to have more than one Hudl or other
recruiting page per site. Let's make one the primary (ideally the most up to date one)"): a person in
`data/player-accounts.json` may have several pages on one platform in one sport, and then exactly one of them carries
`primary: true`, the one she keeps up (the newest team or season, the latest activity); a page alone on its platform
carries no mark (`src/domain/players/accounts-schema.ts`, invariant 3). Claimed MaxPreps career pages follow the same rule
(later that day, the owner: "allow multiple claimed MaxPreps pages in the same way"): a person MaxPreps gave two
careers keeps both pages, one primary, and a row shows the page of its own career, the other being her other career's
(`src/store/players/rosters.ts` `pagesForRow`; drift only when none of her career pages is the row's). The player indexes list the primary first of its platform
(`primaryFirst`), and a row shows only the primary, one link a site and sport (later that day, the owner: "we only
want to display one recruiting page per site. But keep the other ones in our data"; `src/site/shared/players/profile-links.ts`
`profileLinks`); the others stay in `data/player-accounts.json` and the indexes, unshown. When `pnpm build-players` finds two records one person and both
have a page on a platform, it keeps both and chooses every sport's primary together, keeping as many marks as it can and
then the page of the id that stayed (`settlePrimaries`), so a merge never stops a build; a person may move the mark. Filed the same day, each read
again: the second pages earlier rounds had left out, one a platform (the Hudl club-team profiles of Maddie Willoughby,
Sophie Cartagena, Amani Keller, Klea Kullolli, Addy Garry and Rebecca Li; Betty Kelsey's two Hudl profiles; the
older field hockey Hudl profiles of Brooke Willoughby, Kate Watkins and Madison MacAloney; the second NCSA pages of
Roxana Jafarpur, Sophie Sant and Colette von Klemperer), and Gia Johnson's tie to SAND 18-Black, her club person's
Hudl page now her second (her school's profile, active in November 2026, primary). Two such pages are gone (Camryn
Anderson's second Hudl profile, Scarlett Gammack's second SportsRecruits page).
**The club page** (2026-12-12; DESIGN §17.7; "Ready to build", item 6), behind `SPORT_FEATURES.clubTeamGroups`
(volleyball only): `/clubs/<slug>` is the club's one page in the league. After its links it lists its teams, one
section a season, newest first ("2025-26 teams", with the read's stamp), each team once however many of the season's
events it is in, by age group oldest first, each by its page's title linking its season page, with its standing in each
age group as its page gives it, its next day of play from the days its page lists, and how many tracked players it
lists; then its players, grouped by team when two thirds of those with a current listing are on one (`groupByTeam`,
`src/domain/clubs/club-team-groups.ts`, pure and fed any build's teams; volleyball's are each team page's own list,
`teamSeasonPlayers`): a player under her team by name and school, the rest under "No team page" in the full rows.
`/clubs` gives each club its count of teams a season and counts the league's clubs with no record in one line. On the
2025-26 file: 48 clubs with 422 teams, 24 of those clubs with players grouped by team; 494 of the 803 rows the club
pages list are under a team (147 teams), 309 in full rows. Soccer's and basketball's club pages take the rule in a
pull request of their own, by turning the switch on and feeding it their teams; the other builds' pages are unchanged.
**The school's side** (2026-12-12; DESIGN §17.4, §17.8; "Ready to build", item 7), behind the same switch: on a team page's
roster and JV roster and on `/recruiting`, a club line gains the NCVA team her tie cites, with its season in the link
("Vision (2025-26: Vision 17 Blue)"), where the join gives a team whose page exists and whose club is the tie's; and a
school's team page gains "Players by club team" above the roster's footnote (`summarizeClubTeams`,
`src/domain/clubs/club-team-summary.ts`). On the committed tree: 386 roster rows on 54 of the 60 school pages and 116 JV rows
on 23 pages carry a team link (502 of the 828 rows on `/recruiting`), and 54 pages carry a summary. The other builds'
pages are unchanged.

Not done yet: the hosting project and its domain, and the CCS Volleyball Bylaws' allocation of the field. The smoke
and axe passes run on this build in ci's sport job (volleyball), against the Worker under `workerd` (2026-12-12, item
5a). Both scripts follow the home switch (`scripts/checks/smoke-server.sh` reads it from `src/catalog/sports/home.ts`); axe's score-view
probes are aimed at the score view here with `SCVAL_A11Y_SCORE_VIEW=/schedule`.

### Girls volleyball: recruiting

The volleyball build has /clubs, /clubs/[slug], /commits and /recruiting, and its team rosters show the same
profile, club and commitment lines field hockey's do (`HAS_RECRUITING` in `src/catalog/sports/current.ts`). The data is
research by hand in `data/volleyball/` (since 2026-11-26 its profiles are filed by person in `data/player-accounts.json`,
its club ties as `clubs.json` memberships and its commitments in `data/commitments.json`; the counts below, written of
`jv-profiles.json` and `commits.json`, are as its rounds recorded them), under field hockey's schemas, loaders and rules ("Rosters", "Clubs" and
"College commitments" above), with one change of place: where field hockey accepts a class year plus a location in
the school's half of the state, volleyball asks for a hometown in the school's own area (its city or a neighbouring
one). Two rounds: 2026-11-13 for the 41 SCVAL and BVAL schools, and 2026-11-14 for the 19 WCAL and WBAL schools,
with the name-by-name searches the first round did not finish, at all 60. DATA-SOURCES §1.11 has the method, source
by source. Counted from the files on 2026-11-14:

- **Recruiting profiles** (`rosters-enrichment.json`, `profiles[]` only): **797 for 544 of the 876 varsity rows,
  at 57 of the 60 schools** (400 Hudl, 197 claimed MaxPreps pages, 111 NCSA, 89 SportsRecruits); 600 of them, for
  465 players, are on a recruiting platform rather than MaxPreps. The WCAL and WBAL schools hold 301 of them, for
  202 of their 307 rows, at all 19. A volleyball profile names no sport; profiles in another sport: 7 softball, 3
  basketball, 2 each rowing, soccer and track and field, 1 each beach volleyball, lacrosse and swimming and diving.
  No profile was found at Evergreen Valley, James Lick or Oak Grove. `jv-profiles.json` holds **76 for 75 JV
  players at 14 schools** (67 Hudl, 5 SportsRecruits, 4 NCSA). Hudl's public rosters were read for every school's
  girls volleyball teams, NCSA through a headless browser for every school page and every named row by name,
  every varsity row's MaxPreps career page for the claimed flag, and a SportsRecruits address probe over every
  named varsity and JV row. Every Hudl and NCSA page was re-read by a second reader.
- **Clubs** (`clubs.json`): **67 clubs** (South Bay 17, East Bay 16, Peninsula 15, Central Coast 8, San Francisco 6,
  Marin 3, elsewhere 2; 37 before 2026-12-06, see "The Power League's other local clubs" below), and the players'
  ties to them. Many come from the team list of a player's own Hudl page, which sits on her school's team; a club's own roster gives names only, so a
  roster match counts only with a second page that names the player, the club and her school (the rule of that
  count; since 2026-11-27 a league roster can make a medium tie alone at a local club, "Club rosters in the other
  sports" below). Only the Peninsula
  and the South Bay were searched for every club (`SEARCHED_REGIONS`); /clubs says so of the others. JV players'
  clubs are not listed.
- **The Power League's other local clubs (2026-12-06, owner's request).** The NCVA's 2027 Girls Power League
  registration list (TM2Sign's `api/public/team-registrations?filter[event_id]=2585`; the API is in
  docs/DATA-SOURCES.md §1.17) names 120 clubs, and 34 had a record. The 30 others registered in
  San Francisco, the Peninsula, the South Bay, the East Bay, Marin or the Central Coast have one now, each written
  from the club's own site where one was found: South Bay 6 (Apex, SBND Elite, SpikeRight, StarTouch, Urban
  Volleyball Athletic Club, White Stone), Peninsula 4 (BRX, High Tide, Pacifica Ignite, Wink), San Francisco 2 (COV
  Team FB, SF Stars), East Bay 12 (Albany Berkeley Volleyball, Aura, Bay Area Eagles, Danville, Diablo Valley, East
  Bay Strike, Enspire, Infinite Training, Lakas, Oakland Rockstars, Stream Valley, Vibe), Marin 1 (Element) and
  Central Coast 4 (805 Elite, Cove, Hive, Riptide). The thirtieth, Napa Storm, is registered in El Cerrito but runs
  in Napa, so its region is `elsewhere` and the league-roster rule does not count it as local. A record's city is
  where the club's site says it practises, not always its registered address. SBND Elite, SF Stars and COV Team FB
  have no site of their own that could be read, so their records rest on the registration list; White Stone's and
  Stream Valley's sites could be read only through a fetch service, so their figures want a second look (the
  file's note of 2026-12-06 has each case). `clubSlugs` maps 29 of the 30 (Pacifica Ignite has no team in the
  kept rosters). Ties, the same day (owner's decision): with the new records
  `pnpm compare-club-rosters:volleyball` reports 25 roster matches at these clubs (17 varsity, 8 JV), and each
  is now a tie on a roster alone (medium, current): Urban Volleyball Athletic Club 7, SBND Elite 6, White Stone 5,
  Lakas 3, Apex 2, Bay Area Eagles 2; 17 on a 2026 Power League roster and 8 on a 2027 one. Every cited roster was
  re-read on TM2Sign and still lists the name. The 4 JV rows it matched at clubs that already had a record
  (Academy West 14 HP-1, Stingray 14 Black, Panda 15-1 twice; two Cupertino players, one Los Gatos, one Lynbrook)
  were added later the same day at the owner's request, the same way, so no exact match is left uncited. Of
  the 9 rows matched only under another form of the name, the owner chose five to tie: a middle name is the whole
  difference for Olivia Reese Bill (Los Gatos; Vision 14 Gold, a source on the Vision tie she had), Layla Marquez
  (Mitty; MVVC G 14 Red, a past tie beside her current Vision one) and Raya Katelyn Salazar (Mercy Burlingame;
  ENCORE 15 Red); Bella Dieguez (Mt. Pleasant) is "Isabella" on UVAC's 14 Ryan and Suah Han (Leigh) "Ashley
  (suah)" on Panda 14-1. A sixth, Mia Wang (Monta Vista), is "Miaoqi Wang" on Panda 14-2: no page read joins
  the two names, and the tie rests on the owner's confirmation that they are one player. Each source names the
  roster's spelling. Of the last three, the owner then settled two: Mary-An Nguyen (Piedmont Hills) is tied to
  Stingray 17 Black, and the site now spells her as the club and her 2025-26 MaxPreps page do, where this season's
  MaxPreps roster has "Mary Ann" (`NAME_SPELLINGS`, with a `parts` mapping since the two differ in word count; the
  stored rows respelled); and Ellie Lee (Crystal Springs) is not the "Eleanor Lee" of ENCORE 17 Navy Wolfpack: she
  is an Elizabeth, her SportsRecruits page (linked the same day) is titled so, and the roster row is ruled out for
  her in `clubs.json`'s new `notSame` list, which `compare-club-rosters` reads (below, "Club rosters"). Palo Alto's
  JV Elle Martin ("Elle Maslin", Academy West 15 HP-2), the one left, reads as two girls and is ruled out the same
  way, on the owner's decision of the same day (`notSame`'s second entry). The 56 league clubs with no record are outside
  those regions: the Sacramento area 21, San Joaquin and Stanislaus counties and the foothills 13, Sonoma, Napa
  and Solano 6, Merced to Visalia 6, the North State 6, Northern Nevada 4.
- **College commitments** (`commits.json`): **12 players at 10 schools, to 12 colleges** (counted 2026-11-25). From the
  commitment round of 2026-11-25: Sophia Giles (The King's Academy) signed with Santa Clara in softball (Santa Clara's
  own release of 2026-11-11 names "Sophie Giles" with The King's Academy and her First Team All-WBAL volleyball season;
  the 2026-11-22 round, matching exact first names, missed it). From 2026-11-13: Maura
  Hambly (Palo Alto) signed with Cal on 2026-11-11 (Cal's own release names her with Palo Alto High School); Aanya
  Hotha (Saratoga) to Penn, Kylee Mark (Monta Vista) to Cal Poly and Katie Hamburger (Homestead) to Tulane in beach
  volleyball, each from her school's student paper; Emi Yu-Yang (Palo Alto) to Hamilton, medium confidence, from
  her own SportsRecruits page. From 2026-11-14: Chayse Courtney (Mitty) to Stanford, Abby Cardenas (Saint Francis)
  to UC Irvine, Eileen Pfeffer (St. Ignatius) to Nevada and Whitney Fleming (Valley Christian) to UC Riverside, from
  Prep Dig's player pages and its California list (PrepVolleyball or Vision's College Bound page agreeing for
  Courtney and Fleming), and Orli Jones (Notre Dame San Jose) to Portland, from her own SportsRecruits page. Every
  quote was checked against its page as served, twice. From the commitment round of 2026-11-22: Stella Broshear
  (Mitty, class of 2028) to Loyola Marymount in beach volleyball, medium confidence (Vision's College Bound page
  lists her under its class of 2028 with "LMU (Beach)" and no school; Prep Dig's page ties her name, class and
  Vision to Archbishop Mitty); Eileen Pfeffer signed with Nevada (Nevada's signing-day release of 2026-11-11 names
  her with Saint Ignatius College Preparatory); and new sources for Chayse Courtney (the Mercury News' deck and
  photo caption of 2026-11-07, "Stanford-bound"), Maura Hambly and Aanya Hotha (Vision's page).
- **Instagram** (`instagram.json`): 67 of the 77 clubs' accounts (2026-12-23), and 24 of the 60
  teams' (2026-11-27; see "Instagram accounts").

What the research did not reach, so that an absence here says little:

- **Web search.** Name-by-name web searches covered every senior at the 60 schools but only 40 of the 271 juniors;
  the other juniors, and every ungraded row, were looked up on Prep Dig, PrepVolleyball and NCSA by name instead
  (and, at the SCVAL schools, on their school and local papers' own site search). The 20 WCAL and WBAL rows with no
  name (MaxPreps' "Player #N") could not be searched at all.
- **Clubs with no record**, so their players' ties are not shown: Frisco Bay Volleyball Club (one NCSA page; not
  identified), and a few clubs named on one page each (`clubs.json`'s notes list them). Absolute, Club 415, Rage
  Westside, SF Juniors and Kamikaze have records since 2026-11-14, and Apex Volleyball Club (San Jose) since
  2026-12-06; the Pioneer players' pages that name Apex have not been read again for ties.
- **Name-only roster matches.** About 60 players' exact names are on a club roster with no second page tying
  the name to the school; they are not listed.
- **Private or bare pages.** 127 rostered players have only private Hudl profiles; about 880 live SportsRecruits
  pages show at most a class year. Notre Dame San Jose is not on Hudl, Eastside and Presentation have no girls
  volleyball team there, and Harker's Hudl rosters are stale (classes of 2021 to 2027).
- **Commitments, since the round of 2026-11-22.** That round read 13,739 stories of Nov 10 to 22 on 950 college
  sites (139 of the 141 women's and beach volleyball signing releases among them), Prep Dig's and PrepVolleyball's
  lists and player pages, 36 of the 37 clubs' sites, 2,838 posts on 29 student papers' sites, 3,887 on 12 local
  news sites and the WCAL and WBAL schools' own pages, re-read every linked SportsRecruits profile and probed
  SportsRecruits addresses for all 512 juniors and seniors with no linked profile. Penn, Cal Poly, Hamilton, UC
  Riverside and Portland had posted no volleyball signing release, so their players stay committed. Still open: 76
  college sites refused and were not read, Santa Clara's signing stories among them; web searches by name reached
  60 more juniors, leaving 208 juniors covered only through the lists and papers; SportsRecruits' commits feed for
  program ids 475 to 1,044 has never been read for this build; no student paper was found for 32 schools; and the
  Mercury News' and Chronicle's subscriber-only text was not read. What follows is how things stood on 2026-11-14.
- **Commitments.** The fall signing period opened on 2026-11-11 and many colleges had posted nothing. About 890
  college athletics sites' feeds were read on 2026-11-14, but 72 refused automated reads, among them Cal, UC Irvine,
  UC Riverside, Nevada and Tulane, so a signing release naming Eileen Pfeffer (Nevada) or Whitney Fleming (UC
  Riverside) was not checked and both stay committed. SportsRecruits' commits feed was read for 434 of about 3,700
  programs; student papers were found for 15 of the 41 SCVAL and BVAL schools and 7 of the 19 WCAL and WBAL schools (none for
  Riordan, SHC, Valley Christian, Presentation, Notre Dame Belmont, Notre Dame San Jose, Pinewood, Priory, Mercy,
  King's Academy or Eastside).
- **The 100 teams added on 2026-12-13** (the PAL, the SCCAL, the PCAL, the PSAL, the AAA and the CCS independents;
  995 varsity and 502 JV rows) were swept the same day, by the same rules (DATA-SOURCES §1.11, round of 2026-12-13):
  **592 recruiting pages for 452 players at 65 of the schools** (Hudl 315, claimed MaxPreps career pages 163, NCSA 59,
  SportsRecruits 55; 400 of the players varsity, 52 JV), and four soccer Hudl pages that also show the school's
  volleyball team now count for it. **Club ties**: some rest on an NCVA Power League roster
  alone (medium, each roster re-read live), the rest on the players' own pages. Where a page gives a later season than the roster, the tie shows the
  page's team and season, and an earlier-season tie reads past when a later season's tie at another club is
  current (the 2026-11-28 rule). **Six
  commitments**: Ella Dueck (Aptos) signed with Cal Poly in beach volleyball; Sophie Marks (Menlo-Atherton) to Colorado
  College, Maddie Willoughby (Carmel) to Bates, Cambria Lyon (Pacific Grove) to Cal Poly Pomona and Charlotte Searle
  (Carlmont) to Saint Michael's in volleyball; and Amelie Pan (Pacific Collegiate) to Claremont-Mudd-Scripps in soccer.
  Four college records are new (Colorado College, Cal Poly Pomona, Claremont-Mudd-Scripps, Saint Michael's), and
  Bates and Cal Poly gained a program. 43 of the schools are not on Hudl and 20 more have no girls volleyball team
  there, so most PSAL, AAA and independent rows have no page. Not linked: Aly Peterson's and Lea Padilla's pages (St.
  Francis, Watsonville), which sit on the soccer registry records of the same girls (MaxPreps gives each sport its own
  career, so the registry keeps two records each until someone joins them).
- **Not searched at all:** school athletics sites for roster values, NCSA's beach volleyball pages, FieldLevel
  beyond 140 addresses, the JV rows' MaxPreps career pages, and a second reader for the SportsRecruits pages.

`pnpm build-players` stamped each record's `playerId` and added the profiles to `data/players.json`. Re-run it
after editing any of these files. A roster refetch that drops or respells a tied or committed player fails
`pnpm test` and the build for this sport as it does for field hockey ("When a roster refetch breaks it").

### Girls soccer and boys basketball: recruiting

The soccer and basketball builds have /clubs, /clubs/[slug], /commits and /recruiting since 2026-11-21, and their
team rosters show the same profile, club and commitment lines field hockey's and volleyball's do (`HAS_RECRUITING`
in `src/catalog/sports/current.ts`, now every high school build's; the VAL's middle school build has none). The data is
research by hand in `data/soccer/` and `data/basketball/` (`rosters-enrichment.json`, `jv-profiles.json`,
`clubs.json`, `commits.json`; since 2026-11-26 the profiles are filed by person in `data/player-accounts.json`, the
club ties as `clubs.json` memberships and the commitments in `data/commitments.json`, and the counts below are as
each round recorded them), under field hockey's schemas, loaders and rules ("Rosters", "Clubs" and "College
commitments" above), with volleyball's change of place: rule (b) asks for the roster's class year plus a hometown
in the school's own area (its city or a neighbouring one). One round, 2026-11-21, over the rosters MaxPreps had
posted that day, early in the season: girls soccer 32 of the 82 teams (634 varsity rows, 160 of them with no grade
yet, and 704 JV rows), boys basketball 58 of the 79 (782 varsity rows, 72 with no grade, and 279 JV rows). A team
with no roster yet has nothing linked. DATA-SOURCES §1.15 has the method, source by source. Counted from the files
on 2026-11-21:

**Girls soccer**

- **Recruiting profiles** (`rosters-enrichment.json`, `profiles[]` only): **394 for 285 of the 634 varsity rows,
  at all 32 schools with a roster** (164 Hudl, 112 claimed MaxPreps pages, 76 NCSA, 42 SportsRecruits); 282 of
  them, for 225 players, are on a recruiting platform rather than MaxPreps. A soccer profile names no sport;
  profiles in another sport: 3 track and field, 3 volleyball, 2 softball. `jv-profiles.json` holds **32 for 31 JV
  players at 11 schools** (24 Hudl, 5 NCSA, 3 SportsRecruits; 1 each in volleyball, basketball, softball and
  lacrosse). Hudl's public rosters were read for every school's girls soccer teams, NCSA by name for every varsity
  row and 305 of the JV rows, every varsity row's MaxPreps career page for the claimed flag, and a SportsRecruits
  address probe over every varsity and JV row. **Since 2026-12-03 (owner decision) a PrepSoccer player page is a
  profile where the page says the player has claimed it** (`platform: "prepsoccer"`, "PrepSoccer profile"; always a
  soccer page at `https://prepsoccer.com/player/<slug>/`, both checked by the schema). PrepSoccer, a scouting site,
  writes a page for any player it covers, so a page alone is not the player's own, as a MaxPreps career page is not
  until it is claimed; a claimed page's own block reads "Player Claimed: This player is currently claimed", and the
  account's note records it with the day it was read (`tests/domain/players/player-accounts.test.ts`). The page must still pass
  the profile rule: its school link leads to the team page of the row's own school, in its own city (or, since
  2026-12-05 by owner decision, the page names that school and city in plain text where it gives no link), and its
  class year agrees with the row's grade. That day's address probe ("Girls soccer: club rosters", below) linked **33**,
  for 32 varsity players and one JV player at 19 schools (one of the pages, Jessica Lashgari's, under the full name a club roster gave); seven of them had no other profile. An unclaimed page is
  still a source for a club tie or a commitment, as before. **Since 2026-12-19 (owner decision) a TopDrawerSoccer or
  SoccerWire player page can be a profile too** (`platform: "topdrawersoccer"`, "TopDrawerSoccer profile", at
  `https://www.topdrawersoccer.com/club-player-profile/<slug>/pid-<id>`; `platform: "soccerwire"`, "SoccerWire
  profile", at `https://www.soccerwire.com/player/<slug>/`; both soccer pages, checked by the schema).
  TopDrawerSoccer writes a page for any player it covers and shows no claimed mark (every page offers "Update
  Profile", and its "Verified signing" check is about the commitment), so a page is linked only where it carries
  something the player or family put there: a "Follow" link to her own social account, the line "This player has
  enabled contact info sharing to verified college coaches", or a profile photo; the note names which
  (`tests/domain/players/player-accounts.test.ts`). A SoccerWire player page is a listing the family buys (Basic, Featured or
  Featured PLUS) and keeps up through SoccerWire's update form, so every one is the player's own. Either must still
  pass the profile rule or the likely-hers rule of 2026-12-16. SoccerWire's commitment tracker and monthly lists, and a
  TopDrawerSoccer page with none of the three, stay sources only.
- **Clubs** (`clubs.json`; recounted on 2026-11-26, after the Girls Academy and NorCal Premier rosters, the refresh's
  ECNL ties, the Mitty drift, Alum Rock FC, the loosened league-roster rule, the roster team names and the rule's
  two extensions of 2026-11-26, El Camino FC Salinas, the Hudl rosters, OV Toros FC, Monterey Surf and the other
  clubs of the 2026-11-26 audit in "Girls
  soccer: club rosters" below): **60 clubs** (South
  Bay 22, Peninsula 17, San Francisco 10, Central Coast 8, East Bay 2, Marin 1) and the players' ties to them
  (Scarlett Martinez's tie at Mitty is left out as roster drift while MaxPreps does not list her; Kailani Bock's
  Santa Clara Sporting tie and Emily Sugimura's Almaden FC tie are earlier since 2026-11-25: Santa Clara Sporting's
  girls left Girls Academy for the ECNL Regional League for 2026-27, NorCal Premier's announcement of May 11, 2026,
  and neither player is on her old club's 2026-27 rosters, both on another's). A medium tie may rest on a league
  roster alone: a class year, or a team's birth years, and the club's location. Where a tie cites a league roster, the team
  it names is that roster's (clubs.json's notes). San Francisco, the Peninsula and the South Bay were searched for
  every club (`SEARCHED_REGIONS`); Santa Cruz County was too, but not the rest of the Central Coast, so /clubs does
  not claim it. JV players' ties (`jvAffiliations`, since 2026-11-25) are shown marked JV.
- **College commitments** (`commits.json`): **22 players at 12 schools, to 19 colleges** (counted 2026-11-25), 19 in
  soccer, 1 each in field hockey, softball and track and field; 11 to NCAA Division I programs, 3 to Division II and
  8 to Division III (Menlo College is Division II and in the CCAA since 2026-27, Azusa Pacific moving to Division III
  and the SCIAC; their sites' page metadata still gives the old levels); 9 high and 13 medium. The commitment round of 2026-11-25 added ten:
  - Caelyn Dyer to William & Mary and Jasmine Vemuri to Whitman, both Notre Dame San Jose, whose roster was posted
    after the 2026-11-21 round: PrepSoccer's player pages and its California list name the school, TopDrawerSoccer
    agreeing (high).
  - Alina Decker (Menlo-Atherton) to Brandeis in track and field, from the M-A Chronicle's running list of the
    school's commitments; medium, because MaxPreps' row gives her name the other way round ("Decker Alina"). Since
    2026-11-26 the site shows her as Alina Decker: NAME_SPELLINGS swaps MaxPreps' two names on her row.
  - Seven on the owner's ruling of 2026-11-25 ("club only leads are fine if they match the club"): a page that ties
    the commitment to the player through her club alone (the club's own announcement, or a list or profile naming the
    club and not the school) counts when the row is already tied to that club (all medium): Rebecca Iffla (Mercy Burlingame) to Nevada (TopDrawerSoccer, club Bay Area Surf),
    Audrey Pfeiffer (Valley Christian) to UC San Diego (MVLA's commitments page), Kenzie Willerer (Valley Christian)
    to Azusa Pacific and Kaitlyn Gray (Soquel) to Cal Lutheran (Los Gatos United's posts), and, from Monterey Surf's
    own page, Bailey Portillo and Samantha Torres (Salinas) to Menlo College and Sherlyn Farfan (Rancho San Juan) to
    Stanislaus State; Monterey Surf's record and N1 rosters were added the same day ("Girls soccer: club rosters").
  - New sources: the M-A Chronicle for Juliana Pandolfo (Nov 9, now the date), TopDrawerSoccer's roundups of Nov 16
    and 23 for Kailani Bock and Delaney Kumer (their dates).

  Before that round: 12 players at 6 schools, to 12 colleges, 10 in soccer, 1 in field
  hockey and 1 in softball; 8 to NCAA Division I programs and 4 to Division III. Allison Park (Leland) signed with
  Illinois on 2026-11-11 (Illinois' own release names her with Leland High School). Brooke Neschleba (Los Altos) to
  Brandeis, Selya Sen (Los Altos) to Franklin & Marshall and Kat Smith (Los Altos) to Ithaca in field hockey, from The
  Talon, Los Altos' student paper (Smith's is medium: the story says she left soccer in her junior year, so the soccer
  row being hers wants confirming). Ayla Briski to Brown, Layla Tucakovic to USC and Vivian Baker to Louisville, all
  Mitty, from their SoccerWire and TopDrawerSoccer pages, which name Archbishop Mitty (PrepSoccer agreeing for
  Tucakovic). Juliana Pandolfo (Menlo-Atherton) to Chicago in softball, from her own SportsRecruits page. Four are
  medium, resting on the class year and a hometown with no school named: Kailani Bock (Leland) to UC San Diego and
  Isabella Cain (Los Gatos, whose roster row has no grade) to Princeton, from TopDrawerSoccer's commitment lists;
  Ashleigh Bieser (Carlmont) to Columbia (TopDrawerSoccer, SoccerWire and her own SportsRecruits page) and Delaney
  Kumer (Carlmont) to UC Davis (TopDrawerSoccer and PrepSoccer). Park, Bock, Cain and Neschleba were last season's
  research ("Soccer and basketball: last season's commitments" below). Every quote was checked against its page as
  served, by the pass that found it and again at assembly. Zuri Brandt's (Mitty) commitment to Washington was removed
  on 2026-11-25, when MaxPreps' Mitty roster stopped listing her ("Girls soccer: club rosters", below).

- **Saint Francis, 2026-12-05.** Its 21 players, listed from the team's Instagram (MaxPreps lists nobody), were
  searched by the same rules: 18 recruiting pages for 14 players (11 claimed PrepSoccer pages, 6 NCSA, 1 Hudl; Sophie
  Dettling's and Emmy Salita's PrepSoccer pages name "Saint Francis Mountain View" in plain text with no school link,
  which counts by the owner's decision of 2026-12-05),
  club ties from the kept league rosters, each re-read live (MVLA, Bay Area Surf, De Anza Force, Almaden FC;
  high where a page names school and club), and seven soccer commitments: six high, Mehr Khera to Pittsburgh,
  Anneliese Braun, Tori Williams and Kiyomi Yoshimura to Texas, Sophia Malloy to Colorado and Lynn Byun to Arizona
  State (four colleges added), and one medium, Sophie McCarthy to Loyola Marymount (LMU's soccer program added). Hers
  is MVLA's own announcement (its commitments page's #mvlacommits feed, 2025-11-04, the post the owner pointed to on
  MVLA's Facebook, which needs a login), "Sophie McCarthy (09G ECNL)", tied to her through her MVLA ECNL G2008/09 club
  tie under the owner's 2026-11-25 ruling; her unclaimed PrepSoccer page agrees but no page names her school. Sophie McCarthy's MVLA rosters give the class of 2028 against the school's senior (2027,
  which her NCSA page and last season's MaxPreps roster agree with): her tie is marked `classYearDiffers`. Emmy Salita
  is the rosters' Emerson Salita (her claimed PrepSoccer page, at that name's address, says Emmy; "Emmy" is now a short
  form of Emerson in `src/domain/names/nicknames.ts`). Not linked: Cho Morales (the rosters' Chandra Morales is on two
  clubs and nothing ties the names). **Since 2026-12-05 a listed player's commitment is served** (until then only a MaxPreps
  row's was): her row of the school's list is an ordinary roster row keyed by her person ("The rosters the pages
  read"), so `src/store/players/commits.ts` joins it as it does any row, and it shows on her row and on /commits (row id
  `<team>-<playerId>`, as every commitment's is), its class year the sources' one where her list gives no grade; once
  MaxPreps lists the team it follows her MaxPreps row.
  Since 2026-12-22 (owner's word) the varsity list is the school's own page, sfhsathletics.com, which has 20 of the 21:
  Kiyomi Yoshimura is on none of the school's three rosters, so what is filed under her, the Texas commitment included,
  is kept and shown nowhere until a roster lists her.
  /recruiting lists those rows with the rest (commitment, clubs and profiles, as on the team page), and a team page's /recruiting link counts them, so Saint Francis, Marina and Newport Harbor's listed
  players appear there.

**Boys basketball**

- **Recruiting profiles**: **834 for 569 of the 782 varsity rows, at 56 of the 58 schools with a roster** (467
  Hudl, 251 claimed MaxPreps pages, 103 NCSA, 13 SportsRecruits); 583 of them, for 494 players, are on a recruiting
  platform rather than MaxPreps. No profile was found at Burlingame or El Camino (South San Francisco). Profiles in
  another sport: 7 football, 7 baseball, 1 each track and field, lacrosse and water polo. `jv-profiles.json` holds
  **62 for 61 JV players at 8 schools** (60 Hudl, 2 NCSA). Scouting pages (Prep Hoops, Prep Redzone, On3) are not
  the players' own and are never linked as profiles; they serve as club and commitment sources.
- **Clubs**: **13 clubs** (South Bay 4, East Bay 4, Peninsula 3, San Francisco 1, Marin 1) and the players' ties to
  them, most of them from Prep Hoops player pages ("attends <school> ...
  and plays club basketball for <club>", the school linked to its team page in the right city). No public
  directory lists the boys' travel programs of any area, so no area was searched for every club: `SEARCHED_REGIONS`
  is empty and /clubs names none as searched. JV players' clubs are not listed.
- **College commitments**: **5 players at 5 schools, to 5 colleges**, 3 in basketball and 2 in football; 3 to NCAA
  Division I programs and 2 to Division III. Emmanuel Ahamefule (Riordan) signed with Oregon State on 2026-11-12
  (Oregon State's own release names him with Archbishop Riordan High School in San Francisco; On3, Cal-Hi Sports
  and Prep Hoops agree). Adrian Barnett (King's Academy) to Washington State in football, from On3, the
  Spokesman-Review and Prep Redzone. Three rest on pages that put the player a class above the grade MaxPreps'
  roster still shows (below): Rocco Smith (Palo Alto) to Linfield, from his Prep Hoops page and its commitments
  list; Jace Cannon (Serra) to USC in football, from On3 and Cal-Hi Sports; and Brady Clugage (Mitty) to Chapman,
  from Prep Hoops' commitments list and, since 2026-11-25, its second page for him (`/player/brady-kulage/`, the
  one the list links), which names Archbishop Mitty (high since then; medium before). The 2026-11-25 round found no
  new commitment over the 1,212 varsity rows (466 of them new since 2026-11-21) and added VerbalCommits' page as a
  source for Ahamefule's signing. Every quote was re-read at assembly. No commitment to a
  two-year college was found, though every sport's `commits.json` takes `njcaa` and `cccaa` levels since
  2026-11-21.

**Rosters whose grades are last season's.** On 2026-11-21 MaxPreps' 2026-27 rosters at several schools still showed
the 2025-26 grades. In basketball, 183 Hudl profiles on the school's own team stated a class exactly one year earlier
than the roster's; Archbishop Mitty's roster has no senior; and in `data/players.json` 7 Palo Alto and 9 Branham
players carry the same grade in their 2025-26 and 2026-27 varsity stints. The linking rule refused every such page,
so these players would have shown nothing although their pages were plainly theirs. The owner decided on 2026-11-21
to accept them. A grade conflict in the overlay may now be marked `rosterBehind` (`src/domain/players/rosters-schema.ts`:
one a player, on a grade MaxPreps shows, with `other` exactly `kept` + 1 and a cited page); a profile, club-tie
source or commitment source stating the corrected class then passes (`classYearAgrees` in `src/store/players/rosters.ts`).
The roster keeps MaxPreps' grade and says beside the row that MaxPreps' roster still shows last season's grade;
/commits groups the player by the corrected class and prints the corrected grade. A row was marked only where a page
that names the right school (for Hudl, the profile's own team list has the school's team) states the class one year
earlier: never on class year and hometown alone, never for a two-year gap or a page a year later, never on a JV-list
row (the JV check has no marker), and never on a roster grade 12 (65 Hudl pages stating the class of 2026 on such
rows stay out). **109 basketball rows at 23 schools** carry one (Mitty 17, Palo Alto 15, St. Ignatius 8, Sacred
Heart Prep 8, Aptos 8, Priory 7, Serra 6, Crystal Springs 6, Aragon 6, Lincoln 5, Leigh 4, Milpitas 3, Scotts
Valley 3, Santa Clara 2, Branham 2, San Lorenzo Valley 2, and 1 each at MacDonald, Sobrato, Valley Christian, King's
Academy, Woodside, Capuchino and Mills), 107 citing the player's Hudl profile and 2 an NCSA profile; they let in 107
Hudl, 21 NCSA and 4 SportsRecruits profiles, club ties and 3 commitments. **2 soccer rows** carry one, at Santa
Clara (a Hudl profile) and Sobrato (an NCSA profile). Every page let in this way was re-read at assembly.
When MaxPreps corrects a row's grade to the one its conflict cites, the conflict is settled: the loader drops it, so the
roster refresh that brings the corrected grade needs no hand edit.

**Rows with no grade, and the PCAL and PSAL teams (2026-11-25).** The 2026-11-21 round linked a page to a row with no
grade only when the page named the school: rule (b) asks for the roster's class year, and such a row has none, so
Los Gatos (whose MaxPreps roster gives no grade at all) and other schools got almost nothing from it. The owner
decided on 2026-11-25 that a row with no grade may take a page on a class year with no grade to confirm it, as long
as the year is a high school class this season (2027 to 2030; `tests/operations/ungraded-profiles.test.ts`) and the page
still names the school, gives a hometown in the school's own area, or lists the club the player is tied to (a page
with a name and a class year alone is not enough: most are namesakes elsewhere). The same day the PCAL and PSAL
teams, added on 2026-11-25 and never swept, were swept whole. **137 pages linked** (DATA-SOURCES §1.15, last two
entries):

- Rows with no grade in soccer, basketball and volleyball, varsity and JV (907 rows): **15 Hudl pages** (Pacific
  Grove girls soccer 7, Silver Creek 4, Palma 2 and Watsonville 1 in boys basketball, and Mountain View JV's
  Annabelle Kelly, as "Annie Kelly") and **7 SportsRecruits pages** (Addison O'Brien at Los Gatos, on her De Anza
  Force 2010G ECNL team with a Los Gatos ZIP; Lea Padilla at St. Francis, Watsonville; Bella Flynn at Willow Glen
  in volleyball; Hunter Taylor at Woodside; Kaia Gurdak at Pacific Collegiate and Daniela Gomez at Milpitas, JV;
  and Kayla Pierson at Mountain View, a graded row the 2026-11-21 probe missed).
- The PCAL and PSAL teams (698 varsity and JV rows): **111 Hudl pages** (Stevenson 14, Soledad 13 in girls soccer
  and 11 in boys basketball, Monte Vista Christian 12, Hollister 11, St. Francis 10, Alisal 9, Pacific Grove 7,
  Trinity Christian 7, Greenfield 6, Palma 6, Thomas More 3, North Salinas 1, Watsonville 1) and **4
  SportsRecruits pages** (Cristo Rey San Jose 2, Monte Vista Christian 1, Stevenson 1). 25 basketball rows, at
  Soledad 9, Trinity Christian 7, Palma 3, Greenfield 3, Hollister, North Salinas and Watsonville, carry a
  `rosterBehind` grade conflict under the rule above: the player's own page on the school's team states the class
  a year earlier than MaxPreps' grade. Ten basketball schools are not on Hudl under their name (BASIS, Chartwell,
  Cristo Rey, Kehillah, KIPP Esperanza, Kirby, Mid-Peninsula, North Valley Baptist, Pescadero, Summit Shasta).
- Not read: NCSA (Cloudflare answers 403 here) and MaxPreps' claimed flag (MaxPreps serves its 403 page here), so
  the PCAL and PSAL teams have no NCSA or claimed-MaxPreps profile. A SportsRecruits address that redirects to
  another sport's subdomain was skipped.

**The 2026-12-03 round**, over the 1,030 soccer and basketball rows MaxPreps posted since 2026-11-25 (soccer 694:
526 varsity, 168 JV; basketball 336: 168 and 168), at Crystal Springs, Leigh, Burlingame, Menlo School, Lynbrook,
Stevenson, Half Moon Bay, Carmel, Oakwood, Terra Nova and Carlmont among others (DATA-SOURCES §1.15, last entry):

- **Hudl, the schools' teams: 214 rows** (soccer 106, basketball 108), each on the school's own team on Hudl with a
  class year, if shown, that agrees; Ellie Lee's and Veronica Morse-DeBrier's volleyball pages show soccer too and
  count for both. Four varsity rows whose own page states the class a year before MaxPreps' grade carry a
  `rosterBehind` conflict (Half Moon Bay's Evan Adam; Oakwood's Shaan Gill, David Campbell and Joey Maggi); five
  Oakwood JV rows of the kind are not marked (the marker is for varsity rows).
- **SportsRecruits, NCSA and claimed MaxPreps pages: 216 for 177 players** (SportsRecruits 44, NCSA 78, MaxPreps 94;
  soccer 148, basketball 68). NCSA and MaxPreps answered plain requests this time. Refused: pages naming another
  high school or a look-alike (Piedmont High for Piedmont Hills, Monta Vista for Monte Vista Christian, a Monterey
  Peninsula district school for Monterey), and Sydney Ward's (Santa Teresa), whose page names a high school called
  "STEM".
- **Hudl profiles that name no team of the school: 157 pages for 168 rows** (soccer 95, basketball 73; 154 new
  accounts and three Valley Christian field hockey pages, Addison and Kayden Paradiso's and Madison McDougall's,
  that also show the club they are tied to, now linked for soccer too). **Owner decision, 2026-12-03: a Hudl profile
  is linked without a team of the school on it when it is plainly the same person.** The second pass covered every
  soccer and basketball row, varsity and JV, with no Hudl page in its sport (2,709 people): the Hudl rosters of the
  clubs in `clubs.json` (33 Hudl organizations of 31 clubs, 198 teams; only De Anza Force, Palo Alto SC, Santa Clara
  Sporting, Almaden FC, OV Toros, Team Esface and Gold Basketball list players) and Hudl's athlete search for every
  name. A page is kept when its name is the row's, its class year (if shown) agrees, and at least one of these ties it
  to the player: (a) a club team of a club the player is tied to in `clubs.json`; (b) a location in the school's own
  city (for a page that shows only club teams, Hudl's location is the club's city, so only the school's own city
  counts, never a neighbour); (c) two or more of the school's players on the same club team. No other tracked row may
  fit the page (Matthew Ma against Kehillah's Matt Ma, Eddie Fan against Monta Vista's Edward Fan: refused). A page
  with no class year never rests on a location alone. On what they rest: 88 rows are on the school's own team
  after all (a page the school-roster sweeps had not reached; Ann Sobrato, Burlingame, Nueva, Aragon and Menlo
  School basketball, Branham, Half Moon Bay, Mills and Pacific Grove soccer) with a location in the school's city;
  of the rest, (a) alone 32, (a) and (b) 18, (a), (b) and (c) 10, (b) and (c) 6, (a) and (c) 4, (b) alone 8 (five
  Ann Sobrato players on OV Toros in Morgan Hill, two Harbor players whose pages show Harbor High football and a
  Santa Cruz middle school basketball team, one Lynbrook player on Almaden FC), (c) alone 2 (Carlmont's Richard Dong
  and Aragon's Justin Zucca, each on a Team Esface team with two schoolmates). Refused among others: pages showing
  another high school's team in the sport and none of the row's (23, some of them perhaps transfers), and Ann
  Sobrato's Xienna De La Torre, whose page shows only a boys' OV Toros team, and, at CI, Leland's Rylan Hickey: her
  JV row has no grade, but she is a senior on the varsity roster (and on NCSA, class of 2027), and the page says 2028. Every kept page was read twice.
- **Commitments: 11.** Soccer 9, from the rosters posted since 2026-11-25. High: Ma'Lia Patolo (Crystal Springs) and
  Addi Bruni (Menlo School) to UC Santa Barbara, Sophia Rodrigues (Mitty) to Oregon, Ella Vuong (Burlingame) to
  Columbia, Kaia Gurdak (Pacific Collegiate) to Carleton. Medium, under the club rule of 2026-11-25: Emi Lo (Aragon)
  to Brown and Amelia Warman (Menlo School) to Cornell through Bay Area Surf, Naina Rele (Mitty) to Penn State (Los
  Gatos United's post), Eva Sedillos (Carmel) to Minot State (Monterey Surf's post and Minot State's own repost).
  Basketball: Jordan Rice (Carlmont) to Carnegie Mellon (high: Prep Hoops' page names Carlmont, its NorCal list
  dates the commitment Oct 29), and Adrian Barnett (King's Academy) signed with Washington State football (the
  college's release of Dec 2). Now soccer 31 commitments, basketball 6. The Mercury News' list of Dec 2 signees is
  paywalled here and is not cited; Jace Cannon's USC commitment stays as it was.

**The 2026-12-12 round** (the owner asked for a roster refresh of soccer and basketball and another club and
recruiting page search for all four sports; DATA-SOURCES §1.15, last entry), over the rosters MaxPreps posted since
2026-12-05 first and then the rows with no page:

- **Recruiting pages.** Soccer 257 (Hudl 98, claimed MaxPreps 120, SportsRecruits 18, NCSA 15, claimed PrepSoccer
  6); basketball 165 for 148 people (claimed MaxPreps 85, Hudl 68, NCSA 11, SportsRecruits 1; 52 on JV-only
  players, the first claimed MaxPreps pages linked on JV rows); field hockey 227 (Hudl 161, claimed MaxPreps 32,
  NCSA 20, SportsRecruits 12, FieldLevel 2); volleyball 38 (claimed MaxPreps 26 and Hudl 5, all JV; SportsRecruits
  4, NCSA 3). Every kept page read twice. Four Gilroy Hudl and MaxPreps pages found by both the soccer and field
  hockey passes are one account each, linked for both sports.
- **Club ties.** Soccer 683 → 717 (37 added; 3 duplicate Los Gatos United ties of split Los Gatos JV persons
  removed), basketball 405 → 431, field hockey 209 → 217, volleyball 736 → 805. **Owner decision, 2026-12-12: "Go
  ahead and link club ties using your best judgment"** — matches earlier rounds had left out for want of a hometown
  or a page beyond the roster were weighed one by one and linked at medium where the rest agreed (each basis says
  what was weighed); the ones still left, and why, are in each `clubs.json`'s round note. **Owner decision,
  2026-12-12: an emptied club roster is carried forward** ("Club rosters in the other sports"), so the ties it made
  stand. The volleyball ties resting only on Fusion Volleyball's SportsRecruits player list were dropped at
  assembly, because that list's class years run a year off the teams' age groups, and the Fusion ties already on
  file were kept as they were.
- **Commitments: 4 new, 1 changed, all soccer.** Billie McCann (Hillsdale) to Louisville and Kenna Owen
  (Burlingame) to Columbia (claimed PrepSoccer pages and TopDrawerSoccer); Alice Forster (Sacred Heart Cathedral)
  signed with Northern Colorado and Francesca Johnson's Duke commitment is now signed (SHC's Early Signing Day story
  of Dec 4); Kelilah Spirn (Lowell) to UC Santa Cruz (her own SportsRecruits page). Northern Colorado and UC Santa
  Cruz are new colleges. No new basketball, field hockey or volleyball commitment was found.
- **School pages, where MaxPreps gives no grade or position** (owner decision, 2026-12-12, after Cupertino's girls
  soccer page): soccer 28 grades (Cupertino 17), 11 positions and 1 number; basketball 18 grades, 3 positions and
  14 heights, and Everett Alvarez's own 17-player list, MaxPreps listing nobody; volleyball 15 grades (Willow Glen);
  field hockey 63 grades, 8 positions and 1 number. Each is a `school-site` fill in `rosters-enrichment.json`; a
  school value that disagrees with MaxPreps' is a conflict, never a fill.
- **Registry.** Christopher's Soren Kazemi and Naol Benti, whose rows MaxPreps had swapped, are joined to their own
  careers, and BVAL's box scores were read again so the #12 line is Naol Benti's; Hollister's Rudy Lopez Jr. and
  Santa Cruz's Zachary Kelly are each one person across two MaxPreps rows (`player-identity.json`).

**2026-12-13 (owner's requests): claimed Prep Hoops pages, and the Silicon Valley Soldiers' rosters.** The owner
pointed out that Mitty's Damian Arellano played for the Silicon Valley Soldiers and that his Prep Hoops page is
claimed, and asked why no round had found either; then for the Soldiers' 15U, 16U and 17U rosters to be filled out
and for any claimed Prep Hoops page to be linked.

- **Why the tie was missed.** The Soldiers' high school teams play the EHA's and Hi-Top Hoops' events, which are
  not on The Passport (the club's only kept Passport team is a 13U one) nor on Circuit Stats, the two sources of
  `data/basketball/club-rosters.json`; and none of his own pages names a club (Hudl lists only Mitty's teams, his
  MaxPreps club-teams block is empty, his Prep Hoops page says only that he attends Archbishop Mitty). His Prep Hoops
  page is at `damien-arellano` while it and the roster say "Damian", so the name probes (`damian-arellano`, a 404)
  never reached it.
- **Claimed Prep Hoops pages are profiles (owner decision, 2026-12-13)**, as claimed PrepSoccer pages are since
  2026-12-03: `platform: "prephoops"`, "Prep Hoops profile", always a basketball page at
  `https://prephoops.com/player/<slug>/` (both checked by the schema), linked only where the page's own block reads
  "Player Claimed: This player is currently claimed" and the page passes the profile rule (its school link leads to
  the team page of the row's school, titled with its city, and its class year agrees with the row's grade).
  **61 linked, for 61 varsity players at 33 schools** (8 have no other profile). A page's address is not always the
  name it shows (`brady-kulage` for Brady Clugage, `micah-custudio`, `jadon-shabaglain`, `angel-gonzolos`), so the
  round read each school's team page, which links the player pages naming the school (141 of the 158 schools have
  one under an address made from the school's names and titled with its city), and probed every varsity and JV
  row's name (2,394 addresses, 498 live); 562 player pages read, 293 claimed, every linked page read twice. Linked
  under another form of the name: Alex Moore (St. Ignatius' Alexander), Mikhail Azarov (Valley Christian's Misha),
  Scotty Cornelius (Burlingame's Scott), Judah Van Ewijk (Riordan's 'Van Ewjik'); Friedrich Fuentes' page names
  "Lincoln High School (San Jose)" in plain text. Benjamin Vo (Bellarmine) has two claimed pages; the newer,
  `benjamin-vo`, is linked. Left out: a class year that disagrees
  (Jordan Conrad, Valley Christian, 2029; Tai Suich, Palma, 2027; MaxPreps gives both the roster's 2028); pages of
  players on no tracked roster (four at Riordan, Mitty's Scottie Beamish and others).
- **The pages first left out (owner, 2026-12-13: link a school named without its city; best judgment on the
  rest).** Linked: Galileo's Eamon Connor ("Galileo highschool") and Saint Francis' Devin Gates ("St. Francis", the
  one Devin Gates on the two tracked St. Francis rosters), both in plain text with no city; Burlingame JV's Ryan
  Prakash ("BHS", the school's initials; the only Ryan Prakash); King's Academy's Hezekiah Sires, whose claimed page
  names Willow Glen while his unclaimed one (same height, class and club) names The King's Academy and his MaxPreps
  career lists King's Academy alone. **65 pages for 65 players**, 64 varsity and 1 JV.
- **Club ties from the claimed pages.** Ten pages name a club the row was not yet tied to; all ten tied, high:
  Oakland Soldiers (Kehillah's Eshaan Katar, Burlingame's Lucca Maher, Sacred Heart Cathedral's Vihaann Satpute,
  Lincoln's Friedrich Fuentes), San Jose Spartans (Valley Christian's Misha Azarov), Peninsula Gold (Burlingame's
  Scott Cornelius), All In Elite (Hezekiah Sires, on his unclaimed King's Academy page as well), and three clubs
  that had no record (no club-owned site was found in 2026-11; there still is none): Roadrunners Sports Club of
  East Palo Alto (the city lists it among its youth programs; Valley Christian's Isaac Devlin), Seattle Rotary
  Style (Nike EYBL; its Prep Hoops program page lists Boss Mhoon of The King's Academy) and Vegas Elite (Nike EYBL;
  St. Ignatius' Alexander Moore), the last two `region: "elsewhere"`. Left out: Aragon's Ishan Mookerjee's
  "Evolution Basketball", whose program link leads to a Wisconsin club; the Evolution Basketball Club of Belmont,
  near Aragon, has only directory listings.
- **Five MaxPreps class years re-read.** Deniz Dikici, Cameron Steinhauer, Jadon Shabaglian, Jojo Tejuco and Nate
  Hunt kept last season's class on their MaxPreps career pages; each page, read twice, now gives the roster's, and
  the accounts say so (the roster-drift gate counts drift on an account this change touched as its own).
- **The Soldiers' rosters.** Two sources carry them. EHA Connect (`ehaconnect.com`, the Elite Hoops Association's
  league site; the owner pointed to it) serves each team page with its roster and each player's class year and
  school: the program page lists 15U Prospects, 16U Camo (no roster), 17U Elite, 17U Prospects, 17U Select and an
  Oakland Soldiers Camo 16U (initials only). BallerTV's public API (`/api/ballertv_web/v1/autocomplete`,
  `event_team_profiles/<id>/roster`) gives the rosters of the events it streamed, names only: Hi-Top Hoops' Buzzer
  Beater (July 9-12, 2026) has 15U Prospects, 17U Elite and 17U Select; its other Soldiers teams of 15U to 17U are of
  2021 and 2022 or list nobody. Both are `event` sources in `clubs.json`, each read twice. **New ties**:
  high, an EHA roster naming the row's school with a class year that agrees (Los Altos' Wataro Dan and JV Lucas
  Berry, Menlo-Atherton's Hank Cherry, Kehillah's Kai Corricello, Pinewood's Alex Ganev, Palma's Angel Gonzalez,
  Carmel's Tanner Henderson, Los Gatos' Ryan Jamieson and JV Bryce Secviar, Mountain View's Nico O'Sullivan,
  Mitty's Marco Ortega, Homestead's Ashton Tam, Milpitas' Lucas Zamudio), and medium (King's Academy JV's Victor
  Lapustea, EHA naming Live Oak Academy, his school of 2025-26; Hillbrook's Zachary Fan, on BallerTV's roster
  alone). Damian Arellano's tie is high (EHA's 17U Prospects roster names Mitty and the class of 2029); Daren
  Frei's and Colton Dirks' ties gain EHA's rosters and are now current. No 16U roster names anyone this build
  tracks. Not tied, on no tracked roster: Mitty's Solomon Jenkins, Bellarmine's Shalev Lugasi, Lynbrook's Haofeng
  Yin, Silver Creek's Nate Garcia, Riordan's Junior Foude Onambele.

**2026-12-15 (owner's request): the new rosters' clubs, recruiting pages and commitments.** The soccer varsity and JV
players added since the round of 2026-12-12: Castilleja, Santa Cruz, King City, Everett Alvarez, North Salinas, Oakwood
and Anzar, Mitty's JV list, and single additions elsewhere (DATA-SOURCES §1.15, last entry).

- **Club ties**, from `pnpm compare-club-rosters` over the kept copy read on 2026-12-12: Santa Cruz's players at Santa
  Cruz United; Castilleja's at MVLA, Bay Area Surf and Silicon Valley Soccer Academy; Mitty JV's at De Anza Force, Los
  Gatos United and MVLA; Everett Alvarez's, King City's and North Salinas' at El Camino FC Salinas; and Harbor's Diem
  Carriere, Santa Teresa's Valeria Medrano and Woodside's Olivia Wollenberger Oviedo. All medium but Avery Feitelberg's
  and Julia Braidish's, whose own NCSA pages name the school and the club. The roster pages were not opened again.
- **Recruiting pages**: three NCSA pages, Castilleja's Avery Feitelberg and Hana Osman and Mitty JV's Julia Braidish;
  each also gave an earlier club.
- **Commitments**: none found, from web searches and those three pages.
- **Not reached**: Hudl, SportsRecruits, PrepSoccer and MaxPreps' claimed flags. NCSA's school lists also name King
  City's Melody Sanchez, North Salinas' Jaylin Perez, Litzy Garcia Alvarado and Mackenzie Bennett, and Mitty's Giuliana
  Johnson; their own pages were not read, so none is linked. Mitty's new basketball and field hockey JV players got the
  club comparison only, which made no tie.

**2026-12-16 (owner's requests): more clubs, recruiting pages and commitments; flag football; pages likely the
player's.** The owner asked for another club, recruiting page and commitment search, rows that should have pages and
teams not yet searched first; for the rosters to be refreshed (Pacific Bay Christian's full roster was new on MaxPreps);
and, during the round, for flag football pages to be shown like any other sport's, for pages a year ahead of the
roster to be linked, and for a page that does not name the school to be linked when it is likely the player's. In all,
**350 new recruiting pages for 302 players** (314 on soccer rows, 23 basketball, 7 volleyball, 6 field hockey: 235
Hudl, 60 SportsRecruits, 40 NCSA, 9 claimed MaxPreps, 6 claimed PrepSoccer) and **82 club ties** (48 soccer, 29
volleyball, 5 basketball). DATA-SOURCES §1.15, last entry, says what was read.

- **The refreshes.** The basketball and soccer data workflows were run on `main`: Pacific Bay Christian's 10 varsity
  players and 15 rows in all for basketball, 20 for soccer (Anzar, Greenfield JV, Balboa's Nevaeh Rodarte).
- **Club comparisons** (`pnpm compare-club-rosters` in each sport, every cited roster re-read live): volleyball, 28 ties
  on NCVA Power League rosters (the 2027 league's new White Stone, IMUA, Apex, Morgan Hill and Main Beach rosters, and
  other forms of a name on 2026 ones) and nine ties gaining a newer roster; basketball, five under another form of the
  name, each on the player's own Passport record; soccer, Nevaeh Rodarte at Burlingame SC. Mills JV's Bella Liang was
  not tied: Red Rock 16 Christian's Isabella Liang is Saint Francis', class of 2028. Each `clubs.json` has the
  round's note.
- **The rows new since 2026-12-13** (176, most of them soccer's: Castilleja, Santa Cruz, King City, Everett Alvarez,
  North Salinas, Anzar, Mitty JV) and the refreshes' rows: claimed MaxPreps flags, Hudl, NCSA, SportsRecruits and
  PrepSoccer, each kept page read twice. 91 pages, among them the five NCSA leads of 2026-12-15, and three soccer ties
  (Jaylin Perez at El Camino FC, Anya Dalal at Palo Alto SC, past; Gabby Lowe at Academy Volleyball, past).
- **Every soccer row, on every site.** The rounds of 2026-12-12 had stopped part way (SportsRecruits at 600 of 2,248
  names, NCSA at 400 of 2,036). This round probed all 1,802 rows on SportsRecruits (10,604 addresses, 1,498 live) and
  PrepSoccer (1,886 addresses, 21 claimed pages), read every school's NCSA list and probed every varsity row's NCSA
  addresses (and the JV rows' as far as grade 10; 263 JV grade-9 rows were not reached), and searched Hudl for every
  row's names (1,841 searches, 469 Northern California profiles read). Kept: 54 SportsRecruits and PrepSoccer pages
  and 84 NCSA and Hudl pages; 43 club ties, high where the page names the school, medium where it is a page linked as
  likely hers (below), of unknown status where it gives no dates or says only "Present" with no season roster behind
  it (17 ties first called current for 2026-27, corrected the same day after review). A page's class year on a row
  whose roster gives no grade is noted as unchecked (31 notes, corrected the same day).
- **Flag football (owner decision, 2026-12-16): its recruiting pages are shown like any other sport's.** Hudl files a
  girls' flag football team under "Football", so earlier rounds dropped pages whose only team was one. Such a page now
  names `flag-football` ("Hudl flag football profile"), and a page that also shows the build's sport says so too (24
  pages corrected, among them five girls' pages that had said "football"; Ella Uribe's also lists a boys' JV football
  team). A pass over the girls' flag football rosters on Hudl of 145 schools (91 have a team, 21 of them empty)
  matched 97 girls' rows in soccer, volleyball and field hockey: **104 pages**, each naming the school and agreeing on
  class year, read twice. In all 108 of the round's pages show flag football alone. Kailannie Argueta's (Greenfield) is
  private, so the Greenfield JV row "Keilanni Argueta" (MaxPreps' career page also says "Leilani") has nothing to link.
- **A year ahead of the roster (owner, 2026-12-16).** Eight varsity rows whose own Hudl page names the school and states
  a class year exactly one year earlier than MaxPreps' grade gives have that grade conflict marked `rosterBehind`, and
  the page linked: Natalia Lopes (Piedmont Hills), Maya Oca (Mercy Burlingame), Brooke Lesniak (Scotts Valley), Melissa
  Velasco, Alma Morales and Irene Rodriguez (Seaside), Mayah Arreola (Hollister) and Lizette Gomez-Perez (Woodside).
  Scotts Valley's list of record is the school's, which gives no grades, so the grade shown was MaxPreps': since this
  round a `rosterBehind` grade applies to that grade too (`src/ingest/player-registry/team-rosters-build.ts`). Not linked: seniors
  whose pages say class of 2026 (Mercy's Kenady Sainz, Capuchino's Ashlyn Guerin, whose other Hudl page says 2027,
  Pacific Grove's Simone Misawa-Salzmann), and JV rows (Menlo's Sophie McGrath, Hollister field hockey's Taylor Evans),
  the overlay holding varsity rows only.
- **Pages likely the player's (owner decision, 2026-12-16).** A page that does not name the school is linked when it
  is likely the row's player: the same name (or a plain other form of it), no class year that disagrees, and at least
  one more thing pointing at her: a club she is tied to, or a club or hometown near the school, or the page being the
  one of the name in California. Not likely: another state, a class year that disagrees, two pages of the name, a
  school that is someone else's. Each such page's `note` says "likely hers" and gives the evidence. **81 pages**: club
  pages on Hudl and SportsRecruits (Almaden FC, OV Toros, De Anza Force, Burlingame SC, SF United, San Francisco Elite
  Academy, Palo Alto SC), three claimed PrepSoccer pages (Lexie Scundi's links El Monte's Mountain View High, not hers;
  Elia Mas and Stella Yerena, the one page of each name in California), and Julia Braidish's claimed PrepSoccer page,
  linked to Los Gatos, the school beside hers. Left out as too weak: a page with only a name and class year (Isla Ryono,
  Irene Mandujano, Kayla Cheng and others), a club team of another age (Sobrato's Keren Peng on Almaden's 07/06G team),
  Aragon JV players known only by an Encore volleyball team's Redwood City location, and four the pass itself marked
  weaker. Seven Scotts Valley players of the class of 2027 are on a Hudl "San Lorenzo Valley Womens Varsity Soccer" team
  located in Felton: not linked, the team perhaps mislabelled.
- **Miila Hassan (Mills)**: her NCSA page names her Kamiila Hassan; linked on the owner's word.
- **Commitments**: Sophia Norton (Piedmont Hills) is committed to UC Riverside, not Cincinnati (owner's word; her
  claimed PrepSoccer page, PrepSoccer's California list and its Dec 14 article all say so now). No other new commitment
  in any sport, from TopDrawerSoccer, SoccerWire's tracker, the Prep Network's California lists (soccer, hoops, girls
  hoops, volleyball, softball, lacrosse) and posts since Dec 11, Prep Redzone, VerbalCommits (seniors), PrepVolleyball
  and MAX Field Hockey, nor from the pages read this round (none states one).

**2026-12-18 (owner's report): NCSA pages the address probe could not find.** The owner asked why Alisson Soto's
NCSA page (KIPP San Jose Collegiate, class of 2028; `…/kipp-san-jose-collegiate/alisson-soto2`) was not linked. The
probe of 2026-12-16 tried a name's bare address and suffix 1, and suffixes 2 and 3 only when both of those were
another athlete's; her bare address answers 404 and suffix 1 is a Utah wrestler, so suffix 2 was never tried. And NCSA
gives common names suffixes no probe reaches (`aaron-lo124`, `andrew-jones349`). Earlier rounds had also read NCSA's
school pages as listing names without links: each school page's "Select an athlete" list does hold every listed
athlete's address. **The rule since this round: read the school page's athlete list first, in the sport of the build;
probe only for a player NCSA may file under another school, and then try bare, 1, 2 and 3 whatever the earlier ones
return.** This round read the city pages of every school's city in four sports (190 pages) and 625 school pages
(women's soccer 141, men's basketball 174, women's volleyball 180, field hockey 130; 2,527 athletes listed) and matched
every listed name against every row of that school, varsity, JV and freshman, by first and last name or a plain other
form of them. 107 matches were not linked; each page was read twice, the two reads agreeing:

- **93 pages linked for 93 players** (57 basketball, 25 soccer, 6 volleyball, 5 field hockey; 71 on varsity rows),
  each naming the row's school with a class year that agrees with the row's grade (four rows give no grade, and their
  notes say the class year is unchecked). Among them Alisson Soto's; Dylan Powell's, Brooklyn Barnard's and Kasia
  Umholtz's field hockey pages, which earlier rounds had found listed with "no profile address that answers"; and
  pages under another form of the name (Nicolo Bailey, Camron Wise-Gilliam, Skyler Stewart, Clintell Lewis, Zack
  Forbis, Natalia Marchand, Luella LaRochelle and others). Kaitlyn Babbage, Ayla Briski and Alexander Kolubelov
  already had an NCSA page; each new page is the fuller one and is now `primary`. Kiley Lyons' new page is soccer, her
  linked one softball.
- **22 club ties from the new pages' dated Club Information lines** (high: the page names the school; status by the
  line's year: 2026 current, earlier past, later unknown): soccer 9 (Alisson Soto at San Jose Rush, past; Claire
  Lovejoy at Hollister Tremors and Johanna Hernandez at Almaden FC, current; Megan Tran at San Francisco Elite
  Academy; Arden Dumbleton at SF Glens; Juliet Long at Pacifica United; Fynlee Devine at PV United; Sophie Thompson at
  Monterey Surf and Santa Cruz Breakers), basketball 10 (among them Oliver Evans at All-In-Elite, current, and Javier
  Carter at Bay Area Impact, current) and volleyball 3 (Natalia Marchand-Fontanez and Evelyn Tran at Fusion; Natalia at
  MVVC, past). Clubs the lines name that have no record are not tied (San Jose Ninjas, Next Generation, West Coast
  Elite, Team Prodigy, Stampede, Regulators and others); "Juventus FC" (Liv Stevenson) could be either Redwood City
  club and is not tied.
- **Not linked**: ten pages whose class year disagrees with the row (seven of the class of 2026 against this season's
  rows: Quincy Dee, Luca Chan, Walker Fogarty, Luke Grech, Christian Strus, Owen Kinder, Ava Gowallis; Haley Winter
  and Santa Cruz's Chloe Schantz and Irie Butler a class later than the roster); and four Menlo-Atherton pages
  that are the linked page under NCSA's other school slug (`menlo-atherton-high-school` beside
  `menloatherton-high-school`, the same profile).

**2026-12-18 (owner's ask): the reverse search from complete club rosters, soccer and basketball.** As volleyball's
club rosters are searched from the club side, the owner asked that the soccer and basketball clubs whose rosters are
complete and current be searched the same way, for each club player's high school and recruiting pages, still showing
only players at a tracked school. Of the 225 roster matches `pnpm compare-club-rosters[:basketball]` held back, 58 (28
soccer, 30 basketball) were a club with a record that was not yet tied to the row's player; each was searched in the
Passport's player records, rosters and team histories, NCSA, Hudl's athlete search, SportsRecruits and the MaxPreps
career page, every page read twice, the two reads agreeing. **A tie is added only when the player's own record or page
names the row's school, or another row (a jersey, a hometown beside the school) settles who the player is; players at
a tracked school who are on no roster stay off the site.**

- **9 basketball ties** (status current, asOf 2025-26, as every tie on a 2025-26 Passport event roster is): Kendrick
  Sigua (Summit Shasta JV) at All-In-Elite and Josiah Cabana (University Prep) at South Bay H2G, high (the Passport
  record names the school); Mason Cheng (Mitty JV) at Fierce, Lakeshow and All-In-Elite, medium (Sunnyvale, class 2030,
  the row's jersey #25; three programs in one season); and four King's Academy JV players at Ballerz United 14U Select
  (Cannon Perkins, Jonah Sanchez, Miles Manullang, William Kao), medium: each record's featured team is "Ballerz United
  15U TKA Knights", the school named only in the team's name, and Cannon's NCSA page at King's lists "2026 Knights (CA)
  (JV AAU)". Their Passport records give the class of 2030 against the JV roster's 2029 (NCSA gives Cannon '29): a
  record whose class differs is cited in the basis, not as a source.
- **No soccer ties.** Every untied same-name player either has a page naming another school, so the roster player is
  someone else (Scarlett Martinez and Sophia Rodrigues of De Anza Force at Mitty; Audrey Wang of Force at Burlingame;
  Emily Zheng of MVLA at Saint Francis; Mariana Mejia of MVLA at Pioneer (corrected 2026-12-19: she is Pioneer's,
  already tied in `clubs.json`, and her NCSA page names Pioneer and MVLA ECNL); Jiselle Perez of SF Aftershocks at the Urban
  School), or has no page naming any school: Stella Yerena (Santa Cruz United; Hudl shows only Almaden FC) and Ally
  Solano agree on name and class alone and are not tied.
- **Basketball not tied** (24): a record naming another school (Michael Wong at Dougherty Valley, Crosby Yatson at
  Scotts Valley, Michael Gonzales at Valley Christian, Isaiah Lee at John Muir Middle School, Jordan Price at Oakland
  Tech); a class a year off with no page naming the school (Tyler Dang and Michael Kwan of Millbrae for Mills, Ian
  Klauer, Hunor Korompay, Nezar Alawdi, Arya Gupta, Noah Lee); another form of the name from outside the counties
  (Matthew Cheng of Danville, Liam Moxley, Eric Chen, Anthony Morris, Preston Yang, Trey Colmon); and players already
  tied to another school's row (Calebnoel Bolaños Lopez at Gilroy, Chase R Hall at Oakwood, Mason Cheng at Mitty rather
  than Harker's Mason Chang). Kendrick Sigua's Tumakbo Central Valley team has no club record.
- **Not reached**: the Passport's team pages (they want a token, so "Ballerz United 15U TKA Knights" itself was not
  read); three Hudl profiles answering 404 (Alessandra Huerta of Half Moon Bay, Kaylee Hernandez of Gunn, a second
  Ella Michon); SportsRecruits has no name search, and the address probe stops after two misses, which covers common
  names (Garcia, Hernandez, Gonzalez) poorly.
- **Follow-up the same day (owner's word): 8 more players, 10 ties.** The owner reported that Stella Yerena is Monte
  Vista Christian's, with her own Instagram profile ("MVCS 30’ -Varsity | Santa Cruz United ECNL RL | Almaden FC GA"),
  and ruled that **social media is never cited but may verify a match**; the other cases were left to best judgment.
  Stella is tied to Santa Cruz United and Almaden FC (high), the club rosters the sources. Ally Solano (Hollister, already
  at Hollister Tremors) is on the same two clubs' teams of her birth years, as Stella is, and is tied to both (medium).
  Five basketball rows whose club roster gives a class one year off are tied, marked `classYearDiffers` (medium): Ian
  Klauer (Hollister; record of Hollister, jersey #1 on both) at Cali Legends; Tyler Dang (jersey #2 on both) and
  Michael Kwan (Mills; both records of Millbrae, and Michael's Perfect Game baseball page a 2028 grad of Millbrae) and Nezar Alawdi (Mills JV) at Bay Area Impact; Hunor Korompay
  (Priory) at PVBC Mavericks, of Portola Valley, a name on no other roster. Rancho San Juan's Kaylee Hernandez (Salinas, class
  of 2027, a striker) is tied to El Camino FC Salinas' ECNL RL forward of the name and class (medium; the other row of the
  name is Gunn's JV, 70 miles away). The rest stand: a page naming another
  school, another form of the name, a hometown far from the school, or, in soccer, common names a class off and team
  birth years that do not admit the row's class (Symphony Ceballos, Alessandra Huerta, a Half Moon Bay freshman).
  Web searches in the extended mode, not limited to social media, found the players' MaxPreps pages and confirmed two
  more rejections (Lakeshow's Arya Gupta is Livermore's, his MaxPreps page naming the club; Genesis Burgos Hernandez is
  Kehillah's); the standard mode found nothing for these names. Instagram refused further reads (429), so no other
  profile was read.

**2026-12-18 (owner's word): rosters for St. Ignatius and Sacred Heart Prep from other sources.** Neither team has a
MaxPreps roster at any level, this season or last. The owner asked for a search, and for a roster to be built where 10
or more players are found with high probability.

- **St. Ignatius: built, 15 players** (`otherRosters` listed, the list of record while MaxPreps lists nobody). The
  team's own SportsRecruits page (organization `stignatiuscollegepreparatorygirlssoccer`, team Girls Varsity Soccer)
  lists 15 athletes with class years (12 of 2027, 3 of 2028). Every one is on the school's own 2025-26 varsity roster
  (siwildcats.com, still the newest season there) as a junior or sophomore, and none of that roster's 13 seniors is on
  the page, so it is this season's returning varsity. Each player's own profile names the school and the team and
  gives the same class; numbers and positions are taken where a profile gives them (four numbers, each the 2025-26
  roster's). Not on it, so the roster is short of the full squad: the 2025-26 freshman goalkeeper Olivia Oppenheim
  and anyone new to varsity this season (Jordyn Bellotti, class of 2028, is on Hudl's SI soccer team but not on the
  page). Hudl's SI "Women's Soccer Varsity" roster was not used: it mixes in the school's field hockey and lacrosse
  players.
- **Sacred Heart Prep: a partial roster of 7 (2026-12-19, owner's decision to show it).** The 2026-12-18 search
  found 3 to 5 players, short of 10 (`otherRosters` none then). The owner pointed to the earlier rosters and the
  school paper: MaxPreps' all-time roster page holds SHP's 2024-25 roster (21 players, no 2025-26 block), and of its
  non-seniors five are still at the school (Marie-Kristine Djacga and Brooke Amirkhan, sophomores then; Aris Yu,
  Averie Sui and Zoe Grossman, freshmen); its juniors (Abby Gruber, Lauryn Masetti, Addy Davis, Sabine Mendoza,
  Nathalia Herrera, Lewa White, Talia Samuels) are of the class of 2026, as is the 2025-26 all-league Nava Ammari.
  Brooke Klemens (class of 2029 on her Hudl profile, at SHP) and Layla Pine (class of 2029 on Mustang's ECNL roster)
  are the 2025-26 all-league picks added. `otherRosters` listed, the list of record while MaxPreps lists nobody; its
  summary on the page says it is a partial list put together here and what places each player. The Heartbeat's index
  on shschools.org shows only the latest issue, but the owner then gave two of its articles on shpmedia.org, the
  paper's own site, and its search for "soccer" found a third: the February 6, 2026 team story (by Djacga) counts
  the 2025-26 team as seven freshmen, three sophomores, one junior and eight seniors and names Klemens a starting
  midfielder; the September 11, 2026 story has Yu a junior with two seasons left at SHP; the March 18, 2026 commits
  story has Djacga committed to Harvard. That one junior is Djacga (2025-26 all-league), so Brooke Amirkhan was not on
  last season's varsity and nothing places her on this one: she was taken off the list, and her club tie with her.
  The owner reports she appears to be at Saint Francis this year; she is not on Saint Francis' 21-player varsity
  list (read 2026-12-05) or on the school's varsity, JV or freshman page (read 2026-12-22), so she is on no tracked roster. Then PrepSoccer (the owner's leads):
  its SHP team page lists three players, each on a page she has claimed: Aris Yu, Averie Sui (5'8", F/M, 1974 Newark
  FC) and Zoe Roeder, a freshman (class of 2030, 5'7", D/F, MVLA ECNL), who was added, the page placing her at the
  school though not naming its team; the three pages are linked as PrepSoccer profiles (`player-accounts.json`).
  TopDrawerSoccer's SHP roster (tid-26707) adds no one: Aris Yu (2028, committed to Brown) and three graduates.
  Five of the 2025-26 freshmen are still unnamed. Before: the
  school's site shows schedules only, Hudl's team roster is a carried-over list of graduates, SportsRecruits has no SHP
  page and NCSA's lists the class of 2021.
- **SHP's club ties (2026-12-19): 5 ties for 5 players**, current: Marie-Kristine Djacga at De Anza Force (ECNL
  G2008/09, the club The Heartbeat names) and Layla Pine at Mustang (ECNL G2010/11), medium, by the same rule; Aris Yu
  at Bay Area Surf (ECNL G2009/10 and the G2008/09 Club Player Pool), Zoe Roeder at MVLA (ECNL G2011/12) and Averie Sui
  at 1974 Newark FC (GA 09/10), high, as each one's claimed PrepSoccer page names the school and the club. Sui is on
  Silicon Valley SA's GA 09/10 too, so the rosters alone tied her to neither; her page settles it. Zoe Grossman and
  Brooke Klemens were not matched.
- **1974 Newark FC: a club record (2026-12-19, owner's request; the owner gave its site).** Written from the club's
  own site, newarksoccer.org (Newark, East Bay, "serving the East Bay community since 1974"; Girls Academy and NorCal
  Premier girls teams), until then not found (2026-11-28: "no site of its own found"); its GotSport club id (13073) is
  mapped in `club-rosters.json`. Four ties follow: Averie Sui (above); Dhiaan Plaha (Santa Clara), high, from her NCSA
  page's line "2026 Newark 1974 FC (Elite-Girls Academy)" (recorded 2026-11-21, read again 2026-12-19); and, on the
  GA 10/11 roster alone, medium, Tsehai Melendez (Santa Clara; the roster gives "Tsehai Amara") and Tatum Hadfield
  (Valley Christian). Not linked: Bella Torres (GA 08/09), a name at Capuchino and Soledad, and Nayelli Sanchez (Cristo
  Rey San Jose, GA 08/09), whose class year differs. Along the way the full test suite caught a St. Ignatius tie
  missing its roster form: Amelia Isabella Sinphanich's Los Gatos United source now names "Amelia Sinphanich".
- **The reverse search.** The 972 players of the Bay Area clubs' league rosters (ECNL, ECNL RL, GA, N1, NorCal;
  classes of 2027-2030) not on any tracked 2026-27 roster were searched by name on Hudl's public athlete search, each
  California profile of the name read (582 profiles, 462 naming a school or club). One names SHP's soccer team (Aris
  Yu); three name SI (Keira Bromwell, Alexandra Efstratis and Bryce Killion, the first two on SI's soccer team, the
  third on its volleyball team), none of them naming a club.
- **SI's club ties (2026-12-19, owner's ask): 14 ties for 13 players**, all medium and current, by the league-roster
  rule once the roster was built (`pnpm compare-club-rosters`, each a class-year match or, on a Girls Academy or
  NorCal Premier GotSport roster, a birth-year one; no page names the school): Keira Bromwell and Alexandra Efstratis
  at Marin FC (ECNL G2008/09); Mazzy Barker, Gabriella Colant, Isla Johnson and Bryce Killion at SF Glens (GA 08/09G,
  four SI players on one team); Ava Abadou and Quinn Sheehan at MVLA (ECNL RL); Sadie Franklin at SF United (ECNL RL,
  two teams); Taylor Hartnett at the SF Seals (Fall League U19G Black); Lola Malloy at De Anza Force (ECNL G2009/10);
  Elena Saint Martin dit Martinon at Palo Alto SC (ECNL RL) and Silicon Valley SA (GA 08/09); Amelia Isabella
  Sinphanich at Los Gatos United (ECNL RL, as Amelia Sinphanich). Not matched: Cecilia Garrett, Remi Snead.
- **SI's field hockey players on Hudl's soccer team** (checked 2026-12-19 on the owner's suggestion that several
  play soccer too). Hudl's "Women's Soccer Varsity" team lists 17 of the school's field hockey players (Storey Lewis,
  Dylan Powell, Hazel Stang, Olivia Van de Braak, Caitlyn Hughes, Stella Strain, Kaye Zilinskas, Quinn Fisher, Andi
  Spink, Lila Lamb, Violet Hesslein, Clara Brunello, Maisy Brown, Maggie Magnano and others), with soccer positions.
  Against the school's own soccer rosters only Gabriella Colant is on one (2025-26, #3, her field hockey
  number too). The school's 2024-25 and 2025-26 varsity soccer rosters name none of the others, and SI's site has no JV
  or frosh soccer roster. Their Hudl profiles were made in batches with the field hockey team (consecutive Hudl ids),
  every video on them is field hockey, and eight keep their field hockey number on the soccer list (Powell 8, Hughes
  12, Strain 55, Zilinskas 26, Spink 20, Lamb 23, Brunello 28, Brown 53), so the soccer team on Hudl reads as the
  field hockey roster copied over. None is added to the soccer roster; a source that names one on this season's
  soccer team would. A SportsRecruits address probe of the same players was stopped
  after 68 (about 3 a minute; of 35 live profiles, one named a high school).

**2026-12-19 (owner's ask): the 15 teams rated highest by Elo.** Recruiting pages, commitments and club ties for
the varsity rows of Saint Francis, Los Gatos, Sacred Heart Prep, Mountain View, Mitty, Sacred Heart Cathedral, St.
Ignatius, Los Altos, Willow Glen, Leland, Leigh, Monterey, Crystal Springs, Aptos and Burlingame (`getRatings()`,
soccer), the new SI and SHP rows first. On the 14 teams with a list, 297 varsity rows: 97 had no page, now 74; 84
had no club tie, now 70. Every page and source kept was read twice on 2026-12-19.

- **St. Ignatius.** The SportsRecruits profiles the team's page lists: 13 new, and Gabriella Colant's, already on
  her field hockey record, now linked for soccer as well (`player-identity.json` joins her two rows). Two
  commitments from those pages: Elena Saint Martin dit Martinon to Hobart and William Smith (D3, new college record)
  and Quinn Sheehan to Macalester. The same pages name the club of four ties made from league rosters (Efstratis,
  Colant, Sheehan, Saint Martin dit Martinon), which are now high. Remi Snead still has no club (Cecilia Garrett's, below).
- **Aptos: a roster put together, 15 players** (owner's ask, as for SI and SHP; `otherRosters` listed, the list of
  record while MaxPreps lists nobody this season). Ten are named in the Santa Cruz Sentinel's
  stories of the first six games (Dec. 1-14, 2026); four are returning non-seniors of MaxPreps' 2025-26 roster
  with a record of them at the school this fall, or no sign they left. Cassidy Levesque was added on the owner's word. Isabella Briceno is
  joined to her volleyball record. Three pages (Isabella Hartnett's SportsRecruits page, which names the school and
  De Anza Force; Tayanna Bonilla's and Emilie Santiago's Hudl pages, Almaden FC's AFC U17 GA). 10 club ties:
  Hartnett at De Anza Force (high), Scarlett Stateler at Monterey Surf, Aubrie Ford and four younger players at
  Santa Cruz United, Bonilla and Santiago at Almaden FC, Ava Marcus at Pajaro Valley (medium). Two commitments from
  the Sentinel: Hartnett to Denver (its soccer program added, West Coast Conference) and Stateler to New Mexico State
  (new college record, Conference USA).
- **1974 Newark FC: no new tie.** GotSport's 15 girls teams of the club (55 names), its Hudl club and its PrepSoccer
  page were read against every tracked row. Near misses only: Kylee and Kyla Williams and the Kayla Perezes are other
  people by class year or school. Nayelli Sanchez's namesake on GA 08/09 goes to Vallejo High (owner, 2026-12-19).
- **The other twelve teams** (three passes by area, each find read again before it was kept):
  - Pages: Madelyn Riggs (Willow Glen; SportsRecruits as Maddey Riggs), Kyla Cumby (Saint Francis), Ayla Millan
    (Mountain View; Hudl spells her Milan), Maddie Keegan (Mitty; Hudl's Madelyn Keegan), Marie-Kristine Djacga (SHP;
    Hudl as Marie Djacga, a claimed PrepSoccer page, and a De Anza Force Hudl page), Jordyn Bernabe and Sakura Kapla
    (SHC), Brooke Klemens (SHP; her Hudl page is flag football, shown under the owner's decision of 2026-12-16), and
    Gigi Mercado (Willow Glen; Hudl's Giselle Mercado, by the Hudl rule's club test). Second pages for Paige Truong,
    Gia Galante, Zoe Levitt, Kiley Lyons and Simone Myers. SportsRecruits pages that name the school, from an address
    probe of the juniors' and seniors' names: Sophie Dettling (Saint Francis), Margaret Manuel, Kali Ventura,
    Francesca Rinaudo and Arden Dumbleton (SHC), and second pages for Isla Johnson and Lola Malloy (SI).
  - Club ties, new: Riggs and Emmie Sevounts (Leigh) at De Anza Force and Ariya Prasad (Crystal Springs) at MVLA,
    high, each from her own page naming school and club; medium from rosters: Truong, Mercado and both Galantes at
    Almaden FC, Hailey Macek at Bay Area Surf, Dahlia Stanford and Sydney Shen at MVLA, Samhitha Bellamkonda at Palo
    Alto SC, Lyons, Gabby Hurin and Whitney O'Reilly at Burlingame SC (O'Reilly's is likely an earlier season).
    Cecilia Garrett (SI) at Burlingame SC, medium, from a SportsRecruits page on its G09 ECNL RL team. Raised to
    high: Sadie Arya's MVLA tie (SoccerWire names Los Gatos and the club), Djacga's De Anza Force tie (SoccerWire),
    Lola Malloy's De Anza Force and Kali Ventura's SF Glens ties (their own SportsRecruits pages).
  - Commitments: Djacga to Harvard (SHP's student paper, 2026-03-18; Harvard's soccer program added) and Aris Yu
    to Brown (the paper, 2026-09-11, and TopDrawerSoccer's roundup of August 3), high; Emmy Salita (Saint Francis)
    to Chicago and Keira Bromwell (SI) to Babson (new college record), medium, from TopDrawerSoccer's weekly roundups
    (February 9 and November 23, 2026), which name the club but not the school. Salita is "Emerson" there; her
    claimed PrepSoccer page, at /player/emerson-salita/, is Emmy Salita of Saint Francis. A pass over TopDrawerSoccer's
    California commitment lists (2027, 2028), SoccerWire's commitment tracker and monthly announcements, PrepSoccer's
    commitments page and the club pages found nothing else for these rows.
  - Rosters cited that `club-rosters.json` does not keep (Almaden's AFC U13 GA on Hudl, GotSport's Bay Area Surf
    78301, MVLA 74818 and Palo Alto SC 65077), or keeps without the player (MVLA 74841, which added Stanford after the
    copy of 2026-11-26; Almaden's AFC U16 GA, whose 2026 roster has dropped Truong, on its 2024 and 2025 ones), are
    cited as `other`, so the club-team check does not read them. Kathleen is now a full form of Kate and Giselle of
    Gigi (`src/domain/names/nicknames.ts`), for Kate Deteso's and Gigi Mercado's roster names; and, so that the new forms
    do not make Kathleen match Katherine or Giselle match Gabriella, two full names no longer match only because they
    share a short form (`sameGivenForm`, read by `name-parts.ts` and `note-stats.ts`; CodeRabbit's finding on #382).
- **Not linked, for the owner.** Saint Francis' "Cho Morales" (#18, F, grade 9): a Hudl page of Anjali Morales on
  the same team, number, position and class, but the page gives another first name (the owner, 2026-12-19: probably
  miswritten or someone else; her name is Cho Morales, so it stays unlinked). MaxPreps marks six rows' career
  pages claimed on the roster (Adelyn Reierson, Taylor Kim, Sydney Zaelit, Gigi Mercado, Marley Lipps, Kylie Hannah)
  while the pages themselves read unclaimed, perhaps a parent's claim; not linked. Ella Toscani's Hudl page of Palo
  Alto SC's 2011 girls (2022-24) fails the Hudl rule's tests and is not a tie.

**2026-12-19 (CodeRabbit on #382; the owner's leads): a list put together here cites each player's own page.** A
list this site put together (`otherRosters` `assembledHere`) was read as the school's own roster, so `players.json`
and `team-rosters.json` cited every Aptos row to `school-roster` at MaxPreps' 2025-26 roster, which omits Pierce
Culbertson, Aria Slawinski and Kate Deteso, and made last season's grades this season's school-roster readings. Now:

- **A source of its own, `assembled-roster`** (`src/domain/names/observation-sources.ts`; below the school's lists,
  ranked with the overlay for the official name). Each listed player names the page that places her (`source`,
  required on such a list and refused on any other), and her row states nothing else: a grade, positions or a height
  is a `listedFills` entry (now grade, positions or height) with its page, kind, confidence and, for a grade worked
  out from another season, `derived`. Both builders read it so (`school-lists.ts`, `registry-sources.ts`,
  `team-rosters-build.ts`); `team-rosters.json` marks the list `assembled`, and the page shows each value with †.
- **Aptos.** Ten names cite the Sentinel story that places the player this season, five MaxPreps' 2025-26 roster.
  Grades a story of this season states are read as given (Hartnett, Stateler, both Culbertsons, Briceno, Santiago,
  Deteso); the rest are worked out from MaxPreps' 2025-26 roster, Levesque's claimed career page or the 2025-26
  all-SCCAL list. Positions are last season's MaxPreps positions.
- **Sacred Heart Prep: ten players.** Faith Vrionis, a sophomore, and the freshman twins Olivia and Madelyn
  Dongnguyen, from the San Mateo Daily Journal of 2026-12-03 (the owner's lead; the story is behind the paper's
  subscriber wall, so its words are the owner's paste and its date the page's metadata). ECNL's 2026-27 league
  rosters agree on their class years. Club ties, medium: the twins at MVLA (ECNL G2011/12, listed as Olivia-Vanha and
  Madelyne-Vanha; the owner confirmed MVLA from their own accounts, social media and not cited) and Vrionis at De
  Anza Force (ECNL G2010/11; her Hudl page, the owner's lead, is on that team and is linked under the 2026-12-03
  club-page rule). Values only a recruiting profile or a club roster gave are no longer shown, those kinds filling
  nothing: Yu's, Sui's and Roeder's PrepSoccer heights and positions, Pine's and Roeder's class years. Yu's position
  is MaxPreps' 2024-25 "D".
- `seasonPage` (`src/site/features/teams/roster-view.ts`) names any sport's MaxPreps season roster ("MaxPreps 2025-26
  roster"), not only field hockey's.
- **CodeRabbit on #383.** Each name on such a list is marked † and links the page that places her (kind
  `placement`, `src/store/players/rosters.ts`), so every name says where it is from. Off the list of record a spelling
  of such a list cites nothing; a curated `listOfRecord` choosing it over a MaxPreps list that names players is the
  one case it is the record and cites its own pages. One page copied into the list counts once toward the official
  name: a MaxPreps season roster with that season's MaxPreps rows, any other page with the overlay's one vote for
  the season, so a page the overlay also cites is not counted twice (`supportKey`, `official-name.ts`). A fill names its player exactly and fills something; a per-player `source` is refused on any
  list not put together here, at the builders as in the file. Djacga's placement is MaxPreps' 2024-25 roster, which
  spells her Marie-Kristine, and Aptos' Kenzie Culbertson is Kenzi, the spelling of the Sentinel's soccer stories
  (the cross country stories write Kenzie). A `sameAs` ties the new spelling to the record #382 filed as Kenzie,
  so she keeps its id.

**2026-12-19 (owner's ask): Sequoia's roster from the coach's sheet.** Sequoia was the one team of the 25 rated highest
by Elo with no roster: MaxPreps lists nobody, and the school's girls soccer page showed only tryout information when
read on 2026-11-28. The head coach's Google Sheet ("Girls Soccer Schedule 2026-27"), which the owner says that page
links, has a varsity tab of 19 players and a JV tab of 21, each with number and grade, headed for the 12/17/2026 game
at Las Lomas; its freshman tab is empty.

- **The lists.** The varsity tab is Sequoia's `otherRosters` listed (the list of record while MaxPreps lists nobody),
  with `schoolRoster` found pointing at the sheet; the JV tab is its entry in `jv-rosters-school-sites.json`. The
  column headed "Grad Year" holds grades (9 to 12) and is read as grade. Two numbers are kept as the sheet prints them,
  at the owner's call: Charlotte Siegler's "0/21" and Hannah Orton's "1 (11)" (Hudl lists Orton as a goalkeeper, #1).
  All 40 players are new to the registry.
- **Club ties: 14** (`pnpm compare-club-rosters`; each roster read again live that day). Medium from the rosters:
  Sienna Rutherford at Bay Area Surf (ECNL G2010/11), Hadley Ryan at Burlingame SC (ECNL RL G2008/09), Ailani
  Maldonado at MVLA (ECNL RL G2009/10), Priya Ansnes at Palo Alto SC (ECNL RL G2008/09; the roster gives no class
  year), Avery McNally at Stanford Strikers (ECNL RL G2009/10), Ada Werner at De Anza Force (four Force teams), and on
  GotSport's birth-year rosters Gianna Jarolimek at Silicon Valley SA (GA 08/09), Emeline Stromberg at San Carlos
  United (N1 G2009/10 Blue) and, from the JV, Presley Mineta at MVLA (N1 G2010/11 Madrid). High, where a page of hers
  names the school and the club: Sienna Sommerfeld at JSC (NCSA: "I play for JSC soccer club"), Leah McDowell and
  Kayla Halada at De Anza Force (SportsRecruits; Hudl and TopDrawerSoccer), Abigail Ma and Madeleine Briant at Palo
  Alto SC (their SportsRecruits pages name Silicon Valley Soccer Academy, PASC's academy, whose ECNL RL team the
  league lists under Palo Alto SC).
- **Recruiting pages: 16 for 9 players.** Hudl: Jarolimek, McDowell, Ryan, Ma, Halada, Orton, Sommerfeld, Maldonado
  and Briant, each on the school's Hudl team with a matching class year. SportsRecruits: McDowell, Ma and Briant (her
  page that names the school primary, two more likely hers), and Ryan (no school; Burlingame SC, her tied club). NCSA:
  Sommerfeld. Not linked: Avery McNally's namesake (class of 2021, Michigan), the Katherine Roberts and Aaliyah
  Gonzalez soccer pages (other class years), Priya Ansnes' page (a name only), and volleyball and lacrosse pages of
  the same names (Grace Popler, Audrey Riddell, Ainsley Gedikian, Emily Cowan, Lila Rowell).
- **Commitments: none found.** No page lists one; TopDrawerSoccer's Sequoia roster lists only Halada and three
  graduates (Ava Jarolimek, class of 2024, to UC Santa Barbara); web searches by school and by the seniors' names
  found nothing.

**2026-12-19 (owner's report): claimed pages the earlier rounds missed.** The owner reported that Olivia Peters
(Mountain View) has a claimed MaxPreps career page and a claimed PrepSoccer page, and neither was linked; and asked
for other players in the same position to be put right. **789 pages for 786 players in four sports** (770 claimed
MaxPreps career pages, 19 claimed PrepSoccer pages; 349 of the players had no recruiting page before).

- **Why MaxPreps' were missed: a parent's claim.** Every earlier sweep read the career page's
  `careerPlayerData.isClaimed`, which is true only when the **athlete** has claimed the page. A page a **parent** has
  claimed answers `isClaimed: false` and shows a signed-out visitor MaxPreps' "Claim" button, but the roster page
  badges the row "Claimed profile" and the career page's ad targeting reads `career-claimed-parent` (an athlete's
  claim reads `career-claimed-athlete`; the bare `career-claimed`, which the 2026-11-13 volleyball read took for noise,
  is on every page claimed either way). The profile rule has always counted a parent's claim ("the player or a
  parent"), so these are linked like the others. Olivia's page is one (a parent's claim: a profile photo, "manually
  managed"), as are the six Elo-round rows above whose roster said claimed while the page read unclaimed (Adelyn
  Reierson, Taylor Kim, Sydney Zaelit, Gigi Mercado, Marley Lipps, Kylie Hannah) and Lexie Scundi's and Charlotte
  Higgins' at Mountain View.
- **The MaxPreps read, two independent reads.** Every career page any roster file lists was read (9,952 careers,
  varsity, JV and freshman, every sport; one answered 403), and every varsity roster page read again for its
  "Claimed profile" badges (7,381 rows on 455 teams, through `parseRosterTable`). The two agree on 7,356 of the 7,357
  rows both cover: a badge exactly where the page is claimed by athlete or parent. **770 pages linked** on varsity rows
  (586 a parent's claim, 184 an athlete's made since the team's last sweep or on rows new since): basketball 310,
  soccer 163, volleyball 160, field hockey 141 (four careers are on rows in two sports). Each note says whose claim it
  is. A page's `graduatingClass` is its `classOf` where it agrees with the row's grade (51 pages state none); 11 disagree and
  one is a graduated class (Owen Kinder's 2026 on a row with no grade), linked with no class year. Page names written another
  way are the row's own career (Caylee Chinn for Chin, Naya Hales-Tzoutzova for "Naya H", Meeru S, Allison B, Mikael
  Brunshteyn, Amarissa Zevada). Nayelli Sanchez's new career (soccer and volleyball, her own claim) is `primary` beside
  her linked volleyball one; Autumn Cleland's career, which MaxPreps also puts on Emi Yu-Yang's row, is hers alone.
- **MaxPreps, not linked**: four pages that show another person's name than the row's (Piedmont Hills' Cash Martinez
  as "Ryan C.", Summit Shasta's Hannah Fung as "Hailey Yu", and, as on 2026-11-13, Abby Bedolla's and Ameryse
  Thatcher's); Hillsdale's Kayla Tam (badged on the roster, the page unclaimed); Greenfield's Danny Nava and Travis
  Ryan (claimed pages on careers the live roster no longer lists); and 411 claimed careers of JV and freshman lists
  alone (296 athletes', 115 parents'), since a JV or freshman row never shows a career page (`pagesForRow`).
- **PrepSoccer.** Olivia's claimed page names no school ("attends in California") but her club, MVLA ECNL, the club
  `clubs.json` ties her to, so it is likely hers under the rule of 2026-12-16; the 2026-12-16 probe did not find it
  claimed. Every soccer person's names were probed again (2,995 name forms of this season's varsity, JV and freshman
  rows; bare and suffixes 1 to 3 always, further while live: 11,986 addresses, 193 live, 110 claimed), each claimed
  page kept read twice. **19 linked**: five that pass the profile rule outright (Aubrey Phan, Homestead; Lola Malloy
  and Quinn Sheehan, SI; Sophia Rodrigues and Zuri Brandt, Mitty), and 14 likely hers: naming a club she is tied to
  (Olivia Peters, Fynlee Devine, Hayden Casey, Makena Mercer), her school in plain text (Atessa Gholamy) or linked to
  PrepSoccer's look-alike (Dylan Harrison's Los Altos goes to Hacienda Heights, Tanisha Rameshkumar's Valley Christian
  to Cerritos), the one page of the name in California (Allison Park, Camila Delgadillo, Camila Valencia, Maya Meltz,
  Meera Ramasubramanian; weaker), or a rare name whose page names another school (Layla Tucakovic's says Del Mar, San
  Jose, with her club; Neirah Hafis' says Saint Francis, against her SportsRecruits page's Milpitas). **Not linked**:
  pages of another school and club far off (Laguna Creek, San Marino, Central Catholic), Samantha Botelho's (Big
  Valley Christian, Modesto: another school, not a look-alike), for the owner, and Mariana Mejia's (`mariana-mejia-2`,
  MVLA ECNL, which the reverse search of 2026-12-18 read as another Mariana Mejia; linked in the next round, where her
  NCSA page shows she is MVLA's goalkeeper).

**2026-12-19 (owner decision): TopDrawerSoccer and SoccerWire pages.** The owner asked whether TopDrawerSoccer marks a
claimed page (it does not: every page offers "Update Profile", and its blue "Verified signing" check is about the
commitment) and whether SoccerWire does (it needs no mark: a player page is a listing the family buys and fills in),
then decided to link a TopDrawerSoccer page that carries any of three things the player or family put there (a Follow
link to her own social account, the line "This player has enabled contact info sharing to verified college coaches",
a profile photo) and every SoccerWire player page, each under the profile rule or the likely-hers rule of 2026-12-16.
**92 pages for 71 varsity players at 30 schools** (66 TopDrawerSoccer, 26 SoccerWire; 21 players have both; six had
no recruiting page before: Ada Werner, Amelia Warman, Catherine Kung, Jaina Nguyen, Placidia Ong, Sadie Arya).
DATA-SOURCES §1.15, last entry, says how each site was read.

- **SoccerWire.** Its whole player list (6,570 pages) was matched against every name on this season's rosters in every
  sport, by name and by another first-name form with the surname: 140 pages to read, 10 of which answer a server error
  to anyone (Sydney Cox's and Ava Jackson's among them) and cannot be linked. **26 linked**, all soccer rows: 18 name
  the school with a class year that agrees (Mehr Khera's in its text, "Starting Varsity Player at Saint Francis High
  School"; Elena Saint Martin dit Martinon's as "Elena Martinon", Addi Bruni's as "Addison Bruni"), and eight name no
  school but her club, as `clubs.json` ties her, her class year and California, and are the one page of the name
  (likely hers: Allison Park, Amelia Warman, Ashleigh Bieser, Emi Lo, Francesca Johnson, Layla Tucakovic, Lynn Byun,
  Sophia Malloy). Every commitment a kept page shows is the one `data/commitments.json` already records. The other
  matches are other people: other states, or classes that graduated (the field hockey, volleyball and basketball rows'
  matches all among them).
- **TopDrawerSoccer.** Its player search (`/search/?area=all&type=player`, which answers plain requests; the earlier
  rounds' searches had found nothing) for every name form of every soccer person this season lists, varsity, JV and
  freshman (2,927 people, 3,284 searches): 87 California players, 79 pages matching a row by name. **66 linked**: 30
  name the school with an agreeing class year (Penny Dela Cruz's as "Penelope Dela Cruz"); three give a school of the
  name with no city ("Notre Dame High School" for Caelyn Dyer and Jasmine Vemuri, "Piedmont" for Sophia Norton) and are
  linked as likely hers on the club `clubs.json` ties her to; 33 name no school (`N/A`) and are likely hers, 30 on that
  club tie and three on another page of her own (Sofia Mello's SoccerWire page names Mitty and the same MVLA club;
  Rosalie Porter's SportsRecruits page names Balboa and the same class, and SVSA is Palo Alto SC's; Mariana Mejia's
  NCSA page names Pioneer, the class of 2029, goalkeeper and MVLA ECNL, as this page and her claimed PrepSoccer page
  `mariana-mejia-2` do, so both are linked, the 2026-12-18 reverse search's reading of her as another Mariana Mejia
  corrected). What the pages carry: a profile photo on 62, a Follow link on 32 (Instagram, some X), the contact-sharing line on 30; each note says
  which, naming the social site but not the account. **Not linked**: ten of our players' pages with none of the three
  (Alice Forster, Emmi Pham, Gianna Armanini, Isabella Cain, Kailani Bock, Rebecca Iffla, Sophia Malloy, Sophie
  McCarthy, Stella Yerena, Tatiana Marta); pages of other people (a Marissa Garcia of Central Catholic, class of 2029,
  for Soquel's senior; a Liliana Ramirez of Fresno Central for Monterey JV's; Marley Dorsey's page, which names Leland,
  for Balboa's Mara Dorsey; Mariana Mejia's for Monterey's Maria Perez Mejia, whose first name is not Mariana). Every
  college a kept page shows is in
  `data/commitments.json` but one: Leah McDowell's (Sequoia) says Loyola Marymount, and the owner confirmed it the same
  day with Sequoia's student paper, the Raven Report ("Kicking off the next chapter: Leah McDowell commits to LMU",
  November 30, 2026: committed on September 20). It is added, high, citing both.

**2026-12-22 (owner's ask): every player and roster, all four sports.** The owner asked for every roster to be looked
over, its mistakes fixed, and the club ties, recruiting pages and commitments that can be shown added. The varsity,
JV and freshman rosters were refetched that day first (Riordan's basketball JV is new), and every name, grade and open
question on the registry's review list was read. Every page and source kept was read twice.

- **Names.** `src/domain/names/confirmed-spellings.ts` corrects ten more names MaxPreps mistypes, by `NAME_SPELLINGS`, so a refetch
  keeps them: O'Donnell and O'Mahony (by surname), Addison O'Brien, Figueroa, Dinora Pacheco, Ronald Raynor III,
  Yoselin Garcia-Pelayo, Dalton Beckley Jr, Ana Faivailo (the row had "Player #13" in it) and Colette Huynh (MaxPreps
  has "Huyhn"; the Santa Cruz Sentinel spells it). A first or last name that holds no name is dropped
  (`withoutNoName`): a student ID number, "n/a", a lone period. Silver Creek's volleyball JV had ID numbers typed as
  first names, and the site now shows the last names alone.
- **One player, one record** (`data/player-identity.json`). 14 basketball players on both a freshman list and another
  list, five players in two sports, and three whose MaxPreps record was replaced or respelled are joined; three
  look-alike pairs are recorded as two people each. The review list is 111, from 131.
- **Grades.** Santa Cruz's volleyball roster gives grade 12 to 13 of its 16 players. The Sentinel's all-SCCAL list
  (2026-12-18, chosen by the league's coaches) gives four of them another class. Irie Butler and Chloe Schantz are
  corrected to grade 11, the first grades marked `preferred`, as their own recruiting pages say class of 2028 too;
  Georgia Keenan and Colette Huynh have no second page, so MaxPreps stays and the list's grade is kept as the
  disagreement. Five rows are marked `rosterBehind` on the player's own Hudl page: Gemma Del Ben (Woodside) and
  Brennecke Daley (Stevenson) in soccer, Johanson Wu (Lynbrook), Rex Labatt (Menlo) and Lorenzo Gueco (San Mateo) in
  basketball. 13 claimed MaxPreps pages recorded with last season's class year now carry the one the page shows.
- **Recruiting pages: 341 for 334 players** (283 Hudl, 33 NCSA, 23 claimed MaxPreps career pages, 2 SportsRecruits);
  259 of the players had none. By roster: basketball 115 varsity, 60 JV and 101 freshman-list players, soccer 30
  varsity and 2 JV, volleyball 17 and 4, field hockey 5 varsity. Hudl's public rosters for the schools' teams in the
  four sports and NCSA's athlete lists were read whole and matched by name and class year. Six NCSA pages name another
  school and are linked as likely the player's, each note saying why (Makena Reeves, Lizete Quintero, Solcamila
  Rangel, Ciara Daly, Bronson Gulley, Barbara Armenta). Not linked: private Hudl pages, pages whose class year
  disagrees, and four claimed MaxPreps pages that show another name.
- **Club ties: 20 new for 17 players, 2 raised to high, 1 lowered to medium** (each sport's `clubs.json`, last note).
- **One commitment:** Lila Latta (Carlmont) to Bryn Mawr, soccer, from the player's own SportsRecruits page. Every
  linked SportsRecruits page of the classes of 2027 and 2028 was read again, with twelve public commitment lists;
  nothing else was new.
- **Left open:** St. Ignatius' Ethan Tam and Ethan Tom (basketball; one player or two), and spellings that differ
  between Hudl and MaxPreps with no third source (Kaminmura and Kamimura, Vasuvaden and Vasudevan, Seaborn and
  Seabron, Cattlemore and Cattermole, Meighan and Meighen among them).

**2026-12-22 (owner's ask): five soccer teams with no roster.** Of the 52 highest-rated girls soccer teams, Palo Alto,
Notre Dame Belmont, Christopher, The King's Academy and Westmont had no varsity roster. The owner asked for other places
their rosters might be, or rosters put together from other sources. No source lists any of the five whole for 2026-27.
Four now have a list put together here (`otherRosters` listed, `assembledHere`, read as `assembled-roster`), by the rule
of 2026-12-18 (10 or more players found with high probability). Every page a value is cited to was read twice.

- **Notre Dame Belmont, 15; Christopher, 13; Westmont, 15.** The returning players of MaxPreps' 2025-26 varsity roster:
  everyone on it who was not a senior. None is named on this season's team by any page found, which each summary says on
  the page; no page puts any of them at another school or on a winter basketball roster, and ten are on a team of the
  school this fall. Grades are worked out from last season's (`derived`). Kayla Robles (Christopher) has none, as
  MaxPreps' two rosters disagree. Players new to varsity this season are missing from all three.
- **The King's Academy, 10.** MaxPreps has no 2025-26 roster. The Mercury News' 2026-27 preview names Isabelle Lee; five
  are 2025-26 all-league players who were not seniors; four are on the team's Hudl page for this season, three of them on
  MaxPreps' 2024-25 roster too. That Hudl page still lists graduates, so it is not taken whole. Left out: Madison Smith
  (nothing but that page since 2023-24) and Reagan Connors (the name is on Willow Glen's JV this season).
- **Palo Alto, none.** The student papers name six of last season's varsity who were not seniors, short of ten, so the
  team is `partial` and its summary gives the six. Five more were last on a roster in 2024-25.
- **One player, one record.** Five of the listed players were already known from another sport at the school and are
  joined by `sameAs`: Anne Nevarez, Nora Gonsolin, Erika Toledano, Eleanor Graham and Sophie Giles (Sophia on the
  volleyball roster).
- **Student ID numbers in links (owner's ask).** MaxPreps builds a career link from the name a coach typed, so the 14
  Silver Creek JV volleyball links still held the ID numbers that had been typed as names. `withoutStudentNumber`
  (`src/ingest/sources/maxpreps/roster.ts`) takes a run of four or more digits out of a career link's name part wherever one is
  read; the link opens the same page, which MaxPreps finds by `careerid` alone. A test holds every data file to it.

**2026-12-22 (owner's ask): Saint Francis girls soccer, player by player.** The school posted its varsity, JV and freshman
rosters that day ("Freshman rosters", above), and the owner asked for the players' club ties, recruiting pages and
commitments. All 56 players (20 varsity, 18 JV, 18 freshmen) were looked for by name. Every page and roster kept was read
twice.

- **Recruiting pages: 20 for 16 players.** *JV, 8 for 5*: Cali Martire (NCSA and Hudl, both as Calista), Alexis Trenh
  (NCSA), June Loera (NCSA for soccer and for track, and Hudl for flag football), Bryn Bragg (Hudl, flag football) and
  Colby Draeger (Hudl, water polo). *Freshmen, 6 for 5*: Ava Kalbali (SportsRecruits and Hudl), Nora Langenfeld and
  Alexis Bonham (Hudl), Lia Malae and Reese Henricks (Hudl, flag football). *Varsity, 6*: Anneliese Braun, Mehr Khera,
  Sophia Malloy and Maya Meltz (SportsRecruits; Meltz's is a softball page), Sophie Dettling (Hudl) and Sophie McCarthy
  (SoccerWire). Eight name no school and are linked as likely the player's, each note giving the evidence: Martire's,
  Kalbali's, Langenfeld's, Bonham's and Dettling's Hudl pages, and Malloy's, Meltz's and McCarthy's; the last two rest on
  the least (name, class year and California).
- **Club ties: 10 for 8 JV players** (`data/soccer/clubs.json`, last note). MVLA: Samantha Correa, Ellie Mejias (the
  roster's Elena), Gabi Basterra (its Gabriela Basterra Ronda, accepted on the owner's word, `ONE_PLAYER_NAMES`) and Cali
  Martire. Bay Area Surf: Ciara Lee and Mila Zanghi. De Anza Force: Alexis Trenh. Los Gatos United: Rebekah Malloy.
  Martire's pages also list SVSA and Palo Alto SC. Zanghi's roster row gives a class year one off her grade
  (`classYearDiffers`). The varsity's ties stand. Freshman rows show no club ties, so none were filed for them.
- **Commitments: none new.** The seven varsity commitments on file stand. MVLA's and SVSA's commitment pages, SoccerWire's
  October and November 2026 lists, TopDrawerSoccer's search, the players' own pages and a web search show no other.
- **Not linked.** Charlie Nemire's Hudl page (private); a softball page for Lily Meltz on SportsRecruits (class of 2029 and
  nothing else); unclaimed PrepSoccer pages (McCarthy, Mortimore, Giusti, Cumby); TopDrawerSoccer pages with nothing of the
  player's own (McCarthy, Sophia Malloy). Cho Morales, Sloane Guido and Payton Hahn still have no page, and Cho Morales no
  club tie: nothing joins her to the rosters' Chandra Morales.
- **NCSA's lists are not whole.** Trenh's and both of Loera's pages are on none of the three school lists NCSA keeps for
  Saint Francis. An NCSA address answers under any school's name, so a name probe needs only the player's name and a number.

What the research did not reach, so that an absence here says little:

- **Soccer.**
  - NCSA: since 2026-12-18 every school's athlete list has been read, varsity, JV and freshman rows matched (ACE
    Charter has no NCSA page); a page NCSA files under another school is found only by the address probe, which
    reached every varsity row but not 263 grade-9 JV rows (2026-12-16).
  - Hudl: Notre Dame San Jose is not on Hudl; Homestead, Cupertino, Milpitas, Prospect and Terra Nova have no girls
    soccer team there and nine schools only empty rosters; 79 matched players' profiles are private, and 55 on the
    girls' flag football rosters (2026-12-16). A page under a name none of the row's forms gives is not found.
  - SportsRecruits: every row probed on 2026-12-16 (suffixes to the stop rule); most live pages show at most a class
    year, and a page with only a name and class year is not linked.
  - TopDrawerSoccer: its search finds a page only under a name form the row gives (a first-name form other than the
    row's is found only where the search for the row's own name returns it), and its schools' roster tabs were not
    read (2026-12-19). SoccerWire's list was read whole, but 10 of the pages matched answer a server error.
  - Clubs: the Central Coast outside Santa Cruz County was not searched; Cal North District 1's list was not read
    (ECNL's member clubs were read on 2026-11-22 from the leagues' own team lists, "Girls soccer: club rosters").
    Clubs named on a player's page with no record, so the tie is not shown: El Camino FC, Hawaii
    Rush, Newark 1974 FC, Reno Apex, AllStars FC and Silicon Valley Soccer Club. The rosters of NorCal Premier's own
    leagues and Cal North were not read. ECNL's three Northern California leagues and Girls Academy's Northwest
    conference are kept ("Girls soccer: club rosters"); GA's Aspire tier is not.
  - Commitments: no name-by-name web search of any row; no student paper was found for 20 of the 32 schools; the
    San Mateo Daily Journal, Los Altos Town Crier and Half Moon Bay Review were not read; 96 college sites gave no
    feed; SportsRecruits' commits feed was not run; MVLA's and SF Elite's commitment widgets are drawn by script.
  - Rows with no grade: since 2026-11-25 a page with a high school class year and a hometown or club tie links one
    (above); NCSA's school lists were read for them on 2026-12-18.
- **Basketball.**
  - MaxPreps: Burlingame's 10 career pages lead to MaxPreps' "Inactive Careers" notice.
  - Hudl: Westmoor is not on Hudl; Homestead, Cupertino and El Camino have no boys team there, and Monta Vista, Mt.
    Pleasant and Yerba Buena only empty rosters; 67 matched rows have only private profiles; four pages redirect to
    Hudl's fan site and could not be read.
  - NCSA: since 2026-12-18 every school's athlete list has been read and matched against every row (Apostles
    Lutheran, Chesterton, Rise, KIPP Esperanza and Silicon Valley International have no NCSA page found); a page filed
    under another school is found only by the probe, which did not try suffix 2 for 503 varsity names nor reach 217
    of the 279 JV rows.
  - Clubs: no area was searched for every club (the Nike EYBL team list is an image, Puma's and others are drawn by
    script or refuse automated reads); 34 club names on players' pages have no record (All In Elite, Team
    California, Seattle Rotary and Roadrunners among them; `clubs.json`'s notes list all), so those ties are not
    shown.
  - Commitments: Prep Hoops' and On3's article bodies are paywalled; 247Sports, VerbalCommits and Perfect Game could
    not be read; the NCAA directory's API answered 403; most seniors and every junior were not searched by name;
    the community colleges' sites were not read.
  - Grades: a JV player's page one class ahead of a stale grade is not linked, nor any page on a roster grade 12.

`pnpm build-players` stamped each record's `playerId` and added the profiles to `data/players.json`. Re-run it
after editing any of these files. A roster refetch that drops or respells a tied or committed player fails
`pnpm test` and the build for that sport, as for field hockey ("When a roster refetch breaks it"); so does one that
gives a marked row the corrected grade, until the conflict is removed (its `kept` must be MaxPreps' grade).

### Girls soccer: club rosters

`data/soccer/club-rosters.json` is a kept copy of the public team rosters of the three Northern California girls
leagues ECNL runs: ECNL Girls Northern Cal and the ECNL Regional League's two conferences here, NorCal (NorCal
Premier's) and Golden State (the second teams of the 12 ECNL Northern Cal clubs), the GU14 through GU18/19 age
groups; and, kept by hand since 2026-11-25, the Girls Academy teams U14 through U19 of the eight clubs in GA's
Northwest conference (league `ga`, below). It is there so that a high school roster can be compared with the club
rosters the day a school posts it, without reading the leagues' pages again. The other recruiting builds keep one too since 2026-11-27 ("Club rosters in the other sports", below). ECNL's three leagues, read on
2026-11-24: **256 teams of 55 clubs, 4,421 players** (60 ECNL teams of 12 clubs, 139 NorCal Regional League teams of
43, 57 Golden State teams of the 12 ECNL clubs); Golden State was added that day, the other two leagues first read on
2026-11-22. Girls Academy, read on 2026-11-25: **38 teams of 8 clubs, 440 rows**; NorCal Premier's N1 and Fall leagues, read the same day for fifteen clubs: **46 teams, 198 rows** (below); Almaden FC's GA teams on Hudl, read on 2026-11-26: **5 teams, 87 rows**, which replace the club's GotSport GA rosters in the comparison, and OV Toros FC's N1 and Fall League teams the same day: **6 teams, 43 rows** (below); Monterey Surf's three N1 teams, also read on 2026-11-26: **3 teams, 38 rows** (below); and, the same day, the N1 and Fall League teams of 23 more clubs with a record and of five clubs given one: **90 teams, 214 rows** (below). In all 444 teams, 5,441 players.

```bash
pnpm fetch-club-rosters             # rewrite data/soccer/club-rosters.json (a local Chromium; about 4 minutes)
pnpm fetch-club-rosters --dry-run   # fetch and count, write nothing
pnpm compare-club-rosters           # compare with the varsity and JV rosters; list the matches clubs.json does not cite,
                                    # under the row's own name and, apart, under another form of it
pnpm compare-club-rosters --all     # every row that shares a name, or another form of one, with a roster row, by outcome
```

- **Where it is read.** Each league's own Schedules & Standings page (`app.athleteone.com/public/event/4267/…`,
  `…/4307/…` and `…/4300/…`; NorCal Premier's ECNL Regional League page links 4307; no public page links Golden
  State's 4300, found by reading the event names of 4250-4300 through the public page, owner-approved). A club's
  Golden State teams carry its ECNL club id, so `clubSlugs` covers both. The page is drawn by script and its
  data refuses any request that does not come from the page, so `scripts/by-hand/fetch-club-rosters.mjs` drives the local
  Chromium (`CHROME_BIN`, default `/usr/bin/chromium`; as root in an isolated container, `CHROME_NO_SANDBOX=1`)
  over the DevTools protocol and reads what the page itself
  loads: a division's standings for its teams, then each team's page, whose Roster button lists the players. No
  dependency, one request at a time. It is not on the cron: run it by hand when the club season turns over or a
  roster is known to have changed.
- **What is kept.** Per team: league, age group, name, club and public page. Per player: name, position, the class
  year the page's data carries (the Roster dialog does not print it) and the roster's label ("First Team Player",
  "Club Player Pool"). Not kept: staff, jersey numbers, account ids, a player a team hides from its public roster,
  and a player too young to be in high school this season (1,155 left out on 2026-11-24). **The file is never
  rendered and nothing in the site imports it**: it names players who are on no tracked roster.
- **The league-roster rule** (`src/ingest/club-rosters/club-rosters.ts`, a narrower case of the clubs' linking rule). A roster
  row and a high school row are the same player when the folded names are equal; the roster's class year is the high
  school row's (below); no other tracked school has a row under the name, varsity or JV; every roster row that agrees
  is at one club; and the club has a record in `clubs.json` and is based in the Bay Area or on the Central Coast
  (`LOCAL_REGIONS`: San Francisco, the Peninsula, the South Bay, the East Bay, Marin and the Central Coast; until
  2026-11-27 the first three and the Central Coast only, widened on the owner's decision because club players travel:
  **the area is deliberately wide**, in soccer, basketball and volleyball alike). The row's class year is its grade's; **since 2026-11-25 (owner
  decision) a row with no grade is not left out**: it takes the class year its own linked recruiting pages state,
  and, if none states one, the roster's own, when every roster row of the name that gives a class year gives the same
  one and it is a class in high school this season (2027-2030 in 2026-27). A linked page's class year that disagrees,
  on any row, rules the match out. MaxPreps posts no grade for whole schools (Los Gatos' 18 varsity rows), and the
  rule had taken none of their players while it asked for one. **Since 2026-11-26** an ECNL roster row with no class
  year is compared on the birth years its team's name gives ("Bay Area Surf ECNL G2010/11" admits the classes of
  2028-2030, `birthYearsFromTeamName`), as a Girls Academy row is; and when the agreeing rows are at several clubs,
  the match is the one club a page other than a league roster already ties the row to, if exactly one is, with the
  other clubs' rows set aside and never linked (ECNL rows only: a GotSport roster is undated and keeps players a team
  once carried; `compare-club-rosters` prints what it set aside). A name alone still never links: a row whose name's
  roster rows give no class year (or two different ones), a roster row with no class year on a team whose name gives
  no birth years, and a class year that disagrees are reported and left alone; a Girls Academy row with no grade needs a linked page's class
  year, as the roster gives only birth years. A roster names no school, so a tie that rests on one alone is
  **medium** confidence; the club's location stands in for the hometown rule (b) asks for. `compare-club-rosters`
  says where a match's class year came from ("class year from the profile", "from the roster"). **Since 2026-12-03**
  a row that no roster row is named as, in a tier, is also compared with the roster rows named **another form of its
  name** (`isAnotherFormOf`: a nickname, a short form, a respelling, a middle name, or the same first name and a
  last name one letter apart; **since 2026-12-12** a trailing Jr., Sr., II, III or IV is no part of the last name,
  so "Rudy Lopez Jr." is another form of "Rudy Lopez", never of "Randy Lopez", and two generations, "Jr." and "Sr.",
  are two people), under the same rules, and listed apart ("other-form match") for a person to check: a
  nickname is weaker than a name. A row's own name always comes first; a roster row a tracked row is named as is
  never offered to another row at that school; a roster row two schools' rows could claim is `name-at-two-schools`
  (a row of the same last name comes before one whose last name is only close); and a row with no grade never takes
  its class year from a roster that does not name it. **Since 2026-12-06** a person can rule a roster row out for
  a player: an entry in `clubs.json`'s `notSame` (her `playerId` and `name`, the roster page's `url`, the
  `rosterName` it lists and a `basis`) keeps that row from being compared with her, under her own name or another
  form of it, and the report lists the entries at its end, marking one whose row the kept rosters no longer hold.
  The list is never rendered (it names a person on no tracked roster), `pnpm build-players` keeps its ids and
  names current as it does the memberships', and the file refuses an entry for a roster one of her ties cites.
  The same day a tie came to cite a roster when a source is the roster's page **or the player's own page beneath
  it**: a club directory (RUSH's) gives each player a page under its address that ends in her name as the directory
  lists it, and the ties cite those. Any page beneath a kept directory is the roster's word, not a second page's
  (rule 4), and a `notSame` entry is refused for a roster a tie cites that way.
- **Linking is by hand.** `pnpm compare-club-rosters` reads and reports only; each match it lists names the roster
  pages it rests on (two clubs' GA teams share a name, such as "GA 08/09"). A tie goes in `clubs.json`'s
  `memberships` under the player's registry id (`playerId`, from `data/soccer/player-index.json` or `data/players.json`;
  `name` her official name), with a `league-roster` source, then `pnpm build-players`; the loader serves it on her
  varsity row or, for a JV player, her JV row. *An ECNL match:* open the team page, press Roster, and cite the team page's URL, with the team's
  name and the player's row as the quote, the class year (`statedClassYear`), `sourceDate` the league season, status
  `current`. *A Girls Academy match* ("on birth years"): cite the team's GotSport Rankings roster
  (`rankings.gotsport.com/teams/<id>/roster`), which shows the rows with no button to press, with the page's team name
  and the player's row ("GA 08/09 | Costa | Alessia | No Position Listed") as the quote; `statedClassYear` and
  `sourceDate` null, since the page states neither a class year nor a date; confidence `medium` for a tie resting on
  that roster alone. **Status: a tie that a club roster read this season lists is `current` for 2026-27**, an ECNL
  or a GotSport roster (owner decision, 2026-11-25; until then a GotSport roster, which gives no date, left a tie
  `unknown`, and those ties moved that day). `clubSlugs` in the kept file maps a league club to its `clubs.json` record and is kept by hand; a club
  with no entry is compared but never linked. `tests/data/club-rosters-file.test.ts` fails if a `league-roster` source, varsity
  or JV, cites a team page the kept copy does not have, or one whose roster no longer lists the player with that class
  year (on a GA team, with a class year the team's birth years admit), so re-check those ties after a refetch.
- **Linked on 2026-11-22**, over the 32 varsity and the JV rosters posted that day: **ties cite a roster**, at
  22 schools. Most are new and rest on a roster alone; the others are ties other pages had already made, which gain the
  roster and now read current for 2026-27 (Sally Burns's to Mustang Soccer in the East Bay among them); and
  Delaney Kumer's (Carlmont) to Marin FC is new, resting on TopDrawerSoccer's UC Davis list with the roster. A
  second script opened every cited team page in Chromium, pressed Roster and found each row as displayed.
- **Linked on 2026-11-24**, over the Golden State conference's 57 teams: **more ties cite a roster**. Most
  are new and rest on a roster alone; the others are ties other pages had already made, which gain the roster and now read current for 2026-27. The
  same second script found every cited row on the 12 team pages' Roster dialogs. 3 JV rows pass the rule and are
  not listed, as before.
- **Not linked on 2026-11-22.** 30 varsity and 11 JV rows with no grade yet whose name is on a roster (they link
  when MaxPreps posts the grade, if it agrees); 11 varsity rows whose class year disagrees with every roster row of
  the name; 5 whose roster rows carry no class year; a Mitty player two clubs list at her class year; and three
  players at clubs outside the area with no other page (Marin FC, Pleasanton Rage, Mustang Soccer). No JV row passed
  the rule, and `clubs.json` listed no JV ties then (it does since 2026-11-25, below).
- **Girls Academy (league `ga`), read on 2026-11-25.** GA schedules on GotSport, not Athlete One (league event 56497,
  Aspire 56498), and GotSport's own event pages (`system.gotsport.com`) stop at a reCAPTCHA, which was not got
  round. Its public team rosters are on **GotSport Rankings** instead (`rankings.gotsport.com/teams/<id>/roster`, a
  script-drawn page). The NorCal clubs play in GA's Northwest conference: Almaden FC, Silicon Valley SA, 1974 Newark
  FC, San Francisco Glens, South Valley Surf, Lamorinda SC, Sacramento United and Clovis Crossfire (Aspire's NorCal
  division is U13-U15 only, and not kept). Each club's GA teams U14 through U19 were found with the Rankings site's own
  team search (Female, the age group, the club's name) and each roster read in a local Chromium as the page displays
  it: **38 teams, 440 rows**. The owner sent the Almaden, Silicon Valley SA and Newark U19 and U17 pages, and the U19
  rows the owner pasted are the rows read. Not found: a GA U19 team for South Valley Surf or Lamorinda. Left out:
  Silicon Valley SA's "2012G GA2" and South Valley Surf's "GU18/19", not named as GA league teams. Two pages list no
  player. This copy is kept by hand: `fetch-club-rosters` does not read it, and carries the league and its teams over
  when it rewrites the file. To refresh it, repeat the search and the reads, and rewrite the `ga` teams.
- **NorCal Premier (leagues `n1` and `norcal-fall`), read on 2026-11-25.** NorCal Premier's 2026-27 leagues are on
  GotSport, linked from norcalpremier.com: the NorCal N1 League (event 54043, which replaced NPL and State Premier)
  and the Fall League U8-U19 (54541). As for GA, the event pages stop at a reCAPTCHA but each event's club pages do
  not, and they give each club's GotSport id and its teams this season. Read for Almaden FC and the four clubs
  `clubs.json` had no kept roster for (Sunnyvale Alliance, FC Milpitas as "Milpitas YSL", Peninsula Youth Soccer,
  ALBION SC Silicon Valley's San Mateo club): 26 girls U14-U19 teams, each found on GotSport Rankings by its own team
  search and read in Chromium. 17 are kept (89 rows): 4 of Albion's have only differently named Rankings teams with no
  player listed, and 5 single-year U14 teams (born 2013, the class of 2031 or later) cannot hold a high school player.
  **These rosters are far from full**: most list 0 to 5 players, as Rankings shows only players linked to the team on
  GotSport (Almaden's N1 G2008/09 lists 37, Sunnyvale's U19G Red 18, Milpitas' Magic 8); GA's younger teams are thin
  for the same reason. Birth years come from the team name, else the event's age group, a single birth year in NorCal
  Premier (U16 is 2011), and the rows are compared in the birth-year tier. Linked: new ties (Almaden FC, one of
  them JV; Sunnyvale Alliance; FC Milpitas), medium with status unknown (current since the same day's owner decision, above), and ties other pages made gain the
  roster; with them, ECNL matches at the PCAL schools added the same day (Salinas and Palma, to Bay Area Surf). A
  separate run re-read every cited row. The larger clubs' teams were read next (below).
- **NorCal Premier, the larger clubs, read on 2026-11-25** the same way: MVLA (and MVLA San Jose, an alias in its
  record; MVLA East, an affiliated club in Turlock, is not mapped), De Anza Force ("Force" on GotSport: "De Anza
  Force" finds nothing on Rankings and "Force" alone fills the result cap with other clubs, so its teams were found by
  their own names), Los Gatos United, Burlingame, Palo Alto SC, Santa Cruz United, SF Elite and Stanford Strikers. 37
  event teams: 3 not kept (two already kept under GA and ECNL RL, one single-year U14), 6 not found on Rankings (Palo
  Alto SC 2, Los Gatos United 1, Burlingame 1, Santa Cruz United 2); Santa Clara Sporting has no girls U14-U19 team in
  either event. **28 teams, 95 rows**, again mostly 0 to 5 per team (MVLA's N1 G2008/09 20, Los Gatos United's
  U17/U18G Comp I 18, Palo Alto SC's 08/09G Blue 16, Force's G2009/10 Elite 11). Linked: new ties (MVLA, De Anza
  Force, Los Gatos United, and Palo Alto SC for a JV player), medium with status unknown, and ties other pages made gain the
  roster; every cited row re-read. Not linked: 3 players a GA or NorCal roster alone had tied are now on a second
  club's roster too (Zoe Nesvacil, Kenna Smead, Raye Yokota: `several-clubs`). Rankings rosters are undated, so a
  player who changed clubs shows on both; their existing ties are kept as written, for a person to re-check.
- **Alum Rock FC, read on 2026-11-25.** Violeta Murillo's NCSA page (Overfelt) names Alum Rock Futbol Club, which had
  no record; it now has one (`alum-rock-fc`, San Jose: the Alum Rock Youth Soccer League's competitive program, from
  alumrockfc.org and its GotSport club pages; GotSport club 18476 in `clubSlugs`). Its only girls U14-U19 team in
  either NorCal Premier event is the N1 League's G2008/09 Stingrays, as on the club's own girls team list; its
  Rankings roster has **14 rows** (no Alum Rock girls team turned up on Rankings at U14 to U17). Linked: the Overfelt
  players Violeta Murillo (high, current: her NCSA page's 2026 lines and the roster, both read twice) and Nevaeh
  Corona (the roster alone: medium, status unknown).
- **What a GA roster gives, and the birth-year tier.** A name and a position ("No Position Listed" throughout); no
  class year, jersey or date. So a GA roster is not known to be one season's: it reads like everyone the team has
  carried (Silicon Valley SA's GA 08/09 has 64 rows; Almaden's names a tracked class-of-2029 player). Each team keeps
  its birth years instead (`birthYears`, from its name: "GA 08/09" is 2008/09), and its rows are compared in a tier of
  their own: rule 2 reads "the row's class year is one the team's birth years admit" (California's September 1 cutoff:
  08/09 admits the classes of 2026-2028, each listed year on its own, `birthYearsAdmit`), and rules 3-5 hold within
  the tier, so an ECNL row at another club neither blocks a GA match nor is blocked by one. A GA tie resting on a
  roster alone is medium confidence; its status was unknown (the page dates nothing) until the owner decided on
  2026-11-25 that a club roster read this season makes a tie current. GotSport's club ids are keyed
  `gotsport-<id>` in `clubSlugs`, apart from Athlete One's: Almaden FC, Silicon Valley SA and San Francisco Glens are
  mapped. South Valley Surf has no record and is not local: it is Bakersfield's club (Surf Nation's announcement of
  April 3, 2026 names "South Valley (Bakersfield, CA)"; this line said Morgan Hill until 2026-11-26, wrongly); Newark,
  Lamorinda, Sacramento United and Clovis Crossfire are
  based away from the schools. Their rows are compared but never linked.
- **Linked on 2026-11-25.** *Girls Academy:* **ties cite a GA roster** (8 team pages, 14 schools):
  most new, resting on a roster alone (Almaden FC and Silicon Valley SA), the rest ties other pages had
  already made (Rylan Hickey's and Madison McDougall's to Almaden FC, Gianna Armanini's to Silicon Valley SA among
  them), which gain the roster and keep their status. San Francisco Glens' rows matched no tracked player. A separate
  run opened the 8 cited pages in Chromium and found every cited row as displayed. Not linked: Tatum Hadfield (Valley
  Christian), on Newark's GA 10/11 only; 2 JV rows with no grade on Almaden's GA 09/10. *ECNL:* the MaxPreps refresh
  of 2026-11-24/25 brought more varsity rows the kept ECNL rosters match, at Pioneer and Notre Dame San Jose: new
  ties and ties that gain the roster and now read current for 2026-27 (13 team pages; a separate run
  pressed Roster on the 13 pages and found every cited row).
- **Girls Academy on Hudl, 2026-11-26.** Rebecca Guting (Los Altos) is on Almaden FC's U17 GA (09/10) team, which
  her Hudl profile shows and no kept roster did: GotSport Rankings' GA 09/10 page lists everyone the team has carried and
  not her. A club that keeps its teams on Hudl has a roster there for the season ("2026-2027"), most rows with a class
  year. Each GA Northwest club was looked up through Hudl's public GraphQL endpoint (DATA-SOURCES §1.15, "Hudl club team rosters"): only Almaden
  FC has GA teams with a 2026-27 season there (U13 through U18; Silicon Valley SA and SF Glens have none, 1974 Newark's
  last season is 2024, Sacramento United's 2022, Clovis Crossfire's 2021, and Lamorinda's, but for a U14, 2024 or 2025).
  Almaden's U14 through U18 teams are kept, under league `ga` with the club key `hudl-97189`, as Hudl's "AFC U18 GA"
  (the GA U19 team, 08/09), "AFC U17 GA" (09/10), "AFC U16 GA" (10/11), "AFC U15 GA" (11/12) and "AFC U14 GA"
  (12/13): **87 rows** (2 of the class of 2031 left out), each read from the API and again on the team's roster page
  as displayed in Chromium, all 87 alike. The pairing with the GotSport teams is by the rows they share (U18 shares 12
  with GA 08/09 and 0 with 09/10; U17 10 with 09/10). A Hudl team keeps the GA age group's birth years and is compared
  in the class-year tier, as an ECNL team is: a row's class year when it has one, else the team's birth years. The
  GotSport roster of the same team stays in the file with `supersededBy` and is no longer compared; a tie still
  citing it may not be current (`tests/data/club-rosters-file.test.ts`). The tie's `clubTeam` keeps the GotSport page's name of
  the same team ("GA 09/10"), which gives its birth years, as Hudl's age group does not (a club page prints "GA
  G2009/10"). **Linked:** Almaden ties gain the Hudl roster and read current for 2026-27 (those citing a GotSport GA
  roster now cite Hudl's instead; Rebecca Guting, Kristen Honer, the Benak sisters, Hayden Casey, Aashi Ahuja and
  Lilly Jones gain a roster for the first time), some of them also cite the club's N1 G2008/09, G2011/12 or G2012/13
  roster, re-read in Chromium; new ties, medium (Caliana Nelson, Los Gatos; Daniela Jimenez, Santa Clara;
  Maya Barajas, Silver Creek; Grace Wagner, Menlo-Atherton; Ella Uribe, Salinas; and Alys Myers, Leland JV). Jasmine
  Vemuri (Notre Dame San Jose, class of 2027) is on U17 as the class of 2028: tied as before, the source marked
  `classYearDiffers`. Joslyn Barajas (Silver Creek), on GotSport's GA 08/09 but on none of the club's Hudl rosters and
  on Los Gatos United's 2026-27 ECNL RL roster, now reads **past** at Almaden FC. `compare-club-rosters` lists no match
  `clubs.json` does not cite.
- **The other clubs on Hudl, and OV Toros FC, 2026-11-26.** Every club with a record in `clubs.json` was looked up on
  Hudl the same way (its organization, then its girls soccer teams with a 2026-27 season). Ten have one: MVLA, De Anza
  Force, Santa Clara Sporting, Los Gatos United, Stanford Strikers, Burlingame, SF Elite, SF United, Marin FC and Mustang,
  each an ECNL or ECNL RL team (most the G2011/12), kept already from the league's own page; all but De Anza Force's
  ECNL G2011/12 list no player on Hudl, and its 17 rows add no tracked player the ECNL copy lacks. Bay Area Surf, Palo
  Alto SC and Santa Cruz United have only past seasons there; the others are not on Hudl. The one club Hudl adds is
  **OV Toros FC** (Morgan Hill; a record with no tie and no kept roster until now): its Hudl teams run U8 through U15,
  and its U15G Black lists 5 Sobrato JV players. Its older teams are on GotSport: the N1 League's club page for it
  (event 54043, club 13069) lists four girls teams, N1 G2008/09, G2010/11, G2011/12 and G2012/13 Academy, and the
  Fall League's (54541) a U14G and a U15G Black; their Rankings rosters were found with the Rankings site's own API
  (`system.gotsport.com/api/v1/team_ranking_data`, `search[team_or_club_name]`). **Kept:** the four N1 rosters (25
  rows) and Hudl's U15G Black (15 rows, read from the API and again as displayed), which supersedes the Fall League's
  GotSport roster of the team (3 rows); the U14 teams are left out (a single-year U14 is born 2013, the class of 2031
  or later), as are 2010G Red, 2012G White and U19G Academy OLD, in neither event this season, each listing no player.
  `clubSlugs` maps `gotsport-13069` and `hudl-180759` to `ov-toros-fc`. **Linked:** new ties, medium, current for
  2026-27: Samantha Childers and Marea Hayes (Sobrato) and Kayden and Addison Paradiso (Valley Christian) on the N1
  rosters, and Xienna De La Torre, Alleah Guy, Yifan He and Olivia Webber (Sobrato JV) on U15G Black. Not linked:
  Brianna Paredes (Sobrato JV, grade 10), whom Hudl lists as the class of 2030, one year off with a common name.
- **JV ties, from 2026-11-25.** A JV player's ties (`clubs.json` memberships since 2026-11-26, served as `jvAffiliations`) join the school's MaxPreps
  JV roster (`data/soccer/jv-rosters.json`): every soccer JV player is on that list rather than on a JV row of the
  varsity roster, so the loader now joins a JV tie to a JV-list row whose player is not on the varsity roster
  (`withJvListRows` in `src/store/clubs/clubs.ts`). `compare-club-rosters` reads a JV row's ties from there. **JV ties
  cite a roster**: Samantha Erickson and Taylor Laughter (Branham) and Isabel Ramirez-Ortega (Pioneer) to De Anza
  Force, Lelie Vatton Raclot (Willow Glen) to Bay Area Surf, medium, current for 2026-27 (3 team pages,
  each found again on its Roster dialog). JV ties are shown in every sport since 2026-11-25: a club line on the team
  page's JV roster (found by name, as the JV profiles are), the club page's player list and counts ("JV" leads the
  row's facts; the pages then say they name players from the "varsity rosters and JV lists"), and /recruiting. Of the
  JV rows, only the tied players' pages were searched (below); the JV rows with no grade whose name is on a roster
  linked on 2026-11-25 under the loosened rule (below).
- **Profiles of the tied players, 2026-11-25.** The players with a club tie and no linked recruiting page (varsity
  and JV; most resting on a league roster alone) were looked for again with §1.15's methods. SportsRecruits:
  323 addresses (the bare slug, hyphen and multi-word variants, suffixes 2 on), 36 live soccer pages read through the
  page's own JSON call; one passes, Sonia Garcia's (Notre Dame San Jose, class of 2028), read three more times and
  linked, and it lists De Anza Force, so her roster-only tie to the club is now high confidence. The rest state
  another class year, no school and no hometown, or another sport (10 addresses redirect to the lacrosse and other
  sport subdomains). Hudl: 19 of the 20 schools found (Notre Dame San Jose is not on Hudl), their girls soccer rosters
  of 2022 on read; 4 of the players are on them (Lexie Scundi, Claire Higgins, Ella Badawi, Madilyn Murdock), all with
  private profiles, so none is linked. Not reached: NCSA (Cloudflare answers 403 to an automated read from this
  environment) and MaxPreps career pages (MaxPreps answers 403 here; the claimed flag was not read).
- **Rows with no grade, and the JV players' Hudl club entries, 2026-11-25.** Noa Goldberg (Mountain View JV) was not
  tied to De Anza Force although her Hudl profile lists the club's "Force (CA) ECNL G2011/12" team, with its game
  recaps of October 2026: JV players' Hudl profiles (`jv-profiles.json`) had never been read for club entries, and
  the league rosters list her with no class year. All 187 soccer Hudl profiles linked in the overlay and the JV file
  were read again for club entries: every club entry on a varsity player's profile is tied already; JV players'
  are new, Noa Goldberg's and Mari Madalen Jan's (Mountain View, both on that De Anza Force team), now **high**
  confidence ties citing the Hudl entry and the ECNL rosters. The league-roster rule was then loosened (above) for
  rows with no grade, and every match it now makes is cited: **ties change**: new ones (by the rule, medium,
  current for 2026-27 on an ECNL roster; Charlotte Markovic's to Almaden FC on its GA 09/10 and N1 G2008/09 GotSport
  rosters, both re-read in Chromium) and ones that gain a roster and read current (Kinsley Ozawa, Los Gatos, to MVLA;
  Emily Sugimura, Cupertino, to Los Gatos United, on two of its NorCal Premier Fall League rosters, re-read in
  Chromium, her own NCSA page giving the class year; Claire Chen, Saratoga, to Bay Area Surf; Ava
  Porter, Saratoga, to De Anza Force; Harper Satterlee, Half Moon Bay, to Los Gatos United; Mari Madalen Jan, above).
  Each new tie's class year came from the roster's own or the player's linked page. Most are at **Los Gatos** (varsity
  and JV), the rest at Cupertino, Saratoga, Gunn, Leland, Pacific Collegiate (JV), Mountain View (JV),
  Milpitas (JV), Independence and KIPP San Jose. Second reader: `fetch-club-rosters` read all 256 ECNL teams
  afresh the same day (identical to the kept copy's rows), and every cited ECNL row was found in it with the class
  year, position and label quoted. Rows with no grade whose ECNL rows give no class year are linked outside the
  rule, on the owner's decision (the name, the one club and its location; medium, current): Riva Malhotra (Gunn),
  Elizabeth Leitch and Rylann Duebelbeis (Los Gatos) to Bay Area Surf, and Shea Murphy (Leland JV) to De Anza Force
  (her name is also on Almaden FC's GA 09/10, which is not linked). Still not linked: 7 with no grade and no
  linked page's class year on a GotSport roster (which gives birth years only), 20 whose class year disagrees with
  the roster's, and 13 graded rows whose ECNL rows give no class year.
- **Class years one off, 2026-11-25 (owner decision).** Of the 20 graded rows whose class year disagrees with every
  ECNL row of the name, some are tied anyway: each league-roster source is marked `classYearDiffers`
  (`src/domain/clubs/clubs-schema.ts`), which `src/store/players/roster-join.ts` accepts for that source only and only one year
  off the grade's class year (a club's class year is often entered by the family, or the player plays up or down).
  Ties other pages already made gain the roster and read current (Maya Coriell to De Anza Force, Valyn Rubina to
  MVLA, Taylor Skovmand to Los Gatos United); the others are new, medium: some whose own linked NCSA or Hudl page confirms the
  grade's class year (Elise Shafie and Ciara Riciputi to MVLA, Isabella Huston to Los Gatos United, Roya Jamasbi to
  Burlingame, Eliza Dennebaum to Stanford Strikers), some with no other page and an uncommon name (Ariella Edens to
  Santa Clara Sporting, Maya Onalfo to De Anza Force, Milla Chow to MVLA). Another, on the owner's asking for a
  judgment: Grace Badawi (Menlo-Atherton) to Stanford Strikers, whose G2009/10 team also lists an Ella Badawi:
  Menlo-Atherton's senior has that name and is tied to the club already (no page says the two are related); the
  club is beside the school, and her grade's class of 2029 fits a 2009/10 birth-year team where the roster's 2030
  does not. Left: Jocelyn Rocha (Overfelt) and Sofia Nguyen
  (Menlo-Atherton), common names one year off with nothing else behind them (a SportsRecruits probe found only
  another Sofia Nguyen, in Fountain Valley), Jiselle Perez and Marissa Garcia (two years
  off; Garcia's own page ties her to Santa Cruz United), Sophia Hernandez and Emily Garcia (clubs with no record),
  Sofia Gonzalez (common name; her Hudl page disagrees too) and Summit Shasta's Scarlett Martinez (the rows are
  Mitty's player of that name). `compare-club-rosters` still lists those tied as `class-year-differs`.
- **A nickname on the school roster, 2026-11-28 (owner's word).** Palma's Gigi Richert is the Giuliana Richert of
  Santa Cruz United FC's ECNL RL G2010/11 roster (class year 2029, which agrees with her grade); rule 1 asks for the
  same name, so the rule never matched her. The tie (current, medium) cites the roster with `rosterName` on the
  source (`src/domain/clubs/clubs-schema.ts`): a league-roster source only, and the tests of the cited rosters accept it
  only when `isAnotherFormOf` (`src/ingest/club-rosters/club-rosters.ts`) does (below).
  The owner says she played for Monterey Surf in 2025-26: Palma girls soccer's YouTube highlight video of her names
  "Monterey Surf 2010 NPL", her class and the school, so she is tied there too (past, 2025-26, high), citing the
  video under the exception the owner made that day (a club tie may cite a YouTube video; "No social media", above).
- **Other forms of a name, every sport, 2026-11-28 (owner decision).** A club roster that lists a player under
  another form of the row's name ties the player when everything else the rule asks agrees, and a class year one off
  is accepted when the player is very likely the same. Another form (`isAnotherFormOf`): the same last name, and first
  names that are a nickname pair (`src/domain/names/nicknames.ts`), one the start of the other (three letters at least:
  Ben, Benjamin), or one spelling of the other (a letter doubled or dropped, or a vowel swapped, in names of five
  letters or more: Viviana, Vivianna; Garren, Gerren; never two names a consonant apart, Rylan and Dylan). The rule
  was run with each row's first name in those forms; every match was checked (the registry's names for the person,
  a basketball player's own Passport record, a second page where one was found) and every cited row re-read live.
  Tied: soccer, new ties and a roster added (Kat Smith, Bella Hernandez, Viviana Pena, Citlaly Gerardo Hernandez, Juliana
  De Leon, Stella Kougiouris and Garren Hardy, the last two one class year off; Frankie Shannon's Burlingame SC tie);
  basketball (Ani Menon, Ben Camhi, Ranvi Sinha, Tim Ofa, Nick Gklaros-Stavropoulos, Grant Coblin, Ben Wu, and Max
  Grudin to Lakeshow and DM's Mavericks); volleyball, new ties and rosters added to ties other pages had made; field
  hockey, a roster added (Beatrix Hom). Left out: Eli Hernandez (Live Oak JV basketball; his Passport record names
  Ann Sobrato), Mia Wang and Izabella Martinez (volleyball; common names with nothing else behind them), and pairs that
  are two names (Emily and Emma Garcia, Olivia and Alicia Chen). Each sport's `clubs.json` notes list them.
- **Other forms of a name, in the script, 2026-12-03 (the owner's question and request).** Menlo's Addi Bruni was not
  tied to Bay Area Surf, whose two ECNL rosters list Addison Bruni: rule 1 asked for the same name, so
  `compare-club-rosters` never showed her, and the 2026-11-28 pass over other forms was run by hand, before MaxPreps
  had posted Menlo's roster (2026-12-02). The comparison now makes that pass itself (the rule, above). It listed 18
  soccer rows; each was checked and every cited roster read again live that day (AthleteOne's team data, Hudl and
  GotSport Rankings as displayed in Chromium). **Tied**, each `league-roster` source naming the roster's spelling
  as `rosterName`, medium and current unless said: Addi Bruni (Addison; **high**, her PrepSoccer page names Menlo
  School and the club), Bella Porten (Isabella; Stanford Strikers) and Camilia Rivas (Camelia; Bay Area Surf) at
  Menlo; Kalliana Flora (Santa Clara; Pleasanton RAGE's "Kalliana “Kalli” Flora"); Ellie Torres-Guiang (Lynbrook;
  "Ellie Luz"), Ashley Haejin Cho (Milpitas; "Ashley Cho") and Ishanvi Shande (Silver Creek; "Shinde") on Almaden
  FC's Hudl rosters; Anika Mann (Piedmont Hills; Alum Rock FC's "Anaika"); Kaylee Benson (Sobrato; De Anza Force's
  "Bensan", on the roster that lists her teammate Lea Bensan); Jessica Lashgari (Valley Christian; Bay Area Surf's
  "Jessica Ariana Lashgari", the name her own claimed PrepSoccer page gives with the school) and Giuliana (GiGi)
  Borello (Valley Christian; De Anza Force); Lara Rezende (El Camino; Burlingame SC's "Lara Dezotti Rezende"); Sam
  Alvarado-Castillo (Hollister; Pajaro Valley's "Samantha"); and, on JV, Madaline Guevara (Santa Teresa; Bay Area
  Surf's "Madeline"). **Left out, 4**: Ellie Kim (Nueva; Burlingame SC's Eleanor Kim, a common name with nothing
  else behind it), Emily Bartolo Santos (Half Moon Bay JV; Bay Area Surf's Emmily Santos is another player, whose
  claimed PrepSoccer page names El Cerrito and the class of 2029), and two pairs that are two names (Grace Wagner
  and Grace Walker, Emily Cheng and Emily Zheng); `compare-club-rosters` still lists the four. The other sports'
  lists (basketball 14, volleyball 9, field hockey 2 on 2026-12-03, some of them ties another page made that would
  gain the roster) were not gone through in this round. `clubs.json`'s notes have each.
- **Other forms of a name, the other sports, 2026-12-06 (the owner asked, after volleyball's).** Each sport's list
  of rows matched only under another form of the name was gone through, every roster read again live.
  **Basketball: tied**, each player's own Passport record read (a middle name or initial the whole
  difference for Josh Williams, Ian Lee, Jayden Berania, Elijah Lim, Noah Harris, Andrew Su and Julian Martinez;
  MaxPreps' middle initial for Dominic P. Pedrano and Daniel S. Saldana, high, their records naming Rancho San
  Juan; Eli Ali as Elijah; Darius Festejo Rivera as Darius Rivera), several of them on a team other players of the
  school are tied to; **2 ruled out** in `notSame` (Live Oak's JV Eli Hernandez, whose namesake's record names Ann
  Sobrato; Nueva's JV Ian Hong and an Ian Wong, two surnames). **Field hockey: tied** (St. Ignatius' JV
  Josephine Connolly, SF Hawks' "Josie"); the other two (Samantha Ippolito, Abigail Karlander) were ties that cite
  the player's own page in RUSH's directory, which the comparison now counts as citing the roster (a page beneath
  the roster's page; more RUSH ties under the players' own names went from `tie-without-roster` to linked with
  them). **Soccer: tied** (Scotts Valley's Jessi Dunn, the Jessica Dunn of Valley United's N1 G2008 White,
  the name MaxPreps gives her too); **2 ruled out** in `notSame` (Half Moon Bay's JV Emily Bartolo Santos and Bay
  Area Surf's Emmily Santos, an El Cerrito player; San Mateo's Emily Cheng and MVLA's Emily Zheng, two surnames
  and two class years); Nueva's Ellie Kim (Burlingame SC's Eleanor Kim) stays left out, a common name with
  nothing found behind it. What the comparison lists under a player's own name (soccer 69, basketball 34, field
  hockey 10 that day, most of them rosters posted since the last pass) is not part of this round.
- **Matches under the players' own names, 2026-12-06 (the owner asked for them the same day).** Each sport's list
  of uncited matches was gone through under the rules above, every cited roster read again live.
  **Soccer: tied** on ECNL and ECNL RL rosters, GotSport Rankings rosters on birth years, and Hudl, current for
  2026-27, at Hillsdale, Woodside, Sacred Heart Cathedral, Presentation, Terra Nova, Scotts Valley and five more
  schools. All medium but Sacred Heart
  Cathedral's Francesca Johnson (Bay Area Surf), a common name at a club far from the school, who is high on the
  school's own article naming her, her class and the club (it reports her commitment to Duke, added to
  `data/commitments.json` the same day at the owner's request: high, `asOf` 2025-08-30 from her claimed PrepSoccer
  page, SoccerWire's page agreeing; Duke's record is new, Division I and ACC from NCAA.com's school page and the
  ACC's standings, goduke.com answering HTTP 403). Hillsdale's Areya-Sol Garcia is tied to MVLA (current: the ECNL's
  2026-27 rosters) and to San Mateo County FC (past: its undated GotSport rosters). Left out as before: Taylor
  Williams, Alexia Ramirez and Johanna Hernandez. **Basketball: tied**, each player's own Passport record
  and team history read: high where the record names the school (rule (a)), medium on a hometown (rule (b)), and
  medium under rule (c) (Priory's Jack Lynch, Will Cook and Nathan Hoch at DM's Mavericks, records with no
  school and no hometown). **Left: Salinas' JV Brandon Medrano.** The roster's player is Soledad's (tied
  2026-11-27), whose row has since left Soledad's roster while a Brandon Medrano of the same class is on Salinas'
  JV: one player who changed schools, or two, and no page read says which. A further search the same day (the
  owner asked) leaves it open: no Soledad team lists him in 2026-27 on MaxPreps or Hudl (MaxPreps' roster, carried
  over from last season, still did on 2026-11-25 and no longer did on 2026-11-28), the Salinas JV row was made on
  MaxPreps on 2026-11-28 and is not on Salinas' 2025-26 JV roster, and both are the class of 2029, which reads as a
  transfer; but the two MaxPreps careers are separate, Hudl's Salinas JV roster has no such player, his
  Hudl page and Passport record still end at Soledad, and no page names both schools or gives the Salinas row a
  height or position to compare. **The owner then decided it: a transfer.** The two registry records are joined in
  `data/player-identity.json` (`sameAs`), so his Salinas Valley Kings tie and Hudl page are on Salinas' JV row.
  **Field hockey: tied** (St.
  Ignatius' JV Cora Gallagher, Lauren Chow, Anna Shapiro and Zoe Shetti, SF Hawks' current-players page); ties
  another page had made gain the kept page (Bridget Schilb and Amelia Zedonis, NorCal Impact's directory;
  Jessica Long, SF Hawks' page); Natalie Jones, Julia Stone and Gabriella Jones stay left out, as on 2026-11-27.
- **PrepSoccer pages, 2026-12-03.** The same day an address probe of `prepsoccer.com/player/<first-last>[-N]/` for
  every varsity and JV row (2,250 rows; 2,352 addresses with the registry's other names, one request at a time; 141
  live) found 39 row-page pairs, for 36 players, whose school link leads to the row's own school in its own city;
  all were read a second time, with no difference. The 33 pages that say the player has claimed them are linked as
  profiles ("Girls soccer and boys basketball: recruiting", above). Club ties: Kaya Schaefer (Leigh) to Los Gatos
  United (high; listed, the page last modified in May 2025, her Almaden FC tie current on its roster), and ties
  made from a league roster alone gain the page, which names the school, and are now **high**: Ava Perez (Leigh),
  Ella Vuong (Burlingame), Everleigh Porter (Menlo), Fiona Alston (Crystal Springs), Jasmine Vemuri (Notre Dame San
  Jose), Joscelyn Santa Cruz (Independence), Megan Tran (Piedmont Hills) and, on JV, Lelie Vatton Raclot (Willow
  Glen). Not used: a page whose school link leads to a namesake (Valley Christian in Cerritos, Mountain View in El
  Monte, Los Altos in Hacienda Heights, Piedmont for Piedmont Hills) or to another school than the row's, and the 68
  pages read that name no school.
- **Volleyball: distinctive names one class year off, 2026-11-28 (owner decision).** Of the 35 rows
  `compare-club-rosters:volleyball` left only for a class year one off, the owner asked for the distinctive names. 18
  were looked at; with the class year moved by one each passes the rest of the rule, every one a player a year younger
  than her team's age group (playing up). Tied: new (Kathryn Gee, Tayla Yip, Anna Scaria, Yulissa Ting, Lily
  Jensen-Pelletier, Saanvi Bharadwaj, Madyson Huynh; on JV Veida Huang, Janielle Fan and Annabelle Burk), and ties
  other pages had made gain the roster (Jessica Jacobson, Rucha Patil, Chayse Courtney, Kepafingo and Delfina
  Haungatau-Rios, Elle Chang, Amani Lee-Seyon). Left out: common names (Corrine Li, Natalie Baker, Yuna Kim and the
  like) and clubs with no record. `compare-club-rosters` still lists them as `class-year-differs`.
- **Volleyball: a 2025-26 league roster makes a tie current, 2026-11-28 (owner decision, after review).** The ties
  that cite a 2026 Power League roster (the 2025-26 club season) but read unknown or past from their other pages were
  set by that roster: they now read current for 2025-26, showing the roster's team, or past for 2025-26
  where a 2026-27 tie at another club is current (Brooklyn Gipson's and Abby Cardenas' Vision ties). Same review:
  `isAnotherFormOf` compares a surname whole, so two hyphenated surnames sharing a last part never match, and a
  middle name is the one difference allowed.
- **MaxPreps a year behind, or ahead, 2026-11-28 (owner's request).** Where a club roster's class is one year off
  the row's grade, the tie's basis now says which side looks wrong. Most are the club's difference: an independent
  page agrees with MaxPreps' grade, or the registry's 2025-26 row shows MaxPreps moving the player up a grade.
  Where neither exists and the club's class is a year earlier, MaxPreps may still show last season's grade: soccer's
  Ariella Edens, Milla Chow and Garren Hardy (JV), and volleyball's Anna Scaria, Madyson Huynh, Veida Huang, Janielle
  Fan and Annabelle Burk (the last three JV). None gets a `rosterBehind` marker, which still needs a page naming the
  school with the earlier class. Max Grudin (Priory basketball) already carried one, so his Lakeshow and DM's
  Mavericks ties need no `classYearDiffers`. The other way, Brianna Paredes (Sobrato JV) is tied to OV Toros FC's
  U15G Black (class of 2030, a born-2012 team): MaxPreps' grade 10 for her looks a year ahead, since the team's four
  other Sobrato JV players are all grade 9.
- **Club records for clubs without one, 2026-11-28 (owner's request, where it makes sense).** Every club a
  `compare-club-rosters` match is at but which had no record was looked at, and a record was written only where a
  tie would follow. Basketball, 7 records: Evolve Performance (Oakland), Flight Academy Basketball (Daly City), SDS
  Unlimited (Fremont), Ronin (San Jose), F.O.A (Salinas) and East Bay Athletics (Oakland), from their Passport program
  records (no site of their own found; owner decision 2026-11-27), and Top Flight Elite Basketball (Campbell) from
  its own site. Each player's own Passport record was read first: Hagios Jerome (Bellarmine) and Kabir Bhatia
  (Harker) are tied high, their records naming the school, the others medium on a hometown. No record: Team Just Respect
  (its one match, Cupertino's Michael Wong, is a Dougherty Valley player), King Academy (a school), 209 BALLERZ and
  Sacramento Fury (away from the schools), the six note 7 lists; in volleyball, UVAC, White Stone, SBND Elite, Lakas,
  Bay Area Eagles and Apex (no site of their own found, again on 2026-11-28 for the first two; all six have a record
  since 2026-12-06, "The Power League's other local clubs" above); in soccer, 1974 Newark
  FC (Newark, East Bay: no site of its own found), South Valley Chivas (Porterville) and Reno APEX (Nevada).
- **Cleo Tsung (Aragon), 2026-12-06 (the owner's pointer).** MaxPreps lists her as "Chleo Tsung", so the
  2026-12-03 address probe tried only `chleo-tsung` (no page). Her claimed PrepSoccer page, `cleo-tsung`, links
  Aragon's San Mateo team page and gives the class of 2030 (her grade 9) and the club MVLA. The owner confirmed Cleo
  is right: `NAME_SPELLINGS` respells the row, the page is linked as her profile, and she is tied to MVLA (high,
  current: a claimed profile created July 2026). MVLA's ECNL RL G2011/12 roster lists a "Yuchen Tsung", class of
  2030, probably her legal name in the owner's view; it is not cited, since Yuchen is not a form of Cleo
  (`isAnotherFormOf`), and the tie names no club team.
- **Players the rule had missed, 2026-11-26.** Vivian Baker (Mitty) is on Bay Area Surf's ECNL G2009/10 roster, the
  club her PrepSoccer, TopDrawerSoccer and SoccerWire pages name, but she was not linked: MVLA's ECNL G2009/10 (First
  Team Player) and G2008/09 (Club Player Pool) list her too, under the same Athlete One account (the user id in the
  page data is the same on all three rows), and rule 4 left every name two clubs list at its class year. Rule 4 now
  takes the one club another page ties the row to (above): her Bay Area Surf tie cites the roster, reads current for
  2026-27 and names the team; MVLA is not linked. Every row left out was then gone over again, and the 13 rows whose
  ECNL rows give no class year were the other gap: compared on their teams' birth years (above), most match, each at
  one club, all new (every row they rest on re-read from the live team pages the same day, none with a class
  year yet) but Noa Goldberg's, tied already.
  **New ties**, medium, current for 2026-27, resting on the roster alone: Bay Area Surf (Donya Majid-Olsen and
  Aelyn Patague, Milpitas; Jalisse Padilla, Wilcox; Clara Cohen, Willow Glen; Madison Tran, Evergreen Valley; Emily
  Sanchez, Notre Dame San Jose; Kate Santos, Palma), Palo Alto SC (Elena Chai, Mountain View; Naomi Grant,
  Menlo-Atherton), Santa Cruz United (Lani Gilbert, Soquel) and De Anza Force, JV (Reagan Connors, Willow Glen).
  Noa Goldberg's and Marissa Garcia's ties, made outside the rule, now pass it (Garcia's MVLA row says class of 2029;
  her Santa Cruz United row, with none, is on a 2008/09 team). Symphony Ceballos (Terra Nova JV, class
  of 2030) is on two Burlingame teams born 2008/09 and 2009/10, which do not admit her class, and is not linked.
  **Still not linked**, as before: Zoe Nesvacil, Kenna Smead and Raye Yokota (GotSport rosters at two clubs, for a
  person to re-check); El Camino FC Salinas' rows, which had no record (linked the same day, below); the other clubs
  with no record (Pleasanton Rage, Reno APEX, 1974 Newark FC, South Valley Chivas) or based away from the schools (Marin FC, Mustang Soccer); the
  class years that disagree; the rows with no grade on a GotSport roster; and Kaylee Hernandez, a name at two schools.
- **El Camino FC Salinas, 2026-11-26.** The ECNL Regional League's NorCal conference has two El Camino FC Salinas
  teams (Athlete One club 4063, G2009/10 and G2012/13), and its G2009/10 roster matched five varsity rows at a club
  with no record. It now has one (`el-camino-fc-salinas`, Salinas, Central Coast: El Camino Futbol Club, founded in
  2017, over 30 boys and girls teams U7-U18 in the ECNL, NorCal NPL and NorCal Premier leagues), written from the
  club's own site (ecfcsalinas.com, the owner's pointer), the first club record in Monterey County (the county was
  not swept for clubs, so /clubs still claims only San Francisco, the Peninsula and the South Bay), and club 4063 is
  in `clubSlugs`. **New ties**, medium, current for 2026-27, each row re-read from the team page's own data: Lucia
  Mariscal (Salinas), Izabella Mandujano (Gonzales), Myah De Leon (Soledad), Kathryn Dill (Palma) and Annalyse
  Bottazzo (Notre Dame San Jose). Not tied: Emily Garcia (Rancho San Juan; the roster's class year is one off and the
  name is common) and Kaylee Hernandez (a name at two schools). El Camino's two ECNL RL teams are its only teams in the
  three ECNL leagues, and both were re-read in full from the league's page data the same day (5 and 26 high-school-age
  players, exactly as kept). Lauren Crowell (Sobrato), whose MaxPreps career page lists "U16 El Camino FC", is on
  neither nor on any kept roster, so she is tied as **earlier** (medium; U16 is her 2024-25 age group), on the
  owner's reading of the page: MaxPreps refuses automated reads from this environment.
- **Monterey Surf, 2026-11-26.** Monterey Surf Soccer Club (montereysurf.com; Monterey) had no record and no kept
  roster of high school age: an oversight the owner pointed out. Its own site's Coaches page lists the girls teams as
  U13 and U14 ECNL RL, U16 Academy I and U16, U17 and U19 N1, so its older girls play in NorCal Premier's N1 League
  this season, not in the Regional League (its Hudl organization, 190053, still lists 2025 ECNL RL teams G07/08 to
  G11 and a 2026 G2011/12, every roster empty). The three ECNL events were read again through their own pages for a
  Monterey Surf team under any name: one, the Regional League's G2012/13 (Athlete One club 4178), 18 players of the
  classes of 2031-2033, all too young, as kept. The N1 League's club page for it (event 54043, GotSport club 13007)
  lists four girls teams, N1 G2013/14 (U13, too young), G2010/11, G2009/10 and G2008/09; the Fall League's (54541)
  one of high school age, U16G Academy I, which has no Rankings team under the club's name and is not kept. **Kept:**
  the three N1 rosters from GotSport Rankings (found with `team_ranking_data`; each read from the data the roster
  page loads and again as displayed in Chromium): G2008/09 25 rows, G2009/10 9 and G2010/11 4, 38 in all (three
  players are on all three, one on two). The record (`monterey-surf-soccer-club`, Central Coast) is written from the
  club's own site, the second club record in Monterey County (still not swept for clubs), and `clubSlugs` maps
  `gotsport-13007` and `4178` to it. **Linked:** new ties under the rule's birth-year tier, medium, current for
  2026-27, each resting on the roster alone: Bailey Portillo, Samantha Torres and Xochitl Tovar (Salinas), Sherlyn
  Farfan, Giovanna Rodriguez and Jenssy Torres (Rancho San Juan) and Amaya Eubanks (North Monterey County), all on
  the G2008/09 roster but Giovanna Rodriguez (G2009/10); Jenssy Torres is on all three and is named on the G2009/10,
  whose birth years best fit the class of 2028. No Monterey Surf row was left for a class year, a second school or a
  second club; the other 24 names on the rosters are on no tracked roster. The club's site announces three of the
  seven's college commitments (it spells Farfan's first name Sherlynn), in a feed of the club's own social media
  posts; the ties do not rest on them, but they are cited in `commits.json` as the club's own announcements (a club's
  official account counts there; "College commitments"). `compare-club-rosters` lists no match `clubs.json` does not cite.
- **The clubs an audit found, 2026-11-26.** After Monterey Surf the owner asked whether other clubs were missing. An
  audit read the club lists of NorCal Premier's two GotSport events (281 clubs) and searched GotSport Rankings by club
  and by place name; what it found was added the same day, each kept roster read twice (the data the roster page
  loads, then the page as displayed in Chromium; the same rows both ways).
  - *Clubs with a record whose NorCal Premier teams nobody had read.* 23 clubs, 97 girls U14-U19 event teams: El
    Camino FC Salinas (GotSport club 12980), Valley United FC (10946; the SVSLV record), San Bruno Lowen 83 (13062),
    Central Valley San Jose (13006), Allstars SC (13083), Pajaro Valley (10944), Santa Cruz City (10943), Sentinels
    (13079), SF United (13061), San Francisco Glens (13052), San Francisco Seals (12983), SF Aftershocks (13050), JSC
    (8213), San Carlos United (11052), Ravenswood Juniors (13084), Belmont United (13105), Santa Clara Youth Soccer
    League (10933; the Santa Clara Lions record), Red Star (13021), West Valley (13109), Girls Unite (13072), San
    Francisco Vikings (12978), Athletic SC Bay Area (12992) and WSC Crush (13034). **77 teams kept, 162 rows** (37
    teams list no player; the fullest are El Camino's N1 G2008/09, 20, Valley United's N1 G2008 White, 19, San Bruno
    Lowen's N1 G2009/2010 Mustangs, 15, and the Seals' U19G Black and Sentinels' 2009 Girls, 13 each). Not kept: 12
    teams a single birth year too young (a U14 team with no years in its name, or named 2013) and 8 with no Rankings
    team of the same name (Allstars' 12/13G Red and 10/11G Red, the Glens' U19G II, three of ALBION San Mateo's, two of
    Red Star's), so ALBION still has no team here. San Jose Rush and Half Moon Bay have no girls U14-U19 team in
    either event; Rankings' San Jose Rush 08/09G Elite and 11G White are in neither event this season and are not
    kept. A team name with no birth years takes its age group's single year (U15 2012, U16 2011, U17 2010), and a U19
    team with none (Allstars' High School Girls, the Seals' U19G Black) the U18/U19 group's 2008/09.
  - *Five new records*, each written from the club's own site, with its rosters kept (13 teams, 52 rows): **Hollister
    Tremors** (`hollister-tremors`, Hollister, Central Coast; GotSport 11059; hollistertremors.org lists the girls
    teams; N1 G2010/11 Black, 2012G Black and 2011G Blue kept, 5 rows, its 2013 teams and its 2007G Black, 20 rows,
    born too late or too early for a high school player; the first record in San Benito County, whose schools have
    posted no roster yet), **North Valley Youth Soccer League** (`north-valley-youth-soccer-league`, San Jose; 10935;
    its competitive teams play as North Valley United, entered as NV/SJ United; 4 teams, 9 rows), **Silicon Valley
    Eagles** (`silicon-valley-eagles`, Santa Clara County, no city given; 13612; 3 teams, 6 rows; not Silicon Valley
    SA), **Pacifica United Soccer Club** (`pacifica-united-soccer-club`; 11047; 1 team, 1 row) and **San Mateo County
    FC** (`san-mateo-county-fc`; 13054; 2 teams, 31 rows). San Mateo County FC rebranded as San Mateo County Seals in
    April 2025 as the first affiliate of the SF Seals network (its own announcement); it is a club of its own with its
    own GotSport club, so it has its own record and is not mapped to the San Francisco Seals. No record for East San
    Jose FC, Central Coast FC (Watsonville), San Juan Bautista SC, Real Salinas or Lobitos: no roster row and no usable
    site.
  - *Linked:* **New ties** under the rule's birth-year tier, medium, current for 2026-27, each on the roster alone.
    Varsity: Taylor Ramirez and Nathalie Sanchez (Salinas) to El Camino FC Salinas; Mia Barton and Milana Flores
    (Soquel) and Ava Coniglio (Palma) to SVSLV (Valley United); Makayla George (Mercy Burlingame) and Camille
    Fox-Lucero (Capuchino) to San Bruno Lowen; Alisa Erbay (Saratoga; no grade, class of 2027 from her own linked page)
    to Allstars SC; Sophia Espinoza (Silver Creek) to Silicon Valley Eagles; Jazmine Carballido (Overfelt) to North
    Valley YSL. JV: Aaliyah Ortega (Branham) and Olivia Herrera (Willow Glen) to Central Valley San Jose; Mikaela
    Donnelly (Terra Nova) to Pacifica United. El Camino ties gain its N1 G2008/09 roster: Lucia Mariscal
    (Salinas), and Lauren Crowell (Sobrato), set to earlier the same day because no 2026-27 roster listed her; one
    does, so her tie reads **current** again, for the owner to confirm (the page is undated). Not linked: Kaylee
    Hernandez (a name at two schools); Eva Erbay (Saratoga) and Kaia Stinson (Pacific Collegiate JV), rows with no
    grade and no page stating a class year; Laya Balamurugan (Notre Dame San Jose), on a San Jose Rush roster that is
    not kept.
  - *Pleasanton RAGE* (`pleasanton-rage`, Pleasanton, East Bay; Athlete One club 80 in `clubSlugs`) has a record on
    the Mustang and Marin FC precedent, there because a player is tied to it: **Caelyn Dyer** (Notre Dame San Jose),
    whose PrepSoccer page names the school and the club (high confidence, the ordinary linking rule), with PrepSoccer's
    program page and the club's ECNL G2008/09 roster (class of 2027; re-read from the team page's data), so current for
    2026-27. Tanisha Rameshkumar (Valley Christian), on its ECNL G2009/10 roster alone, is not linked: outside the
    local regions a roster alone never links. 1974 Newark FC and Reno APEX still have no record.
  - South Valley Surf, called Morgan Hill's above until this day, is Bakersfield's; South Valley United (Visalia) and
    South Valley Chivas (Porterville) are not local either (the audit's reading of two club directories).
    `compare-club-rosters` lists no match `clubs.json` does not cite.
- **Why Los Gatos had so few links, 2026-11-25.** MaxPreps posts no grade for any of the 18 Los Gatos varsity rows
  (nor the JV list's), so the league-roster rule, which asked for a grade, took none of them although every varsity
  name is on an ECNL roster; that is what the loosened rule fixes. Its recruiting pages are few for other reasons:
  Hudl's Los Gatos girls soccer rosters (varsity team 80122, JV 629633, read through the public GraphQL endpoint)
  are mostly last season's seniors and parents, and its current players appear under nicknames with no class year,
  which the 2026-11-21 sweep took only when a grade confirmed the class year. Two of them are now linked on the
  owner's decision (2026-11-25), as a nickname with no grade to check it by: "Maddie Harrington" (varsity team, #19;
  MaxPreps' Madison Harrington wears #7, a number the owner reads as not yet updated; the profile's older entries are
  boys' football, 2022-23) and "Callie Nelson" (JV team, class of 2029, #32; MaxPreps' Caliana Nelson is #32 on the
  varsity roster). A SportsRecruits address probe of
  every Los Gatos varsity and JV name (the bare slug and suffixes 2 to 11) found 20 live pages: namesakes in other
  states and sports, and bare soccer pages with a class year only (none names the school or a hometown); Charlotte
  Markovic's, linked already, is the one that names Los Gatos. NCSA and MaxPreps career pages answer 403 here and were
  not read again.
- **The Mitty drift, 2026-11-25.** MaxPreps' Mitty roster of 2026-11-24 no longer lists Zuri Brandt (#20, grade 12) or
  Scarlett Martinez (#4, grade 11): 26 players on 2026-11-21, 24 on 2026-11-24, nobody else added, dropped or
  respelled, so no id was reissued. Hudl's 2026 Mitty varsity roster still lists both. The owner decided: Brandt's
  records are removed (her club ties, her commitment to Washington with Washington's college record, and her overlay
  entry with its NCSA, SportsRecruits and Hudl profiles; git history keeps them), and Martinez's are kept (her tie to
  De Anza Force and her overlay entry), left out as roster drift while MaxPreps does not list her and shown again if
  it lists her again. `pnpm roster-drift` reports those 2 records; with `--base origin/main` none is this change's.

### Club rosters in the other sports

Girls soccer's kept copy of its leagues' club rosters ("Girls soccer: club rosters", above) has one for each of the
other three recruiting builds since 2026-11-27, in the same file shape (`ClubRostersFileSchema`,
`src/ingest/club-rosters/club-rosters.ts`) under each sport's data directory, compared with the high school rosters by the same
script and the same league-roster rule. Each is a kept copy for comparison only: **never rendered, imported by nothing
in the site**, since it names players on no tracked roster. The one exception, since 2026-12-13 (the owner's decision,
DESIGN §43): the volleyball build's club team pages list each team's roster from volleyball's copy, read at build time
by `src/store/clubs/league-rosters.ts` alone (never imported, so it is in no bundle), a player's two names and jersey number and nothing else. A source probe of the same day looked for a league- or
event-wide public source of club rosters in each sport (DATA-SOURCES §1.17).

```bash
pnpm fetch-club-rosters:volleyball      # data/volleyball/club-rosters.json (TM2Sign's public API; about 20 minutes)
pnpm fetch-club-rosters:basketball      # data/basketball/club-rosters.json (The Passport's public API; about 30 minutes)
pnpm fetch-club-rosters:basketball-circuitstats  # adds the EYBL and UAA teams to it (Circuit Stats; about 15 seconds)
pnpm fetch-club-rosters:field-hockey    # data/field-hockey/club-rosters.json (the clubs' own pages; about a minute)
pnpm compare-club-rosters:volleyball    # …:basketball, …:field-hockey: what pnpm compare-club-rosters is for soccer
pnpm moved-club-ties:volleyball         # the ties whose cited TM2Sign roster no longer backs them (below); --write stores them in the copy
pnpm club-rosters-changed <a> <b>       # whether a refetched copy differs from the committed one beyond its dates
```

Volleyball's is on a weekly cron from December 15 to the end of February ("The weekly volleyball roster check", above);
the other two are not: run one when its club season turns over (basketball in the spring) and compare again after a
school's roster changes. Each fetch carries `clubSlugs` (a source's club → its `clubs.json` record, kept by hand) over
from the file it replaces; volleyball's keeps only the entries for clubs the new copy holds, and prints the ones it drops
and the new club names no record is mapped to ("A club renamed at the source", above).

`pnpm moved-club-ties:volleyball` (`src/ingest/club-rosters/moved-ties.ts`, `scripts/refresh/moved-club-ties.ts`) prints, for the ties of
players on this season's rosters, each citation of a roster of the kept copy that the copy no longer backs. One rule,
`checkCitations`, decides it, and the test of the committed file asks the same rule: no second one exists. It finds a
TM2Sign roster by the team's row id in the citation's address, never by the free-text `clubTeam`, and checks a tie of any
status. Five problems, kept apart, and a citation with two has both: *not listed* (the roster has no row of her name as the
tie gives it, `rosterName` else her name, and none that is another form of it: she changed teams; a roster that lists
nobody and is not carried is one), *name differs* (no row of that exact name, but a row that is another form of her name
by `isAnotherFormOf`: the roster spells her name otherwise now, so set the tie's `rosterName`, or the row is another
player; a teammate with her surname and a nickname-form first name is never taken for her), *roster gone* (the copy does
not have it: a row the fetch's read-once rule leaves unread, a team that never listed anyone, a tie added by hand to an
address not in the copy), *club differs* (its team is another club's now, or a club the copy does not map) and *team
differs* (the team's name or age group is not the one the tie's quote gives). A roster the source emptied, or dropped from
the league, is not a finding: the fetch carries it forward ("An emptied roster is carried forward", above), the copy still
lists her, and the tie stands (owner decision, 2026-12-12). The report has three sections: the current ties' findings, the
rows a person acts on, each with the player, her school, the tie's club and club team, the cited roster, what is wrong, and
the team of her club (else of the league, by her exact name) the copy lists her on now; the findings of ties that are not
current, stored in the copy and shown apart ("nothing to do"); and the current ties resting on a carried roster, with the
carried roster and since when the source stopped listing it, so a person knows they rest on that decision and not on
today's source. Only the first section opens the issue or keeps it open. A citation of a club season the copy does not
keep (a `sourceDate` such as "2023-24" behind a past tie) is not checked; a `sourceDate` of any other form is. It reads
and reports only. On the committed copy of 2026-12-12 it finds no citation not backed; Morgan Hill's current ties on
`MORGAN HILL 15 BLACK` rest on a carried roster (emptied since 2026-12-12, last listed 2026-11-27).

**An emptied roster is carried forward (owner decision, 2026-12-12).** Clubs empty their team rosters between
seasons, so every fetch above (and soccer's) keeps what it knew: a team of a league the fetch reads that an earlier
read listed players for, and that the source now serves with nobody on it (`emptied`) or no longer lists at all
(`gone`), keeps its last-read players, marked `carriedForward` with the day they were last listed and the day the
source first stopped listing them (`scripts/lib/club-rosters-carry.mjs`, `tests/scripts/club-rosters-carry.test.ts`). A TM2Sign
or Passport team that moved to another event is found there by its id and is not carried. The ties that cite a carried
team stand for now; a read that lists players again replaces it. The 2026-12-12 reads carried three 2027 NCVA teams
whose TM2Sign rosters came back empty (EBS Cesar, Main Beach 15 Elite and MORGAN HILL 15 BLACK, which backs Sydney
Walczak's and Skye Hunter's Morgan Hill ties).

- **Girls volleyball: the NCVA Girls Power League (1,188 teams, 7,872 players).** The NCVA (USA Volleyball's
  Northern California region) runs its events on TM2Sign, whose public JSON API (`tm2sign.com/api/public/…`) lists
  an event's teams and each team's roster with no login. The fetch reads it one request at a time, a second apart,
  with the site's User-Agent (`src/ingest/sources/http.ts`); the package script runs it with `tsx` as the volleyball build,
  which that User-Agent names, and the addresses and the reading of a list are `src/ingest/sources/tm2sign/`'s
  (DATA-SOURCES §1.17, §1.18). `--out <path>`, `--fetched-at <iso>` and `--dry-run` as the other fetch scripts take
  them. Read: every NC-region girls team, 13s through 17s of the
  2026 league (event 2136, the 2025-26 club season, January to May 2026) and 14s through 18s of the 2027 league
  (event 2585, the 2026-27 season, from January 2027; 81 of its 600 teams had posted a roster
  by 2026-12-12, up from 42 of 594 on 2026-11-27, and three more are carried forward, above). A roster gives a name and a jersey only (the jersey is kept since 2026-12-13, for the team's page; never compared), so a team carries the classes its age group admits
  (`classYears`: USA Volleyball's July 1 age definition and California's September 1 school cutoff make a 16s team of
  the 2026 league the classes of 2027 and 2028), and a row is compared on those. The 2026 league's 18s are compared on
  the classes of 2027 and 2028: their own classes (2025 and 2026) have graduated, so a player of theirs still in high
  school played up (owner's decision, 2026-12-13: 17 varsity rows newly match, at Panda 18-1, ENCORE 18 Navy, Academy
  West 18 HP-1, Tropical Touch's 18s and others, and 2 more under another form of the name). Any team also admits a
  player playing up on it, up to two classes younger than its age group's youngest (`classesOfDivision`, the window
  club people are read by), never an older one (owner's decision, 2026-12-14, after Washington's Samira Zamora
  Espinoza, the class of 2028 on SF Tremors' 2025-26 17s, was reported as a class year that differs: more rows
  matched and were tied that day, but those whose 2027-league rosters were empty when re-read are
  left until they post again). Where both leagues list a player at different clubs, the 2027 league's club is the one compared
  (`clubSeason`). 63 of the TM2Sign clubs map to a record; RAGE VBC (Ripon) is not Belmont's Rage Westside, and
  NCVC (Grass Valley) is not Morgan Hill's North Coast. AES (Advanced Event Systems), which also holds NorCal teams'
  rosters at national events, disallows this crawler by name in its robots.txt and was not read.
- **Boys basketball: The Passport (667 teams, 5,685 players).** The Passport (Open Gym Premier's
  platform) runs the events of G365, adidas 3SSB, The Stage, the Breakthrough Circuit, Strictly Hoops and For the Love
  of the Game, and its public JSON API (`api.the-passport.com/api/…`) gives each team's roster at an event with each
  player's class year. Read: the boys 14U-17U teams of every Passport event held in Northern California from March
  2026 to the day (25 events, 19 of the spring and summer and 6 of the fall), and, of the adidas 3SSB sessions, the teams of programs `clubs.json` has a record
  for; each team once, at the latest event it played. Nike's EYBL (a script behind a Vercel checkpoint on its own
  site) comes from Circuit Stats instead (next item). Out of reach: Puma's Pro16, and the Exposure Events tournaments (MADE Hoops' NorCal events among them), whose rosters are not
  public. A Passport roster names no school, but each player's own Passport record (`players/by-player-number/<n>`)
  gives a hometown and often a self-reported school, and its team history the programs played for: basketball's ties
  were decided on it (below), which twice turned up a different player of the same name and class (Cupertino's
  Michael Wong is a Dougherty Valley player in San Ramon; Milpitas' Deren Cayabyab lives in Elk Grove).
- **Boys basketball: Circuit Stats, the EYBL and UAA (3 teams, 37 players; added 2026-11-29).** Circuit Stats
  (`www.circuitstats.com`) keeps box-score stats for the Nike EYBL, Under Armour Association and adidas 3SSB Platinum
  circuits' 15U-17U teams, on public HTML pages its robots.txt allows. `pnpm fetch-club-rosters:basketball-circuitstats`
  reads the EYBL and UAA team lists and the teams whose name is a program `clubs.json` has a record for: Oakland
  Soldiers' EYBL 15U, 16U and 17U of the 2026 season (the 2025-26 club season); no UAA team is one of them. It adds
  them to `data/basketball/club-rosters.json`, replacing only its own teams, and `pnpm fetch-club-rosters:basketball`
  carries them over in turn. A team page lists the players with a box score, by name only (no class year, school or
  id), so a team carries the classes its age group admits (`classYears`): the circuits' age groups are by grade (the
  2026 17U is the class of 2027), and the class below is admitted for a player playing up (on The Passport's 2025-26
  rosters, 23% of 17U rows are a 2028 and 22% of 16U rows a 2029). 3SSB is not read: The Passport has those rosters
  with each player's class year. On 2026-11-29 no Oakland Soldiers player shared a name with a tracked high school row,
  so nothing was linked.
- **Field hockey: the clubs' own pages (14 rosters, 181 players).** No league or event publishes California club
  rosters (TourneyMachine's festival feed carries no athletes, Cal Cup's Playbook pages give results only,
  SportsRecruits' event rosters need a college coach's login, the SoCal Field Hockey Federation's roster data answers
  401), so the copy is the pages of the clubs that publish one: the SportsRecruits players lists of SF Hawks, Myto and
  HTC California (a class year per row), SF Hawks' current players, NorCal Impact's player directory and RUSH's Elite
  Performance Group (each with a class year), and Lightning's 2025 rosters (Fall's two girls rosters and, since
  2026-12-07, Spring's two; names only, never linked by the comparison). Rule 5 is the sport's own: a club in
  the school's half of the state (NorCal or SoCal).

**Linked on 2026-11-27.** Each tie names its pages in `clubs.json` (a `league-roster` source for a TM2Sign or Passport
roster, a `club-site` or `sportsrecruits` source for a field hockey club's page) and says in its basis that the
comparison found it; every cited roster was read again live before it was written.

- **Girls volleyball: ties cite a TM2Sign roster.** Most are new and rest on a roster alone (medium, current for
  the club season the roster is for), varsity and, for the first time in the volleyball build, JV (a JV row's tie is
  served on its JV row, as in the other builds); the others are ties other pages had made, which gain the roster and read
  current. Not linked: three names on two clubs' rosters (Milpitas' Ellie Chu, Sobrato's Madison Miller, Notre Dame
  San Jose's Kitana Manalo), 22 matches at clubs away from the schools (City Beach in Fremont, Absolute in San Rafael,
  Union Volleyball Academy), and what the rule leaves (a name at two schools, no grade, a class the age group does
  not admit, a club with no record).
  **Since 2026-11-27 (owner decisions) a club anywhere in the Bay Area or on the Central Coast counts as near the
  schools, in every sport that keeps club rosters** (`LOCAL_REGIONS` now holds the East Bay and Marin too; field
  hockey's own rule, the school's half of the state, was wider already). The geography is wide on purpose: City
  Beach and Union Volleyball Academy, both in Fremont, draw South Bay players, and Absolute (San Rafael) the San
  Francisco and Peninsula schools'. In volleyball that linked more (City Beach, UVA, Absolute) and gave
  City Beach and Absolute ties their roster; in soccer, Tanisha Rameshkumar (Valley Christian) to Pleasanton Rage,
  and Alina Decker (Menlo-Atherton) to Stanford Strikers; in basketball, Noah Kirsch-Lopez and Huck Lemmer (St.
  Ignatius, both with a San Francisco hometown on their own Passport records) to Lakeshow. Basketball's hometown test
  (a player's own Passport record that names no school) was widened to the same area the same day: a hometown
  anywhere in the Bay Area or on the Central Coast, where it had been the school's county or one bordering it; that
  gave Anthony Otis's (St. Ignatius, Richmond) Bay City tie its roster. Left out still: two common
  names at clubs far from the school with no other page (soccer's Taylor Williams of Branham at Marin FC, and
  Evergreen Valley's JV Alexia Ramirez at Mustang in Danville). The three names on two clubs' rosters, looked at again
  on the owner's request: Ellie Chu (Milpitas) to Vision and Madison Miller (Sobrato) to North Coast, the other
  roster of each name being a team two age groups younger (another player); Kitana Manalo (Notre Dame San Jose) to
  Tyrants as an earlier club (2025-26), since the 2027 Power League lists her on SBND Elite (Sunny Ball ND Elite, her
  school's volleyball coach's program), a club with no record here because no site of its own was found.
  Later the same day, on the owner's word: Mitty's Melina Gklaros-Stavropoulos to MVVC (her Prep Dig page and MVVC G
  14 Red's roster), and Saint Francis' Victoria Tuipulotu to Union Volleyball Academy (current; the rule had left the
  roster match as a club away from the school) and to Red Rock (earlier; the NCVA's 2024 Power League). MaxPreps had
  misspelled both. **A sweep for MaxPreps misspellings** (each name that another source spells otherwise: Hudl, NCSA,
  Prep Dig, the NCVA and Passport rosters, the schools' own JV lists, the all-league lists, MaxPreps' own other pages)
  then corrected eleven more, each a clear slip that a second page spells the other way, in `NAME_SPELLINGS`
  (`src/domain/names/confirmed-spellings.ts`, keyed to the whole name, so a refetch keeps them): Thaïs Ettori, Caylee and Chelsie
  Chin, Dhrishti Shah, Nethra Iyer, Madina Noorzay, Kyriaki Pries, Ella Bradford, Giuliana (GiGi) Borello, Daisy
  Regalado and Varun Panikkar. Spelled right, four of them matched the kept rosters (Dhrishti Shah to Red Rock,
  Chelsie Chin to SF Tremors; Caylee Chin's and Thaïs Ettori's ties gained their rosters). Left as MaxPreps has them,
  for want of a second page: Alejandro Corvarrubias (Live Oak basketball; The Passport writes Covarrubias), Shiloh
  Thorton (Christopher volleyball; NCSA writes Thornton) and Fiona Schrieber (Chico field hockey; Hudl writes
  Schreiber); and pairs where both spellings are names (Ysabella and Ysabelle, Tepper and Teper, Velasquez and
  Velazquez).
- **A second sweep for MaxPreps misspellings, 2026-12-06** (after Cleo Tsung, above: the registry's spellings by
  source, the identity file's bases, the account notes, every sport's `rosterName`s and `compare-club-rosters`, and
  every roster name run through `recaseName`). **22 more corrected in `NAME_SPELLINGS`** at the owner's request,
  the three the 2026-11-27 sweep left among them, each with its evidence in its `basis`: Liliana Klingler (Mercy
  Burlingame soccer), Wardin Schluchter (Pinewood basketball JV), Naima Nascimento (Carmel soccer; surname key, so
  the stat sheet's "N. Nascimineto" too), Mikkel Palattao (King's Academy basketball), Colette von Klemperer (Los
  Gatos field hockey), Alejandro Covarrubias (Live Oak), Shiloh Thornton (Christopher), Fiona Schreiber (Chico),
  Olivia Friedman (Lick-Wilmerding), John Baluyot (Oak Grove basketball), Malena Lyssand (Homestead field hockey JV),
  Carmen Bazan (Presentation soccer), Ishanvi Shinde (Silver Creek soccer), Uriyah Pascual (Yerba Buena basketball),
  Lacey Sebastian-Carattini (Homestead field hockey; surname key) and Beatrice Hom (St. Ignatius field hockey; the
  owner confirmed Beatrice); stray or missing capitals: Livy Niederjohn (Presentation), Amaya Negrette (El Camino),
  Jaedin Mickens (MacDonald), Alayna Yee-Huan Chia (King's Academy volleyball JV), Ella Macias (Los Gatos) and Zuri
  St. Clair (Helix field hockey: the owner's two-word last name, which no source writes exactly, so
  `data/player-identity.json` `names` also makes it her official name over the school site's "StClair"). The stored
  rows and stat sheets were respelled as a refetch would. Spelled right, Wardin Schluchter's JV and varsity rows
  and John Baluyot's 2025-26 and 2026-27 rows are now one player each, and Naima Nascimento's soccer and field
  hockey records are one by a `sameAs` entry (as Daisy Regalado's). Left out, as nicknames, two people, or the other
  source's slip: Seaman/Seamane, Liliandra/Lilandra, Kaila/Kalia Scott, Kallida/Killada, Terrell/Tyrrell,
  Gorshe/Gorse, and one-letter pairs that are both names (Anika/Anaika, Madaline/Madeline and others).
- **Boys basketball: ties cite a Passport roster.** For every match, and every row the rule left only for want of
  a club record, a second club or a club near the schools, the player's own Passport record and team history were
  read. A record naming the row's school decides it (high: rule (a), the player's own record); one naming no school
  needs a hometown in the school's county or one bordering it (rule (b), medium; since 2026-11-27 anywhere in the
  Bay Area or on the Central Coast, below); one naming another high school
  (Cupertino's Michael Wong: Dougherty Valley; Hollister's Derrick Jones: Overfelt), or a hometown farther away
  (Milpitas' Deren Cayabyab: Elk Grove; SHC, SI and King's Academy names in Oakland, Hayward, Richmond and Antioch),
  rules the match out, and a record with no hometown links nothing (7 rows). A middle school on the record is an
  entry from before high school and names no high school. Most are new (high or medium) and the others are ties other
  pages had made, which gain the roster. Ten club records were added for the programs the matches are at (Bay Area
  Impact, South Bay H2G, TM Basketball, SBB Rebels, Bay Area Hurricanes, Ballerz United, Bay Area Rebels, Renegades,
  the PVBC Mavericks, the Palo Alto Huskies), each from the program's own site and The Passport's public program
  record (`api/programs/public/<n>`: city and website; its director and contact fields are not recorded). Fifteen
  programs had no site of their own or no city to confirm. On the owner's decision (2026-11-27), a program with no
  site of its own may take The Passport's public program record (a club, with its city) as its club record: nine
  such programs now have one (South Bay Snipers, Pacifica Basketball Club, South Bay Reapers, Cali Legends, Salinas
  Valley Kings, NBC Bulls, SF Work Hard Play Hard, MVP Magic, MBA Triple Threat), and their matches, under the same
  school and hometown tests on each player's own record, made more ties (high and medium; Oceana's at
  Pacifica Basketball Club, Palma's, Soledad's and Greenfield's at Salinas Valley Kings, Pacific Grove's at Cali
  Legends, Leland, Leigh, Bellarmine, Evergreen Valley and Cupertino players at South Bay Snipers). Still no
  record: Wolfpack Zeta (no program of the name found), All-In-Elite (Rocklin), No Limit Basketball (Washington),
  Fierce Basketball (no city), Bay Area Lakers and Team California (no public record), whose matches stay unlinked.
  Not linked either: 10 rows on two programs' rosters in one season.
- **Field hockey: new ties**, Convent's Julia Ahlstrand and Marin Academy's JV Quinn Wintroub to SF Hawks (its
  current-players page); the other matches were ties already citing the page or made on another page of the same
  club. Not linked: Berkeley's Natalie Jones and Julia Stone (SF Hawks) and Helix's Gabriella Jones (Myto), common names
  on a page that names no school, as on 2026-10-06. Scripps Ranch's Lucy Miller (RUSH's Elite Performance Group, class
  of 2029), left out for the same reason, was linked the same day on the owner's decision: the owner confirmed her
  club and school from her Instagram, which is never cited, so the tie cites RUSH's page and its basis says why. Not
  linked either: a name at two schools;
  six players on Lightning's 2025 rosters, which give no class year.

**Linked on 2026-12-01**, over the rosters MaxPreps posted since the last comparison (Crystal Springs Uplands,
Aragon, Nueva, Monterey, Watsonville, Hollister, Monte Vista Christian, Stevenson and Pacific Collegiate among them):
`pnpm compare-club-rosters` and `:basketball` over the kept copies, every cited page read again live the same day.

- **Girls soccer: new ties, all medium, current for 2026-27** (ECNL or ECNL RL rows, GotSport Rankings
  rosters on birth years, Hudl GA rows), each found on its page as the page shows it, at 18 schools, Crystal Springs
  the most. ECNL RL rows with no class year (Zoe Koh, Mayte and Marylin Loza-Valdez) link on their team's birth
  years. Left out as on 2026-11-27: Taylor Williams (Branham) at Marin FC and Alexia Ramirez (Evergreen Valley JV) at
  Mustang, and by the same rule Johanna Hernandez (Monterey) on Almaden FC's U16 GA in San Jose: a common name, a
  club far from the school, no other page.
- **Boys basketball: new ties**, each with the player's own Passport record and team history
  read again: a record naming the row's school is rule (a), high (Burlingame's Ryan Huie and Vincent Kim, Carmel's
  Jackson Kott and Jaxson Ruskell, Oakwood's Joey Maggi, Blake Benson and Calvin Banks, Summit Shasta's Mason Polo);
  one naming no high school (a middle school is none) with a hometown in the Bay Area or on the Central Coast is rule
  (b), medium; Crystal Springs' (Ethan Freed to NorCal Rush, Sawyer Cohen and Ahmad Fakhry to Bay Area Impact). Not
  linked: three records that name another school (Leland's Malachi Charles: University Preparatory Academy;
  Hollister's Derrick Jones: Overfelt, as before; Salinas JV's Brandon Medrano: Soledad) and seven with no hometown.
- **Volleyball and field hockey**: nothing new (field hockey's three remaining names are the common names left out on
  2026-11-27).
- Crystal Springs' other players are on no kept club roster; its Alyssa Lin is on Davis Legacy's ECNL RL G2011/12, a
  club with no record and away from the schools, and is not linked.

**Linked on 2026-12-03**, over the rosters MaxPreps posted since 2026-12-01 (Leigh, Burlingame, Piedmont Hills, Menlo
School among them), every cited page read again live the same day:

- **Girls soccer: new ties, all medium, current for 2026-27** (varsity and JV), each on an AthleteOne, GotSport
  Rankings or Hudl club roster as the page shows it; Claire Barragan's and Adelyn Reierson's Los Gatos United ties gain
  their GotSport roster. Left out as before: Taylor Williams, Alexia Ramirez and Johanna Hernandez.
- **Boys basketball: new ties**, from the ten Passport matches left on 2026-12-01 looked at again on the owner's word
  ("link the ones that make sense; loosen the rule if it is overly restrictive"): each player's Passport record and
  team history, Hudl, Prep Hoops and the web, and each club team's roster checked for schoolmates. Two rules were
  added (owner decision, 2026-12-03):
  - **Rule (c)**, medium: a Passport record with no school and no hometown no longer rules a match out when a
    schoolmate (a player on the same school's rosters) is on one of the player's club teams, or the club is in the
    school's own county or the next one and the name is on no other tracked school's rosters. Linked so: Ben Doane
    and Enzo Biasotti (Bellarmine; on College Park's 15U together, Doane's Spartans team with two more Bellarmine
    2028s), Montell Oliver (Sacred Heart Cathedral JV; Daejon Mayfield on his team), Karl Kekobad (MacDonald JV;
    Jayden Hernandez on his team), Thadeus Weng (Menlo School), Gianni Rivas (Saint Francis) and Makai Chin (Design
    Tech).
  - **A school given before this school year**, on whose rosters the player is not, is a school he left, not a
    contradiction: Malachi Charles (Leland; University Preparatory Academy on a May 2025 record, hometown San Jose).
  - Derrick Jones (Hollister): his record gives Overfelt in grade 10, a Hollister hometown and the Hollister row's
    height, so his Overfelt 2025-26 and Hollister 2026-27 stints are joined in `data/player-identity.json` and he is
    tied to South Bay H2G.
  - Not linked: Brandon Medrano (Salinas JV), whose Passport record and Hudl page are Soledad's player of the name,
    already tied to Salinas Valley Kings; nothing ties that player to Salinas (joined on 2026-12-06, the owner's
    decision: above).
  - Jordan Rice (Carlmont) to Team Esface (high, undated), from the Prep Hoops page that gave his commitment.

**Linked on 2026-12-07 (owner's request): basketball's clubs left out.** The owner asked to find and link as many
of the clubs with no `clubs.json` record as can be, giving SVBC's site, and then the same for the schools added that day
(the San Francisco AAA and the CCS independents) in basketball and soccer. **Sixteen basketball records were added**, from the
club's own site where one was found (Silicon Valley Basketball Club in Los Altos, Santa Cruz Premier, F.I.E.R.C.E
Basketball in San Jose, Runtime Basketball Academy in Menlo Park, EMA L.E.A.D.E.R.S. in San Francisco) and
otherwise from The Passport's public program record (Wolfpack Zeta, Bay Area Lakers, Team Undeniable, Team Just
Respect, BAAS Dragons, Sacramento Fury, No Limit Basketball, All-In-Elite) or a player's Passport team history (Team
California), and, for the new schools' players, Eden Athletic Club (San Lorenzo) and SFBA Sports Performance (San
Francisco) from their own sites; Prep Hoops' program pages (`prephoops.com/program/<slug>/`, a program's location and its players by
class with their high schools) confirm RBA's, Team California's and All-In-Elite's. All-In-Elite has no city
(The Passport gives Rocklin, Prep Hoops Orange) and the region `elsewhere`, as No Limit (Washington state) does.
`clubSlugs` maps the thirteen Passport programs. **New basketball ties**, and ties that gained a source:

- **From The Passport's rosters**, each player's own record and team history read live: high (rule (a)) or
  medium (rules (b) and (c)). Players on two clubs' rosters in one season are tied to both, each record listing
  both programs.
- **High, from the player's own pages**, which name the school: NCSA "Club Information" lines, MaxPreps
  club-teams blocks and Prep Hoops program-page entries (current, unknown or past by the dates the pages give).
- **From the San Francisco AAA's rows**, which joined the build the same day (Galileo, Lincoln, Lowell, Mission,
  Washington): medium on a San Francisco or Pacifica hometown, and Washington's Will Peterson high, his record
  naming the school (the roster's "Will Rockett Peterson"); and more for those schools' rows: Washington's Justin
  Chiu to NorCal Rush and Eden Athletic Club (high, his record naming the school and both programs), Lowell JV's Dylan
  Bernardo to SFBA (medium), and to Bay City Basketball Lowell's Dylan Wong (high, his MaxPreps career page) and
  Galileo's Eamon Connor (high, his claimed Prep Hoops page). Every new row's MaxPreps career page and Prep Hoops
  address was read for it.
- Ties made from a roster alone are now **high** where a page naming the school cites them (NCSA pages,
  a MaxPreps page, Prep Hoops program pages).
- **Ruled out** in `notSame`: Milpitas' Deren Cayabyab (Bay Area Lakers' lives in Elk Grove) and Finn Mullen
  (All-In-Elite's Finn Miller). **Left out**: South San Francisco's Tyler Chang (BAAS Dragons' Tyler Chan has a record
  with no hometown and a Skyler J Chan on the same roster), three records with no hometown, and the clubs for which
  no city or own record was found (San Jose Ninjas, Team Elite, Bay Area Kidlat and a dozen more) or that are far
  from the schools. `clubs.json`'s notes of the day name each.
- **Girls soccer, the AAA's 13 teams: new ties**, current for 2026-27, every cited roster read again
  live: AAA players, medium on the league-roster rule, at San Francisco Elite Academy, SF United FC, SF Aftershocks
  FC and Palo Alto SC; Alisal's players, uncited until then, at El Camino FC Salinas; and Washington's April Bieber, high,
  at SF Seals on her own MaxPreps career page (the AAA rows' 384 MaxPreps pages were read, and their PrepSoccer
  addresses probed). Sarai Aguilar's tie is high on hers. Left out: a class a year off (Gabriela Pereira, Marin FC); a
  common name far from the school (Maria Lopez); clubs with no record. **The AAA rows on San Francisco clubs'
  rosters whose row has no grade yet and whose roster gives no class year were tied the next day, 2026-12-08, on the
  owner's decision** (medium; SF United FC, SF Aftershocks FC, SF Glens, SF Seals), each name on no other
  school's rows and every roster row of it at a club in the school's city.

**Linked on 2026-12-07 (owner's request): Lightning's 2025 Spring U16/U19 Girls roster.** The owner gave its print
page (`roster/print/8889992`); the "LIGHTNING 2026 FALL SEASON" heading there is the site's current league, printed on
every roster, and the show page is titled 2025 Spring Season. The roster is now in the kept copy, and the fetch reads
each Lightning roster's table rather than its tooltips, which carried two staff names the 2025 Fall copy had kept as
players. Of its 24 names, 10 are tracked players': Ruhee Bhatnagar (Monta Vista) and Jaelyn Jensen (Cupertino), tied
already; Palo Alto's Nina Faust, graduated in 2026 and on no row this season, not tied; and seven that no page besides
Lightning's own rosters ties to the club (empty MaxPreps club-teams blocks; Arshpreet Ruprah's MAX Field Hockey profile
names San Jose Fly).
**On the owner's decision the seven are tied as past, medium**, on Lightning's rosters alone: Aashvi Gireesh
(Lynbrook), Elizabeth Klinefelter, Allenah Watkins and Bailey Watson (Cupertino), Sanae Nambu (Homestead), Arshpreet
Ruprah (Fremont) and Caroline Williams (Palo Alto). Allenah Watkins is on the 2025 Fall U16/U19 roster too, which her
tie also cites (asOf 2025-26).
The comparison's rule that a Lightning name alone never links is unchanged.

**The same day, Lightning's other 2025 rosters** (owner's request): the 2025 Spring U14/U16 Girls roster
(`roster/print/8889991`, 14 names) joined the kept copy, and every name on the four Lightning rosters was matched to
the registry and **to the high school stint of the club season**: Spring 2025 is the 2024-25 school year, Fall 2025 the
2025-26 one, and each tie's basis gives the player's grade in each club season she is listed and the stint it falls in
(or the first stint after it). `asOf` is the latest Lightning season that lists her. Tied as past on the owner's
decision, medium: Homestead's Emry Borges, Elle Correia, Olivia Leyton Bravo ("Olivia Leyton"), Manreet Kaur (JV) and
Aayati Vijayakar, Santa Clara's Audrey Reilly, Fremont's Eva Hansen ("Evangelina Hansen", another form of her name), and
three on no row this season, kept and shown nowhere: Vera Schut (Leigh, 2025-26), and Nina Faust (Palo Alto) and Kenzie
Murray (Homestead), class of 2026. Beatrix Monk (Los Gatos) is past and high: her own MAX Field Hockey page lists "U14 Cal
Cup (Club: Lightning)" under 2025; she plays for NorCal Impact now. The earlier ties' bases name their stints too.
**Past even where a Fall 2025 roster is cited** (Allenah Watkins, Emry Borges, Elle Correia, Olivia Leyton Bravo, Audrey
Reilly, Beatrix Monk; asOf 2025-26), which the status rule (`AFFILIATION_STATUSES`, a 2025-26 source reads current)
would call current: the owner asked for every Lightning tie of this day to be historical, since the club has posted
no 2026 roster (its 2026 league page, checked the same day, has no teams). The fetch now stops, rather than writing a
Lightning roster empty, when a page shows no roster table or no players.

### Soccer and basketball: last season's commitments

`data/soccer/prior-commits.json` and `data/basketball/prior-commits.json` hold which of the 2025-26 varsity
juniors (class of 2027) and sophomores (class of 2028) a public page says have committed to, or signed with, a
college team, in their own sport or any other, as researched on 2026-11-18. They stay as that research's record;
no page reads them. On 2026-11-21 the four players of the soccer file who are on a 2026-27 roster, Allison Park
(Leland), Kailani Bock (Leland), Isabella Cain (Los Gatos) and Brooke Neschleba (Los Altos), were copied by hand
into `data/soccer/commits.json` as ordinary commitments, with no label of their own (owner decision), and re-read
that day (Park's is signed now: Illinois' release of 2026-11-11 could be read); /commits and the rosters show them
from there (from `data/commitments.json` since 2026-11-26, which holds every build's commitments). The other four, Saara Lahtela, Teagan Kaefer, Abby Nelson and Avery Edson, are on no 2026-27 roster
MaxPreps listed on 2026-11-21 and are not shown. The basketball file holds none. `tests/ingest/player-registry/prior-commits.test.ts` no
longer fails when something under `app/` or `components/` names the files. Last season's seniors are not included.

They follow `data/commitments.json`'s rules ("College commitments") and reuse its source, college and program shapes
(`src/ingest/player-registry/prior-commits-schema.ts`), with these differences:

- A commitment names its player by the registry's `playerId` ("The player registry"), with MaxPreps' `careerId`
  checked against it, because these players are last season's rows, not this season's roster rows. `grade` is
  the 2025-26 grade (10 or 11). A player the registry has never seen is named instead by `careerId` and
  `seasonRoster` (the team's MaxPreps `…/25-26/roster/` page).
- `joinPriorCommits` checks every commitment against the registry: the player exists, has a varsity stint in
  the file's sport at that team in 2025-26 or 2026-27, is known under `fullName`, and agrees with `grade` (each
  season's stint grade, the registry's class year and every class year a source states).
- A program's level may be `njcaa` or `cccaa` (two-year colleges). Until 2026-11-21 only these files took them;
  since then every sport's `commits.json` does too, and /commits words them "NJCAA" and "CCCAA".

Coverage, researched 2026-11-18 (the method is DATA-SOURCES §1.13): **soccer, 8 commitments**, all in soccer, at
four schools. Saara Lahtela (Homestead) and Teagan Kaefer (Los Gatos) signed with Santa Clara, whose release of
Nov 12, 2026 names both with their high schools. Abby Nelson (Los Gatos) committed to Cal, Avery Edson (Los Gatos)
to Hawaii, Allison Park (Leland) to Illinois and Brooke Neschleba (Los Altos) to Brandeis, all high confidence.
Kailani Bock (Leland) to UC San Diego and Isabella Cain (Los Gatos, class of 2028) to Princeton are medium: each
rests on TopDrawerSoccer's commitment lists, matched by class year and hometown. **Basketball: none** among 216
juniors, 64 sophomores and 7 ungraded rows. Recall is partial (each file's `notes` say where).

## Tests

`pnpm test` runs the full Vitest suite, and a pull request's `ci` run holds it. It has three kinds of test, and a
test file should be of one kind only:

- **Logic over fixtures.** Standings and tiebreak arithmetic, the si.com backfill rules, the official-schedule
  matcher, PDF-grid parsing, the "never render a missing score as 0-0" rule, playoff projection, the parsers and the
  fetch pipeline over recorded corpora (`tests/pipeline/`, `tests/claims/`), and the view models and rendered pages
  (`tests/ui/`). They read `tests/fixtures/`, `tests/golden/` or objects built in the test, never the live `data/`
  files, so no refresh and no curation edit can fail them. A test that needs a finished season's state (playoff
  games, a bracket, a section final) reads `tests/fixtures/field-hockey-2026-final/snapshot.json`, the field hockey
  snapshot as the 2026 season ended (`stubFinal2026Snapshot()` and `final2026SnapshotRaw()` in `tests/support/helpers.ts`;
  `jv-august.json` beside it is that season's August JV games, for a test that needs both).
- **The refresh gate, `tests/refresh/`.** What must be true of a committed data file whatever the sources posted: it
  loads through its validating loader, its joins hold, its pages render. This directory is all a data refresh runs
  on the files it just fetched (`vitest run tests/refresh` with the job's `SCVAL_SPORT`; a full run checks every
  sport), so a test here names no player, team, count or date of one season, and passes on an early-season file with
  no finals and no stats. A refresh whose rosters or player stats changed also runs `tests/ingest/player-registry/players-registry.test.ts`
  on the registry it rebuilds from them. `tests/refresh/sport.ts` has the contract.
- **Checks of hand-kept files.** The curated files (`clubs.json`, `commitments.json`, `player-accounts.json`,
  the Instagram and Hudl files, the league config) are held to rules their schemas cannot state. They run in `ci`
  only, where the pull request that edits a file is the one that fails. What a roster refresh makes stale in those
  files is not a test failure: `pnpm roster-drift` reports it (see "A refresh never holds data back silently").

Beside those, a few suites hold the repository itself: the copy rules, the workflow files and the issue builders,
the client and build-only import boundaries. Fixtures captured from real (offline) MaxPreps, si.com, league,
TourneyMachine and TM2Sign responses live under `tests/fixtures/`.

When you add a test, decide which kind it is first. If it would have to change because a team won a game, a coach
edited a roster or a player committed, it is pinned to live data: build the input in the test or read a fixture.

## The player registry

`data/players.json` holds one record per person across all four sports and every season the repository
has seen (4,992 on 2026-11-14, once girls volleyball was added, and 5,044 with its schools' own JV lists): an id that never changes, every spelling of the name, a graduation year, and one *stint* per
team, season, sport and level (varsity, JV or a freshman team), each with what every source said about it
and where the sources disagree. It is internal. No page reads it, and a test fails if anything under
`app/` or `components/` imports it. It does name about 770 players of 2025-26 who appear nowhere else in
the repository.
`docs/DATA-SOURCES.md` §1.1 (m) has the rules; `src/ingest/player-registry/registry-schema.ts` is the contract.

```bash
pnpm build-players             # rebuild data/players.json from every sport's files (reads the repo, fetches nothing)
pnpm build-players --review    # also list what is left for a person to decide
pnpm build-players --check     # exit 1 if a build would change a file
pnpm build-players --dry-run   # build and report, write nothing
```

Run it after `pnpm fetch-rosters`, after editing an overlay or a file filed by person, and **before a season
rollover**: a season the registry has seen stays in it once `rosters.json` is overwritten; one it has not seen is
gone with the files. It also writes each player's `playerId` into `data/<sport>/rosters-enrichment.json`, beside the
MaxPreps `athleteId` the record was written against.

**Each player's name is the site's own, part by part (since 2026-12-14).** Every record has `nameParts` — `first`,
`middle`, `last` and `nickname` — and its `name` is the parts without the nickname. No source's spelling is the
name: the parts are read off the fullest spelling the most sources agree on, with the last name a source gives
apart (MaxPreps' rosters, a school's list and a club league's roster give names in parts, kept on each observation
as `lastName`) and the nickname the most sources use, and every spelling a source used stays in `names`
(misspellings included, as kind `spelling`). Where the rule reads a name wrong, give the parts in
`data/player-identity.json` `names` (`"parts": { "first", "middle", "last", "nickname" }`, each but `first`
optional) and run `pnpm build-players`; the first are Pacific Grove's Audrey and Eden Pin Gamecho, last name
`Pin Gamecho` for both (MaxPreps writes "Audrey Pin (Gamecho)"). Every page shows the name as 'First Middle "Nickname" Last', in straight quotes:
the roster lines carry it (`data/<sport>/team-rosters.json` `shownName`), and every page that names a player
reads it from there (`src/store/players/rosters.ts` `shownNameOf`). Joins still go by `name`. The rules are
`src/domain/names/name-parts.ts` and `docs/DESIGN.md` §48.

**An overlay record is about a person, not a MaxPreps row (since 2026-12-05).** A record of
`data/<sport>/rosters-enrichment.json` joins the row its `athleteId` names while MaxPreps still has that row under
the record's `fullName`. When it does not (the coach re-entered the roster under new ids, MaxPreps corrected a
spelling), the record follows its `playerId` to the row the registry reads that person from
(`src/ingest/player-registry/overlay-join.ts`), and is read as before. A refresh therefore loses a record only when its person is
on no row of the team any more, or the row is now another player's: that is roster drift (`pnpm roster-drift`), as
before. `pnpm build-players` rewrites a followed record's `athleteId` and `fullName` to the row it is on now (a
refresh, which runs `--no-stamp`, leaves the file alone and the record keeps following). A record that joins no
row keeps its `playerId`: who it is about is still true. A new record needs only the `athleteId` and `fullName` of
its row; the build fills in the `playerId`. A record that named a "Player #12" stand-in follows its person only
onto a stand-in or a row MaxPreps now names the same way.

**A MaxPreps career page shows on the row of its career (since 2026-12-12).** A person's MaxPreps career page shows
only on a varsity row one of whose MaxPreps rows is of that career; a page of a career no row lists any more is
roster drift (`src/store/players/rosters.ts` `pagesForRow`). MaxPreps sometimes keeps one player under two careers, one a
sport (Gilroy's Hailey Moncada: field hockey under one, soccer under the other). Her field hockey career page is
hers, but no page of her soccer row, and neither a roster that dropped her nor a link that was never hers, so
`pnpm build-players` leaves it out of the soccer index (`careerOfAnotherSport` in
`src/ingest/player-registry/player-index-build.ts`: a career on one of her rows in another sport and on none in this one) and it
is no drift.

**Filed by person (since 2026-11-26).** What is known about a person beyond one roster row is filed under her
registry id, so it follows her from season to season, school to school, squad to squad and sport to sport:

| File | What | Shown on |
|---|---|---|
| `data/player-accounts.json` | her own recruiting pages, every sport's, each with the sports it shows her in and the research rounds that linked it (`linkedBy`) | her home row, in every build she is on |
| `data/<sport>/clubs.json` `memberships` | her ties to that sport's clubs (current, earlier, or not known to be current) | her home row |
| `data/commitments.json` | her college commitment, in any sport (each build's research round in `rounds`) | her home row when it is a varsity one, in every build she is on |
| `data/volleyball/club-people.json` | a volleyball club person's high school and commitment as her own pages give them, and rows of another club that are hers (`alsoOn`) | her rows on the club team pages, through `data/volleyball/club-player-index.json` |

Her *home row* in a build is her row on her team's varsity squad, else her row on its JV squad
(`data/<sport>/team-rosters.json`, "The rosters the pages read" above): a player a list names twice is one row, and a
player on a varsity roster shows nothing on the JV list. A person only a list that is not her squad's list of record
names has no row, so what is filed under her is kept and shown nowhere until a list of record names her.

Each build finds people on its rows through that file, which names every row by its person, and through
`data/<sport>/player-index.json`, which holds what the pages show of those people's recruiting pages and the people
something is filed under whom no roster lists any more; `pnpm build-players` writes both
with the registry. Run it after adding a record for someone new, as the tests say. Nothing filed by
person is ever re-keyed by hand: a roster refresh or a new season rewrites the index, and when a build retires an
id (two records found to be one person) it rewrites the person-filed files to the id that stayed. A person on no
row of a build this season (graduated, moved away, plays another sport) keeps her records, shown nowhere there:
that is not roster drift. One whose row this season a coach has since dropped (a stint the registry marks `gone`)
is: her club ties and commitment are reported by `pnpm roster-drift`, for a person to re-check. When a roster
refresh's rebuild re-keys a file filed by person (an id retired, or a name now spelled as the roster spells it), the
refresh commits it with the rosters and warns which moved (since 2026-12-01; it used to hold every roster of the
sport back instead). Previous schools are not shown on any page (owner's decision, 2026-11-26); previous
clubs are, as before.

**A refresh never holds data back silently.** Each refresh (`update-data.yml`, `update-data-<sport>.yml`) puts back
the committed copy of a file group its tests refuse (`scripts/refresh/restore-refused-files.sh`) or its registry rebuild refuses
(`scripts/refresh/refresh-player-registry.sh`), and commits the rest. That committed copy is the known-good one the site
keeps serving (git history holds every older one), and the run stays green so the rest still deploys. What tells a
person is an issue: `scripts/refresh/held-back-issues.sh` opens "Data refresh held back: <sport> <group>" with the failing
tests and the run, edits it while the group stays held back, and closes it with a comment once a run commits the group
again (since 2026-12-01; before, a green run with a warning annotation held the soccer rosters back for a week).

**The committed registry is the one the committed rosters and player stats build.** The soccer, basketball and
volleyball refreshes (`update-data-sport.yml`) rebuild `data/players.json` and the files written with it
(`scripts/refresh/refresh-player-registry.sh`) whenever a fetch changed a roster file or `data/<sport>/player-stats.json`: a
stat line can name a player no roster lists, and the build makes that player a record. Until 2026-12-20 only a roster
change rebuilt it (the Monday roster read), so a stats refresh that added a player left `main`'s registry behind its
stats, and every check that builds the registry and compares was red until the next roster change (basketball,
2026-12-20: three players, `tests/ingest/player-registry/club-people.test.ts`). When the registry is refused, the one group it is refused
over waits (the rosters, or the stats; both only when neither alone is the reason), and the registry committed is the
one built over what is left. The same holds when the refresh gate puts a group back (`scripts/refresh/restore-refused-files.sh` makes
the registry the one the files left build, `--sync`) and when `main`'s curation changed under the run (the Push
step). Field hockey's refresh (`update-data.yml`) has its own steps and does not rebuild the registry; its stats are
out of season until August 2027, and its rosters are read by hand (`pnpm fetch-rosters`, then `pnpm build-players`).

**Every high school player is a person.** Since 2026-11-26 a school's own varsity list (otherRosters `listed`:
Marina, Newport Harbor) is read into the registry too, so a listed player has an id like any other. Players on
club rosters alone (`data/soccer/club-rosters.json`) are not people here, except volleyball's: since 2026-12-14 every
player of an NCVA league roster whose row no club tie cites is a *club person* (level `club`, identifiers of kind
`club-roster`, `counts.clubOnly`; DESIGN §47), built after the school players and appended to them, so the school
resolver never reads a club row. The rows of one club under one name are one person across the club seasons unless a
season lists the name twice or two age groups admit no class in common; two clubs' rows are joined only by hand
(`alsoOn`). A club person whose rows a new club tie cites hands her id to that school player as a former id. The
weekly club roster check commits the kept copy alone: the club people follow it at the next `pnpm build-players`.

**Changing schools.** A name is never joined across schools by rule. `review` lists a `possible-transfer` (one
name at two schools, never in the same season, with class years each school's seasons can hold); a person answers
in `data/player-identity.json` with `sameAs` (the earlier school's name to the later one's career, or with `isTeam`
to a name on the other school's lists) or `notSame` with `otherTeam`. Three were answered on 2026-11-26 (Kiley
McGibben, Sacred Heart Prep to Menlo; Thais Ross, Los Altos to Mountain View; Ella Claveran, Presentation to
Mitty); four are left (Josiah Olmos, Derrick Jones, Esha Singh, Reagan Connors). Since 2026-12-06 a `sameAs` to a
career also reaches a player whose old school has dropped her row (nothing lists her there any more, so there is no
row to join): the previous registry's record of her goes to the career's player, her stint at the old school kept
and marked `gone`, one id kept and the other a former id (Brandon Medrano, Soledad to Salinas, the owner's decision).

Players are matched on MaxPreps' career id, or on an identical name inside one team, and never on a
nickname or a near spelling: those, and anything else the rules would not decide alone, are listed under
`review` in the file. The 87 look-alike pairs of the first build were answered on 2026-11-14 (85 joined, 2
kept apart); the 28 items left were joins and splits a rule already made, listed to be checked. Adding girls volleyball the same day brought the list to 65, and its schools' own JV lists to 76: those were answered on 2026-11-16, and the questions left by later builds on 2026-11-22, with the cross-sport nickname pairs no rule lists (Kat / Katarina Smith). The questions of the 2026-12-15 build were answered that day by judgment, at the owner's request, each answer saying so; left open are five possible transfers between schools, which no source settles. Camila / Camilla Ulloa of Cristo Rey San Jose, one player by every sign but with two claimed MaxPreps career pages, waited for the owner's later decision that a person may have several ("Several pages on one site"). The answers go in `data/player-identity.json` (each with its reason), never into
`data/players.json` by hand: `sameAs` for a pair that is one player, `notSame` for a pair that is two.
Deleting a `sameAs` entry undoes the join on the next build that still reads that season's files. After a
rollover it does not (a carried-forward season is kept as it was): `docs/DATA-SOURCES.md` §1.1 (m) gives
the way back, from the registry file as it was before the join. Deleting a `notSame` entry puts the pair
back on the review list.

Last season's players come from MaxPreps' stat sheets, which are not rosters (a sheet lists only the
players a coach entered a line for):

```bash
pnpm fetch-prior-players                    # data/field-hockey/prior-players.json: one stat-sheet read per registry team
SCVAL_SPORT=soccer pnpm fetch-prior-players # data/soccer/prior-players.json; likewise basketball
pnpm fetch-prior-players --fixtures <dir>   # offline, from stats-<slug>.json captures
```

Run it once a season, after `pnpm fetch-prior-season` (the season id comes from its file). MaxPreps'
edge refuses some of these reads with an empty 403; the script keeps what it read, exits 1 while any team
is unread, and a later run asks only for those. 18 teams were still unread on 2026-11-14
(`docs/DATA-SOURCES.md` §1.1 (l2) lists them).

## Next-season bootstrap

MaxPreps' season ids are **never hardcoded into more than one place** — they live in
`FIELD_HOCKEY_GIRLS_SEASON` in `src/catalog/sports/field-hockey.ts` (`src/catalog/sports/current-season.ts` derives its constants from
it, and `tests/catalog/sports/sports.test.ts` pins each value), and the MaxPreps league ids (and every other league fact) in `lib/league-config/`; both
are re-asserted on every `fetch-data` run. The season ids are global, but **MaxPreps' league ids change
every season**: the nine leagues have 15 divisions and 14 MaxPreps league ids, because the San Diego
Section's Valley division has no MaxPreps table (`maxprepsLeagueId: null`); the independents' group
is a sixteenth division with none either. When the season rolls over:

```bash
pnpm discover-season
pnpm discover-season --ssid <sportSeasonId>   # pin explicitly if needed
pnpm discover-season --help                   # usage; makes no request
```

`scripts/season/discover-season.ts` reads the new `sportSeasonId`/`allSeasonId`/`genderSport`/
`teamLevel` from MaxPreps' state hub page, resolves each division's league id through
`team-context/v1` on one representative team per league division (15 teams) and on each of the three
independents (each sits alone in its own all-sports league, so the script lists their leagues and asks
for a check by hand that each is still its league's only field hockey team), asserts they agree with
`leagues/{id}/v1`, reports whether a member of a null-table division (Valley) now carries a league,
and prints a diff against the season constants and `lib/league-config/` plus a
ready-to-paste constants block. **It never writes a file** — a human reviews the diff and edits
`FIELD_HOCKEY_GIRLS_SEASON` in `src/catalog/sports/field-hockey.ts` (and the values `tests/catalog/sports/sports.test.ts` pins)
and `lib/league-config/`, because a wrong season id would silently publish last
year's table under this year's URL. The official schedules, by-laws and fixture files are
re-transcribed by hand each season (see `docs/DATA-SOURCES.md`). So are the JV season id
(`jvSportSeasonId` in `src/catalog/sports/field-hockey.ts`, which `discover-season` does not print) and the
postseason pieces: the MaxPreps tournament page's path (`ccsBracketPath` in `src/catalog/sports/field-hockey.ts`),
the CCS tournament and division bracket ids (`CCS.tournament` in `src/catalog/leagues/config/sections.ts`, from
that page's URL keys), and two new owner files, `data/field-hockey/ccs-bracket-<year>.json` and
`data/field-hockey/sds-brackets-<year>.json`, which the imports in `src/store/postseason/ccs-bracket.ts` and
`src/store/postseason/sds-brackets-file.ts` name (see "Postseason bracket files").

Once a season is finished, its final standings are only available from each league's own
end-of-season documents (a MaxPreps league URL's year segment is cosmetic and always serves the
current season). `pnpm build-history` was run once, by hand, after 2025-26's were published, and generated
`data/field-hockey/history-2025-26.json` (`data/<sport>/history-2025-26.json` with `SCVAL_SPORT` set to soccer,
basketball or volleyball; the VAL build's archive is not this script's, which refuses that build). The script is
2025-26's: its inputs and its default output name that season, so another season's archive needs both changed
(`--out` only moves the file). SCVAL from the two PDFs on `https://www.scval.com/standings/`, BVAL
from the Google Sheet and the two all-league documents linked from `https://bval.org/standings/`
and `https://bval.org/all-league/` (`pnpm build-history --from tests/fixtures/scval --bval-from
tests/fixtures/bval --retrieved-on 2026-10-03` rebuilds the committed file offline; `--retrieved-on`
is required with `--bval-from`). The script validates the result against the schema in `src/domain/history/history-schema.ts`
and writes nothing if it fails or any school does not resolve. It is a record-only file (final W-L-T, and BVAL's overall record, as published; no
recomputed points, since neither source has game-level data to recompute from), has one entry per
league (`available`, or `unavailable` with the reason: PCAL, MCAL, EAL, Sunset, City, North County,
Metro and the independents for 2025-26), and is committed
to the repo, not regenerated by the cron.

### Rolling a build to a new season

Each build rolls on its own: field hockey and volleyball in August, the winter builds in November. Nothing has rolled
over yet, so the steps below have been checked by tests, not by a real rollover.

A season's years are written in one place per sport, the season object (`FIELD_HOCKEY_GIRLS_SEASON` in
`src/catalog/sports/field-hockey.ts`, and `SOCCER_GIRLS_SEASON`, `BASKETBALL_BOYS_SEASON`, `VOLLEYBALL_GIRLS_SEASON` and
`VAL_SOCCER_GIRLS_SEASON` in the same folder): `year` ('26-27') is the season, `archive` ('2025-26') the finished
season the archive page shows. `src/catalog/sports/current-season.ts` derives every label, id and the archive's address from the build's
object, and `src/catalog/sports/all-seasons.ts` computes what is named after a season from any sport's.

1. **Change the season object**: `year`, the MaxPreps ids (`pnpm discover-season` prints field hockey's paste block;
   see above) and the label. Leave `archive` alone until step 6.
2. **The home page** (volleyball only; the rollover of August 2027). Since December 2026 volleyball's `/` is the
   club season's hub, not the score view (DESIGN §40). In the commit that makes step 1:
   - set volleyball's `SPORT_HOME` to `'scores'` in `src/catalog/sports/current.ts`, and volleyball's entry of
     `COMMITTED_HOME` in `tests/site/prefs/home-switch.test.ts` to the same. That entry is the one test line that names the
     committed value: every other test of the switch forces it (`tests/support/home-build.ts`), so both states stay
     tested. With the word in `current.ts`, `/` is the score view again, the header loses "Club season" and the
     More sheet its first row, `/schedule`'s canonical address is `/` again and "Find your team" is back on `/`.
     `/club-season` stays a page at its own address (`SPORT_FEATURES.clubHub`), linked from `/club-calendar`;
   - delete `tests/site/shell/sitemap-club-home.test.ts`, `tests/fixtures/volleyball/sitemap-before-club-home.json` and that
     file's section of `tests/fixtures/volleyball/README.md` (the folder's history fixtures stay). They hold every
     address of the 2026-27 build to its page across the December switch, and that season's days, games and
     archive address leave the build in steps 6 and 9, so the test fails at the rollover whatever the switch says.

   To make the club season the home page again, set the two words to `'club-season'`. Nothing here decides when.
3. **Run `pnpm exec vitest run tests/architecture/season-names.test.ts`.** It fails at each place that still names the old
   season, and those are the next steps.
4. **The bracket files.** Add `data/<sport>/ccs-bracket-<year>.json` and `sds-brackets-<year>.json` for the new year
   (an empty bracket until the section publishes one: see "Postseason bracket files"), delete the old year's, and
   change the two imports of the sport in `src/store/postseason/ccs-bracket.ts` and `src/store/postseason/sds-brackets-file.ts`.
   The pages' files are static imports, because a Worker has no filesystem and a bundler needs the name spelled out.
5. **The leagues' schedules.** A league's transcribed schedule is `data/<sport>/official/<league>-<year>.json`. The
   path is computed (`officialSchedulePath`), in the league's config and in the script that writes the file, so
   after step 1 both name the new year's file; until it is written a refresh marks those divisions degraded and carries on. The documents are transcribed by
   hand each season: the builders (`scripts/season/build-official-fixtures.ts`, `build-scval-basketball-fixtures.ts`,
   `build-scval-volleyball-fixtures.ts`, `build-bval-winter-fixtures.ts`) still name their source captures, each
   document's hash and its date corrections, which are that season's. Delete the old year's file once the new one
   is written.
6. **The archive**, when the finished season's standings are published: `scripts/season/build-history.ts` and its inputs
   (`src/ingest/sources/scval/schedule-grid.ts` `SCVAL_HISTORY_PDFS`, `src/ingest/sources/bval-sheet.ts` `BVAL_SEASON_SHEETS`,
   `scripts/lib/history-*.ts`) name the season they read and need that season's documents. Write
   `data/<sport>/history-<season>.json` and `history-brackets-<season>.json`, delete the old pair, change the
   sport's imports in `src/store/history/history.ts`, and set the season object's `archive`. The page is
   `app/history/[season]/`, so its address follows `archive` (`/history/2026-27`), and every link to it reads
   `ARCHIVE_PATH`. Two gate scripts cannot import that and write the address out: `scripts/checks/a11y-axe.mjs` and
   `scripts/checks/smoke-server.sh`. The archive holds one season: the old address becomes a 404. In the volleyball build
   the NCVA event files move with it: `src/domain/club-season/ncva-events.ts` names each event by season slot (`current`, `archive`), so
   each entry's `eventId` is changed to the event its slot names in the new season, the files are fetched under
   their new names and the old ones deleted. A plain `pnpm fetch-ncva` reads only the `current` entries, so the event
   just archived is fetched by name, `pnpm fetch-ncva --event power-league --season archive` (each `archive` entry's
   key), and the new current event by the plain `pnpm fetch-ncva` once its results are public (until then it writes
   nothing). Nothing imports them, and step 3's test lists the names `seasonFileNames` computes.
7. **The season's dates and league facts**: each section's `seasonWindow` and key dates and each league's config
   (`lib/league-config/**`; MaxPreps' league ids change every season), and the refresh workflow's months and, for
   field hockey, `SEASON_START` / `SEASON_END` in `.github/workflows/update-data.yml`, which
   `tests/operations/workflows.test.ts` holds to the config's window. The fixture ledgers (`src/domain/corrections/`) hold one season's
   games and are checked against the window as they load, so empty them with the window.
8. **Last season's results**, `data/<sport>/prior-season.json`: the ratings' starting point. `pnpm
   fetch-prior-season` reads it from MaxPreps for the four builds MaxPreps carries; the VAL's file is an empty
   placeholder, and the script writes nothing in that build.
9. **The snapshot** needs no step. `data/<sport>/snapshot.json` holds one season. The first refresh after step 1
   finds the finished season's file there, sees that its `season.year` is another season's, and starts from
   nothing (`src/ingest/pipeline/run-files.ts` `readPrevious`); the bootstrap step still aborts rather than write a season
   whose ids are not the constants'. The finished season's file is then left only in git history: copy it aside
   first if a later page is to read it.

What the test in step 3 does not find, because it is a season's own research and not a name: the JV season id and
the tournament page's path in the season object, the CCS bracket ids in `src/catalog/leagues/config/sections.ts`, the
festival and upcoming-event configs (`lib/festival/`), the club-roster scripts' season constants (the fetch's
`LEAGUES`, and so the weekly roster check's December dates, which fire on whatever weekday they fall until the league
list is rolled), and volleyball's home page switch and the sitemap fixture of step 2. **Rolling volleyball's `LEAGUES`**
drops a league whose teams the committed copy lists, so the weekly roster check refuses every refresh after it as short
until a person refreshes by hand once and commits the copy ("The weekly volleyball roster check", "When a refresh is
refused": the commands are there and in the issue).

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
  follow BVAL's four divisions (it has no Almaden Valley table, and puts Gilroy and Oak Grove in other divisions),
  and it keeps three teams in no league (Mt. Pleasant in basketball, Gilroy and Willow Glen in girls soccer). Each
  division's `knownCause` says so on /standings.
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
  MaxPreps lists Woodside in its Ocean basketball table (`maxprepsMissing`, `maxprepsExtraRows`). El Camino of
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
  statewide namesakes (`STATEWIDE_AMBIGUOUS` in `src/ingest/sources/sblive/games.ts`), which resolve by id alone.
- **Last season**: /history/2025-26 has the PAL's 2025-26 standings (both sports) and the WCAL's and the WBAL's boys
  basketball standings, varsity and JV, from each league's own documents (see "PAL, WCAL and WBAL last season in the
  winter builds"). The SCCAL's card says it publishes no standings (`sccalNoStandings` in `scripts/season/build-history.ts`).
- **Snapshots written before a league was added** load through `addConfiguredLeagues`
  (`src/domain/snapshot/snapshot-migrate.ts`), which now also takes the CCS berth table afresh from config, so the first
  refresh after this change carries the previous snapshot instead of starting from nothing.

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
  CCS points and the coin flip are not computed). MaxPreps' PCAL tables follow an older alignment in most divisions
  (`maxprepsMissing`, `maxprepsExtraRows`, `knownCause`). The field hockey registry's slugs are kept for the schools it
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
  hockey's alone (see "JV games"), and soccer's old York JV addresses redirect to Santa Catalina's (`src/store/redirects/jv-games.ts`).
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
  Oakwood and Trinity Christian (basketball) to the statewide namesakes (`STATEWIDE_AMBIGUOUS` in `src/ingest/sources/sblive/games.ts`).
- **Last season**: neither league publishes standings (pcalathletics.org lists division champions, through 2024-25;
  the PSAL's site lists champions and all-league teams), so /history/2025-26 marks both unavailable, with what was
  checked (`pcalNoStandings`, `psalNoStandings` in `scripts/season/build-history.ts`).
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
    of 12 games. Both run Dec 7 to Feb 11-12. Tables are ordered on the share of games won (Part I §31(B)). Eight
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
    division (`unbracketedQualifiersOf` in `src/catalog/leagues/leagues.ts`, `assertLeagues` 2b).
  - `published`: the field and format as the AAA states them. The team page's postseason line and the /playoffs
    sentence use it in place of "the top N schools".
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
  came later (see "CCS independents in the soccer build").
- **si.com**: every new team's si.com team id and JV page (`src/domain/levels/jv-teams.ts`) were read 2026-12-07 through
  si.com's team search by name and city.
  - si.com has no team for Calvary Christian Academy or Chesterton Academy (`noSblive` in `tests/support/sblive-winter.ts`).
  - The independents have no si.com league (`leagueSlugs: []`).
  - Marshall, Washington and Burton join the statewide namesakes (`STATEWIDE_AMBIGUOUS_NAMES` in
    `src/ingest/sources/sblive/games.ts`).
- **Hudl**: the new teams were searched as in docs/DATA-SOURCES.md §1.12a (2026-12-07). Burton's, Lincoln's,
  Mission's and Washington's varsity boys basketball pages are linked. Every other team is listed in `unmatched`
  with the reason.
- **Last season**: the AAA's 2025-26 varsity standings come from cifsf.org's standings page, read through the JSON
  the page draws them from. They are transcribed into `data/{soccer,basketball}/official/aaa-2025-26.json` and
  built like the PAL's (`src/ingest/history/league-documents.ts`).
  - The page prints no rank, so rows with the same league record share a place.
  - Its one boys basketball "JV" table repeats varsity records row for row, so no JV table is kept.
  - The CCS independents' 2025-26 card is unavailable: MaxPreps listed seven of them as "Freelance" and Chesterton
    in no league (`ccsIndependentsNoTable` in `scripts/season/build-history.ts`).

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
- **Recruiting** (2026-12-15, the rules of "Girls soccer and boys basketball: recruiting"). Luis Valdez has no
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
  PCAL Santa Lucia table with one game (`ccsIndependentsNoTable` in `scripts/season/build-history.ts`).

### WCAL and WBAL in the soccer build

The soccer build also covers the West Catholic Athletic League and the West Bay Athletic League (owner request,
2026-11-14); the basketball build has had them since 2026-11-21 (see "PAL and SCCAL in the winter builds"). The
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
  page says it "publishes no schedule" (`publishesNoSchedule` in `src/catalog/leagues/leagues.ts`).
- **Castilleja has no JV team** (the WBAL's JV Foothill table lists six schools), and MaxPreps answers its JV
  roster address with another season's page, so `pnpm fetch-rosters --level jv` records an error for it and exits 1;
  the refresh job's roster step is not fatal.
- **MaxPreps** keeps Presentation's girls soccer team in no league, so its West Bay Foothill table has six rows
  (`maxprepsMissing`); its WCAL and West Bay Skyline tables match the leagues'.
- **Last season**: /history/2025-26 has both leagues' 2025-26 final standings and all-league teams, from their own
  documents (transcribed 2026-11-16; see "WCAL and WBAL last season"). Until then both cards were marked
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
  documents (transcribed 2026-11-16; see "WCAL and WBAL last season").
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
- **Recruiting** (since the same day): the 100 teams were swept for recruiting pages, clubs and commitments; see "Girls volleyball: recruiting".

### Last season's standings in the soccer and basketball builds

`SCVAL_SPORT=soccer pnpm build-history` (or `basketball`, or `volleyball`) writes `data/<sport>/history-2025-26.json`:
SCVAL's entry, BVAL's marked unavailable (above), and in the soccer and volleyball builds the WCAL's and the WBAL's
(see "WCAL and WBAL last season"). SCVAL's comes from two inputs (`src/ingest/history/scval-documents.ts`):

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

### PAL, WCAL and WBAL last season in the winter builds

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

### WCAL and WBAL last season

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

### Last season's CCS and CIF State brackets in the soccer, basketball and volleyball builds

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

### Every CCS division and NorCal regional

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

Last season's results seed the Elo rating (see "How Elo ratings are computed"), and unlike its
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
is in the player registry, and afterwards `pnpm fetch-prior-players` for its stat sheets (see "The player
registry").

It writes every final between two registry teams, nothing else, and writes nothing at all if a
feed fails, a live row is dated outside the season, or two teams' feeds disagree on a game (a
deleted row dated outside the season is listed and counted as deleted instead). Behind a
proxy that Node's fetch does not read, run it with `NODE_USE_ENV_PROXY=1`.

### School mascots

Every team's tile is its MaxPreps mascot, self-hosted in `public/mascots/` (a square WebP per
school for every tile size at 1× and 2×, 20–128px, so none is resampled by the browser; DESIGN §12.4),
so no page loads an image from another site. Where MaxPreps'
mascot is too small or distorted to draw well, `SOURCE_OVERRIDES` in scripts/season/fetch-mascots.ts takes
the same mark from a better source instead: the school's own site for Monta Vista (whose MaxPreps
mascot is a 68px gif), Lassen, Mira Mesa, Redwood and Saratoga, plus Patrick Henry's crest (the
emblem the school uses on its site and social media), and SBLive/SI for Rancho Bernardo, La Costa
Canyon, Marina, Live Oak and Huntington Beach. Three of the five schools only the soccer and basketball
registries hold are overrides too: Mountain View from the school's own site (MaxPreps' helmet is a
screenshot with a frame around it), MacDonald from Santa Clara Unified's site (MaxPreps' is a screenshot
of an image search; the district's is the condor without the wordmark), and Wilcox from the head of the
school's own basketball schedule (MaxPreps' is a small JPEG blown up). That schedule is a Google Doc
with no image address that lasts, so its logo is kept in `scripts/season/mascot-sources/wilcox.png` and the
override names the file. Gunn's and Milpitas' are MaxPreps'. BASIS Independent Silicon Valley's is the owner's
choice: its athletics department's "BISV Athletics · Bobcats" roundel, the profile picture of @bisv.athletics on
Instagram, whose image addresses expire, so it is kept in `scripts/season/mascot-sources/basis-silicon-valley.png`.
Chartwell's and Monterey Bay Academy's, which MaxPreps and si.com have no logo for, are from the schools' own sites:
Chartwell's athletics roundel, and Monterey Bay Academy's seal, an all-white SVG the override draws on the site's
navy (`#003349`, its `background`).
The files are committed, not refreshed by the cron. Run `pnpm fetch-mascots` when a team joins a
registry (`tests/catalog/schools/mascots.test.ts` fails until its tiles exist, for every sport's registry) or a school
changes its logo:

```bash
pnpm fetch-mascots                       # all 102 teams
pnpm fetch-mascots --only los-altos      # one team (repeatable)
pnpm fetch-mascots --dry-run             # fetch and process, write nothing
SCVAL_SPORT=soccer pnpm fetch-mascots --only gunn   # a school only the soccer and basketball registries hold
```

## How standings are computed

Every table is ordered by 3 points for a win, 1 for a tie and 0 for a loss. The five NorCal leagues
award those points themselves (the EAL uses them to decide its title and publishes no standings, so
this site extends them to the table and says so). The four Southern California leagues publish no
points rule, no standings and no table order that we could find, so the order is this site's own
3-1-0 points and every page says so (`orderScope: 'site'`). SCVAL, BVAL, PCAL, MCAL and the Sunset
can end a league game in a tie; the EAL and the San Diego Section decide a level varsity game by
1 v 1s or a shootout. Every final carries a recorded result (`Game.result`: the winner, how the game
ended, how certain the record is and what it rests on), decided in `src/domain/results/result.ts` from MaxPreps'
score and flags, the differing scores si.com and cifsshome.org carry, the San Diego Section's bracket sheet
each team's own box score, and the cited corrections in the fixture ledger’s result (src/domain/corrections/). Every source is
wrong now and then, so they are weighed: where two agree on a score that is not MaxPreps' and nothing
defends MaxPreps', theirs is published. A game an official source has and no feed lists is still on
the schedule: a league fixture no source has (`src/domain/results/fixture-games.ts`), and games recorded from a
section's listing or the owner's report (the fixture ledger’s listings, src/domain/corrections/), each without a score where none is
published. The score shown is always the score in play,
with a shootout tally kept apart: a postseason or tournament game MaxPreps lists as level with one side
marked the winner counts as that side's win, and a second source's score that is the level score with a
shootout added gives the tally (docs/LEAGUE-RULES.md, "How a game's result is read", has every case in all
three sports). They differ in the tiebreak chain, in how a tie among three or more
teams is worked through and in the postseason, so every rule is data in `lib/league-config/` (with the
by-law citation next to it) and one engine in `src/domain/standings/engine.ts` runs them. Only games that count
toward a division table count: a team's non-league and postseason games never do. The full rules,
with citations, are in `docs/LEAGUE-RULES.md`; the site prints them on `/about#rules-<league>`.

### SCVAL

Per the **SCVAL Field Hockey By-Laws 2026-27, Article VI** (verified copy in
`docs/BYLAWS-2026-27.md`; implementation in `src/domain/standings/engine.ts`):

- **§1** — double round robin; only games between two members of the *same* division count
  toward the division record.
- **§2** — **3 points for a win, 1 point for a tie.** Standings order by total points. A tie at
  the top of a division means co-champions.
- **§3-§6** — if teams are tied on points, work through the tiebreakers **in order, restarting
  from §3 once any team is broken out**: (§3) better head-to-head record among the tied teams;
  (§4) more wins in division play; (§5) fewest goals allowed among the tied teams' head-to-head
  games; (§6) goal differential among those same head-to-head games.
- **§7** — if still tied, the by-laws call for a coin flip. This site cannot compute that, so
  those teams **share a place** with a footnote citing §7, rather than guessing an order.

**Article VII** governs CCS qualification: places 1-3 in each division are automatic qualifiers;
4th place plays a play-in game (Oct 30) for the SCVAL's 7th auto-qualifier slot; the play-in
loser and both divisions' 5th-place teams go to CCS for at-large consideration; 6th and below are
out. The `/playoffs` page labels every row with its by-law citation. The #1-#3 crossovers (Oct 29-30, read
from a two-day window because the schools moved two of them a day early) are for CCS seeding, not
qualification. Once a play-in or crossover is final the site reads it (2026-10-30): the play-in's winner
"Won the play-in" ("an automatic CCS qualifier"), its loser "Lost the play-in" ("SCVAL submits the loser for
at-large consideration"), a crossover's result appended to both teams' lines; a team of 6th or lower reads "No
automatic berth; at-large berths are the CCS committee’s call." and no crossover sentence.

### BVAL

Per the **BVAL Field Hockey By-Laws (rev. 8/13/24)**: a home-and-home double round robin inside
each division (Mt. Hamilton and Santa Teresa, 10 league games a team), 3 points for a win and 1 for
a tie (§6a), standings in the order of points, and a tie at the top is co-champions of the
division. Ties on points: (§6b) head-to-head, and with three or more teams level a 3-1-0
mini-league among them; (§6c) more division wins; (§6d) head-to-head goal differential; (§6e)
fewest goals allowed in division play; (§6f) a coin flip, which this site cannot compute, so those
teams share a place. A multi-team tie is resolved one place at a time: the first place is decided,
then the chain restarts among the rest. The CCS ladder (§7a): Mt. Hamilton 1st-3rd are BVAL #1-#3;
Mt. Hamilton 4th plays at the Santa Teresa champion on Sat Oct 31 for BVAL's 4th berth; BVAL holds
4 of the 16 CCS berths. Once that play-in is final its winner reads "Won the play-in" (BVAL's fourth
automatic CCS berth) and its loser "Lost the play-in" (no automatic berth remains; BVAL's by-laws submit
no one for at-large), and the play-in card names the winner (2026-10-30). Which games count comes from BVAL's
official schedule, not from MaxPreps' league flag.

### PCAL

Per the **PCAL Sports Rules — Field Hockey (Jan 2022)** and the **PCAL By-laws (rev. May 2025)**:
one division, a double round robin in 2026, 3 points for a win and 1 for a tie (Rules §1.7),
standings in the order of points, two teams level at the top are co-champions and three are
tri-champions (By-laws §22.3). PCAL's by-laws break ties only for the two automatic CCS places
(§23.3): a tie whose points start at 1st or 2nd is worked through head-to-head (three level: the
three-way head-to-head, then a two-way among those still level), then, for 1st, the record against
each lower-placed team in standings order, and for 2nd the record against each higher-placed team
from the champion down and only then against each lower-placed team; what is left would be settled
by a coin flip or blind draw, which this site cannot compute. A tie for 3rd or lower has no rule and
is shown level. The top two are automatic CCS qualifiers (Rules §1.8.1; 3rd and lower may apply for
at-large under By-laws §23.4); PCAL holds 2 of the 16 CCS berths.

### MCAL

Per the **MCAL Field Hockey Handbook (rev. 10/19/24)** and the **MCAL Tie-Breaking Criteria
(rev. 3/26)**: one division, a double round robin of 16 league games a team (§8a), 3 points for a
win and 1 for a tie, "the MCAL placement will be the order of team points" (§7a), and equal points
at the top are co-MCAL champions. Ties on points: (1) head-to-head winning percentage; (2) record
against the teams above the tie; (3) the spring draw numbers, lowest first. The last tournament
place (6th) is decided on the field instead: a play-in on Fri Oct 23 unless one team swept the
head-to-head 2-0, so the site leaves it shared until then. MCAL has no regular-season overtime. The
top six make the MCAL tournament (seeds 1-2 get a bye to the Oct 28 semifinals, quarterfinals Mon
Oct 26, final Fri Oct 30, 4 PM, moved from Tamalpais to Redwood High School, 395 Doherty Dr, Larkspur; adults $10,
students $5, pre-sale on GoFan, from the league's play-off sheet). Once it is under way the site reads the
results: who is in the final, who lost where (a team "lost", never "was eliminated"), and the champion, with the
regular-season points leader named MCAL Champion and a different tournament winner also receiving a pennant; a
level final with no W flag names no champion. The bracket marks each decided game's winner and reads the final
"3 Redwood at 1 Tamalpais", as the game page does, because the final's site is a finalist's field. The North Coast Section holds no field hockey
championship, so this is not a section playoff and no MCAL page describes CCS berths. With an
incomplete schedule MCAL's General Rules rank by winning percentage instead of points; the
standings page notes that.

### EAL

Per the **CIF Northern Section Field Hockey Guidelines 2026-28**: one division of six teams (Bella
Vista, Chico, Corning, Davis, Lassen, Pleasant Valley; §I), a double round robin of ten league games
each (§III.A.1), Aug 24 - Oct 28. 3 points for a win, 1 for a tie and 0 for a loss, "to determine
the League Championship" (§VII.C.2); the Guidelines give no rule for ordering the league table (the
§III.E.1 Super Regional seeding criteria are not applied here), so this site orders the whole table by
the same points and says that it is our computation, not a league ruling. A tie for first
means co-champions ("In the case of a tie, duplicate awards will be given", §VII.C), labelled "EAL
co-champions" only after the regular phase and with no EAL result missing; any other tie is shown
level, because the Guidelines break none. A varsity game that is level gets a 10-minute
sudden-victory period and then 1 v 1s until there is a winner (§VII.E.4): MaxPreps records a 1 v 1
win as a level score with a win flag for one team and a loss flag for the other (Chico 1, Davis 1 on
2026-09-28), and the site counts the flags and marks the game "SO". It does not show the 1 v 1
tally, and it shows MaxPreps' three-overtime record of the 2026-09-02 Pleasant Valley at Chico game as
MaxPreps has it, with a note that the EAL plays one overtime period. The postseason is the Super
Regional, Oct 30-31 (top six EAL/SRL schools, no format published, no NorCal or State path;
§III.E.1, §IV-§VI). The NFHS Network's CIFNS listing has its games at Pleasant Valley High School, Chico, on
Sat Oct 31 (streams 8:30 AM and 1:30 PM PT; there is no admission fee), and the `/playoffs#eal` card lists the
games by day, with the round from MaxPreps' location field, once MaxPreps has them (in 2025 they were entered the
day after); no pairings or bracket are drawn. The Guidelines' seeding text is quoted on `/about` and never applied. See
`docs/LEAGUE-RULES.md` for the clauses and `docs/DESIGN.md` §22 for what the site does with them.

### Sunset

The Sunset (the site calls it the Sunset field hockey league; MaxPreps and si.com call it "Sunset") is
a field-hockey-only grouping of eight Southern Section schools
(Chaparral, Edison, Fountain Valley, Great Oak, Huntington Beach, Marina, Newport Harbor and Temecula
Valley), not the all-sports Sunset League, which has different members. MaxPreps' 2024-25 and 2025-26
Sunset tables list these eight and two more, Bonita and Chaminade, which the site lists with the
LA independents (owner decision, 2026-10-06, below). No Sunset website, schedule,
standings or rules document exists that we could find. **Which games count:** one league game for each
pair of the eight, seven a team, Sep 15 to Oct 31 (the Section's last allowable contest), outside
tournaments (owner decision, 2026-11-14). All 28 pairs met outside a tournament, seven of them twice; for each
of those seven, cifsshome.org (where each school enters its own games) has the later meeting as "League" in
both schools' entries and the earlier one as "Non-League" in at least one, so the earlier meeting is a
non-league game (`rules.nonLeagueGames` in `src/catalog/leagues/config/field-hockey/sunset.ts`; its game page says so) and every
team has seven league games. The classification stays `membership` (as for the San Diego divisions; owner
decision, 2026-10-06): MaxPreps' flag does not decide, because it follows whichever scorekeeper entered the
game (it marks both Chaparral–Great Oak meetings, neither Fountain Valley–Marina one, and none of the Orange
County schools' games against each other except Edison's). Until 2026-11-14 every game between two of the
eight counted, which put Edison (10 games, 27 points) above unbeaten Huntington Beach (7 games, 21 points).
No schedule is published, so `gamesPerTeam` is null: GP is shown without "of N" and there is no games-left
or maximum-points column. **Points:** no league rule is published, so this
site applies its own 3-1-0. **A level game** stays level: the Southern Section's Blue Book adopts the
NFHS rules and says nothing on overtime. A game between Sunset teams has ended level (Fountain Valley
1-1 Marina, Sep 11; MaxPreps does not mark it as a league game) and a Sunset league game has been
decided in overtime (Great Oak 2-1 Temecula Valley, Oct 2), so each game is recorded as reported. **Tiebreaks:** none is published, so teams level on points share a place; teams
level at the top read "Sunset co-leaders" once league play is over. **Postseason:** the Los Angeles Field Hockey
Association's Tournament of Champions, Oct 22–29, the postseason for both the Sunset and the LA independents.
CIF does not run it: the Southern Section holds no field hockey championship (Blue Book 2026-27 Bylaws 2011.1
and 3500.2) and CIF no regional or state one. Its eight teams are five Sunset and three LA independents; a
Sunset team not in it ends its season with its last game. The site names it, lists its games on `/playoffs#toc`, tags them
`outside-tournament` and counts them in no table (`TOC` in `src/catalog/leagues/config/sections.ts`, DESIGN §24.13). MaxPreps' 2026-27
Sunset table lists three of the eight with Bonita and Chaminade, ordered by winning percentage, and
si.com's lists six of the eight with Bonita, Chaminade and two 0-0 rows; both are shown as informational
only, and Great Oak's Aug 27 win over Bonita, which MaxPreps marks as a league game, is not counted
here.

### LA independents

Five Los Angeles-area Southern Section schools in no field hockey league, grouped by this site as "LA
independents" (short name "LA", `independents: true` in `src/catalog/leagues/config/field-hockey/independents.ts`; the id and URL stay
`independents`). Glendora,
Harvard-Westlake and Thousand Oaks are the only field hockey teams in their all-sports leagues (the
Palomares League, League B and the Marmonte League on MaxPreps' 2026-27 team pages; MaxPreps' 2025-26
tables for those three leagues each list one field hockey team too). Bonita and Chaminade sit in
MaxPreps' and si.com's 2026-27 Sunset tables (as in MaxPreps' 2024-25 and 2025-26 tables), but MaxPreps
marks none of their nine 2026 games against the five Orange County Sunset teams as a league game, and
each plays every other independent home and away, so the site lists them here (owner decision,
2026-10-06). **Which games count:** every game between two of the five, whether or not MaxPreps marks it
a league game (it marks only Bonita's two games with Chaminade), outside tournaments and inside Sep 8 to
Oct 31 (`classification: 'membership'`, as the San Diego divisions). Nine of the ten pairs meet home and
away and Chaminade–Thousand Oaks three times, so `gamesPerTeam` is null and GP is shown without "of N".
The one game MaxPreps flags between an independent and a Sunset team, Bonita at Great Oak on Aug 27,
counts for neither table. **Points, ties:** no league exists to publish a rule, so the table is this
site's own 3-1-0 and teams level on points share a place ("LA co-leaders" at the top once the
season is over). Every page that shows the table says it is this site's count of the five's games
against each other (the division's note). **Postseason:** the Tournament of Champions (above),
shared with the Sunset; Harvard-Westlake, Bonita and Glendora play in it, and an independent not in it ends
its season with its last game, Oct 31 at the latest. No MaxPreps or si.com table groups the five; the site reads their team schedules, and si.com's
Sunset page and one-school league pages for backfill only. Their games count in the Elo fit and on the
SoCal school boards, the league-record board included: their table's games are their league record.

### San Diego Section: City, North County and Metro

The San Diego Section's 40 teams play in seven leagues, which the site shows as divisions of three
conferences (City: City Western, City Eastern; North County: Avocado, Palomar, Valley; Metro: Metro
Mesa, Metro South Bay), from the Section's 2026-27 League Alignment. No conference or league publishes
a schedule, standings or a points rule that we could find. **Which games count:** classification
`membership`. A game counts for a division when both sides are its members, neither row is a
tournament or postseason contest, and it falls inside league play (from each division's first game
between two members to Oct 30, the Section's last regular-season day), whatever MaxPreps' league flag
says. The flag misses many of them (Patrick Henry 0 of 10, San Pasqual 3, Vista 4, Mt. Carmel 4).
Every pair of division-mates is scheduled to meet twice on MaxPreps: 10, 10, 10, 12, 10, 8 and 6 games
a team. The exception, on 2026-10-05 (Pacific), is Metro Mesa's Bonita Vista and Helix, who meet once
(Oct 23), so unless a second meeting is added each plays a game short of the eight. A game
MaxPreps flags between two divisions of one conference (Mission Bay's five against City Eastern
teams) counts in neither table, with a note. **Points:** no league rule is published, so this site
applies its own 3-1-0. **A level game:** the San Diego Field Hockey Officials Association's 2026
procedures give a league, non-league or playoff varsity game a 10-minute 7 v 7 sudden-victory period,
then 1 v 1 shootouts, and credit the shootout winner one goal; they do not cover invitational
tournaments, and several tournament games between San Diego teams have ended level and stay level here.
MaxPreps often records a game outside a tournament as a level score marked W and L, with no tally. The
site counts the flagged team's win, for any two San Diego teams (the rule is the Section's, not a
conference's), shows MaxPreps' score with no decider tag, and never says a shootout decided the game:
no box score carries a tally, and si.com and the Section's power rankings both record Mt. Carmel–Poway
(Sep 11) as 2-0 where MaxPreps has 0-0 marked W and L (`SectionConfig.shootout.inference`
'unverified'; the EAL's is 'verified' by the 2026-09-28 Chico–Davis box score's "SO Win" column). The
rule is varsity only: a level JV game stays a tie. **Tiebreaks:** the Green Book leaves them to the Section's preseason
minutes, which are not published in a form we could read, so teams level on points share a place; the
league designates its own champion, and teams level at the top read "{conference} co-leaders" once
league play is over. **Postseason:** the San Diego Section playoffs, Nov 2-14, finals Nov 14 at La Jolla
HS (Green Book 2026-27 Bylaw 2000.1): Open 8, Division I 12 and Division II 12, placed by the Section
from its power rankings with no appeal. A designated league champion (not co-champions) is guaranteed
at least a play-in, and every other team's only route is selection. Round dates and the finals site come
from the Section's 2026 bracket sheet (`SDS_BRACKET_SHEET_URL` in `src/catalog/leagues/config/sections.ts`, read
2026-11-03; the officials' association's calendar lists Divisions I and II the other way round before the
finals), which `/playoffs` lists with links to the sheet, that calendar and the Section's field hockey page. Each team's playoff division (I or
II) is from the Section's 2026 Divisions sheet; the site projects no place and prints no seed word. From 2nd
place down the ladder reads "Placed by the Section" (badge "By selection"). Once the Section publishes its
brackets after the Sat Oct 31 seeding meeting; the owner transcribed them into `data/field-hockey/sds-brackets-2026.json` on
2026-11-03, and `/playoffs#sds-bracket` draws them, places as bare numerals, with MaxPreps' results joined to each card (see
"Postseason bracket files"). MaxPreps' San Diego tables do not
follow the alignment (it has no Valley table, files Metro Mesa's five teams under "Metro- South Bay",
and its City Eastern, Avocado and "Grossmont" tables each leave out or add teams), so every San Diego table is
labelled informational and the known cause is printed beside the comparison.

### Computed, not copied

Standings are always **computed from individual game rows**, not read off MaxPreps' own
`conferenceStandingPlacement`/points fields — MaxPreps' own arithmetic has shown internal
inconsistencies (see `docs/DATA-SOURCES.md` §7). MaxPreps' reported row is kept on every
`Standing` for cross-check and shown as a flagged mismatch (⚑) when it disagrees with the
computed one; see `/about`. A division whose MaxPreps table is known to differ (Santa Teresa
leaves out Prospect; PCAL's is missing games; MaxPreps orders MCAL and the EAL by winning percentage
and lists Red Bluff in the EAL; its Sunset table lists three of the eight, with Bonita and Chaminade; its San Diego tables do not
follow the Section's alignment) shows
the known cause beside the comparison instead of an alarm.

### Official schedules decide which games count

For BVAL, PCAL and MCAL a MaxPreps game counts toward the league table only when it matches a
fixture on the league's official schedule (same date and home/away, or the same pair moved within
two weeks), and never when MaxPreps marks it a tournament or neutral game or it is postseason play.
SCVAL keeps its own rule: MaxPreps' league flag, corroborated by the official PDF grid. The EAL has
no official schedule, so MaxPreps' league flag alone decides (a tournament or postseason game never
counts). The Sunset and the San Diego divisions have none either, and there division membership
decides, not the flag (see "Sunset" and "San Diego Section" above). Official league games with no counted result yet are listed under the table as
"missing", never counted; for the EAL, which has no official games to list, that means a game
MaxPreps marks as a league game, dated before today, with no counted result.

### si.com backfill (owner decision D2)

MaxPreps is the primary source and is published as MaxPreps has it. High School on SI (si.com) may
fill in only these cases, each marked on the page ("score via si.com", with a † on the table row
that includes one) and listed on `/about#backfills` with both values and the rule that applied:

1. MaxPreps has no game at all for an official league fixture that has already passed, and si.com
   has that same game as a final.
2. MaxPreps has the game but no score (score not reported) and the date has passed, and si.com has
   a final for it.
3. MaxPreps' row is clearly wrong, in one of three mechanically detectable ways: its win/loss
   flags contradict its own score; its date is more than a week from the official one while si.com
   has the game final on the official date; or it shows a 0-0 tie in a league with no overtime
   while si.com has a decided final the same day. si.com's score is published and MaxPreps'
   value is recorded. A level si.com score between two EAL teams, or two San Diego Section teams,
   is never used for any of these, because si.com does not say who won the 1 v 1s or the shootout.

If both sources have a score and neither of those holds, MaxPreps stays and the disagreement is
published. si.com is never used for which division a team is in, for records or for standings
order, and a game counts only when both teams are matched by si.com's own team ids, never by name
alone. A MaxPreps game that later appears for a filled fixture takes over, and the old si.com game
page becomes a link to it. `--no-sblive` turns the whole thing off. The exact rules are in
`docs/DATA-SOURCES.md`.

## How Elo ratings are computed

Each team's Elo rating (`src/domain/ratings/ratings.ts`, DESIGN §20) is on its team page behind a closed "Elo
rating" disclosure under the stat tiles (`#elo`), kept low on purpose so a family checking its
team meets the record first, and the ten highest in each region are a board on `/leaders`
(`#elo-rating` for NorCal, `#elo-rating-socal` for SoCal). The ratings are on one scale across all
nine leagues and the five independents: there is one fit, over both regions, and each board takes its region's rows from it. It is in Elo points (1500 is the average
rated team, and a team 400 points higher is about a 10-to-1 favorite) but it is not computed game
by game: classic Elo moves two ratings after each game, which over one season of about ten games a
team leaves it mostly where it started. Instead every final between two of the 102 teams is fitted
at once, at every build, starting from last season's:

- **The fit.** The strengths for which `home − away + home edge ≈ goal margin` holds best over the
  whole season, by least squares, with each margin capped at 5 goals (a score run up past five
  earns nothing more). The home edge applies only where a game has a host, and it is never less
  than +2 Elo: a few early road wins can otherwise fit a negative one, which reads a tie at home
  as the host's better result. Because the season is
  fitted as a whole, a win over a strong team counts for more than the same win over a weak one,
  and a team's rating can move on a day it did not play, when an opponent's later results show it
  was stronger or weaker than it looked.
- **The start.** Each team starts the season from its rating over last season's finals
  (`data/field-hockey/prior-season.json`: every 2025-26 final between two of the 102 teams, 935 of them, from
  MaxPreps: 412 between NorCal teams, 512 between Southern California teams and 11 between the
  regions; 40 involve an independent. One MaxPreps row, a no-time duplicate of Helix's Oct 18 win
  over Patrick Henry, is left out by name: `PRIOR_EXCLUDED_CONTEST_IDS`), carried over in full. That start counts for one game: it decides the first weeks and
  fades as the season's own results come in. A team with no result yet this season is shown at its
  start, as "preseason".
- **How well it predicts.** (Measured over the 43 teams of the four leagues covered on 2026-10-02,
  before the EAL joined.) Replaying a season day by day, each day predicted from only the games
  before it: seeded from 2025-26, 2026 through Oct 2 picked the winner of 89% of the games that had
  one (79% unseeded) and missed the capped margin by 1.76 goals (2.37); 2025-26 seeded from 2024-25
  picked 88% (84%) and missed by 1.61 (1.97). Carrying 85-115% of last season over, at a weight of
  half a game to three, scored about the same; a team's strength over one full season and the next
  correlates at 0.89.
- **The scale.** Elo = 1500 + 175 × (strength in goals − the average). 175 points a goal is the
  value that best fits Elo's own expected-score curve over those 564 replayed predictions:
  favorites by 100-200 points scored 69% (Elo expects 70%), by 200-300 80% (81%), by 400-600 97%
  (95%).
- **What counts.** Every final between two of the 102 teams, league or not, postseason included,
  with its published score (a si.com backfill too). Forfeits, finals without a score and games
  against schools outside the nine leagues and the five independents are left out, last season's included. The fit uses goals,
  so an EAL game decided on 1 v 1s, or a level San Diego game MaxPreps marks W and L, counts as level
  there.
  The model's constants (the 5-goal cap, the one-game weight of last season, 175 points a goal) were
  set on NorCal seasons and have not been tested on Southern California's.
- **The board.** A team needs half the median team's counted games this season, in its own region,
  to be on that region's `/leaders` board; below that its team page shows the rating as provisional.
  Unlike the record boards, the median counts every rated team, those that have not played yet
  included, and there is no 1-game floor. Nor is there any minimum until the median rated team has 6
  counted games (owner decision, 2026-12-03, raised from 4 to 6 on 2026-12-11, in every sport): until then the minimum is 0 and the board
  ranks every rated team, last season's starts included ("Preseason ratings included"). The Elo-adjusted boards still need at least one counted game. A team page names its place only when the board lists it (the top 10).
- **Known soft spot.** MCAL links to the three CCS leagues through few games (nine in 2025-26,
  five so far in 2026, as counted before the EAL joined), so how MCAL teams compare with the CCS
  leagues rests on those results and can move several dozen points with one more cross-league game.
  The EAL has the same problem: last season it linked to the other leagues through 13 games (8 of
  them against MCAL teams; Pleasant Valley 4, Chico 3, Bella Vista 3, Davis 3, none for Corning or
  Lassen), and this season, as of 2026-10-04, through 5 finals (Davis 2, Bella Vista, Chico and
  Pleasant Valley 1 each), so how EAL teams compare with the other leagues, and how Corning and
  Lassen compare with anyone outside the EAL, rests on very few results.
  The two regions have the same problem on a larger scale. As of 2026-10-06 they are linked by
  7 finals this season, all between NorCal and San Diego Section teams (City v SCVAL 3, North County
  v SCVAL 2, City v MCAL 2; 8 more are scheduled, on Oct 16-17), and by 11 last season
  (Leigh, Gilroy and Mitty against San Diego and Sunset teams). Inside Southern California the Sunset
  and the San Diego Section are linked by 38 finals this season. So a NorCal rating and a SoCal
  rating are on one scale, but how far apart the regions sit rests on a handful of games and can move
  with each new one; `/leaders` prints those two counts from the data at every
  build ("comparisons between NorCal and SoCal rest on 7 games between the regions this season and
  11 last season, so treat them as rough").

## Elo-adjusted goals and points

Two `/leaders` boards per region weigh scoring by the defenses it came against
(`src/domain/ratings/adjusted-scoring.ts`, DESIGN §27), with the one Elo table at the core:

- **The defenses.** A Poisson goal model over every counted final: a side's expected goals are
  `exp(μ + h·host + a·s_team + u_team − (d·s_opp + v_opp))`, where `s` is a team's Elo strength in
  goals ((Elo − 1500) / 175) and `host` is +1 at home, −1 away, 0 at a neutral site. So a team's
  defense is what its Elo rating says plus a correction `v` for the goals it has actually allowed
  (its attack likewise, with `u`); the corrections are pulled toward 0 (a normal prior, standard
  deviation 0.3 in log goals: `RIDGE_SIGMA`), so Elo decides for a team with few games. This is the
  Maher (1982) / Dixon-Coles (1997) attack-defense model with Baio-Blangiardo-style (2010)
  shrinkage, anchored on Elo instead of shrunk toward zero. The two slopes have a weak prior too
  (`SLOPE_SIGMA`), so a season of a handful of games stays near no adjustment. One penalized Newton
  solve at every build, in slug order, about 0.2 s; if it ever failed to converge, nothing would be
  adjusted and both boards' notes would say so.
- **Most Elo-adjusted goals per game** (`#adjusted-goals`, `#adjusted-goals-socal`), after the raw
  goals board. Each game counts as `exp(−defense of the opponent + h·host)` games against an average
  defense at a neutral site, and a team's adjusted rate is its goals over those weighted games, with
  one game against an average defense added to both (`SHRINK_GAMES`), at the season's rate against
  one (its goals over its weighted games, about 1.5), so a short record cannot run to an extreme.
  Without that game it is the Poisson maximum-likelihood attack given the defenses: goals over the
  goals an average team would expect against the same opponents. It counts the games the Elo fit
  counts and has the Elo board's minimum; the board prints the raw rate over the same games beside it
  (Avg).
- **Most Elo-adjusted points** (`#adjusted-points`, `#adjusted-points-socal`), after the raw points
  board. Player stats are season totals with no game-by-game split, so a player's points are
  multiplied by the team's schedule factor (the × column): its counted games over its weighted games,
  with the same one game added to both, above 1 for a harder schedule than average. Adj is Pts times
  the × as printed. Only a player whose team is past the Elo board's minimum is ranked, and the board
  names any team that enters points but is not there yet.
- **How it was chosen.** Each candidate was replayed day by day, every day's goals predicted from
  only the games before it, over this season from Sep 20 (Elo seeded from 2025-26) and over 2025-26
  from Sep 25 (unseeded). Each side of a game was scored, when its team had at least 6 earlier
  games, by Poisson log-likelihood (mean per side, higher is better) and root-mean-square error in
  goals. Unless a row says otherwise, every candidate weighs a team's games by its opponents, with a
  home edge, and adds one game at the average:

  | Opponent rated by | 2026 log-lik. | 2026 RMSE | 2025-26 log-lik. | 2025-26 RMSE |
  |---|---|---|---|---|
  | Nothing (own raw rate, no shrinkage) | −2.526 | 2.96 | −2.128 | 2.36 |
  | Its Elo alone, goals tenfold per 1000 points (an earlier draft of these boards) | −1.609 | 2.26 | −1.449 | 1.61 |
  | Its Elo alone, tenfold per 1200 points | −1.599 | 2.05 | −1.461 | 1.54 |
  | An attack-defense model with no Elo (seeded from 2025-26 in 2026) | −1.584 | 2.08 | −1.432 | 1.50 |
  | **This model** | **−1.577** | 2.17 | **−1.427** | 1.58 |
  | This model without the shrinkage | −1.620 | 2.28 | −1.463 | 1.64 |

  This model has the best likelihood in both seasons on the board's teams (6 or more games). Scored
  on every side, the no-Elo attack-defense model is ahead in 2026 (−1.579 to −1.584) and behind in
  2025-26 (−1.440 to −1.427), and on RMSE it is ahead in both seasons, as is the Elo alone at 1200
  points: so the two attack-defense models are about level, and this one is used because it builds
  on the one Elo table the site already shows, which links the leagues' few cross-league games and
  carries last season over. On the board's teams, standard deviations of 0.25-0.4 and 0.5-2 games
  of shrinkage scored within 0.01 of the chosen pair; capping each game's weight at 3, 5 or 8 games scored worse. The
  Elo constants (`FIELD_HOCKEY.ratings` in `src/catalog/sports/field-hockey.ts`, read by `src/domain/ratings/ratings.ts`) were tuned on these same two seasons, which flatters every Elo
  row a little.
- **What it does not know.** Ratings and defenses are today's, from every counted game, the one
  being weighed included: taking each top team's own games out of both fits keeps every board's top
  two, and can reorder teams close behind (on 2026-10-15 it swapped NorCal's 3rd and 5th, 0.06 apart). At the extremes it extrapolates: a game against the strongest defense counts as less than a
  tenth of an average one and against the weakest as more than fifteen, schedule factors run from
  about 0.2 to 3, and the multiplicative form over-predicts lopsided games, so a team that played only
  very weak or very strong opponents is the least certain number on the board. A player's points are
  assumed to be spread over the team's games like its goals, so a forward who scored only in the easy
  games is credited with the team's schedule; the factor covers every counted game even where a
  coach's totals lag behind them; and points from games against schools outside the covered leagues
  (no rating, so left out of the factor) are multiplied by it too.
- **Per-game box scores were tested for this board, and are not used here.** (The game pages show
  them since 2026-10-24; see "Player stats".) MaxPreps publishes each team's box score
  for each game whose stats a coach entered (an undocumented `team-contest-player-stats` endpoint,
  `?teamId=&contestId=`, the season rollup's shape, listing only players who recorded a stat). On
  2026-10-15 all 518 of them were read (63 teams, 1,846 scoring lines; 481 add up to their game's
  goals, 35 list no scorer at all), and each player's points in each game were predicted from their
  points in the team's earlier games, under the same defenses (mean Poisson log-likelihood per
  player-game, 4,743 predictions with at least 3 earlier games; 4,044 with at least 5):

  | A player's points weighed by | 3+ earlier games | 5+ earlier games |
  |---|---|---|
  | Nothing (raw points) | −1.181 | −1.132 |
  | Each game's own opponent (points ÷ that game's weight) | −1.003 | −0.971 |
  | The team's schedule, over the games with stats entered | −0.968 | −0.929 |
  | **The team's schedule, over every counted game (this board)** | **−0.964** | **−0.924** |

  Weighing each game by its own opponent is the worst of the three weightings (a single goal against
  the strongest defense counts about twelve times). Blends of the two, and a softened per-game
  weight, came within 0.002 of the schedule over entered games and never beat this board, and
  counting only the games a coach has entered did not help either (the same order holds with the 35
  scorer-less box scores left out). So players' scoring is not measurably concentrated against easy
  or hard opponents beyond what their team's schedule says, and the board keeps the team's schedule
  factor: the box scores would cost about 100 more MaxPreps calls a run and 0.5 MB of data for no
  better number.

## Known limitations

- **Some schools are not covered.** Wilcox is not fielding a team this season: the official SCVAL
  De Anza grid still lists it, but it is not in the team registry, its 14 grid fixtures are
  dropped when the PDF is parsed, and De Anza is shown as 7 teams. York plays JV field hockey only
  (PCAL's grid slot `CAT/YOR` is Santa Catalina), so it has no varsity results. Both are in the
  `withdrawnNames` of their league in `lib/league-config/` (`scval.ts`, `pcal.ts`), and the team search says so. Red Bluff is not
  fielding a varsity team in 2026 either (MaxPreps' EAL table still lists it as a 0-0-0 row; a JV
  game of its own exists, so the site says only "not fielding a varsity team in 2026").
  In Southern California, Madison, Santana, Castle Park, Chula Vista, Montgomery and Sweetwater have a
  2026-27 MaxPreps team but no varsity game there or in the San Diego Section's power rankings; Mayfair
  has no game and is not on the Southern Section's list of participating schools. Elsewhere in
  California, River Valley (Yuba City, Sac-Joaquin Section), North Salinas and Notre Dame (Salinas)
  have no 2026 varsity game on MaxPreps either (each team's schedule returned no game on 2026-10-06),
  so none has a page. The team search prints a sentence for each. Harvard-Westlake, Thousand Oaks and
  Glendora, each the only field hockey team in its all-sports league, are covered as the Southern
  Section independents: they have team pages and count in the Elo fit and the SoCal boards, and their
  table is this site's count of their games against each other, with no ladder (DESIGN §24.9, §24.10).
- **MaxPreps is wrong or incomplete for some leagues.** MaxPreps' Santa Teresa table leaves out
  Prospect and counts four of its league games as non-league; its PCAL data is missing some
  official league games and dates others differently; it orders MCAL and the EAL by winning percentage and,
  after Oct 22, counts MCAL tournament games in league records; two EAL league games had no score on
  MaxPreps on 2026-10-04, and the site lists them as missing results rather than guess. MaxPreps also
  records 1 v 1 results inconsistently in the EAL: a level score with win and loss flags (counted as a
  win), and a 1-0 score with three overtime periods that the EAL's one overtime period cannot
  produce and that may be a 1 v 1 win entered as a goal (shown as MaxPreps has it, with a note). The site computes those tables
  from the league's official schedule (the EAL has none: from MaxPreps' league flag) and says what
  differs, per league, on `/about#health`.
- **MaxPreps' Southern California league assignments are missing for several teams.** Its 2026-27
  Sunset table holds three of the eight (Great Oak, Temecula Valley, Chaparral), with Bonita and
  Chaminade, which this site lists with the independents, and gives the five Orange County schools no
  league at all. In San Diego it has no Valley table, its City
  Eastern table leaves out Patrick Henry and lists Madison, its Avocado table leaves out Mt. Carmel and
  Rancho Bernardo, its "Metro- South Bay" table holds the Metro Mesa teams, and its "Grossmont" table
  holds El Capitan, Granite Hills and Santana while Hilltop and Southwest have no league. Its league
  flag misses many San Diego division games, which is why membership decides there. Every Southern
  California MaxPreps record is shown as informational, with the known cause.
- **No Southern California league publishes a schedule, standings or tiebreaks that we could find.**
  The San Diego division games are inferred from MaxPreps' schedules and the Section's alignment, so a
  meeting MaxPreps does not list is invisible: on 2026-10-06 Metro Mesa shows 19 of its 20 meetings
  (Bonita Vista and Helix meet once), and no league schedule says whether the second is missing or was
  never scheduled. The Sunset has no schedule at all, so its teams play different numbers of league
  games. San Diego tiebreaks are in the Section's preseason minutes, which are not published in a form
  we could read, so teams level on points share a place; the Sunset publishes none either. Both orders
  are this site's own 3-1-0 points.
- **The San Diego brackets are typed in by hand from the Section's Google Sheet.** The Section posts its
  brackets on its field hockey page after the Sat Oct 31 seeding meeting (in 2025 a link-shared Google
  Sheet, readable as CSV without a login). The owner pasted 2026's sheet into `SDS_BRACKET_SHEET_URL`
  (`src/catalog/leagues/config/sections.ts`, which `bracketSheetUrl` in `sdsPostseason`, `src/catalog/leagues/config/field-hockey/sds.ts`, reads)
  and transcribed the placed teams and round dates into `data/field-hockey/sds-brackets-2026.json` on 2026-11-03, from which the
  site draws the Section's brackets (see "Postseason bracket files"). Nothing reads the sheet itself
  (docs.google.com has never been read from Actions), so the drawing is only
  as current as the file: a later change to the sheet does not show until the file is edited, and the schema
  cannot tell two teams typed into each other's places. Results come from MaxPreps, so a game it lacks leaves its
  card without a score (four of 2025's 30 bracket games never reached MaxPreps).
- **The San Diego playoff divisions can go stale.** Each team's Division I or II on `/playoffs` and its
  team page comes from the Section's 2026 Divisions sheet (dated 2025-12-23), kept in config; nothing
  re-checks it, so a re-sheet before the Oct 31 seeding meeting would not show until someone edits
  `src/catalog/leagues/config/field-hockey/{city,north-county,metro}.ts`. Once `data/field-hockey/sds-brackets-2026.json` is filled, the drawn bracket shows the Section's own
  placement, but the conference cards and team pages still read `playoffDivisionOf`, and the file's schema refuses
  an Open Division school that config does not put in Division I, so a re-sheet means editing both.
- **MaxPreps' manual entry lags.** Coaches enter scores by hand; at times only a fraction of
  played games carry a score days after the fact, and MaxPreps occasionally corrects a
  previously-entered result. The fetch script re-ingests every team's entire season on every run
  (not just a trailing window) specifically so corrections and backfills are never missed.
- **SBLive's league buckets are wrong for SCVAL and the Sunset.** Its "De Anza" and "El Camino" pages
  misfile several SCVAL schools between divisions and omit Santa Clara entirely; its Sunset table
  lists six of the eight, Bonita and Chaminade (the independents here) and two 0-0 rows, and files
  Chaparral and Temecula Valley under "Southwestern". Statewide name collisions are common (University, Los Altos, Santa Clara, Davis,
  Westview, Del Norte, Marina, San Marcos, Mission Vista, Granite Hills and Southwest), and si.com
  sometimes puts one of our teams' games on a namesake's page (Westview v Sage Creek on West Los
  Angeles' Westview; Del Norte's Oct 16 games on Crescent City's), where they do not join.
- **si.com's statewide scoreboard is read only as far as its first page.** It server-renders the
  first 24 games of a day and loads the rest in the browser through an API the pipeline does not call,
  so on a busy day some si.com rows are not read. The parser warns ("si.com scoreboard lists N of M
  games"), and a row it did not read is never treated as an absent game. si.com is a cross-check and,
  under the narrow backfill rules above, a source of scores MaxPreps lacks or has plainly wrong;
  division membership, league records and standings order are **never** taken from it, and a team is
  matched only by si.com's own ids.
- **The CCS playoff bracket's seeds are typed in by hand.** Before entries closed on Nov 2, `/playoffs`
  showed a projection built from the by-laws' auto-qualifier rules and the standings as they stood. From Oct 25 every run reads the CCS calendar and MaxPreps' tournament page, division
  by division (a page it does not recognise, such as a WAF block, carries the previous state). The bracket's games
  come from the team feeds: MaxPreps' bracket fields (`bracketName`, `bracketIsPublished`, the tournament id) were
  verified on Los Gatos's 2025 CCS rows, read 2026-10-29 through WebFetch and kept as a transcribed fixture, and the
  bracket model and component are tested on the whole 2025 championship (its 14 games and 16 seeds) moved to
  2026's dates (`tests/fixtures/ccs/bracket-2025.ts`), not yet on a live 2026 bracket. Games between CCS teams from
  Nov 7 are tagged by that date window even without the bracket fields (cross-league rounds included). No feed
  carries a seed and no published MaxPreps bracket page has been captured to parse, so the seeds come only from
  `data/field-hockey/ccs-bracket-2026.json`, which the owner filled on 2026-11-03 from MaxPreps' tournament page (see
  "Postseason bracket files"); a later change to that page shows only once the file is edited. Without the file
  the bracket draws the games MaxPreps lists, unseeded, and a division the feed does not name is drawn without a
  division label. The
  page never promises a same-evening bracket: the data refresh runs twice a day, observed 3-6 hours late, so it
  says the games appear "after the next update". Where a round is played comes from the CCS calendar's own words
  (quarterfinals at home sites, semifinals and finals at neutral sites), which `confirmKeyDates` checks against the
  config every run. That CCS playoff tickets are GoFan-only is known only from search snippets (cifccs.org is
  blocked from the research sandbox), so the site does not say it.
- **Roster detail depends on the coach.** As of 2026-10-02 (SCVAL) five programs publish grade, position
  and number on MaxPreps, three publish grade and number only, seven publish names only (Los
  Gatos' 58 names are the whole program, varsity and JV).
  The MaxPreps file stores exactly that — a blank is `null`, never a guess. The schools' own
  sites and papers fill part of the gaps, measured from the files on 2026-10-03 (MaxPreps alone →
  with the overlay, of the players each league lists):

  | League | Players | Grade | Position | Height | Number |
  |---|---|---|---|---|---|
  | SCVAL | 341 | 170 → 303 | 99 → 108 | 26 → 49 | 167 → 167 |
  | BVAL | 173 | 139 → 161 | 63 → 64 | 0 → 0 | 138 → 138 |
  | PCAL | 82 | 49 → 66 | 32 → 35 | 0 → 0 | 55 → 55 |
  | MCAL | 149 | 85 → 128 | 62 → 63 | 0 → 0 | 64 → 64 |

  On 2026-10-04 the EAL's 95 players (MaxPreps alone; there is no overlay for them yet) have 95
  grades, 56 positions, 7 heights and 95 numbers.

  On 2026-10-12 MaxPreps' own career pages and its 2025-26 and 2024-25 field hockey rosters filled
  136 more grades (127 of them for Southern California teams, whose MaxPreps rosters mostly carry
  none), and a second pass over the schools' own athletics sites, school papers and local news filled
  113 (95 from school sites, 18 from papers; 100 in Southern California). Where sources disagree the
  grade stays blank with each one recorded (six rows that day), and 164 varsity rows still have no
  established grade.

  The overlay filled 215 grades, 14 positions and 23 heights (all heights are SCVAL's: no BVAL, PCAL
  or MCAL roster source publishes one, and the NCSA profiles that list a height are only linked,
  never used to fill a field; the overlay filled no jersey number in any league). Grades whose
  sources disagree are left blank: 9 in BVAL, PCAL and MCAL, each with its sources under conflicts
  except one whose single page contradicts itself. **Positions are the
  real gap**: no current-season public source lists them for most programs in any league. A
  position MaxPreps lists only for the 2025-26 roster is deliberately not filled, since positions
  change between seasons. Fourteen teams have no players on MaxPreps, so there is nothing to join to:
  Del Mar, Silver Creek, Sobrato, Monterey, Santa Catalina and Corning, and in Southern California
  Chaparral, Fountain Valley, Marina, Newport Harbor, Fallbrook, San Pasqual, Bonita Vista and El Capitan (since
  2026-11-26 Marina's and Newport Harbor's pages show their own sites' 20-name varsity lists instead, joined to
  nothing: `otherRosters` `listed`; since 2026-12-22 Fountain Valley's, Bonita Vista's, Fallbrook's, Monterey's and Santa Catalina's show
  partial lists this site put together, and Silver Creek's names three all-league players: "Partial lists for field
  hockey" under "Rosters"). Of the ten empty that day, San Pasqual, Del Mar, Chaparral and El Capitan
  still list nobody. Marin Academy had none either until its 18
  appeared on 2026-10-07; they agree with the school's own list (first names, last initials and class
  years) and were swept on 2026-10-07 (no profile, club or commitment found for any of them). Los Altos and Homestead publish no roster anywhere, and
  si.com's rosters were rejected as a source (names only, and often a different list of names).
- **Player stats exist only where a coach enters them.** Rosters and stats cover all 102 teams. The
  53 Southern California teams were read live on 2026-10-06 (with them, 1,682 players on 87 of the 102
  teams, and stats for 63; 1,702 on 88 after the 2026-10-07 BVAL and MCAL re-read); their overlay entries hold recruiting profiles only (swept 2026-10-06), so
  their pages say we have not checked other public sources. For the NorCal teams, the
  43 teams of the four earlier leagues were read live on 2026-10-03 (all 43 pages parse; SCVAL's rows
  matched the 2026-10-02 captures exactly; 6 BVAL/PCAL/MCAL teams had an empty roster on MaxPreps, 5 since Marin Academy's appeared on 2026-10-07, and
  10 of the 28 have no stats) and the six EAL teams on 2026-10-04 (Corning has no roster and no stats
  on MaxPreps), and the school-site and recruiting-page overlay covers the four earlier leagues
  (SCVAL swept 2026-10-02, the others 2026-10-03; recall is partial in each, and a team's page names
  what was and was not found); the EAL's six overlay entries hold only recruiting profiles (swept
  2026-10-04), so an EAL team's page says it has not checked other public sources. As of 2026-10-02, 10 of the 15 SCVAL teams publish stats on MaxPreps
  (Cupertino, Los Altos, Los Gatos, Lynbrook and Saratoga publish none, and no school site or si.com
  page has them either), what each tracks varies by coach, and some stop entering mid-season
  (Presentation's last update was Sep 10). The team page says so rather than showing a short table
  as if it were complete.
- **Club recall is partial.** A player is tied to a club only when a public page meets the linking
  rule, so on 2026-10-07 149 of the 1,673 varsity rows have a club line, and 54 of the 102 schools have
  none (14 of them list no players on MaxPreps at all). The Los Angeles, Orange County and Ventura clubs
  publish no player rosters, so schools there are nearly blank. A player with no club line may still play for a club. The ties
  were researched once, on 2026-10-03 (the six EAL teams' schools on 2026-10-04, which added ties at Davis and
  Pleasant Valley, and three club records; on 2026-10-05 a re-read of the linked recruiting profiles;
  the 53 Southern California teams' schools on 2026-10-06; the rows MaxPreps added to Marin Academy and
  Westmont on 2026-10-07), and nothing
  refreshes them. See `docs/DATA-SOURCES.md` §1.1j2.
- **Commitment recall is partial, and the list does not update itself.** A commitment is listed
  only when a public page meets the linking rule, and social media counts only from an official account, so on 2026-11-13 38 of
  the 1,673 varsity rows have a commitment line (in any sport) and 79 of the 102 schools have none; a player with no
  line may still have committed. It was researched on 2026-10-03 and 2026-10-04 (the six EAL teams'
  schools on 2026-10-04, for field hockey and then every sport, with none found, though without
  SportsRecruits' athlete search or web searches for freshmen and sophomores): a later signing,
  decommitment or new commitment (the class of 2027's signing period is in November) is not shown
  until someone redoes it by hand. The 53 Southern California teams' schools were swept on 2026-10-06,
  in every sport, with at least one web search for 840 of the 842 rows (the other two are players whose
  commitments were already found) but without SportsRecruits' athlete search. The latest round, on
  2026-10-22, gave each of the 1,375 class-of-2027, class-of-2028 and ungraded rows not already in the
  file an extended web search, and none to the 267 rows the roster grades as sophomores or freshmen
  (Southern California's had theirs on 2026-10-06). The round of 2026-11-03 re-read the SportsRecruits
  feed and lists and searched school by school, without a name search for every row; the round of
  2026-11-06 re-read the lists and news (not the SportsRecruits feed) and matched the JV players too; the round
  of 2026-11-13 read the colleges' signing-day releases and found the first signing. See
  `docs/DATA-SOURCES.md` §1.1j3.
- JV tables are unofficial and computed: no league publishes JV standings in season, a JV league game
  is identified by its varsity counterpart, and a table is shown only once 60% of its division's played
  JV league games have a score (on 2026-10-05: El Camino, MCAL and the EAL). There are no JV leaders or
  ratings. JV scores
  are thin where coaches do not enter them (on 2026-10-05 MaxPreps had no score for any past BVAL or
  PCAL JV league game; si.com fills part of PCAL's), JV rosters are on MaxPreps for 11 schools and JV
  stats for 4, neither of which the site shows, and nothing says authoritatively which schools field a
  JV team (York, PCAL's JV-only member, appears only as an opponent). See "JV games".
- **The header wordmark is NorCal again, and its 2026-10-04 measurements apply.** The site name,
  wordmark, home h1 and manifest stay NorCal (owner decision, 2026-10-06; DESIGN §24.1), so the widths
  measured in Chromium on 2026-10-04 and recorded in `src/site/shell/SiteHeader.tsx` stand ("NorCal HS FH" 115 px with its padding below 1280 px, the full wordmark 193 px from
  1280 px). The home row with the region switcher was measured at 320, 360 and 390 px (DESIGN §24.3):
  it costs one 48 px row, and the §15.6 fold targets are missed.
- **axe-core is pinned to the 4.13 line in CI.** axe-core 4.14.0 (published 2026-10-05) widened its
  `label-content-name-mismatch` rule: it now compares the visible text of `aria-hidden` descendants
  and keeps the soft hyphens of the team-picker tiles, so it flags three patterns that predate this
  change and whose accessible names are deliberate sentences: the home pin tiles (`src/site/words/pin-label.ts`),
  the "Who we haven't beaten" rows and the pinned card's last-game link. With 4.13 the pass is clean
  (176 page loads, 0 serious or critical). Reworking those three names for 4.14 is a follow-up.
- MaxPreps' season-year URL segment is cosmetic (it always serves the current
  season, never a prior one); and a handful of MaxPreps/school-calendar start-time disagreements
  and si.com-only games that no official schedule lists are surfaced as warnings rather than
  silently resolved. See `docs/DATA-SOURCES.md` §7 for the full list of open risks.

## Attribution and legal posture

Every page carries the same visible attribution line in the global footer
(`src/site/shell/Attribution.tsx`, rendered once by the root layout), and the deep links back
to the originating MaxPreps/SBLive/league/cifccs.org page live on the rows themselves: every
`Game`/`Standing` row's outbound link, the game page's sources and the team page. This site stores its own **derived** records — normalized
scores and independently computed standings — not verbatim copies of any source page, refreshes
on a self-imposed 1-2-runs-a-day budget well under any observed rate limit, sends an identifying
User-Agent, and serves only its own cached static snapshot (it never proxies a live upstream
request per visitor). See `docs/DATA-SOURCES.md` §6 for the full posture and the exact
attribution text rendered in the footer.

The Southern California rules and dates come from the CIF Southern Section (the Blue Book 2026-27
Field Hockey excerpt and its sports calendar), the CIF San Diego Section (the Green Book 2026-27, the
2026-27 League Alignment, the 2026 Divisions sheet and its power rankings) and the San Diego Field
Hockey Officials Association (the 2026 overtime procedures and the playoff round dates). Each is named
where the site uses it, and the footer credits the Southern Section's and San Diego
Section's rules for the Sunset and the San Diego leagues. None of them is affiliated with this site,
and none publishes standings that the site copies: the Southern California tables are this site's
own computation.

## Deploy notes

Every route is prerendered at build time — no database, no request-time data fetching, and no
Route Handlers beyond the OG-image generators and the `/icon-192` and `/icon-512` icons, all
prerendered too. It is NOT `output: 'export'`, though: serving it needs Next.js's own server, a
host adapter that provides one, `vinext start` or vinext's Cloudflare Worker (see "vinext" and
"Cloudflare Workers" below), because the 404s for unknown dynamic params and the metadata routes
(`/icon`, `/apple-icon`, `/opengraph-image`, `/robots.txt`, `/sitemap.xml`) are served by the
framework, and so are the redirects of old game URLs (next).

### Game URLs

A game's page is `/game/<slug>`, and the slug says what the game is: `2026-10-06-santa-catalina-at-greenfield`
(`src/domain/games/game-slug.ts`: the date, the away side, `at` or, at a neutral site, `vs`, the home side; a registry team is its
slug, any other school its name; the second game of a pair on one day ends `-2`). The slug is stored with the game
(`Game.slug`) and follows it: a game moved to another day, or whose host or opponent's name changed, gets the slug of
what it is now. The contest id (a MaxPreps GUID, `sblive:<n>`, …) stays the game's identity in the data and is never
in a link.

Every other URL segment a game was published at is one of its **aliases** (`Game.aliases`, `src/domain/games/game-urls.ts`) and
is a permanent (308) redirect to the slug, as is its OG image:

- a slug the game had before it changed;
- its contest id as a URL segment, which was the URL before slugs (`/game/<MaxPreps GUID>`, `/game/sblive-<n>`,
  `/game/cifsds-<away>-at-<home>`, `/game/official-<date>-<away>-at-<home>`);
- and those of any game it superseded (an si.com fill, a San Diego bracket-sheet game or a league-schedule game
  that MaxPreps lists now: the snapshot's `supersededGames`).

A slug in use always beats an alias, and an alias belongs to one game, the one that had it last. The pipeline assigns
both on every run with the previous snapshot beside it (`src/ingest/pipeline/steps/assemble-step.ts` `gameUrlsOf`); a snapshot
written before slugs gets them when it is read (`src/domain/snapshot/snapshot-load.ts`), each game keeping its id as an alias.

Two places answer the redirects, both built from the snapshot (`src/store/redirects/games.ts`):

- `next.config.ts` `redirects()` carries the old **slugs**: few, one per change. (Vercel allows a config 1,024
  redirects.)
- `proxy.ts` carries the old **id** URLs, one per game published before slugs (about a thousand a sport). It is the
  site's only request-time code, and its matcher runs it for those four URL shapes only: a slug starts with a date,
  so no page the site links to ever touches it.

`tests/refresh/game-aliases.test.ts` follows every old URL of every sport's committed snapshot to its page, and
`scripts/checks/smoke-server.sh` does the same against each of the three servers.

Copy `.env.example` to `.env` (or set the same variables in the host's dashboard) and set
`SITE_URL` before the first production build.

- **Vercel / Netlify / Cloudflare Pages:** connect the GitHub repo, build command `pnpm build`,
  output is the framework-default `.next` (all three have first-party Next.js App Router
  support, including static prerendering and `generateStaticParams` route trees). Set the
  `SITE_URL` environment variable to your production domain before the first build — it drives
  `metadataBase`, `robots.txt` and every absolute URL in `sitemap.xml`. Each of these hosts
  redeploys automatically on a push to `main`, which is exactly what `update-data.yml`'s commit
  triggers.
- **The girls soccer site on Vercel (soccer.ncfh.net).** One sport per build, so soccer is a second
  Vercel project imported from the same repo, beside the field hockey one:
  - Build command `pnpm build`, as for field hockey. Environment variables `SCVAL_SPORT=soccer` and
    `SITE_URL=https://soccer.ncfh.net` (set before the first build: both are baked in), and the domain
    `soccer.ncfh.net` added to the project.
  - Settings → Git → Ignored Build Step, on each project, naming its sport:
    `bash scripts/vercel-ignore-build.sh soccer` on the soccer project and
    `bash scripts/vercel-ignore-build.sh field-hockey` on the field hockey one. Both projects see every
    push to `main`; the script skips a build whose changes are only the other sport's data
    (`update-data-soccer.yml` writes only `data/soccer/`, `update-data.yml` only `data/field-hockey/`).
  - `update-data-soccer.yml` refreshes the soccer data Nov–Mar, half an hour after each field hockey
    refresh, in the same concurrency group, and ci's `soccer` job builds and asserts the soccer site
    on every PR. Its Cloudflare Worker, `scvalfh-soccer`, is built and deployed by Workers Builds on every
    push to `main` (see "Cloudflare Workers").
- **The boys basketball site.** A third project, set up as the soccer one is: build command `pnpm build`,
  `SCVAL_SPORT=basketball` and its own `SITE_URL` set before the first build, and
  `bash scripts/vercel-ignore-build.sh basketball` as its Ignored Build Step (the script now knows three
  sports: each project skips a build whose changes are only another sport's data).
  `update-data-basketball.yml` refreshes `data/basketball/` Nov–Mar (6:07 and 15:07 UTC, after the other two,
  in the same concurrency group), and ci's `basketball` job builds and asserts the site on every PR. No domain
  is chosen in the repo.
- **One refresh job for three sports.** `update-data-soccer.yml`, `update-data-basketball.yml` and
  `update-data-volleyball.yml` each hold what is the sport's own (its crons, its manual input, the shared
  concurrency group) and call `update-data-sport.yml` for the job, passing the sport, the sources it does not
  read, whether it has a freshman level and the cron that reads rosters. Until 2026-12-06 each
  held a copy of the job. Field hockey's refresh (`update-data.yml`) and the VAL's (`update-data-val-soccer.yml`)
  are different jobs and stay whole.
- **The National Hockey Festival.** `update-data-festival.yml` commits `data/field-hockey/festival.json` up to
  three times an hour while the festival's games are on (Nov 26-28, 2026; see "The festival refresh"). Only the
  field hockey build reads it, so only that project rebuilds.
- **The weekly volleyball roster check.** `update-club-rosters-volleyball.yml` commits
  `data/volleyball/club-rosters.json` on Tuesdays from Dec 15 to the end of February, only when its content changed (see
  "The weekly volleyball roster check"). Only the volleyball Worker watches that folder, so only it rebuilds, and no
  page reads the file.
- **Rosters refresh for the winter sports.** `update-data-soccer.yml` and `update-data-basketball.yml` also
  run `pnpm fetch-rosters`, `pnpm fetch-rosters --level jv` and `pnpm fetch-rosters --level freshman` on the
  Monday morning run and commit `data/<sport>/rosters.json`, `data/<sport>/jv-rosters.json` and
  `data/<sport>/freshman-rosters.json` when their content changed: coaches post
  rosters in the first weeks of a season, and nothing re-read them before. Field hockey's rosters are still
  refreshed by hand (they carry hand-checked enrichment).
- **Self-host:** `pnpm build && pnpm start` runs Next.js's own production server behind any
  reverse proxy that can talk to a Node process. Set `SITE_URL` the same way. Pair with the cron
  line under "Self-hosting the cron" above to keep data fresh without GitHub Actions at all.
  `dynamicParams = false` does not reach the OG images, so `next start` renders the card of an
  unknown param (`/standings/nope/opengraph-image`) on request, answers 404 and caches that 404
  under `.next/server/app` (a 0-byte `.body` and a `.meta`), one entry per distinct URL a crawler
  asks for, with no upper bound. They are safe to delete at any time (the next request renders the
  404 again), every new build starts without them, and `pnpm assert:prerender` ignores them.
- **vinext:** `pnpm build:vinext && pnpm start:vinext` on Node, or `pnpm deploy:cloudflare` to
  Cloudflare Workers by hand. The live sites are deployed by Cloudflare Workers Builds on every push
  to `main`. See "vinext" and "Cloudflare Workers" below.

`SITE_URL` defaults to `http://localhost:3000` (`src/site/metadata/site.ts`) when unset, so
`metadataBase`, `robots.txt` and `sitemap.xml` will point at localhost until it's set in the
deploy environment — a build's own origin is never hardcoded (only the sport sites' production origins are, in
`src/catalog/sports/sites.ts`, for the links between them: see "Links between the sport sites"). `.env.example` lists
`SITE_URL`, `SCVAL_BUILD_AT` and the six file overrides; copy it to `.env` for a local production build.

### Links between the sport sites

Each sport is its own site (`ncfh.net`, `soccer.ncfh.net`, `basketball.ncfh.net`, `volleyball.ncfh.net`), and each
links to the others (2026-11-16, owner's request):

- **The footer**, on every page: an "Other sports" row naming every other site by its program (`Girls Soccer`,
  `Boys Basketball`, …), from `src/catalog/sports/sites.ts` (`OTHER_SPORT_SITES`, `SPORT_SITE_ORIGINS`).
- **A team page**, in the rail before Elsewhere: an "Other sports" block linking the same school's team page on
  each other site whose registry holds the school (`src/catalog/schools/other-sports.ts`, which reads every sport's
  registry and matches on the MaxPreps school id). A school no other site covers (MCAL, the EAL, SoCal) gets no
  block; a field hockey PCAL school links its soccer and basketball pages (since 2026-11-25).

The origins are the production domains, not `SITE_URL`, so a preview or a local build links to the live sites.
A new sport or a new domain is one entry in `SPORT_SITE_ORIGINS`. Both blocks name other programs on purpose, so
`scripts/checks/assert-copy.ts` takes them out (`#site-sports`, `#other-sports`) before it holds a basketball or
volleyball page to its own sport's words.

### vinext

The same source also builds and serves on [vinext](https://github.com/cloudflare/vinext) 1.4.5, a
reimplementation of the Next.js API surface on Vite 8, wired in by `vite.config.ts`. It runs
beside the Next toolchain, not instead of it, with two targets: vinext's Node server, here, and
Cloudflare Workers (next section).

```bash
pnpm build:vinext && pnpm start:vinext   # vite build into dist/, then vinext start on port 3000
```

Run it behind any reverse proxy that can talk to a Node process, as with `next start`. `dist/` is
the whole build output and the snapshot is bundled into it, so `vinext start` no longer needs
`data/` beside it. The `SCVAL_*` file overrides (see "Local development") still swap in another
file through `node:fs` wherever the data modules load (the prerender, and `vinext start` for what
it renders on request), so a server given one should get the file the build had. `SITE_URL` and `SCVAL_BUILD_AT`
are fixed at build time on both vinext targets: `vite.config.ts` reads them with Vite's `loadEnv`
(the process environment first, then the mode's `.env` files) and inlines them with `define`, so
the prerendered pages and whatever is rendered on request (every 404) carry the same values,
whatever the server's environment says. An unset `SITE_URL` keeps the `http://localhost:3000`
fallback; an unset `SCVAL_BUILD_AT` becomes the instant the build ran. Only `next start` still
reads both at run time, so it needs the values `next build` had. `vite build` and `vinext start`
both load `.env` the way Next does. The Workers build empties `dist/` (it stages its prerender
there), so after `pnpm build:cloudflare` run `pnpm build:vinext` again before `pnpm start:vinext`.

`vite.config.ts` sets `prerender: { routes: '*' }`, so `pnpm build:vinext` prerenders everything
`next build` does — about 539 pages plus a 404 with the current snapshot, clubs and commitments
files (540 .html on 2026-10-04, 17 of them the clubs pages and one `/commits`; the exact counts are
derived from `data/field-hockey/snapshot.json` and `data/field-hockey/clubs.json` by `scripts/checks/assert-vinext-prerender.ts`),
all `revalidate: false` in `dist/server/vinext-prerender.json`: every page (HTML and RSC payload)
plus a 404 page, and every icon, apple-icon, `/icon-192`, `/icon-512`, OG image (root,
`/standings`, one per league, game, date and team), `manifest.webmanifest`, `sitemap.xml` and
`robots.txt`, under `dist/server/prerendered-routes/`. `vinext start` seeds its cache from them at
startup ("Seeded N pre-rendered routes into memory cache") and serves each one as built. None of
them renders per request; a 404, which no prerendered route covers, is what the server renders on
request (see above).

The response-header contract is the same on all three servers — `next start`, `vinext start` and
the Worker: every page, metadata route and OG image carries the `next.config.ts` `headers()` rule,
`public, max-age=0, must-revalidate` (every cache asks again on every use, and the ETag makes an
unchanged page a 304; see `next.config.ts`); hashed `/_next/static/**` assets keep
`public, max-age=31536000, immutable` (served from build-time gzip/brotli/zstd files under
`vinext start`, `precompress: true` in `vite.config.ts`, because it does not compress them on the
fly); 404 pages are `private, no-cache, no-store, max-age=0, must-revalidate`, so no shared cache
keeps one; HTML pages carry an ETag and answer a matching `If-None-Match` with 304; and no server
sends `X-Powered-By`. `scripts/checks/smoke-server.sh <base-url> <next|node|workers>` checks all of it,
on every page the sitemap lists, against whichever server you started (its header shows the three
commands), and names the few checks that differ by target; CI runs it on all three. One known
difference: `OPTIONS` on a Route Handler (`/icon-192`, `/icon-512`) is a 204 under vinext and a
405 under Next.

### Cloudflare Workers

vinext's second target runs the same build as a Cloudflare Worker. One `vite.config.ts` serves
both: `--mode cloudflare` adds `@cloudflare/vite-plugin` and swaps `precompress` for vinext's
static-assets cache, and `cloudflare.config.ts` declares the Worker for the plugin and for
`cf deploy`.

```bash
pnpm build:cloudflare     # vite build --mode cloudflare into .cloudflare/output/
pnpm preview:cloudflare   # that build, run locally in workerd (Vite's preview port, 4173)
pnpm deploy:cloudflare    # vinext-cloudflare deploy --env cloudflare: build, then cf deploy
```

`pnpm build:cloudflare` prerenders the same routes as `pnpm build:vinext` (all
`revalidate: false`; the prerender runs the Worker bundle in Node) and writes a Cloudflare Build
Output to `.cloudflare/output/v0/`: the Worker bundle and its `worker.config.json` under
`workers/default/`, and its Workers Static Assets. A Worker has no filesystem to seed a cache
from, so `staticAssetsAdapter()` (from `@vinext/cloudflare`) packages the prerender into those
assets under `/_vinext/static-cache/`, with an `index.json` the Worker looks them up in: every HTML
page and the 404 with one RSC payload per page, and every metadata route and Route Handler
body. vinext also writes a `_headers` file giving `/_next/static/*` the immutable Cache-Control.
At run time Workers Static Assets serves `/_next/static/**` itself; every page URL misses it
(`notFoundHandling: 'none'`) and reaches the Worker, which answers from the static cache through
its `ASSETS` binding; and `runWorkerFirst` keeps the raw `/_vinext/static-cache/*` files from being
fetched directly (they are 404s). The Worker renders only 404s on request. `cloudflare.config.ts`
names the Worker `scvalfh`, turns on `nodejs_compat`, pins the compatibility date to the workerd
release the plugin bundles and declares no vars: `SITE_URL` and `SCVAL_BUILD_AT` are inlined at
build time (see "vinext"), and the `SCVAL_*` file overrides need a filesystem a Worker does not
have. `--mode cloudflare` loads `.env`, `.env.local`, `.env.cloudflare` and
`.env.cloudflare.local`, never `.env.production`, so put the Worker build's `SITE_URL` in the
environment or in `.env.cloudflare`.

`pnpm preview:cloudflare` serves `.cloudflare/output/` as built, without rebuilding, in workerd
(the runtime Cloudflare runs Workers on) through the Cloudflare Vite plugin, with the `ASSETS`
binding; it takes `vite preview`'s `--port`, `--strictPort` and `--host`. The response contract
above holds there, ETag and 304 included (the patched Worker entry answers the 304 as
`vinext start` does), with these intended differences:

- **Compression is the edge's.** The Worker compresses nothing and ships no precompressed copies
  (they would be public assets with no Content-Type), so under `vite preview` nothing carries a
  `Content-Encoding`; in production Cloudflare's edge compresses after the Worker. The Worker's
  ETag comparison is weak, so a page still revalidates once the edge weakens its tag.
- **Revalidating through `vite preview`** needs a `Cache-Control` on the request (a browser sends
  `max-age=0`): the preview proxy adds `Cache-Control: no-cache` to a bare conditional request,
  and a no-cache request never gets a 304, as on Next.js.
- **`/_next/static/**`** carries the asset layer's strong ETag rather than Node's weak one.
- **`x-vinext-build-id`** appears on the two Route Handler bodies, `/icon-192` and `/icon-512`,
  and on nothing else.
- **Image bytes.** The OG images and icons are prerendered by the Worker bundle, with next/og's
  WebAssembly renderer, so their PNGs are not byte-identical to the Node build's: same size and
  layout, with about 1-2% of pixels differing slightly in anti-aliasing.

**Start-up.** Cloudflare runs a Worker's entry module, and everything it imports statically, before the Worker can take
a request, and refuses an upload whose start-up takes more than a second of CPU (`Script startup exceeded CPU time
limit`, code 10021; developers.cloudflare.com/workers/platform/limits/, read 2026-12-22: one second on both plans).
Until 2026-12-22 that included the season's data, since vinext loads the root layout, every dynamic metadata route
(the sitemap, the OG images) and `proxy.ts` at start, and all three read it. Now those files import what reads the data
with an `import()`, when it is first needed. Soccer's Worker, on one machine (workerd's first import, eight runs each):

| | Before | After |
|---|---:|---:|
| Loaded at start | 9,568 KB, 124 modules | 1,208 KB, 70 modules |
| Time to start (median) | 536 ms | 38 ms |

The data loads on an instance's first page instead, so that page waits for it as it waited for the start before; pages
after it do not. **Keep it that way**: a file under `app/` that vinext loads at start (`layout.tsx`, `sitemap.ts`,
`robots.ts`, `manifest.ts`, an `opengraph-image.tsx`, a root `not-found.tsx` or `error.tsx`) and `proxy.ts` may not
import `src/store/season/snapshot.ts`, or anything that does, except through an `import()`: the contents are in `components/`
(`src/site/shell/RootShell.tsx`, `src/site/shell/sitemap-entries.ts`, the `*-og-card.tsx` files), the route
file only asks for them. `scripts/checks/assert-budgets.ts` adds up what each sport's built Worker loads at start
(`scripts/checks/lib/worker-startup.ts`) and fails over 1,600 KB, naming the largest modules and what imports each.

**What the Worker ships.** The prerender runs the Worker bundle itself in Node, and that bundle is then
uploaded, so whatever only the prerender needs ships too unless the build takes it out. Two steps in
`vite.config.ts` take it out (measured on 2026-12-15, gzip -9 as `scripts/checks/assert-budgets.ts` counts it):

| Worker | Before | After | Change |
|---|---:|---:|---:|
| field hockey | 3,073.4 KB | 2,102.3 KB | −32% |
| soccer | 2,972.6 KB | 1,991.4 KB | −33% |
| boys basketball | 3,295.6 KB | 2,310.2 KB | −30% |
| girls volleyball | 3,700.2 KB | 2,707.6 KB | −27% |
| VAL girls soccer | 1,966.7 KB | 984.3 KB | −50% |

`scripts/checks/assert-budgets.ts` holds each Worker to those numbers plus about 10%.

- **next/og is prerender-only** (`scripts/bundler/worker-prerender-only.ts`). Every OG image and icon is a `.route` body
  in the static cache, and an unknown param reaches its OG route only to call `notFound()`, so the Worker never
  draws an image. Once vinext has prerendered and packaged the static cache (in `pnpm build:cloudflare` and in
  `pnpm deploy:cloudflare`, which runs the prerender after the build: the step wraps the static cache adapter's
  `finalizePrerenderOutput`, which both call then), the build puts a stub in place of
  @vercel/og's `index.edge.js` chunk, an `ImageResponse` that throws if it is ever constructed. It also deletes
  that chunk's 56 WebAssembly modules (resvg, harfbuzz, yoga) and their lines in `worker.config.json`, about
  950 KB of gzip in every sport's Worker. The build fails instead if the chunk cannot be found by its source, is
  imported statically, exports anything else, or shares a `.wasm` with another module; if the static cache holds
  no image; if the prerender's record (`dist/server/vinext-prerender.json`) shows any image that did not render
  (vinext keeps building past one, and the Worker drew it on request before); or if the Worker was stripped already
  (`--skip-build`, below). `pnpm assert:vinext --cloudflare` checks the result: every image file and image Route Handler under
  `app/` drawn by the prerender, every staged image listed in the static cache, the stub, and no `.wasm` in the
  bundle. A force-static Route Handler is always answered from the cache, whatever the request's headers (see "The
  vinext patch"), so `/icon-192` and `/icon-512` never reach the stub. An image the static cache cannot be read for
  (Static Assets failing for that request) is a 500 now, where it used to be drawn.
- **One sport's registry and leagues** (`scripts/bundler/fold-by-sport.ts`). `bySport({ … })` is folded at build
  time to the build's own value, as the `process.env.SCVAL_SPORT === …` chains already did for the data files. So
  `src/catalog/teams/teams.ts`, `src/catalog/leagues/leagues.ts` and the other choices among sports no longer bundle every sport's registry and
  league configs. A team page's links to the same school on the other sport sites read a generated id → slug
  table (`src/catalog/schools/other-sport-slugs.ts`, written by `pnpm exec tsx scripts/season/build-other-sport-slugs.ts` and
  held to the registries by `tests/scripts/other-sport-slugs.test.ts`; rerun it after a registry change). Only a call
  whose argument is an object literal naming each sport once, of the `bySport` imported from
  `src/catalog/sports/current.ts`, is folded; the registry and league-config modules are declared free of side effects, so
  a sport's file nothing uses is dropped, and `tests/architecture/fold-by-sport.test.ts` holds them to declaring only.
  `pnpm assert:vinext --cloudflare` fails a Worker that names another sport's team (by its si.com slug).

The prerendered pages have the same content as before: compared with the build before these steps, for all five
sports, every page, RSC payload and image differs only in hashed asset names and build ids, and on some pages in
the order React flushed the same RSC rows and Suspense boundaries into the HTML.

What is left is mostly the bundled data. At request time the Worker still imports each page's module, to
read its `dynamicParams`, and renders 404s with the root layout, which reads the snapshot, the festival, clubs
and rosters. So the data cannot leave the bundle without a vinext change (reading route config without
importing the route) and lazily loaded data modules; neither is done.

**Deploying.** `pnpm deploy:cloudflare` loads `vite.config.ts` in mode `cloudflare`, builds and
prerenders, then runs `cf deploy --prebuilt --mode cloudflare`, which uploads the Worker and its
Static Assets (several hundred files) and promotes the new version. `--dry-run` validates the
setup without building or uploading, by existence and text checks only: `cloudflare.config.ts`
is there, `cf` and the plugin are installed, and `vite.config.ts` imports and calls
`cloudflare()` (the config is first parsed by the build). `--skip-build` does not work here: it skips the Vite
build but prerenders again, against the built Worker, whose next/og is already the stub, so it would package a
static cache with no image, and the build stops it before the cache is touched (see "What the Worker ships"). Always deploy through `pnpm deploy:cloudflare` (or pass
`--env cloudflare`): a bare `vinext-cloudflare deploy` builds in mode `production`, where
`vite.config.ts` leaves `cloudflare()` out, and the patched vinext refuses that build rather than
let `cf deploy` upload a stale `.cloudflare/output/` (see "The vinext patch").
A real deploy needs:

- a Cloudflare account with a workers.dev subdomain (the Worker is then served at
  `https://scvalfh.<subdomain>.workers.dev`) or a custom domain (`domains` in `defineWorker`);
- `CLOUDFLARE_API_TOKEN`, a token made from the "Edit Cloudflare Workers" template (or
  `pnpm exec cf auth login` on a workstation);
- `CLOUDFLARE_ACCOUNT_ID`, or a top-level `accountId` in `cloudflare.config.ts`;
- the Worker name, which `cloudflare.config.ts` picks from `SCVAL_SPORT` (`--name` is refused for a
  `cloudflare.config.ts` project): `scvalfh` for field hockey, `scvalfh-soccer` and
  `scvalfh-basketball` for the other two, one Worker per sport as each sport is its own build;
- `SITE_URL` set to the Worker's public origin in the build environment, since it is baked in at
  build time.

**How the sites deploy.** Cloudflare's own Git integration (Workers Builds) builds and deploys every
sport's Worker (`scvalfh`, `scvalfh-soccer`, `scvalfh-basketball`, `scvalfh-volleyball`, `scvalfh-val-soccer`)
on every push to `main`, the refreshes' data commits included. Each build reports back to GitHub as a
"Workers Builds: <worker>" check on the commit, linking its log in the Cloudflare dashboard. The build
and deploy commands, each Worker's `SCVAL_SPORT` and `SITE_URL`, and the account's credentials are set
there (Workers & Pages → the Worker → Settings → Build), not in this repo, so a build failure is read
there. So are its **build watch paths** (Settings → Build → Build watch paths), which decide which pushes build
which Worker: every Worker builds on everything (`*`) but the docs, the tests, the workflows, the root's Markdown
and the other four sports' data folders, so a refresh that writes only `data/<sport>/` (a sport's scores or
schedule) builds only its own Worker. A refresh that also writes shared files builds the others too, as it should:
the weekly roster refresh rewrites `data/players.json` and every sport's rosters. `pnpm -s watch-paths` prints each
Worker's lines to paste there, from `scripts/bundler/build-watch-paths.ts`, the record of them;
`tests/operations/build-watch-paths.test.ts` fails if a build ever renders from an excluded path (an import from `docs/` or
`tests/`, or a use of a sport's data that the build's `process.env.SCVAL_SPORT` does not limit to that sport).
Every build still bundles all sports' data files, so the paths change when a site rebuilds, never what it renders.
Change the dashboard and that file together. A push of 20 commits or more builds every Worker anyway. Builds do not wait for `ci`: what keeps a red commit off `main` is the pull request's own `ci`
run, and a refresh runs `tests/refresh` before it pushes. A build that fails leaves the last good version
serving; the next push to `main` builds again.

A GitHub Actions deploy (`deploy-cloudflare.yml`, which waited for a green `ci` on `main` and let only
recognised data commits ship above it) was the plan before Workers Builds was connected. It never
deployed (no `CLOUDFLARE_API_TOKEN` was ever set), and it was removed on 2026-12-03 so the two could
never both upload.

**Why the sites moved here from Vercel.** The Vercel team was paused in November 2026 for
going over the Hobby plan's 10 GB of Fast Origin Transfer, the bytes Vercel's CDN fetches from
behind itself on a cache miss. Every page here is prerendered, but Vercel's CDN cache is per
deployment, each sport redeploys after every data refresh (about 4 a day per project), and most of
the ~1,000 pages per sport (games, dates, teams) are each requested rarely, so nearly every request,
crawlers' included, was a miss. Workers Static Assets and Worker requests are not billed by the
byte: the free plan allows 100,000 Worker requests a day (every page and RSC request is one;
`/_next/static/**` is free), and the $5 paid plan 10 million a month.

### The vinext patch

`patches/vinext@1.4.5.patch` is applied by pnpm at install (`patchedDependencies` in
`pnpm-workspace.yaml`), so `node_modules/vinext` is never the stock package. It closes nine
vinext 1.4.5 gaps that broke this site's contract with `next build`/`next start` or kept one of
the two vinext targets from building or serving it; each fix carries a comment citing the
behaviour it matches, and `pnpm-workspace.yaml` lists them (file paths below are under
`node_modules/vinext/dist/`):

- **`notFound()` in a metadata route** (`server/metadata-route-response.js`): the per-game, date
  and team OG images answered an unknown param with a 500 instead of a 404.
- **Prerendered 404s** (`server/app-page-cache.js`, `server/app-rsc-response-finalizer.js`): a
  page whose prerender ends in `notFound()` (the field-hockey-only pages of a soccer or basketball
  build) is stored with its 404 and served from the cache, where the `headers()` rule replaced its
  policy, so that 404 went out with the pages' cache rule. It now gets the never-cache header a 404
  rendered on request has. One case is left on the Node server only: there the build skips those
  pages, so the first request for one after a start renders it and still carries the pages' rule
  (`public, max-age=0, must-revalidate`, which no cache may reuse without asking); every later
  request is served from the cache with the never-cache header.
- **ISR lifetime** (`build/prerender.js`, `server/app-page-response.js`,
  `server/app-route-handler-dispatch.js`): the prerender read a `headers()` Cache-Control rule back
  as each page's revalidate time, so under the earlier `s-maxage=300` rule `vinext start`
  re-rendered every "static" page after five minutes; pages are `revalidate: false`, as on Next.
  Dormant under today's rule, which has no `s-maxage`.
- **ETags and 304s** (`server/app-page-cache.js`, `server/prod-server.js`,
  `server/app-router-entry.js`): pages served from the cache had no validator, so revalidation
  never got a 304; they now carry Next's FNV-1a ETag, and both the Node server and the Worker
  entry answer a matching `If-None-Match` with 304. Cached Route Handler and metadata route bodies
  get none, as on Next.
- **Metadata and Route Handler prerendering** (`build/prerender.js`,
  `server/metadata-route-response.js`, `server/prerender-manifest.js`, `server/seed-cache.js`):
  only `"use cache"` metadata routes were prerendered and no Route Handler was, so the icons,
  every OG image, the manifest, sitemap and robots rendered per request. A Route Handler with a
  numeric `revalidate` keeps it as its ISR lifetime, as on Next.
- **One config, two targets** (`index.js`): with `cloudflare.config.ts` in the repo, vinext
  refused every build that lacked the `cloudflare()` plugin, so `pnpm build:vinext` could not run
  at all. A Vite config that imports `cloudflare` from `@cloudflare/vite-plugin` and calls it now
  chooses per build (found by the same text scan `vinext-cloudflare deploy` uses); the guard still
  stops a project whose Cloudflare config never wired the plugin in (no import, a type-only import,
  or a binding never called). A `vinext-cloudflare deploy` build that leaves the plugin out (no
  `--env cloudflare`) is refused too, since `cf deploy` would then upload a stale Workers build.
- **Build metadata in the Workers upload** (`index.js`): vinext's `.assetsignore` listed only
  `.vite`, so Workers Static Assets served `vinext-client-entry-manifest.json` (build-only
  metadata) publicly, where `vinext start` and Next answer 404. It is now listed too.
- **`.wasm` in the Cloudflare prerender** (`build/prerender-cloudflare-loader.js`): the
  prerender runs the Worker bundle in Node, which could not import next/og's `.wasm` modules the
  workerd way, so `pnpm build:cloudflare` died on the first OG image or icon. A loader hook now
  loads each one as a compiled `WebAssembly.Module`, as workerd does.
- **Force-static Route Handlers always read the cache** (`server/app-route-handler-dispatch.js`):
  a request vinext answers past the shared cache (an `X-Vinext-Interception-Context` header it
  cannot verify, which anyone can send) ran `/icon-192` and `/icon-512` again instead of reading
  their stored bodies. The Worker cannot draw an image (see "What the Worker ships"), so those
  answered 500. A `force-static` handler reads no request, as on Next, so its stored body is
  always the answer.

`patches/@vinext__cloudflare@1.3.4.patch` makes one change, in
`node_modules/@vinext/cloudflare/dist/cache/static-assets-adapter.build.js`:
`staticAssetsAdapter()` packaged the prerendered pages and metadata routes but not Route
Handlers, so the Worker rendered `/icon-192` and `/icon-512` with satori/resvg on every request.
It now packages them as it does metadata routes, under the cache key the Worker reads.

The patches were ported from vinext 1.0.0 on 2026-11-10. Four of the 1.0.0 patch's fixes were
dropped then, because 1.4.5 ships them: the header source with a nested group
(`/:path((?!_next/static/).*)`) is parsed correctly, a 404 rendered on request keeps its no-store
header against a `headers()` rule, an unknown param under `dynamicParams = false` gets the root
not-found, and a static Route Handler reads the cache. `scripts/checks/smoke-server.sh` still checks each
of those on all three servers, and that the patch's two internal headers
(`x-vinext-prerender-page-cache-control`, `x-vinext-cached-not-found-page`) never leave the server.
vinext 1.4.5's client router also asks for a page's RSC payload as Next does (the page's URL with
`RSC: 1` and a `_rsc` hash; a request without the hash is a 307 to the URL that has it), where
1.0.0 fetched `/<path>.rsc`; the smoke script follows that redirect.

Both patches are pinned to exact versions (`package.json` pins vinext 1.4.5 and
`@vinext/cloudflare` 1.3.4, and the `patchedDependencies` keys name them), so a version bump
means re-checking each hunk against upstream: drop the ones upstream has fixed and re-port the
rest. The way that worked for 1.4.5: install the new versions unpatched, run both builds, both
prerender assertions and `scripts/checks/smoke-server.sh` on both targets, and port only what fails.
Drop each patch entirely once upstream ships all of its fixes. The Cloudflare tooling is
pre-release and pinned exactly too: `@cloudflare/vite-plugin` 2.0.0-beta.sha-ad79608dd and `cf`
1.0.0-beta.6 share miniflare, `@cloudflare/config` and the workerd that `cloudflare.config.ts`'s
compatibility date follows, so bump the two together and re-run the Workers build, preview and
`--dry-run` (`pnpm-workspace.yaml` has the details).

## Further reading

- `docs/DATA-SOURCES.md` — every upstream endpoint, JSON path, enum and known gotcha, condensed
  from the build-time research spec.
- `docs/MULTI-SPORT.md` — extending the site to other sports: one sport per build, what is
  shared across sports and what is field hockey's, and the order of work after the `lib/sports/` seam.
- `docs/LEAGUE-RULES.md` — per league: points, order, tiebreak chain with citations, how
  multi-team ties are resolved, co-champions, the postseason, official sources and known data gaps.
- `docs/BYLAWS-2026-27.md` — the verified SCVAL by-laws excerpt that governs standings, points,
  tiebreaks and CCS qualification.
- `SPEC §n` and `BUILD-BRIEF` in code comments refer to the build-time research spec and build
  brief, which are not kept in this repo. Their §1.x sections survive, condensed, as
  `docs/DATA-SOURCES.md` §1.x; every other section number does NOT match DATA-SOURCES' numbering,
  so treat it as historical. New comments cite `docs/DESIGN.md`, `docs/DATA-SOURCES.md`,
  `docs/LEAGUE-RULES.md` or `docs/BYLAWS-2026-27.md` sections instead.
- `docs/DESIGN.md` — the implementation-ready design record: routes, tokens, component
  signatures, rendering rules, empty states, accessibility requirements. §15 is the multi-league
  amendment (what changed from the single-league design, and why). §22 is the EAL amendment (the
  fifth league and third section: what it reverses, its postseason surfaces, the copy rules and the
  measured budgets).
