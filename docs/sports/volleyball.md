# Girls volleyball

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
  Divisions 1-5; /playoffs draws each from MaxPreps' published brackets ("The brackets, one per division", below),
  since the build names no division of its own (`ccsDivisions: []`), and links MaxPreps' bracket, whose six blocks
  `CCS.tournament` names. A game's place and a team's line name its own division and that division's champion
  (`src/site/shared/brackets/bracket-place.ts`), and once all six are read, from the seeding meeting's day, a team in
  none reads "Not in the CCS field" (`src/site/features/playoffs/ccs-field.ts`). The CCS calendar feed names the Oct 31 and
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
  hitting percentage are worked out from the counts, the percentage over the matches with attempts entered. The team page shows four small tables, the game page a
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

What it leaves out: si.com (the winter builds read it; this one does not yet, so its footer and /about do not name it
as a source: `READS_SBLIVE`, `src/catalog/leagues/leagues.ts`), the VNN calendars and the region
toggle. /club-calendar is on since 2026-12-06 ([Club calendar](../club-calendar.md#the-club-calendar)).

**The club season's home** (owner, 2026-12-06; DESIGN §40;
[Club volleyball on the volleyball build](../design/club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06)).
From December 2026 until the build rolls to its next high school season in August, volleyball's `/` is the club season's
hub, not the score view: volleyball's entry of `SPORT_HOMES` in `src/catalog/sports/home-switch.ts` is `'club-season'`,
and `src/catalog/sports/home.ts` spells out what follows from it. The hub's own address is `/club-season`
(`SPORT_FEATURES.clubHub`), which stays a page after August. It holds three blocks: "High school season" first (links to
the final scores at `/schedule`, Standings, Playoffs and Teams), the season calendar (the coming events of the club
calendar) and the local clubs by area. `/schedule` is today's score view at its own canonical address, with "Find your
team" on a first visit, and every link that meant today's scores points there. The header gains "Club season" as a
seventh link, on a tighter row from 768 to 1279px, and the More sheet a first row for it, above the reader's team. Every
other address of the build keeps its page: `tests/site/shell/sitemap-club-home.test.ts` holds every address of the
sitemap from before the switch (`tests/fixtures/volleyball/sitemap-before-club-home.json`) but `/` to a prerendered page
of the same kind, except three games the corrections ledger rejects. The test and its fixture last until the build rolls to 2027-28
([Rolling a build to a new season](../season-rollover.md#rolling-a-build-to-a-new-season), step 2). The hub's league
blocks, the league's pages and the refresh are later pull requests of the plan.

**The NCVA event file** (2026-12-12;
[Ready to build](../design/club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06), item 3).
`pnpm fetch-ncva` reads one NCVA event whole from TM2Sign's public API (DATA-SOURCES §1.18) into
`data/volleyball/ncva-<key>-<season>.json`: its age groups, rounds, groups, pools and brackets, sites and courts, teams,
matches with each set's points, and the league standings. Which event a key and a season slot name is
`src/domain/club-season/ncva-events.ts`'s registry (`power-league`: the 2026 Power League, event 2136, as the build's
archive season 2025-26, and since item 8 the 2027 league, event 2585, as its current season 2026-27, with no file until
its results are public: [The NCVA league refresh](../operations/runbook.md#the-ncva-league-refresh)). With no `--event`
the fetch reads the current entries only, never an archive one (`--event power-league --season archive` re-reads 2136),
and `--status <file>` writes what became of each event as JSON, ids and counts only, for the workflow. A flag that is on
with no age group the registry keeps listed yet writes nothing, when no file is committed, and says so
(`no-age-groups`). An archive entry keeps the 13s through 18s, a current one the 14s through 18s: last season's 13s are
this season's freshmen, and ties in `clubs.json` cite a 13s row of 2136. The file's name follows from the build's season
(`ncvaEventFileNames`, `src/domain/club-season/ncva-event-files.ts`). It reads one request a second as the other TM2Sign
fetch does (`src/ingest/sources/http.ts`): 286 requests and about five minutes for event 2136, a file of 3.5 MB (349 KB
gzip), one record a line. It writes only when what the file shows changes (`ncvaContentKey`), writes nothing for an
event whose public results flag has never been on, leaves out the results of a round or event whose flag is off, and
exits 3 after a write that found a flag turned off. A write is whole or none (a temporary file beside the file, renamed
over it). It refuses (exit 1, nothing written) a read that would drop a scored match (`--allow-dropped-scores` accepts
one once a person has looked), and one that loses a standings line no flag explains or more matches or team rows than a
live season loses, 1 % of the committed file's and at least 5 (`--allow-losses`); fewer lost matches or rows are written
and listed. `--dry-run`, `--out` and `--fetched-at` as the other fetches take them; `--capture <file>` keeps every
answer of the read (on a dry run and a failure too; a `<file>` that is an event file, a registered event's committed
file or the run's `--out`, is refused before the read as a usage error), `--replay <file> --out <path>` builds from such
a file with no request (an `--out` that is a registered event's committed file, by path or realpath, is refused the same
way), and `--rejoin` applies `club-rosters.json`'s `clubSlugs` to the committed file again with no request. The run
prints the sets with a side over 99, a typing error at the source the file keeps as stated (DATA-SOURCES §1.18). A team
is a USA Volleyball code within the event (its slug the code, lowercased), or one row (`<key>-<row id>`) when it has no
code or when one code names two rows of one age group with two different `club_team_id`s; every row id is kept on its
team, and its club record is the one any of its rows' clubs maps to. **The file is read at build time only**
(`src/store/club-season/ncva.ts`, with `node:fs`, never imported), so it is never in the Cloudflare Worker: a page that
shows it is prerendered (`dynamicParams = false`), and on the Worker the loader gives no events.
`tests/data/ncva-file.test.ts` fails on any import of an `ncva-*.json` file. **The league's pages** (2026-12-12; DESIGN
§41; [Ready to build](../design/club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06), item 5a),
behind `SPORT_FEATURES.clubLeague` (volleyball only): an age group's page, one page per round of it, and a team's season
page (routes above), a page for every day of play, and on `/club-season` one block per league (item 5b: where the league
stands, its days, its age groups with the top of their standings). Every number on them is the file's: the standings as
the NCVA gives them, pool tables counted from the matches, brackets drawn from the matches' tracking labels
(`src/domain/club-season/`, pure; `src/site/features/club-season/league/` builds what the pages print). The pages import
no data file: they read the loader at build time, so the event file stays out of the Worker
(`assert-vinext-prerender.ts --cloudflare` scans the bundle for the file's strings). To build and check them:

```bash
SCVAL_SPORT=volleyball pnpm build && SCVAL_SPORT=volleyball pnpm assert:prerender && SCVAL_SPORT=volleyball pnpm assert:budgets
SCVAL_SPORT=volleyball pnpm exec tsx scripts/checks/lib/club-season-samples.ts     # the pages smoke and axe sample
SCVAL_SPORT=volleyball bash scripts/checks/smoke-server.sh http://127.0.0.1:3000 next
SCVAL_SPORT=volleyball SCVAL_A11Y_SCORE_VIEW=/schedule node scripts/checks/a11y-axe.mjs
```
**Following club teams** (2026-12-12; DESIGN §41.8; item 5b). A team page's "Follow" button stores the team in its season, `<season>/<slug>` (`2025-26/g16aaa1nc`; the slug is its code in lower case, or `<event key>-<row id>` for a team with no code), in this browser's `localStorage` under `scvalfh.clubTeams`, space-separated, at most 40, the festival's pattern with a list of its own: a head script stamps `<html data-club-follow="…">` before first paint and a generated stylesheet reveals the hub's link to `/club-season/your-teams` (hiding the hub's sentence on how to follow), the cards on that page and the day pages' "Teams you follow" block, and stars the team on every day page, so no page waits for JavaScript and nothing shifts. The season is part of the entry because a club gives a code to another group of players the next season: last season's follow finds last season's team only. An entry of any other form (a bare slug) is dropped where it is read. A slug the team had earlier in its season (`formerSlugs`, in any of the season's events) finds the team too, on every page. With 40 stored, the button is disabled and links "Your teams". The feature ships two small scripts and the head script: the button on team pages and a piece on `/club-season/your-teams` that prunes the stored list (a team the build no longer has stops counting toward the 40; a former slug becomes the current one); a list that holds only teams with no page here shows a line saying so on that page until it is pruned. Both scripts are imported inside a branch folded on `SCVAL_SPORT`, so the other builds carry neither.

**How a tie reaches a team's page** (2026-12-12; [Ready to build](../design/club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06), item 4). A tie made from a league roster cites its address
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
players in volleyball without a high school link see if you can find evidence of a high school link through recruiting
pages. Link all the recruiting pages you can find for the players. Let's give volleyball club players a full player
record in our data jsons like high school players. If you find links to schools outside of our covered high schools
display them also"). Every player of a club's league roster in the kept copy whose row no club tie cites is a *club
person* of `data/players.json` (`src/ingest/player-registry/club-people.ts`; 5,294 on the committed copy, both club
seasons), with an id that never changes, a stint a club season on her club (level `club`) and the class year her own
pages give. Her recruiting pages are filed under her in `data/player-accounts.json` (round `club`), and what her pages
say of her (her high school, her commitment) in `data/volleyball/club-people.json`; `pnpm build-players` rebuilds the
club people with the registry and writes `data/volleyball/club-player-index.json`, which the team pages read at build
time (`src/store/clubs/club-player-index.ts`). A club person's row on a club team's page shows "High school:" and the
school her pages name: a school this site covers links its page, any other is its name and town. Then her commitment and
her pages, as a school roster's. The pages were found by name on SportsRecruits, Hudl and Prep Dig (a Prep Dig page only
when the player has claimed it, a new platform), each linked only when it names her club or club team, or, naming no
club, gives a class her team admits and places her in the area this site covers as the only page of her name; each read
twice. 2,152 pages are linked for 1,816 club people (1,670 Hudl, 360 SportsRecruits, 122 Prep Dig), with the high
schools of 619 of them (175 at schools this site covers, 444 elsewhere) and 20 commitments. Prep Dig's Recruiting table,
which that round did not read, and SportsRecruits' "Committed to" line gave 17 more on 2026-12-24. Where a page tied a roster
row to a player on a covered school's lists, the row became a club tie of that player in `data/volleyball/clubs.json`
instead. NCSA answers only a browser challenge now and was not read. Follow-ups the same day, on the owner's reports of
players left unlinked (Pearl Chertock, Evonne Hsieh, Samira Zamora Espinoza, Isabel Qiu, Mia Porcella, Ella Biagi,
Alessandra Christine Sioco, Luella Larochelle-Tran, Jac Greenfield): Prep Dig's school team pages were read for the
players they list (a page's address need not be her name: `pearl-chertok`, `kennedy-whyte-2`), and Hudl's search was
read again keeping a name with a middle name or one letter off; 49 more pages and 17 more schools. The covered schools'
past MaxPreps volleyball rosters (freshman, JV and varsity, 2023-24 to 2025-26) were read, since the league-roster
comparison reads only this season's lists: a club person the past rosters name at one covered school, under one career,
with a class her team admits, has that school with her career page as its source (`maxpreps` in `club-people.json`,
whose class is a class year of hers; 175 schools, and 56 records gained the class), and where the school player is in
the registry (a senior of 2025-26 on a stat sheet) the row became her club tie. A tie now also cites her older row at
the same club, which the comparison sets aside as an older season (23), and `ONE_PLAYER_NAMES` gained three pairs (a
hyphenated surname's first half, a surname with its particle, a renamed MaxPreps career), and 16 on 2026-12-24
([Club rosters](../research/club-rosters.md)). A page or roster whose class
disagrees with her own page's is left out (Naomi Garcia, Tatum Titley), as is a namesake on another club (Half Moon
Bay's Sophia Serrano is SF Elite's). The top 25 teams of each age group (2026-12-14, the owner's request after Laguna
Creek's Peni (Mina) Brown, a school this site does not cover; 13s to 18s, from the 2025-26 standings): 1,101 of their
1,842 players had no school. Ten clubs of those teams had no record in `data/volleyball/clubs.json` (OMNI, SynergyForce,
RAGE, Valley Volleyball Academy, Club Solano, Northern Nevada Juniors, Tstreet Sierra Nevada, Golden State, Dynamix,
NCVC), so their players were no club people; they have records now, mapped in the kept copy's `clubSlugs`. Each player
was then looked for on MaxPreps (its search by name, and the 2025-26 and 2026-27 rosters of 631 Northern California and
Reno-area schools, read whole), Hudl, SportsRecruits, Prep Dig and a web search. A MaxPreps career counts when it is the
only one of her name (or a nickname, middle-name or hyphen form of it) with a class her team's age group admits at a
school in the area (a girl who moved schools is her newest career); a namesake of that class at a second area school, a
page naming another school, or a class her own page contradicts leaves her out. 585 more club people have a high school
(200 high, 385 medium; 17 at schools this site covers, 28 in Nevada), and 299 more pages are linked, and Cali Tangaan's
tie cites her row (Calliope). Four rows whose name is a covered school's player's are left as they were: Ellie Yang's is
on two clubs that season, and Victoria Woo, Aline Grinspan and Shyla Wang are 2026 graduates whose school rows the pages
no longer list, so a tie would hide the row. The 2025-26 event archive was rejoined (`pnpm fetch-ncva --rejoin`) so the
ten clubs' teams link their club pages. A club person's school may now rest on her club's own page or another public
page (`club-site`, `other`; the owner's word: "use whatever sources make sense"). 511 are still without a school, 255 of
them 13s, most in middle school. The owner's follow-up the same day: four players with two MaxPreps careers at one
school (a JV career and a varsity one, never merged by MaxPreps) have that school now (medium; each cites her newer
career), and Benicia's two Kiarra Vasquez careers are left apart, since their hyphenated surnames differ (-Kingston,
-Singson). A second web search over the 15s to 18s still without a school added 51 more (17 high: a page names her club
and her school, among them NCSA profiles, MaxPreps careers whose club line names her club, OMNI's own commitments page
with a college's roster, and Union Volleyball Academy's podcast page; 34 medium: a school's own roster, her MaxPreps
career or a college's roster that names her school and no club; 21 at schools this site covers, 4 in Nevada). Same-named
schools are settled by city (Sacramento's St. Francis, Woodland's Pioneer and the Lincoln of Lincoln, Placer County are
none of this site's). Two rows became club ties of covered schools' players (Aptos's Hannah Kapadia, whose club roster
spells her Hanna, and Monterey's Katy Gera, whose club roster says Katelyn, a pair added to `ONE_PLAYER_NAMES`). Left
out: Milpitas's Natasha Lacuzong, a 2026 graduate, keeps her club-person record rather than a tie; Gia Johnson of Monte
Vista Christian stays a club person, since a tie would give the school's player two Hudl pages; Malika McKinney's
MaxPreps class (2028) disagrees with her Hudl page's (2029); a Riordan roster lists Alexis Sales among its managers;
four names with several namesakes in the area, and a beach roster with no class, are left as they were. **Several pages
on one site** (2026-12-15, the owner's decision: "allow people to have more than one Hudl or other recruiting page per
site. Let's make one the primary (ideally the most up to date one)"): a person in `data/player-accounts.json` may have
several pages on one platform in one sport, and then exactly one of them carries `primary: true`, the one she keeps up
(the newest team or season, the latest activity); a page alone on its platform carries no mark
(`src/domain/players/accounts-schema.ts`, invariant 3). Claimed MaxPreps career pages follow the same rule (later that
day, the owner: "allow multiple claimed MaxPreps pages in the same way"): a person MaxPreps gave two careers keeps both
pages, one primary, and a row shows the page of its own career, the other being her other career's
(`src/domain/players/row-profiles.ts` `pagesForRow`; drift only when none of her career pages is the row's). The player
indexes list the primary first of its platform (`primaryFirst`), and a row shows only the primary, one link a site and
sport (later that day, the owner: "we only want to display one recruiting page per site. But keep the other ones in our
data"; `src/site/shared/players/profile-links.ts` `profileLinks`); the others stay in `data/player-accounts.json` and
the indexes, unshown. When `pnpm build-players` finds two records one person and both have a page on a platform, it
keeps both and chooses every sport's primary together, keeping as many marks as it can and then the page of the id that
stayed (`settlePrimaries`), so a merge never stops a build; a person may move the mark. Filed the same day, each read
again: the second pages earlier rounds had left out, one a platform (the Hudl club-team profiles of Maddie Willoughby,
Sophie Cartagena, Amani Keller, Klea Kullolli, Addy Garry and Rebecca Li; Betty Kelsey's two Hudl profiles; the older
field hockey Hudl profiles of Brooke Willoughby, Kate Watkins and Madison MacAloney; the second NCSA pages of Roxana
Jafarpur, Sophie Sant and Colette von Klemperer), and Gia Johnson's tie to SAND 18-Black, her club person's Hudl page
now her second (her school's profile, active in November 2026, primary). Two such pages are gone (Camryn Anderson's
second Hudl profile, Scarlett Gammack's second SportsRecruits page). **The club page** (2026-12-12; DESIGN §17.7;
[Ready to build](../design/club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06), item 6), behind
`SPORT_FEATURES.clubTeamGroups` (volleyball only): `/clubs/<slug>` is the club's one page in the league. After its links
it lists its teams, one section a season, newest first ("2025-26 teams", with the read's stamp), each team once however
many of the season's events it is in, by age group oldest first, each by its page's title linking its season page, with
its standing in each age group as its page gives it, its next day of play from the days its page lists, and how many
tracked players it lists; then its players, grouped by team when two thirds of those with a current listing are on one
(`groupByTeam`, `src/domain/clubs/club-team-groups.ts`, pure and fed any build's teams; volleyball's are each team
page's own list, `teamSeasonPlayers`): a player under her team by name and school, the rest under "No team page" in the
full rows. `/clubs` gives each club its count of teams a season and counts the league's clubs with no record in one
line. On the 2025-26 file: 48 clubs with 422 teams, 24 of those clubs with players grouped by team; 494 of the 803 rows
the club pages list are under a team (147 teams), 309 in full rows. Soccer's and basketball's club pages take the rule
in a pull request of their own, by turning the switch on and feeding it their teams; the other builds' pages are
unchanged. **The school's side** (2026-12-12; DESIGN §17.4, §17.8;
[Ready to build](../design/club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06), item 7), behind
the same switch: on a team page's roster and JV roster and on `/recruiting`, a club line gains the NCVA team her tie
cites, with its season in the link ("Vision (2025-26: Vision 17 Blue)"), where the join gives a team whose page exists
and whose club is the tie's; and a school's team page gains "Players by club team" above the roster's footnote
(`summarizeClubTeams`, `src/domain/clubs/club-team-summary.ts`). On the committed tree: 386 roster rows on 54 of the 60
school pages and 116 JV rows on 23 pages carry a team link (502 of the 828 rows on `/recruiting`), and 54 pages carry a
summary. The other builds' pages are unchanged.

Not done yet: the hosting project and its domain, and the CCS Volleyball Bylaws' allocation of the field. The smoke
and axe passes run on this build in ci's sport job (volleyball), against the Worker under `workerd` (2026-12-12, item
5a). Both scripts follow the home switch (`scripts/checks/smoke-server.sh` reads it from `src/catalog/sports/home.ts`); axe's score-view
probes are aimed at the score view here with `SCVAL_A11Y_SCORE_VIEW=/schedule`.

## Girls volleyball: SCVAL and BVAL (2026-11-14)

The owner asked for a volleyball site "like basketball and soccer", SCVAL and BVAL only, girls. It is the fourth
build (`SCVAL_SPORT=volleyball`), switched module by module like the other two, and the first of them made
with its season already played, so the postseason code ran on real results the day it was built.

- **The sport.** `src/catalog/sports/volleyball.ts` (`VOLLEYBALL`, `VOLLEYBALL_GIRLS_SEASON`), ids read from the hub
  (`maxpreps.com/ca/volleyball/`, the girls'), team contexts and the six leagues. `current.ts` gained
  `IS_VOLLEYBALL`; every data switch is four-way. `Sport.scoring.overtime` gained `'none'` and
  `Sport.stats.model` `'volleyball'`.
- **The score is sets.** `gf` / `ga` hold sets won and lost, labelled SW / SL / SD. `src/catalog/sports/deciders.ts` reads a
  volleyball build as a sport with no ties and no sudden-victory overtime.
- **The leagues and registry.** `src/catalog/leagues/config/volleyball/{scval,bval,sections}.ts` and
  `src/catalog/teams/registry/volleyball/{scval,bval}.ts` (the same 41 schools as basketball, in volleyball's divisions).
  The engine gained four tiebreak stages: `h2h-sets-won` and `h2h-set-ratio` (computed) and `set-points` and
  `second-meeting` (uncomputable terminals).
- **The official schedules.** `scripts/season/build-scval-volleyball-fixtures.ts` (the grid's bye cells are read and
  checked) and `scripts/season/build-bval-winter-fixtures.ts`, which now knows a third sport and passes over the
  play-in line of two BVAL documents.
- **The CCS block.** `CcsConfig.tournament` gained `otherBrackets`, so the tournament page is recognised and
  read as published where the championship has an Open Division and Divisions 3-5 as well; a build with no
  named divisions stores no `divisionsPublished`. `src/domain/games/classify.ts` rule 1d keeps CIF State bracket games out
  of the CCS.
- **The brackets, one per division (2026-11-14).** MaxPreps' tournament pages are server HTML that carries a whole
  bracket (every matchup, seed, result, and the ids that join one game to the next), so a build that names no CCS
  division of its own (`CCS.ccsDivisions` empty) reads them whole: `src/ingest/sources/maxpreps/tournament.ts` parses a
  page, step 09 (`src/ingest/pipeline/steps/brackets-step.ts` `stepBrackets`) stores every CCS division from the
  tournament page the bracket poll already reads, and one page per CIF State division a team of ours plays in (the
  `bracket.url` of its games; resource `tournament-bracket`, corpus path `maxpreps/tournament/<bracket id>`), as
  `playoffs.brackets`, each bracket carried from the previous snapshot when its page was not read. /playoffs draws one
  bracket per division (`src/site/shared/brackets/published-brackets-view.ts`, `PublishedBrackets.tsx`): the CIF State
  divisions first, each as the NorCal regional and the state final, then the CCS's Open Division and Divisions 1-5.
  Since 2026-11-29 every division is drawn, ours in it or not, and step 09 reads every CIF State division from the
  championship's division list (resource `tournament-divisions`;
  [Every CCS division and NorCal regional](../history.md#every-ccs-division-and-norcal-regional)). A game's "Bracket"
  link lands on its own card, a CIF State game's included (`bracket-link.ts`). Basketball and soccer take the same path
  once MaxPreps publishes their brackets.
- **Stats.** The parser's column maps, the team tables, the box score and the player boards have a volleyball
  branch each, built on basketball's one-line-per-player model with rates per set played.
- **Data.** Under `data/volleyball/`, from the usual fetchers, and a corpus of the run
  (`tests/fixtures/corpus/volleyball-2026-11-14/`, captured with `--no-cifss`) that rebuilds the snapshot
  offline. `data/players.json` was rebuilt with the fourth sport.
- **JV rosters from the schools' sites** (added 2026-11-14). `data/volleyball/jv-rosters-school-sites.json`
  holds the 2026-27 JV lists 13 of the 41 schools publish themselves, found in a sweep of every school's
  site; [Girls volleyball](#girls-volleyball), names each source and what was left out. Ten more schools' were added 2026-12-23.
- **Deploy.** `update-data-volleyball.yml` (Aug–Nov, twenty minutes after field hockey's refresh; weekly, Saturday mornings, since 2026-11-21), ci's
  `volleyball` job, the deploy gate's matrix and `scripts/vercel-ignore-build.sh` know the fourth sport. The
  hosting project and its domain are the owner's to create.

**Recruiting (2026-11-13).** The owner asked for "a search for recruiting pages, commits, and clubs for
volleyball like we did for field hockey". The volleyball build now has /clubs, /clubs/[slug], /commits and
/recruiting (`HAS_RECRUITING`), from `data/volleyball/{clubs,rosters-enrichment,instagram}.json`
([Girls volleyball: recruiting](../research/volleyball.md#girls-volleyball-recruiting); DATA-SOURCES §1.11). What made the pages every recruiting build's:

- A profile or a commitment in the build's own sport names no sport, whichever build it is
  (`src/domain/players/roster-overlay-schema.ts` and `src/site/features/commits/commit-view.ts` compare with `SPORT_ID`, where they
  compared with `'field-hockey'`).
- `src/store/clubs/clubs.ts` validates the file in every recruiting build; `SEARCHED_REGIONS` is per sport (volleyball:
  the Peninsula and the South Bay).
- /about#recruiting takes its sport words, and the few sentences about where the research looked, from the sport
  (`src/site/features/about/sections/RecruitingSection.tsx`).
- The copy rules: the tied-game pattern of a sport with no ties leaves a player's tie to a club
  (`CLUB_TIE_WORDS`), and a club's own description is data, so a club that also runs a boys' program is not the
  site naming another build's program.
- /club-calendar stayed field hockey's (`HAS_CLUB_CALENDAR`): `data/field-hockey/club-events.json` is field hockey
  research. Since 2026-12-06 volleyball has its own, `data/volleyball/club-events.json`, the NCVA's girls' events
  (the plan below, pull request 1).

**Recruiting, winter builds (2026-11-21).** The owner asked to "run the recruiting pages search for both soccer and
basketball". The soccer and basketball builds now have /clubs, /clubs/[slug], /commits and /recruiting
(`HAS_RECRUITING` is every high school build's; `val-soccer`, which lists no players, stays without them), from
`data/{soccer,basketball}/{clubs,rosters-enrichment}.json` ([Girls soccer and boys basketball: recruiting](../research/soccer-and-basketball.md#girls-soccer-and-boys-basketball-recruiting); DATA-SOURCES §1.15). The owner also asked that last season's soccer commitments of players
now on a roster be shown with no label of their own, that the two-year colleges' levels be added, and, when the
research found MaxPreps' winter rosters a season behind on grades, to "accept the players with outdated grades for
now". What made that possible:

- `SPORT_FEATURES` turns `recruiting` on for soccer and basketball. A file no round has filled (no `notes`, no
  records) is a placeholder (`isResearched` in `src/core/schema-primitives.ts`): its pages name no searched area and
  print no research date, and a clubs file may hold no club (`src/domain/clubs/clubs-schema.ts`). `SEARCHED_REGIONS` is a
  `bySport` choice (soccer: San Francisco, the Peninsula and the South Bay; basketball: none, since no directory
  lists the boys' travel programs), and so are the /about recruiting section's sport words.
- The copy rules read a player's commitment in another sport (a basketball player's football commitment) as data
  about the player, not the site naming another build's program (`scripts/checks/assert-copy.ts`); basketball, with no
  tied games, takes volleyball's exception for a player's tie to a club (`scripts/checks/lib/copy/`).
- Last season's commitments: the four players of `data/soccer/prior-commits.json` on a 2026-27 roster were copied by
  hand into `data/soccer/commits.json` (gone) as ordinary commitments; the prior-commits files stay as the 2026-11-18
  record, and `tests/ingest/player-registry/prior-commits.test.ts` no longer forbids pages naming them.
- `COLLEGE_DIVISIONS` gained `njcaa` and `cccaa` in every sport's `commits.json` (`src/domain/players/commits-schema.ts`),
  worded "NJCAA" and "CCCAA" on /commits ("a CCCAA program").
- Since 2026-11-26 what is known about a player beyond one roster row is filed under her registry id, once for every
  build: her recruiting pages in `data/player-accounts.json`, her college commitment in `data/commitments.json`, and
  her ties to a sport's clubs in that sport's `clubs.json` `memberships`. Each build finds the people on its rows
  through `data/<sport>/team-rosters.json` and `data/<sport>/player-index.json`, which `pnpm build-players` writes, so a two-sport player's pages and
  commitment show on both builds' rosters from one record ([The player registry](../people/registry.md#the-player-registry)).
- Stale grades: a grade conflict in the roster overlay may be marked `rosterBehind` (`other` exactly `kept` + 1),
  and may cite a recruiting profile or a scouting site (`CONFLICT_KINDS`, `src/domain/players/roster-overlay-schema.ts`). Profiles,
  club ties and commitments check a stated class year through one function, `classYearAgrees`
  (`src/domain/players/class-years.ts`, called by `src/domain/players/roster-join.ts`), which accepts the corrected class on a marked
  row. Until 2026-12-05 the roster kept MaxPreps' grade and said MaxPreps shows last season's; since then every
  page shows the corrected grade, marked as from the cited page, and the roster prints MaxPreps' own as the
  disagreement ([The rosters the pages read](../people/rosters.md#rosters)). On 2026-12-24, 140
  basketball, 15 soccer and 4 volleyball rows carry the marker, and 11 rows of the four sports a grade marked `preferred`.
- Since 2026-12-05 every build's pages read `data/<sport>/team-rosters.json`, which `pnpm build-players` writes from
  the registry: a team's roster is read from a list of record (MaxPreps, a school's own list where MaxPreps lists
  nobody, or the one a person names in the overlay's `listOfRecord`), and a conflict marked `preferred` shows the
  cited page's value in place of the list's.

**WCAL and WBAL (2026-11-14).** The owner asked for the two leagues on the volleyball site too.
`src/catalog/leagues/config/volleyball/{wcal,wbal}.ts` and `src/catalog/teams/registry/volleyball/{wcal,wbal}.ts` add the same 19 schools
as soccer, in volleyball's own WBAL divisions (60 teams); league matches are read by membership, the corpus was
recaptured with all four leagues, and a second recruiting round (2026-11-14) covered the new schools ([WCAL and WBAL in the volleyball build](../coverage.md#wcal-and-wbal-in-the-volleyball-build), [Girls volleyball: recruiting](../research/volleyball.md#girls-volleyball-recruiting)).

**The rest of the CCS and the AAA (2026-12-13).** The owner asked for volleyball across all of the CCS and the AAA,
"like basketball and soccer", independents included. `src/catalog/leagues/config/volleyball/{pal,sccal,pcal,psal,aaa,independents}.ts`
and their registries add 100 teams (160 in all), the `sfs` section joins `VOLLEYBALL_SECTIONS`, and four schools join
`src/catalog/schools/table/ccs.ts`. The season was over, so the data was fetched once with `--force`. Last season's standings
come from the AAA's own table; the other new leagues publish none that a script can read. Their recruiting sweep and the
PAL's own volleyball documents (its site refuses scripts) are not done ([The rest of the CCS and the AAA in the volleyball build](../coverage.md#the-rest-of-the-ccs-and-the-aaa-in-the-volleyball-build)). The volleyball Worker grew with the data, 2,859,357 B to 3,669,357 B gzip, so its line in
`scripts/checks/assert-budgets.ts` moved from baseline + 1700 KB to + 2500 KB (92 % used), by the rule of every earlier move.

Not done yet: a refit of the rating constants on finished seasons; the CCS Volleyball Bylaws' allocation;
BVAL's 2025-26 standings; "match" for "game" in the site's own copy; the
smoke and axe passes on the volleyball build; the volleyball programs' own Instagram
accounts. The club season has a plan, and its league half is built (items 1 to 8 under [Ready to build](../design/club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06); item 8b, the
tournaments and the Premier League are not): the next section.
