# Rosters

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
team's roster while MaxPreps lists nobody, shown under its own note and link ([The rosters the pages read](#rosters)), as for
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
profile and on the school's 2025-26 roster; see the 2026-12-18 entry under [Girls soccer and boys basketball: recruiting](../research/soccer-and-basketball.md#girls-soccer-and-boys-basketball-recruiting)), and since 2026-12-19 Sacred Heart Prep's and Aptos' girls soccer, lists this site put together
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
disagreement; a class year a profile, club-tie or commitment source states may be either grade's ([Girls soccer and boys basketball: recruiting](../research/soccer-and-basketball.md#girls-soccer-and-boys-basketball-recruiting)). Since 2026-12-05 a conflict on any field may be marked `preferred`, with a `note`
saying why the cited page is the right one: the roster shows the page's value and prints the list's own as the
disagreement, for as long as MaxPreps shows the value it was marked against (`kept`); once MaxPreps changes it the
mark lapses, the list's value shows again and `pnpm roster-drift` says a person should re-read it. For a grade, MaxPreps'
own rosters of two or more earlier seasons are such a page (since 2026-12-24). And a team may
name which list its roster is read from (`listOfRecord`, below). A conflict may also cite, for a grade only, a
player's recruiting profile (`recruiting-profile`) or a scouting site's page for the player (`scouting-site`), two
kinds that never fill a value. Every value carries its source URL, kind and a confidence.

**Grades for a school list's players (`listedFills`, since 2026-12-13).** The overlay's records are joined on a
MaxPreps row, so a player only a school's own list names (`otherRosters` `listed`) had nowhere to take a grade
from another page. A team's `listedFills` records one, by the list's own first and last name, with the same
`grade` shape (value, derived, kind, source, confidence, note); the loader refuses a name the list does not have
or names twice (`src/store/players/rosters.ts`), and `pnpm build-players` reads it as the overlay's grade for that
player (`src/ingest/player-registry/registry-sources.ts`), so it fills only a blank and a grade the list states is kept, the
recorded one becoming the disagreement (`tests/ingest/player-registry/team-rosters/`). First used for nine of Newport
Harbor's listed players, from the class years on the team's 2025-26 Hudl roster, the same day 17 MaxPreps rows
took a grade from their schools' Hudl rosters (San Dieguito Academy 16, Berkeley 1): 141 ungraded varsity rows
became 115 (docs/DATA-SOURCES.md §1.1j, 2026-12-13).

**The rosters the pages read (since 2026-12-05).** No page reads MaxPreps' capture, a school's list or the overlay's
values directly. `pnpm build-players` builds `data/<sport>/team-rosters.json` from the player registry and those
files (`src/ingest/player-registry/team-rosters/`; the contract is `src/domain/players/team-rosters-schema.ts`), and
`src/store/players/rosters.ts` serves it: one varsity and one JV squad per team, each row a registry person (keyed by her
`playerId`; MaxPreps' unnamed "Player #11" and a name two players of one list share are rows of nobody, keyed
`row:…`). Each squad is read from a *list of record*: for varsity, MaxPreps where it lists anyone, else the school's
own list (`otherRosters` `listed`); for JV, whichever of MaxPreps' JV page and the school's JV list names more
players once the varsity players are taken out, the school's on a tie. The other list, and what a person recorded
in the overlay, fill what the list of record leaves blank and are printed as disagreements where they differ. A
player a list names twice is one row, and what her second row says differently is printed as the list disagreeing
with itself; a player on the varsity squad is never also on the JV one; a row a school
source marks JV on a MaxPreps varsity page that carries the whole program (Los Gatos) is on the JV squad, unless the
player's own season shows varsity (varsity box scores, say): the overlay's `level` is then `varsity`, `levelSource`
the page that shows it, and `note` why it is taken over the school's list. `SCVAL_SPORT=<sport> pnpm squad-levels` lists
who to look at: each player on a JV or freshman squad with a line in the box score of a varsity league game, which under
SCVAL's by-laws makes a varsity player of anyone but a field hockey goalkeeper (three games allowed). A varsity game
outside the league does not, and PCAL's by-laws let a player move back down at any time. The refreshes print the list as
warnings on the run page, and nothing is moved by it (`src/domain/players/varsity-league-play.ts`). Where a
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
only by the build, the scripts and the tests (theirs is `src/ingest/player-registry/roster-captures.ts`). Because the pages depend on this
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
pnpm fetch-rosters --level all                          # each level's, one after another
pnpm fetch-rosters --force                              # out of season too, when it otherwise reads nothing
```

## JV rosters

A team page lists the school's JV roster in a "JV roster" section (`#jv-roster`) after its varsity
roster, where one was found: 48 schools on 2026-11-06 (`src/store/levels/jv-rosters.ts`, shown by
`src/site/features/levels/TeamLevelRoster.tsx`). Two files feed it:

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
  scorebook list). 552 players; a team manager a list names is left out.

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
