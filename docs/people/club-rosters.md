# Kept copies of club rosters

## Girls soccer: club rosters

`data/soccer/club-rosters.json` is a kept copy of the public team rosters of the three Northern California girls
leagues ECNL runs: ECNL Girls Northern Cal and the ECNL Regional League's two conferences here, NorCal (NorCal
Premier's) and Golden State (the second teams of the 12 ECNL Northern Cal clubs), the GU14 through GU18/19 age
groups; and, kept by hand since 2026-11-25, the Girls Academy teams U14 through U19 of the eight clubs in GA's
Northwest conference (league `ga`, below). It is there so that a high school roster can be compared with the club
rosters the day a school posts it, without reading the leagues' pages again. The other recruiting builds keep one too since 2026-11-27 ([Club rosters in the other sports](#club-rosters-in-the-other-sports)). ECNL's three leagues, read on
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

## Club rosters in the other sports

Girls soccer's kept copy of its leagues' club rosters ([Girls soccer: club rosters](#girls-soccer-club-rosters)) has one for each of the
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

Volleyball's is on a weekly cron from December 15 to the end of February ([The weekly volleyball roster check](../operations/runbook.md#the-weekly-volleyball-roster-check));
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
the league, is not a finding: the fetch carries it forward ([An emptied roster is carried forward](#club-rosters-in-the-other-sports)), the copy still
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
  rosters at national events, disallows this crawler by name in its robots.txt, and no roster is read there.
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
