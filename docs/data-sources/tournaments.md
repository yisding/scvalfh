# Data sources: tournaments (§1.8, §1.16)

### 1.8 OUTSIDE TOURNAMENT — the Tournament of Champions (Southern Section, not CIF)

Found 2026-10-29 while asking what MaxPreps' two contestType-4 Huntington Beach games were. The Los Angeles
Field Hockey Association's Tournament of Champions ("TOC") is an eight-team end-of-season bracket for Southern
Section teams that CIF does not run: 2026 round 1 Thu Oct 22, semifinals Tue Oct 27, final and third-place game
Thu Oct 29 at Huntington Beach High School (third place at Miller Field). Config: `TOC` /
`SectionConfig.outsideTournament` in `src/catalog/leagues/config/sections.ts`; tag `outside-tournament` (`src/domain/games/classify.ts` rule 1b, a
window Oct 22–29 over every game between two Southern Section registry teams, ahead of the contestType rule);
listed on `/playoffs#toc`, the tournament's own section, which holds the Sunset and LA independents cards. Sources, none official:
- `https://hwchronicle.com/114175/sports/field-hockey-concentrates-as-a-group/` (Aug 25 2026: "defending their
  title of the Los Angeles Field Hockey Association (LAFHA) Tournament of Champions") and
  `https://hwchronicle.com/112272/sports/field-hockey-wins-tournament-of-champions-2/` (Nov 15 2025: the 2025
  final, 4-0 over Newport Harbor, Oct 25, with its first-round and semifinal wins; the 2025 bracket on
  /history/2025-26 `#toc` is built from it and MaxPreps' 2025-26 schedules, see "2025 section playoff
  brackets" above). A 2023 story called it the "Sunset League Tournament of Champions".
- `https://www.hbfieldhockey.com/events` (Huntington Beach's program site): "TOC Playoff - Round 1" Oct 22,
  "Round 2" Oct 27, "Championship (HBHS)" and "3rd Playoff (Miller)" Oct 29.
- `https://www.bonitaathletics.org/sport/field%20hockey/girls/`: "TOC Round 1" Oct 22, "TOC Round 2" Oct 27,
  "Championship Game" Oct 29.
- MaxPreps carries no event name (`contest.name` null, empty tournament id, bracket fields null); only Huntington
  Beach's rows are contestType 4, the rest 1. si.com labels every TOC game "Playoffs" (`gameTypeLabel`), as does
  the CIF-SS widget's Game Type column (§1.2a); both stay cross-check only.
- No LAFHA website, bracket or seeding was found; the pairings are never inferred into seed copy (copy rule 5).
Data consequences: the two duplicate rows the event exposed are duplicate rows of their games’ fixtures in the ledger (`src/domain/corrections/`; a second
Harvard-Westlake 6-0 Temecula Valley on Oct 23; a scoreless Newport Harbor at Glendora on Oct 22, the game having
moved to Oct 24). The third-place game (Newport Harbor v Edison, Oct 29) is not on MaxPreps. A Nov 7 all-star
game at Chaparral (hbfieldhockey.com) may surface as team rows inside the Southern Section's season window.

### 1.16 NATIONAL HOCKEY FESTIVAL — TourneyMachine's public feed

Kept in `data/field-hockey/festival.json`, `data/field-hockey/national-clubs.json`.

USA Field Hockey's 2026 National Hockey Festival (Thu Nov 26 to Sat Nov 28, Paradise Coast Sports Complex, Naples, Fla.;
`/festival`, DESIGN §35) publishes its schedule, pool tables and results on TourneyMachine, tournament
`h20260601141424398b290c0851f3e4c`. The field hockey build only (`HAS_FESTIVAL`, `src/catalog/sports/features.ts`);
another sport's build reads neither file. Decoded on 2026-11-26 from the JSON TourneyMachine's own public web app loads
(its `global.js`), with no login and no key. Two endpoints, both under `https://tourneymachine.com/Public/Service/JSON/`
(`src/ingest/sources/tourneymachine/`):

- **`TournamentResultsLastUpdated.aspx?IDTournament=…`** (~30 bytes, `cache-control: public, max-age=10`): a JSON
  string such as `"v6_11\/26\/2026 3:26:47 PM"` that changes whenever the tournament does; the web app polls it and
  re-reads the feed only when it moves. The time is the server's clock in UTC (it read 3:13:00 PM at 15:13 UTC, when
  four scores posted), and the space before AM/PM is a narrow no-break space (U+202F). It is stored opaque as
  `sourceVersion`; only the cached-copy check below reads the time out of it (`versionInstant`).
- **`TournamentResults.aspx?IDTournament=…&nofile=true`** (~275 KB, gzip): the whole tournament. Cloudflare serves it
  from cache (`max-age=30`; a copy was seen served at age 82, made 15:17:21 while the version already read 3:13:00
  PM), and the endpoint answers any extra query parameter with a 302, so the cache cannot be bypassed. A read whose
  `Last-Modified` is not more than 2 s after the version's own time is treated as a stale copy: both are cut to the
  second, so a copy made earlier in the very second a score went in carries the version's own stamp, and the 2 s
  cover the two servers' clocks (`feedIsCurrent`, `FEED_CLOCK_MARGIN_MS`); a false "stale" costs one more read, a
  false "current" would lose a score. A stale copy newer than what the committed file holds is still written, stamped
  `cached_<its Last-Modified>` (`cachedCopyVersion`): never a real version, so the next run reads again, and an
  instant `versionInstant` reads back, so a later copy is compared with what was actually published. A copy no newer
  than that keeps the committed file whole, so a `--force` run or two cached copies arriving out of order can never
  put older results back.

What the feed holds, and how `normalizeFestival` reads it:

- Divisions, pools and games share one integer sequence (divisions 1, 3, 5, 9, 14, 16, 22, 29; games 31–325) and are
  keyed by it as a string; teams and fields are keyed by hex ids. A division's own `IDDivision` is a hex id used only
  in its bracket page's URL. A game's division is the division whose `IDGames` lists it; a team's pool is the pool
  whose `IDTeams` lists it (teams carry no pool).
- A pool's `IDTeams` is re-sorted by TourneyMachine as results come in, and its public table prints it as given: that
  order is the pool's rank, kept as `pools[].teamIds`, except that teams level on points, wins, goal difference and
  goals for are listed alphabetically by raw name (Pool S on 2026-11-26: "Atlanta FHC U19" over "FHL", both 1-0-0, +1,
  2 goals; Pool C: "IFHCK Thunder" over "U12 Gateway Red Stripes", age token and all) until the event staff fill the
  placement sides. Regs D.2 break such a tie on the head-to-head result, then a shoot-out or a coin toss, none of
  which the feed carries, so the pages rank those teams equal and leave their placement slot open (DESIGN §35.5). Team records are the `*Pool` fields (points 3/1/0, regs D.1).
- `S` is the venue's naive wall clock (Eastern Standard Time all three days, so `startUtc` is `S` + 5 hours); every
  game starts on the hour and lasts 55 minutes. `S1`/`S2` are 0/0 before a result, so a score is kept only when `F`
  (final) or `I` (scoring started) is set; `I` without `F` is read as live (no live game was observed).
- Placement games (`BR`, all Saturday) name their sources as a pool's hex `IDPool` (`BT1S`/`BT2S`) and a place
  (`BT1SPP`/`BT2SPP`, a string); `T1`/`T2` hold the slot's text ("Pool T 3rd Place") until TourneyMachine names the
  team. No game is fed from another game (`BT*SGN` is "0" throughout). `LP`/`TP` are the box's position in
  TourneyMachine's bracket drawing: clustered into columns (330 and 335 are one) and ranked top to bottom, they are
  `layout`. Game numbers ("B3") are unique per division only and do not follow the drawing; B3 is played before B2 in
  the single-pool divisions. There is no shoot-out field, and a placement game tied at full time goes to a shoot-out
  (regs D.4), so a tied final names no winner.
- Fields all have `Sort` 0 and come in no useful order: they are ordered by the number in their name.
- **Dropped on purpose:** every team's `Color`, which is re-randomized on every request (about 115 of 118 changed
  between two reads with no result between them), so keeping it would commit on every run; `SS`, `DID`, `ISID`, `N`,
  the work team (`T3`), the video fields, `BL`/`SL`, and the teams' `City`/`State` (blank). `BracketFinalDictionary`,
  `PlaceDictionary` and `AthleteDictionary` are empty. The bracket pages (`BracketUpdated.aspx`) are not read: their
  column titles are made from the sources ("Pool R and S crossovers").

Slugs are made, never read: divisions from their names (`u14-11v11`, `u14-coed`, `adult`; never `schedule`, `clubs`
or `teams`, the static routes beside `/festival/[division]`), teams as the division's slug and the name without age
tokens (`u16-san-francisco-hawks`; a collision takes `-2` in team id order). At an event read from pages (§1.16d) a team
renamed later keeps its first slug. The file is held to
`src/domain/tournaments/event-file-schema.ts`, and its content key ignores only `fetchedAt`: `sourceVersion` is content, so a
version bump commits and the next run's check stops at the 30-byte read.

Budget: `.github/workflows/update-data-festival.yml` runs three times an hour after each game slot during the event.
Each run costs TourneyMachine one ~30-byte version read; only a run whose version moved reads the whole feed once
(`scripts/refresh/fetch-festival.ts`, through `src/ingest/sources/http.ts`: the site's descriptive User-Agent, a 15 s timeout,
retries on 429/5xx only), and only a change in content commits. The browser never calls TourneyMachine. The job tests
the read with `tests/ingest/sources/tourneymachine/` (three trimmed captures of 2026-11-26 in `tests/fixtures/tourneymachine/`),
`tests/data/festival-file.test.ts` and `tests/store/tournaments/festival-clubs.test.ts` before it commits.

**Clubs (the `festival` event of `data/field-hockey/national-clubs.json`, DESIGN §56; `festival-clubs.json` until
2026-12-20), by hand on 2026-11-26.** TourneyMachine names teams, not clubs ("U14 Gateway Red Stars", "AGH U16 2"). A
club's display name is the one USA Field Hockey's participating-clubs page prints (its festival event page's clubs
list), and a team joins the club whose `match` prefix is the longest its name starts with, at a word boundary, after a
leading age token (`src/domain/tournaments/event-clubs.ts` `resolveFestivalClubs`, through
`src/domain/tournaments/national-club-match.ts`). On 2026-11-26 all 118 teams resolved to the 43 curated clubs except
the adult teams Stars and Stripes, which take automatic clubs of their own names; a team added mid-event does the same
and never stops the refresh. Every region, California flag and link to a club on this site cites a page and its words
(`evidence`):

- **California**: San Francisco Hawks U16 and U19 (SF Hawks' tournaments page lists the festival, U16 and U19), Hayward
  Hawks (U12; matched to the Fremont club by its name and its U12 program), NorCal Wolves U16
  ("likely" NorCal Impact's Wolves: players' recruiting profiles name the team "NorCal Wolves, NorCal Impact"; the
  club's own pages do not mention the festival), and HTC CA U19 (HTC's West Coast page). HTC is two clubs in the
  file: HTC's festival pages offer "HTC – U16" (its East Coast team) and "HTC CA – U19", so only HTC CA is Californian.
- **Excelsior and Weston, from the owner (2026-11-28).** Excelsior is "a Jamaican field hockey club" (the owner's
  Instagram link needs a login, so the quote is the Jamaica Observer's 2017 report of its Jamaica Hockey Federation
  National League final): "Jamaica". Weston is "Weston Field Hockey Club in Weston Florida", now its display name:
  "Weston, Fla.", citing the City of Weston's sports-leagues page, which lists "Weston Field Hockey" under Field
  Hockey but refuses automated fetches, so the two words are as search engines index the page. Every festival club
  now has a location.
- **No team notes are printed** (owner decision, 2026-11-26): the festival pages show results, not explanations. How a
  team was matched to a club stays in the file's `evidence` and here; `teamNotes` is supported but left empty.
- **Links to `/clubs/<slug>`** (`siteClub`, checked against `data/field-hockey/clubs.json` at import): sf-hawks,
  hayward-hawks, norcal-impact and htc (for both HTC clubs), out of the registry's 28 clubs. Names that only look alike
  are not linked: New Heights (not Pacific Heights), Windy City (not D-City), Lonestar "Orange" (not OC Field Hockey
  Club), Mid-Jersey Knights (not San Marcos Knights), Red Lions Hockey Club (not the Lions Hockey Club of Fremont).
  Added 2026-12-20 for the national club pages (DESIGN §59.4), each with a quote this repository already held, copied
  into the club's evidence: NorCal Impact itself (`norcal-impact`; NorCal Wolves, its team, already linked it), from
  the club's own page on its U16 silver at the 2026 Cal Cup (`past-results/cal-cup-2026.json`), and Infinity Sports
  (`infinity`), from the Gilroy Dispatch on Infinity's 2025 Cal Cup U19 title (`past-results/cal-cup-2025.json`). RUSH,
  VCRD and Knights FHC are not linked: no quote with its page names them as the `clubs.json` club. (Knights FHC is,
  since 2026-12-21: the owner gave `https://knightsfieldhockeyclub.com/about`, headed "ABOUT KNIGHTS FHC GIRLS FIELD
  HOCKEY" on the site of "San Marcos Knights Field Hockey Club". The page names no town and no school.) RUSH Devils, their
  joint squad, links `/clubs/rush` and `/clubs/vcrd` through the archive's hand-checked `joint` ties instead.
  Added 2026-12-21, from the owner ("D-City should be moved to California as it's the Davis club"): D-City
  (`d-city`), which had a name and no place, so `/national-clubs` listed it under "No state listed". The club's own
  site, read that day (https://sites.google.com/view/dcityhockeyclub/home and its about-us page): "D City Field
  Hockey Club, Davis California", and "established as a nonprofit club and continue to nurture stellar Field Hockey
  players in the Davis and surrounding areas of Northern California". It is now a Northern California club of Davis,
  Calif., with its website, a description and its page on this site (`/clubs/d-city`, the same site's club). Its one
  team here is "D-City FHC" at the 2026 Cal Cup, which the archive already tied to `d-city` by hand.

### 1.16a SHOOTING STAR THANKSGIVING — TourneyMachine's public feed

Kept in `data/field-hockey/shootingstar.json`, `data/field-hockey/national-clubs.json`.

Performance Sport Events' (College Connection's) Shooting Star Thanksgiving 2026 (Fri Nov 27 to Sun Nov 29, Glover
Park, Glen Allen, and River City Sportsplex, Midlothian, Va.; `/shootingstar`, DESIGN §37) posts its schedule, pool
tables and results on TourneyMachine, tournament `h20261020204131274ce70eb3d24cd40` (found 2026-11-28 through FDL
FHC's Shooting Star 2026 page, which links it). The same two endpoints as §1.16, read by the same script with
`--event shootingstar` (`scripts/refresh/fetch-festival.ts`, the event's facts in `src/domain/tournaments/live-events.ts`); everything §1.16
says of the version stamp, the cached copies and the content key holds. What differs, as decoded on 2026-11-28 (day
two, 338 of 730 games final):

- **Size.** About 675 KB raw (300 teams, 738 games, 48 pools, 26 fields), so the committed file is about 640 KB.
- **Two complexes.** `IDComplexes` lists Glover Park (fields 17-26) and "Rivercity Sports Complex" (fields 1-16);
  each facility names its `IDComplex`. Field numbers are unique across both, so the file keeps one field list and
  gives each field a `site` ('Glover Park', 'River City': `siteNames`); the tournament keeps every complex as
  `venues`. A one-complex file (the festival's) carries neither, so it is unchanged.
- **A division that is not a competition.** "GK/Shooter Showcase" (four entries such as "Friday Goalie Showcase",
  eight games with no scores) is the event's goalie and shooter session; it is left out whole, with its teams, pool
  and games (`skipDivisions`, any division whose name matches /showcase/i, so a renamed or second session never
  fails the refresh).
- **Divisions named without a format.** "U16 Team Division" and "U19 Team Division" name no 11v11 or 7v7; the
  organizer's page lists "5 Divisions: U19 11v11, U16 11v11, U14 11v11, U14 7v7 Girls, U12 7v7 CO-ED", so they take 11v11 (`defaultFormat`). The others name theirs:
  U12 7v7 Co-Ed, U14 7v7 Co-Ed, U14 7v7 Girls, U14 11v11. Slugs: `u12`, `u14-coed`, `u14-7v7`, `u14-11v11`, `u16`, `u19`.
- **Crossover games.** 13 pool-stage games (`BR` false) are between teams of two pools of one division, where pools
  of six and eight leave a team a game short (U12 Pool A v Pool F, U19 Pool H v Pool L…). TourneyMachine counts them
  in neither pool's record (AlleyCats U19's 4–0 win over Pittsburgh Venom is in neither's `WinsPool` or
  `ScoreForPool`; 16 teams' records differ from their games once these are counted), so the file keeps them as
  `kind: 'crossover'` with both teams and no pool (`crossoverGames`). The festival's feed has none, and there such a
  game still fails the refresh.
- **"College Connection" entries with no games.** Four teams named for the organizer's brand ("College Conenction
  U12", "College Connection U14", "U19", "U19 2") sit in exactly the four pools that have crossover games (U12 Pool A,
  U14 7v7 Pool B, U19 Pools H and L), and no game names any of them (their `IDGames` are empty, their records 0-0-0):
  placeholders whose games TourneyMachine scheduled as crossovers (or entries that withdrew: the feed cannot say).
  They are left out with their pool places (`dropTeamsWithoutGames`, owner decision 2026-11-28), as is the club;
  a team no game names is never left out of a pool that feeds a placement game, whose places are positions.
- **No placement games.** Every game is a pool game or a crossover; nothing is fed from pool places.
- **The rules, from the organizer.** Performance Sport Events' event page (it answers a browser User-Agent) links its
  club packet, https://performancesportevents.com/wp-content/uploads/2026/10/SSTG26-Club-Packet.pdf (read
  2026-11-28): "55 minute games (2 x 25 min halves)" at 11v11 and "55 minute games (4 x 12 min quarters)" at 7v7;
  "Points awarded: 3 = Win 1= Tie 0 = Loss", a forfeit "a 0 -3 loss"; "Tie breaker criteria for placing if
  necessary: 1) Total Points 2) Head-to-head 3) Goal differential … No more than an 8 goals difference will count
  towards differential 4) Goals Allowed 5) … higher goal differential versus the next highest ranked team … 6) If
  still tied – CO-Champions"; and "Each Pool winner will be recognized by the Shooting Star staff." The feed agrees:
  every `PointsPool` is 3 × wins + ties, TourneyMachine's `ScoreDifferentialPool` is the capped figure (30 teams' differs
  from goals for less against: Hammers Blue U12's +24 against a raw +42), and its pool order applies head-to-head
  (Hymax U14 above TCOYO Hockey U14, goal difference −1 v +9, having beaten them 3–2) and goals allowed. So the pages
  share a rank only for neighbours level on points, head-to-head, goal difference and goals allowed
  (`tiebreak: 'shootingstar'`); step 5 is not computed, so a tie it would break stays shown shared.
- **Records lag a little.** TourneyMachine's team records were seen a few minutes behind its game scores (four U14
  teams 0-0-0 after a final game); the next read catches up.

**Clubs (the `shootingstar` event of `data/field-hockey/national-clubs.json`, DESIGN §56; `shootingstar-clubs.json` until 2026-12-20), by hand on 2026-11-28.** 97 clubs, every one of the 292 teams
matched to one (no automatic club), with the same rules and schema as `festival-clubs.json`: a hometown, website or
description only with a quoted source, a description of at most 25 words from the club's own site. Researched in two
halves and each quote checked against a fetched copy of its page (two Mayhem quotes from mainlinefieldhockey.com, which
rate-limited the check, were read once). Hometowns and websites were researched again on 2026-11-28 (owner ask: many clubs showed none): 18 more hometowns
and 6 more club sites, each with a verbatim quote, and for a club known by its team name alone a page tying it to these
teams (a club page listing Shooting Star Thanksgiving, or matching team names). A club's own page naming where it
trains counts as its hometown when it names one town (BRAVE, Bull City, Hammers, Omega, Southern Tier Storm, True Grit
and others; "training-site" in the research notes). A third pass (owner ask, 2026-11-28: "every club" should
have a location; "more than one hometown for clubs that need more than one. Or a region is also acceptable") allows
several towns (Colorado Bears "Denver and Boulder, Colo.", Krossfire "Pitman and Woodbury, N.J."), a region (Ocean
County, South Jersey, Hampton Roads) or a bare state, and lowers the bar to the likeliest answer (owner, 2026-11-28: "Oklahoma Field Hockey Club is clearly in Oklahoma. Let's relax the proof standard"): a place in the club's own name counts (Oklahoma Field Hockey Club, "Oklahoma"). 25 more, from a club's own address or training sites, USA Field
Hockey's National Club Championship qualified-team pages ("City & State") and its 2021 NIT qualifier assignments
(a state per club), with a 2019 MAX Field Hockey list of Shooting Star Thanksgiving pool winners tying Seacoast,
Saints, Alpha and Washington Wolves to this event. A state where the town sources disagree (Saints: Henrico, Chesapeake,
Norfolk; Typhoon Elite: Fredericksburg, Hampton Roads). Next Level's Blue and Grey teams are Next Level MD of
Kensington, Md.; its Blue, Maize and U19 "(PA)" teams the Lancaster club. A second relaxed pass placed 16 more: a place both sources give
(H2O "Harford County, Md., and Middletown, Del.": its site and USA Field Hockey disagree); the name (DMV Prime "D.C.,
Maryland and Virginia"; STYX, from "Maine Styx Field Hockey"); a name two clubs share, settled by the likelier
(AIM is Aim of St. Louis, since AIM Athletes of Newtown plays the National Hockey Festival that weekend; bare
"Strikers" is Strikers of Stow, Mass., since Souderton enters as "Souderton Strikers"; Rye FHA is Rye, N.Y., by its
New York league; Summit is Summit Field Hockey of Bedford, N.H.); WCUFHA (its own site lists "Shooting Stars
Thanksgiving Tournament"); Falcon FHC (Township of Washington, N.J., on its New York league record); Albion (Texas);
Empower (Delaware, the 2021 NIT list); ADK ("New York", its New York/New England league and its name; a Round Lake
article refused every fetch, so its words are not quoted); Rise Up and Rise (first put in Virginia, from a Region 8 South
league match with Rise taken as Rise Up's league code; corrected 2026-12-22 to South Carolina and to Rise Field Hockey of
Illinois, DESIGN §69.3); Elite H (Connecticut, CT Elite's "U16 Elite HC"); Sharks Select (Delaware, as
Delaware Sharks' second U14 team, a grouping no page states; corrected 2026-12-25 to Rockville, Md., by its own site). Allegiance is Providence, R.I., from its own site (the owner pointed to it: "Our main practice site is at the
beautiful Moses Brown School, located in Providence, Rhode Island"). Shore Sticks is Worton, Md. (owner; its site: "a Recreational Youth Field
Hockey League in Kent Country Maryland", first practices "at Worton Park"). The lone "Ignite" U19 team is its own club,
Ignite of Prince George, Va. (owner: first "probably Relentless", then, since Relentless's Ignite teams are U8-U12,
"probably a separate club based in Prince George, VA. Let's keep it separate"). No page names the club: its quote is
the indexed title of Prince George County's girls' travel field hockey listing, which shows a program there, not
this club. Ascend is Ascend FHC of Charlottesville, Va. (owner; its site: "Ascend FHC | Charlottesville, VA"). Raiders FH is Raiders Field Hockey of Flanders, N.J. (owner; its locations page names its practice sites,
"Mount Olive High School" and "Mount Olive Middle School", in Mount Olive Township). BSC Gryphons is Gryphons Field Hockey Club of Berwyn, Pa. (owner: the club says it is based in Berwyn; its
Instagram, "Gryphons Field Hockey Club (@gryphons_fhc)", is its website; BSC is the Berwyn Sports Club, the turf
facility in The Spoke's report). 97 clubs, 95 with a location (98 and 96 with Alpha/Empower). Still empty: SFH and Speedy Beast Dragons (no lead). Elevate's quote "Location: River City Sportsplex, Midlothian, VA …" was the tournament's own venues and is
gone; its hometown comes from its practice site. Groupings that are judgement, not a
source: "Breakaway Recruit - Empower" as Empower ("Alpha - Empower" was too, until 2026-12-26: it is the two clubs' joint
squad, a club of its own, DESIGN §52.2), apart from "Alpha U16 1"; the "(PA)" Next
Level teams as Next Level FHC of Lancaster, Pa., apart from the other Next Level teams (both play U16); "Saints Blue"
and "Saints Gold" with "Saints"; "WCU U12 1" with WCUFHA; "STYX" apart from High Styx. No club is a California club,
and none is a club of `data/field-hockey/clubs.json`.

**Budget.** `.github/workflows/update-data-shootingstar.yml`, six checks an hour after each slot (DESIGN §37): the
30-byte version check each time, the ~675 KB feed only when it moved.

### 1.16b WINTER ESCAPE AND SUNSHINE SHOWCASE — the organizers' pages, before the schedules

Kept in `src/domain/tournaments/upcoming-events.ts`.

The two January 2027 events of `/winterescape` and `/sunshine` (DESIGN §38), read 2026-11-29. Each fact the pages print
is quoted in the registry's `sources`.

- **NFHCA Winter Escape Showcase.** https://nfhca.org/events/winter-escape-showcase/: "JANUARY 15 – 17, 2027 |
  SANFORD, FL", "Five guaranteed games. 11v11 games for 2027-2030 grads. Each team has option to roster maximum of
  four 2031 grad athletes. 7v7 games for U10-U14 division (new!). Two teams per club may participate per division.",
  the Boombah Sports Complex, and Performance Sports Events as the NFHCA's "host alliance partner" (Performance Sport
  Events' own event page answers curl with a Cloudflare challenge). Performance Sport Events' 2026 college coach packet
  said "The schedule will be posted on our App: NFHCA Winter Escape Showcase in Tourney Machine". No 2027 TourneyMachine
  tournament is linked anywhere we looked (the NFHCA page, the organizer's, several club pages). Earlier editions'
  ids, for reference: 2025 `h202412151542386269632aafbbac140` (131 entries, Boombah fields A1–A4 and B1–B5); the 2026
  id was not found.
- **Sunshine Showcase.** https://www.usafieldhockey.com/events/2027/january/22/sunshine-showcase: the dates ("Friday,
  January 22 through Sunday, January 24, 2027"), the venue (ESPN Wide World of Sports, Kissimmee, Fla.), the seven
  divisions, "guaranteed five (5) games with a maximum of six (6) games" and the game hours by day. Its Schedule, Map
  and Teams tabs and its regulation links are placeholders, and its schedule button has an empty URL. The 2026 page's
  "See Schedule" button opens TourneyMachine tournament `h20251229200950641bc9c6703bae040` (the page's "Last year's
  games" link); the 2025 schedule was announced on Jan 3, 2025 for a Jan 24 start.
- **Northern California clubs.** Sunshine's are data/field-hockey/club-events.json's `sunshine-showcase-2027` entrants
  (SF Hawks, from its winter-teams page); that file leaves the Winter Escape out (an out-of-state club trip no national
  body runs), so its page lists none.
- **TourneyMachine after an event.** `TournamentResults.aspx?…&nofile=true` answered a 302 to an error page on
  2026-11-29 for every finished tournament tried (Winter Escape 2025, Sunshine 2025 and 2026, and the National Hockey
  Festival of Nov 26–28), while Shooting Star, still under way, answered 200; `TournamentResultsLastUpdated.aspx` still
  answers for all of them, and the public HTML pages still work. So the full feed has to be read while an event is on,
  which the refresh workflows' windows already do.

**Re-read 2026-12-12.** Neither schedule was posted.

- **Sunshine Showcase.** The Schedule, Map and Teams tabs and the regulation links were still placeholders (`#`). New
  on the page: "End Times by Age Division for Sunday, January 24" (U-10 12:00 p.m., U-12 4:00 p.m., both U-14 7v7
  divisions 2:00 p.m., U-14 11v11 5:00 p.m., U-16 3:00 p.m., U-19 5:00 p.m. ET), team check-in on Thursday, January 21
  (time "TBD"), a waitlist in place of open registration, and two lists that answer: `…/sunshine-showcase/college-coaches`
  ("2027 Sunshine Showcase College Coaches", about 35 programs) and `…/guestlist` (guest players looking for a team,
  with their contact details: never read into the site). `…/teams` answers 404.
- **NFHCA Winter Escape Showcase.** nfhca.org and performancesportevents.com both answer curl's own user agent with a
  200; a request sent as "Mozilla/5.0" gets Cloudflare's 403 block page. The NFHCA page adds "Registration Closed" and "SCHEDULE: FRIDAY, JAN 15 10:00 a.m. – 10:00 p.m. Games;
  SATURDAY, JAN 16 8:00 a.m. – 10:00 p.m. Games + Showcase Events + Ready2Play Skills Stations; SUNDAY, JAN 17 8:00
  a.m. – 3:00 p.m. Games". Performance Sport Events' page
  (https://performancesportevents.com/tournament/nfhca-winter-escape-showcase-2027/) gives the divisions ("7 vs 7
  Games: U10, U12 & U14, Maximum of 12 players", "11 vs 11 Games: OPEN Division, Maximum of 18 players"), Saturday as
  "Games: 8am – 2pm SHOWCASE BREAK: 2pm – 4pm (Open Division Athletes ONLY!) … Games: 4pm – 10pm", "The NFHCA WES does
  not recognize pool winners", a waitlist for Open, U14 and U12, and under "College Coach Attendance" a list of the
  colleges attending, "updated until the date of the event". Neither page links a schedule, an app or TourneyMachine.
- **Finding the TourneyMachine tournament.** Not found. TourneyMachine's own search box calls
  `api.tourneymachine.com/v2/Tournaments/Search?query=…` (its `searchbar` bundle); it was not queried. The ids carry
  their creation time (`h20241215…` for the Jan 17–19, 2025 Winter Escape; `h20251229…` for the Jan 23–25, 2026
  Sunshine Showcase), so a Winter Escape tournament is likely made in mid-December and Sunshine's around New Year.
- **California clubs.** HTC Field Hockey's page (https://www.htcfieldhockey.com/events/winter-escape-showcase-2027/):
  "we will be taking 4 teams to the 2027 NFHCA Winter Escape Showcase. We will be taking 2 East Coast Teams and 2 West
  Coast Teams", in the Open division. HTC California is a San Diego club in clubs.json, so it is on `/winterescape`
  from the registry's `clubs` (DESIGN §38.4), not from the Northern California club calendar. SF Hawks' winter-teams
  page still lists Sunshine for its U14, U16 and U19 girls.

When an event's schedule is posted it is read as §1.16a was, and gets its own section.

**Winter Escape's schedule, 2026-12-20.** Posted on TourneyMachine on 2026-12-17 and linked from Performance Sport
Events' page: §1.16i, and `/winterescape` is now an event of `src/domain/tournaments/live-events.ts`. Sunshine's is not posted: its
event page linked no TourneyMachine tournament on 2026-12-20.

### 1.16c LAST SEASON'S CLUB RESULTS — finished editions

Kept in `data/field-hockey/past-results/`, `data/field-hockey/past-results-missing.json`.

Read 2026-12-13 for DESIGN §44. One file per edition; each file's `sources` quote every fact beyond the results
themselves, and its `notes` say what the source left out.

- **TourneyMachine, after an event.** The JSON feed answers a 302 to an error page once a tournament is over (§1.16b),
  but the public HTML pages still answer: `Public/Results/Tournament.aspx?IDTournament=…` (name, dates, place, each
  division with its "Champion:" line) and `Division.aspx?IDTournament=…&IDDivision=…` (the champion, each pool table
  with W L T P GD GS GA, and every game row: number, day, time, field, sides with any bracket seed, scores, and a
  winner's mark). `src/ingest/sources/tourneymachine/pages.ts` reads them; `pnpm fetch-past-results` (one request a second;
  `--capture`/`--from` keep and replay the pages) writes the ten TourneyMachine editions listed in
  `src/ingest/tournament-captures/past-results-editions.ts`. TourneyMachine has no rosters and names no bracket round.
- **TourneyMachine's winner's mark says nothing on a level game.** The page marks the first side of every level game,
  a pool draw's as much as a bracket game's (all 1,015 in the archive, read 2026-12-24), and three marks name a team
  that did not play on (`national-hockey-festival-2024` U19 B9 and B10, `rcc-region-5-u16-2025` B1). So the capture
  takes a winner from the score alone, and a level bracket game's shoot-out winner is unknown unless who played on, or
  a published final place, says it. The Cal Cup's and Junior Premier Hockey's shoot-out winners are their own.
- **A scorer's note tells a shoot-out or a forfeit.** The row under a game can hold a typed line (`tournamentResultsGameNote`). A shoot-out's goal is
  printed in the score, 2-1 for a game that ended 1-1, so the capture makes a noted one level and keeps its winner; a noted forfeit keeps its
  winner and no score. The notes of 136 events were read on 2026-12-24: 44 shoot-outs and 13 forfeits (DESIGN §76.1). Some hold
  players' shirt numbers, so `pages.ts` looks for the two words and passes on no text.
- **Finding past ids.** USA Field Hockey's event and news pages link most ("Schedule & Results", "Results"); the
  Winter Escape's and Shooting Star's 2025-26 pages are gone, and their ids came from TourneyMachine's short links
  (`tourneymachine.com/R<n>` redirects to the nth tournament: R175176 is the 2026 Winter Escape) and a search engine's
  index of Shooting Star's division pages. TourneyMachine's own search lists only current events.
- **Final places beyond TourneyMachine.** The NCC's 1st to 24th in each division are USA Field Hockey's news posts
  (its U-16 list names Aim twice and leaves Wizards out, so 18th and 20th are left open); Region 11's are its results
  page's "Final Standings". The Festival, the NIT and the Winter Escape name no division champion (pool or tier
  winners only, or none: "The NFHCA WES does not recognize pool winners").
- **Cal Cup 2026** (Moorpark, May 22–25). Twelve divisions on Playbook (`calcup.playbookapi.com`, every game with
  score; its tables count every game a team played, placement games included), the Super men and women on Altius
  (`calcup.altiusrt.com/competitions/20`, `/21`: games with shoot-outs, pool tables, final standings). Playbook names no
  stage: crossovers, semi-finals and placement games were labeled from the organizer's schedule PDF, and final places
  are the results of the named placement games (none where the game was tied or unscored). The U19 women's final has
  no score; VCRD is first because Stick Together wrote that SF Hawks "claimed silver". Two links on
  calcup.com/standings are wrong (its "U14 Girls Pool A" opens the U14 boys; its "Mixed Social Pool A" an empty page).
  Its home page carries an undated "California Cup is on HOLD!" notice.
- **Infinity Spring Fling 2026** (Gilroy, May 3). Only the U19 division posted results, on PlayPass: the round robin,
  its table and the final.
- **Stanford 6s 2026.** No results published; Stick Together's May 7, 2026 newsletter names three champions.
- **NCFHA women's league, spring 2026.** The league's public Google Sheet: nine round-robin scores and a "Team
  Records + Goals For" table; the May 10 finale was never filled in. Its team tabs list players and its sign-up tab
  holds contact details: neither is read into the site.
- **BAFHA men's league, 2026.** Only a fixture-list image (bafha.org points to Facebook for results); Stick Together
  names San Jose Khalsa "this season's BAFHA champions" in its Cal Cup report.
- **Nothing published** (the missing file, each with the pages read): UC Davis 11v11 (Feb 14–15, 2026; the organizer's
  shop now lists only 2027), UC Davis 7s, Cal 6s, Bay Area Hawks Cup, Queens of the Turf, Thunderstruck, the SSA Games
  (one Stick Together line of medals), USA Gold Cup (an edition since DESIGN §45), Khalsa Cup (its site: "No results posted yet") and the February
  2026 4Goals Challenge. U8–U10 play days (Tiny Tourney, Rippers) are not tournaments with results and are not listed.
- **Roseville FHC's fall 2026 league** is not kept: its page prints game numbers twice, times of "5:30 AM" and tables
  that do not add up to its games.
- **Rosters** (DESIGN §45, from 2026-12-13): read for divisions of high school age and older only, a name and a shirt
  number each. The Cal Cup's Super divisions from Altius's team pages (`calcup.altiusrt.com/teams/<n>`: the table
  under "Shirt # Player Goals Games Played Current Caps", players only; the staff table below it is not read; a row
  with no shirt number is a player with none, the last row is the goals total); the NCFHA sheet's three team tabs,
  names only (never the "SignUp" tab); Roseville FHC's Gold Cup page, its Open, U-14 and Women lists (its "#" is the
  list's count, not a shirt number; the U-12 list is not read); the Gilroy Dispatch's report of Infinity's 2025 U19
  title, its lineup.
- **Cal Cup 2025** (added with §45): Altius competitions 18 (Super Division (M)) and 19 (Super Division (W)), their
  `/matches`, `/teams` and `/pools` pages, and the team pages 130–146; a match lists its teams by code ("KIN"), which
  the `/teams` page maps to names. Playbook's site lists only the 2026 seasons and the web archive is not reachable
  from here, so the 2025 youth divisions' results were not found; the Gilroy Dispatch (July 18, 2025) gives the U19
  women's: Infinity's four pool games, its semi-final over HTC CA Burritos and the final over VCRD.
- **USA Gold Cup 2026** (an edition since §45): Roseville FHC's page alone, its own teams' scheduled games and rosters;
  no scores, tables or winners were published.

### 1.16d NATIONAL INDOOR TOURNAMENT QUALIFIER — TourneyMachine's HTML pages

Kept in `data/field-hockey/nitq.json`, `data/field-hockey/national-clubs.json`.

**Since 2026-12-20 the whole season (DESIGN §49.8).** `data/field-hockey/nitq.json` holds every site read so far,
`{ sites: { <slug>: … } }`, each entry read from its own tournament's pages as below by `pnpm fetch-nitq`
(`scripts/refresh/fetch-nitq.ts`). The sites, their towns, dates and age groups are USA Field Hockey's "2026-27 NITQ Host
Locations" table on its season page (`usafieldhockey.com/events/2026/december/12/2026-27-nitq`, read 2026-12-20),
kept in `src/domain/tournaments/nitq-season.ts`. A site's tournament is found in the search below: the hit whose `customer` is
"USA Field Hockey", whose `orderByDate` is the site's first day (YYYYMMDD) and whose `cityStates` holds the site's
"City, ST" (Meadowbrook's may be Ellicott City's, where its complex is: `towns`); its id is in its `link`. The venue is the tournament's title less the year and "NITQ" ("2026 Ithaca
College NITQ"), unless the host table's source names it (Brighton's Legacy Center). On 2026-12-20 the search listed
Collegeville (`h2026120222322767611717e9ef87146`; 36 teams, 54 games, six pools of three per division), Brighton,
Ithaca (`h20261211142502628f95a89b0a09743`; 48 teams, 96 games, six pools of four) and Downingtown
(`h202612191954499434c2b27ecd9c841`; 47 teams, 92 games on Dec 27), all in the format below. The feed stayed closed
for all four. The rest of this section is Brighton's, as first read.

USA Field Hockey's 2026-27 National Indoor Tournament Qualifier at the Legacy Center, 9299 Goble Dr, Brighton, MI 48116
(Sat Dec 19 U-16 girls, Sun Dec 20 U-19 girls; `/nitq`, DESIGN §49). Found 2026-12-18 through TourneyMachine's public
search, `https://api.tourneymachine.com/v2/Tournaments/Search?query=NITQ`, which listed three 2026-27 NITQ sites
(Collegeville, Brighton, Ithaca); Brighton is SF Hawks' (`club-events.json` `nitq-2026-27`, from their winter teams
page: "December 19 – U16 Girls National Indoor Tournament Qualifier, Brighton MI December 20 – U19 Girls National
Indoor Tournament Qualifier, Brighton MI"). Tournament `h20261210104552317114ec94fb4a946`, "2026 Legacy Center Sports
Complex NITQ", divisions "U-16 Girls" (`h20261210104552322bd80185d1d3046`) and "U-19 Girls"
(`h202612101045523229c7f5a32d33c4b`).

- **The feed is closed.** `Public/Service/JSON/TournamentResults.aspx?IDTournament=…&nofile=true` answered a 302 to an
  error page on 2026-12-18 for Brighton and for the other two NITQ sites, while Shooting Star's (§1.16a) still
  answered. `TournamentResultsLastUpdated.aspx` does answer (`"v6_12\/12\/2026 4:01:39 AM"`), so the version check
  of §1.16 is unchanged.
- **The HTML pages.** `Public/Results/Tournament.aspx?IDTournament=…` (about 60 KB: the name, "Dec 19 - 20, 2026",
  each division's name and hex id) and `Public/Results/Division.aspx?IDTournament=…&IDDivision=…` (about 215-260 KB:
  the pool tables in TourneyMachine's order with W, L, T, P, GD and GS, every game row with its number, day, time,
  "Legacy Center - Field 1", sides with `data-teamid` once named, and scores once posted, and the bracket drawing,
  whose `game selectable` boxes give each crossover's left/top). Read by `scripts/refresh/fetch-nitq.ts` (first by
  `scripts/refresh/fetch-festival.ts --event nitq`, which now refuses it) through `src/ingest/sources/tourneymachine/`; the pages as read on 2026-12-18 are
  `tests/fixtures/nitq/` (`tests/domain/tournaments/nitq-normalize.test.ts`). They hold no coordinates, no game state but the score,
  no pool or game keys, and, once a crossover side is filled, no word of the pool place it came from (DESIGN §49.1).
- **Structure on 2026-12-18.** Six pools per division (U-16: 4, 4, 3, 3, 4, 4 teams; U-19: 3, 3, 3, 4, 3, 3), every
  pool a round robin on Field 1 and Field 2, then "B" crossovers drawn as "Pools A and F Crossovers" and so on: 1st v
  1st, 2nd v 3rd, 3rd v 2nd and 4th v 4th where both pools have a 4th. 71 games, 20 of them crossovers; every game
  starts on the half hour (8 AM to 7:30 PM Saturday, 8 AM to 4 PM Sunday).
- **The rules.** USA Field Hockey's indoor regulations, "1 November 2026 - USA Field Hockey Indoor Regulations"
  (`src/domain/tournaments/live-events.ts` `rulesUrl`, read 2026-12-18): NITQ games are "two 12.5-minute halves with a 2-minute
  halftime" (E.b); a win 3 points, a tie 1, a loss 0 (D.a); ties in a pool broken by points, matches won, goal
  differential, goals for, head to head, then a shoot-out (D.b); and in crossover play a tie goes "directly to the
  designated court" for a shoot-out (D.b.viii). The qualifiers page (`infoUrl`): "The NITQs are regionally held
  tournaments, for teams in the U-16 Girls and U-19 Girls divisions to qualify for the NIT", and "Only the top 12
  teams advance to the NIT."

**Clubs (the `nitq` event of `data/field-hockey/national-clubs.json`, DESIGN §56; `nitq-clubs.json` until 2026-12-20), by hand on 2026-12-18.** Nine clubs cover all 41 teams, every one a
club of the festival's or Shooting Star's clubs files, copied with their quoted sources: Aim, FDL FHC, FHL, Gateway,
IFHCK, Pinnacle Field Hockey, San Francisco Hawks (site club `sf-hawks`, Northern California; the winter teams quote
above), Texas Pride and Windy City.

**The other three sites' clubs, 2026-12-21 (owner: "go ahead and do the research").** Collegeville, Ithaca and
Downingtown were read on 2026-12-20 with no club research, so each of their 131 teams took a club made from its own
name: 109 such clubs. The `nitq` event now lists 50 clubs, every one a club the registry already had, and 128 of the
131 teams are tied. How each was settled:

- **By the team's name.** The name carries the club's own name or the short name the registry already matched
  ("MAYHEM Blaze", "Pa Revs Garnet", "WC Eagles U16 H", "NJ GRIT U16 Ruby"). Each was checked against USA Field
  Hockey's club finder (https://usafieldhockey.sport80.com/public/widget/1; its data request,
  `…/api/public/widget/data/new/1?p=0&i=20&s=<name>`, answers JSON with each member club's name, state and website):
  one Blue Star, one Falcon, one Viper, one Hammers, one Mayhem, one DIME. Next Level's Collegeville teams are "Next
  Level (PA)", so the Pennsylvania club is the one listed.
- **By a page that names the qualifier.** Hymax's home page: "Congratulations to our Hymax U16 Lions on qualifying
  for the 2027 USA Field Hockey National Indoor Tournament (NIT)!" and the same for its U19 Tigers. New York Elite's
  winter page (https://www.newyorkelitefieldhockey.com/winter-info): "U16: Lancaster, PA 12/05, Lancaster, PA 12/06,
  Collegeville, PA 12/12". CNY's and DIME's public Facebook pages, read in headless Chromium with no login:
  "Congratulations to CNY U19 on their qualification to the National Indoor Tournament!", and "DIME U19 at NITQ" on a
  check-in at Ithaca College. Strikers Field Hockey's (https://www.facebook.com/strikersfieldhockeyclub/): "Congrats
  to our u19s on qualifying for NITS!", posted Dec 20, when Ithaca and Brighton alone played U-19 and Brighton had no
  Strikers team; the U-16 "Strikers" at Ithaca is tied by the same name at the same site, and Souderton Strikers
  write "Souderton". Strong Island's indoor page sends its U16 and U19 teams to the Ithaca qualifier (its 2023-24
  season), and USA Field Hockey's 2021 assignments
  (https://archive.teamusa.com/usa-field-hockey/events/2021/december/04/nitq/assignments.html) print "Strong Island
  Huskies Strong Island Field Hockey NY", which settles "SI Huskies" (a `teams` entry: "si" is too short a prefix).
- **"Surge Black" and "Surge Orange"** are Electric Surge's, as the registry's own `teams` list already had them for
  the rating (its U-16 Black and Orange of last season, a year older). They are `teams` entries of the event.
- **Left with no club (three teams, `teams` entries tied to none):** "Stampede U16 Lime" (Collegeville) and "Stampede
  U19 Black" (Ithaca), as the rating leaves a bare "Stampede": Williamsville Stampede's site lists a "u16 Lime" and a
  "u19 Black" team and it plays Ithaca as "Williamsville Stampede U16 Black", but Capital District Stampede is at
  Ithaca too and no page names either team. "U19 Purple" (Downingtown): TourneyMachine prints no club, and UPRISE,
  Alpha, Shore Byrds, Marojoka and Maryland Monarchs have all named a team Purple.

- **Seven names at Fitchburg are Summit's**, 2027-01-01, by the owner: "U16 Liberty", "U16 major", "U16 monadnock", "U16 Monroe",
  "U19 kearsarge", "U19 Monadnock" and "U19 Washington", and no team there is called Summit. The archive has a Summit team of every one of
  these names ("Summit Liberty"). Hampton's 2026 qualifier had its Kearsarge and Monadnock at U-19 and its Liberty and Monadnock at U-16, and the
  seven are in seven pools. Monadnock Moose (§1.16q) runs U16 and U19 teams too, and USA Field Hockey had posted no site
  assignments for 2026-27 by that day, which would give the number of Summit's. Each is an entry of the event's `teams`; once
  Fitchburg's games are rated, the registry's own `teams` needs them too.

Profiles the research added or changed, each with its quotes in the club's `evidence`: PPA (Nazareth, Pa., and a
description), Viper (Royersford, Pa.), Total Dutch and Empower (descriptions), Electric Surge (Kingston, Pa., which its
entry already quoted), Strong Island (Medford, N.Y., its practice fields; site and description), CNY (Binghamton,
N.Y., from its Facebook page, the one page of its own found) and DIME (Camden, N.Y., where it practises; site and
description). **Elite H was wrong and is corrected:** the registry had given it CT Elite's Connecticut and website
from a 2021 line for "Elite HC"; the club finder lists "Elite H (239147)" as a New York member club apart from "CT
Elite Hockey Club (236088)", so its region was New York and it had no website (its own, in Binghamton, was found on 2026-12-25: §1.16o). Not found, so not claimed: a town for
Elite H, ELITE Field Hockey Club (N.J.) and SYRindoorFH, whose site (www.SYRindoorFH.com in the finder) answered with
a password page (its later site names one: §1.16o); any page of Capital District Stampede's own but a 2024 clinic form. Every quote was matched against
its page as fetched on 2026-12-21 (`curl`, or headless Chromium for the Facebook pages).

A club page's address is its club's slug, so the 88 addresses of the name-made clubs that are gone
(`/tournaments/nitq-collegeville/2027/clubs/mayhem-blaze` and the like, two days old) answer 404; they are not
redirected.

**Budget.** `.github/workflows/update-data-nitq.yml`, a run every 10 minutes through each site's days of play: the
30-byte version check of each site playing that day (up to four), and a site's pages (about 540 KB for two divisions)
only when its stamp moved; daily through December and January, one search (about 3 KB) when a site has no tournament
yet, and USA Field Hockey's qualified-teams page (§1.16j, about 310 KB).

### 1.16e REGIONAL CLUB CHAMPIONSHIPS, REGIONS 3–10 — TourneyMachine's pages, for a rating

Kept in `data/field-hockey/ranking-results/`.

Read 2026-12-19 for DESIGN §50: kept as inputs to a national club rating, printed nowhere on the site.

- **USA Field Hockey's 2026 RCC page** (`usafieldhockey.com/events/2026/april/04/rcc`): "Results by Region" links
  Regions 3, 4, 5, 6, 7, 8N, 8S, 9, 10 and 11 (no Region 1 or 2); a table per region gives each division's dates,
  venue and city; the NCC slot table gives each region two or three of the 24 places per age group ("Slots are assigned
  based off of region weight, which is different per age division, factoring in team counts, USA Field Hockey Club
  Ranking and 2025 NCC regional finish").
- **Each region's results page** (`…/rcc/r<region>`, `r8n`, `r8s`): per division a "Qualified" list, a "Final
  Standings" list and a "Full Results" link to the TourneyMachine division, which names its tournament. 21 tournaments:
  one per age group in Regions 3, 4, 5, 6 and 8N, U-14 with U-19 plus U-16 in Regions 7 and 8S, one each in 9 and 10.
- **TourneyMachine**: the finished-event HTML pages, as §1.16c reads them (`pnpm fetch-past-results --set ranking`).
  Every game has a score; a level pool game counts as a tie in the pool table.
- **Where the two disagree or differ**: USA Field Hockey names teams its own way ("Northeast Elite" and "NEE", "Rye"
  for Rye FHA, "Next Level" for Next Level PA, "Lonestar"); the placements use TourneyMachine's names, matched by hand.
  Region 3 U-19's venue is printed "Boston University & Tuft University, Boston, Mass." and TourneyMachine's place is
  "Boston, MA • Medford, MA" (the file: Boston University and Tufts University, Boston and Medford); Region 7's city is
  printed Baltimore, TourneyMachine's Owings Mills (Garrison Forest School's own town; the file uses Owings Mills);
  Region 10's TourneyMachine place is "Maryland Heights, MO • St. Louis, MO". Two divisions list two teams first (Region
  6 U-19, Region 8N U-14).

### 1.16f USA FIELD HOCKEY'S CLUB RANKINGS, DECEMBER 2026 — for the club identity file

Kept in `data/field-hockey/national-clubs.json`, DESIGN §56; `club-rating/club-identity.json` until 2026-12-20.

Read 2026-12-19 for DESIGN §52.1. Three PDFs, one per age group (`res.cloudinary.com/usopc-prod/…/Club%20Rankings/
U14_Rankings_-_December_2026.pdf`, `U16_…`, `U19_…`): per club its rank, **name and state**, and the places it scored
at each event of 2025 and 2026 ("R3 5th" at a regional, "U14F1 1" for Sunshine's U-14 flight 1, "U16O 1" for the
Festival's pool O, "6th" at the NCC). The identity file takes each club's names and state from them (`usafh`), and the
places tie bare TourneyMachine names to clubs ("Premier" at Region 3 is Premier FHC, which the U-14 PDF gives "R3 8th").

- **Gotchas**: one club under several names across the three PDFs ("Cape Cod FHC", "Cape Cod Field Hockey Club") and
  states ("H2O" Del. at U-14, Md. at U-16 and U-19; Metro HC Va. and D.C.; Rise Up FHC N.C. and S.C.); "Tidewater FHC
  (Undertow )" with its space; the U-14 sheet labels both NCC columns "2025"; clubs from Canada and England are ranked
  with a country for a state. The web table can differ from the PDF (WC Eagles U-14: 625 on the web, 675 in the PDF):
  the PDFs are the source.
- **Older lists** (read 2026-12-22 for DESIGN §69.3), each linked as three PDFs from a news page:
  `usafieldhockey.com/news/2025/march/19/usa-field-hockey-releases-updated-national-club-rankings-following-2025-sunshine-showcase`,
  `…/2025/december/04/usa-field-hockey-releases-updated-national-club-rankings-following-2025-festival` and
  `…/2026/july/16/usa-field-hockey-releases-updated-national-club-rankings-following-2026-club-season`. Through July 2026 they
  also credit **Shooting Star Thanksgiving** ("2024 SSTG", "2023 SSTG": "U19D 5" is fifth in the U-19 pool D), an event whose own
  pages print bare names; December 2026's do not. December 2025's "Jackals" row is July 2026's "DMV Prime" at
  U-14 and U-19: its founder's new club got the points, though Jackals itself became St. James (DESIGN §69.3). So a row that
  changes its name is not proof that a club did.
- **Gotcha: a credit can be wrong.** Two were found by setting each credit beside the games: HTC FHC has the place X-Calibur
  took at the 2025 Festival (U-19 pool S), and Rise Field Hockey the flight Rise Up FHC won at the 2025 Sunshine Showcase
  (U-16 flight 11). A third that looked wrong was right: Knights FHC of California did play Sunshine 2025 at U-19, as its own
  post says. A credit settles a name together with another source, or where no other club could be meant.
- **The club finder** (`usafieldhockey.sport80.com/api/public/widget/data/new/1?p=0&i=20&s=<name>&l=&d=`) answers JSON: each member
  club's name and number, state, map point and often its website. It tells clubs of one name apart (Peak FH, N.H., from Peak
  Field Hockey, Colo.); a club outside the U.S. can carry a wrong state (Highland Field Hockey of Ontario reads "Oklahoma").

### 1.16g NATIONAL INDOOR TOURNAMENT QUALIFIERS — results for the club rating

Kept in `data/field-hockey/ranking-results/nitq-*.json`.

Read 2026-12-20 for DESIGN §53. USA Field Hockey's indoor qualifiers (U-16 and U-19 girls, December and January, a
dozen-odd sites a season; 12 per age group from each site go to the NIT) are kept as rating inputs only.

- **2026-27: TourneyMachine**, one tournament per site ("2026 Ursinus College NITQ"), found by TourneyMachine's search
  (`api.tourneymachine.com/v2/Tournaments/Search?query=NITQ`, current and coming tournaments only) and listed in
  `src/domain/club-rating/nitq-editions.ts` with the dates USA Field Hockey's season page states
  (`usafieldhockey.com/events/2026/december/12/2026-27-nitq`, its host table). Captured by `pnpm fetch-past-results
  --set ranking` once the site has finished: Collegeville (December 12-13), Brighton and Ithaca (December 19-20), Downingtown (December 27).
  Brighton's is also the live /nitq page (`data/field-hockey/nitq.json`, §1.16d), which is not read for the rating. (Collegeville's capture fed the /nitq
  hub's "Last weekend" until DESIGN §49.8 made every site its own pages; USA Field Hockey's "2027 NIT Qualified Teams"
  is now read by itself, §1.16j.)
- **Who qualifies**: 12 teams per age group per site, not 12 across all sites (the season page's "Only the top 12 teams
  advance to the NIT" reads either way). Where a site plays six pools and 1st v 1st, 2nd v 3rd and 4th v 4th
  crossovers, the 12 listed are each pool's winner and each 2nd v 3rd crossover's winner: Collegeville 2026 and Ithaca
  2025, both age groups, checked name by name.
- **2025-26: TourneyMachine and one site's sheets.** USA Field Hockey's 2025-26 pages (`…/2025/december/13/2025-26-nitq`,
  `…/hosts` for each site's dates, quoted per site) link no TourneyMachine event, but 13 of its 15 sites ran on
  TourneyMachine all the same ("2025 Ursinus College NITQ", "2026 Kentucky Expo Center NITQ"; ids from the links on
  `…/events/2026/February/13/nit/qualified-teams`). Meadowbrook (January 3-4, 2026) posted one PDF per age group,
  "National Indoor Tournament Qualifier Game-By-Game Results" (`res.cloudinary.com/usopc-prod/…/2026%20NIT/
  Qualifiers/2026_Meadowbrook_Saturday_U16_NITQ.pdf`), read by `pnpm fetch-nitq-sheets` with `pdftotext -layout`
  (Poppler, needed on the PATH). The Training Center's (Spring City, Pa., January 17-18, 2026) results are on neither.
- **2024-25: both.** `…/events/2025/february/14/nit/qualified-teams` ("2025 NIT Qualified Teams") lists 14 sites, each
  with its day per age group and a Results link: ten to TourneyMachine, four (York, Nittany Valley in State College,
  Meadowbrook, The Training Center) to sheets under `…/2024%20NIT/2024%20NITQ/`, linked through Cloudinary share pages.
- **Ids**: `nitq-<site>-<year>`, the year of the NIT the qualifier leads to (USA Field Hockey's own naming: 2024-25's
  are the "2025 NIT Qualified Teams"), so a site hosting in January and again in December of one calendar year keeps
  two ids: December 2026's Collegeville is `nitq-collegeville-2027`.
- **Gotchas**: a sheet prints each game's score and court, not its stage, and its crossover rows often shorten a team
  ("NL Blue", "S. MD Eliminators", "Vipers Pink" for "Viper Pink"); the site's entry names each such alias, and a name
  printed once with no alias stops the capture. Meadowbrook's U-19 sheet has six 0–0 games, four in a row at the end of
  its pools; kept as printed, though they may be scores never filled in. 2024-25's sheets differ: some print a crossover
  after its pool place ("A4 - MID-JERSEY KNIGHTS WHITE", read without it), some only by places ("A4 v F4", not read:
  the sheet never says who finished there), some leave rows unfilled (not read), and State College's U-16 has an
  empty pool slot printed "0" whose games are 3-0 forfeits (not read). A few TourneyMachine crossovers were never
  scored (Lock Haven 2025's "Pool A 4th Place" v "Pool F 4th Place"; Fitchburg's last games) and stay unscored.

### 1.16h THE 2024-25 SEASON — TourneyMachine's pages, for the club rating

Kept in `data/field-hockey/ranking-results/`.

Read 2026-12-20 for DESIGN §53.8, so that 2025-26 is rated with a prior. Listed in
`src/domain/club-rating/history-editions.ts` and captured by `pnpm fetch-past-results --set ranking`, each with only
TourneyMachine's page as its source: the rating reads games, not placements.

- **Ids from USA Field Hockey's event pages**: the 2024 Festival (`…/events/2024/november/29/festival`,
  h20241017200032839f8cc8601e7ae40, Naples, Nov. 29-Dec. 1), the 2025 Sunshine Showcase
  (`…/2025/january/24/sunshine-showcase`, Orlando, Jan. 24-26), the 2025 NIT (`…/2025/February/14/nit`: U-14 Manheim
  Feb. 14-17, U-19 Richmond Feb. 21-23, U-16 Manheim Feb. 28-Mar. 2), the 2025 NCC (`…/2025/June/24/ncc`, Virginia
  Beach, June 24-July 2) and the 2025 RCC (`…/2025/april/26/rcc/results/r<region>`, 17 tournaments from Apr. 26 to
  June 15).
- **Found later**: the 2024 Shooting Star Thanksgiving Showcase (on 2026-12-24) and the 2025 Winter Escape (on 2026-12-22): §1.16m.
- **Not found**: the 2025 Region 7 U-16 (its "Download Full Results" link is `#`) and Region 8N U-14 (its link points at
  U-16's tournament) brackets.
- **On a PDF sheet**: Region 5's 2025 U-19 (Spring City, Apr. 26-27; `…/2025%20NCC/RCC/Results/2025_R5_U19_RCC_Results.pdf`,
  "Download Full Results" on `…/rcc/results/r5`), read 2026-12-23 by the qualifiers' sheet reader (`pnpm fetch-nitq-sheets`,
  DESIGN §71): both days on one page, 20 games. The dates and venue are the championships' main page's (`…/2025/april/26/rcc`).
- **Gotchas**: TourneyMachine's Tournament pages answer a Cloudflare challenge after a few dozen quick requests; the
  capture's one request a second, one edition at a time, got through. The 2024 Festival has a "Gk/Shooter Showcase"
  division with no games, and the 2025 U-19 NIT a U-17 Boys' pool with no team and a "Pool KK" with none in U-19's
  tiers: the showcase, the adult and boys' divisions are not captured, and an empty pool is dropped.
- **A "winner" of one part of a division**: the 2025 Sunshine Showcase's U-12 co-ed, U-14 girls 11v11, U-16 and U-19 each
  played several knockouts, split by pool place, and TourneyMachine's division page names one winner, of a lower one. The 2026
  Winter Bash and New England College Classic, the 2024 Jamboree's U-19 and the 2024 Sunshine Showcase's 7v7 played a division in halves or
  pools that never met, and it names one of their winners. The capture drops a champion where some pool's winner was outside its
  knockout, unless that winner was seeded below every team in it, and says so in the division's note
  (`src/ingest/tournament-captures/past-results-tm.ts`, by the rule in `src/domain/tournaments/knockout.ts`, which
  `tests/domain/tournaments/knockout.test.ts` holds every archived champion to).

### 1.16i NFHCA WINTER ESCAPE SHOWCASE — TourneyMachine's HTML pages

Kept in `data/field-hockey/winterescape.json`, `data/field-hockey/national-clubs.json`.

The NFHCA Winter Escape Showcase 2027 at the Boombah Sports Complex, Sanford, Fla. (Fri Jan 15 to Sun Jan 17; `/winterescape`,
DESIGN §54), run by the NFHCA with Performance Sport Events. Its pre-event page's sources are §1.16b. Found
2026-12-20: Performance Sport Events' event page
(https://performancesportevents.com/tournament/nfhca-winter-escape-showcase-2027/) now has a "Tourney Machine
Schedule" button to tournament `h202612141629277157413823fd9174a`, "NFHCA Winter Escape 2027", and a "CLUB PACKET"
button to https://performancesportevents.com/wp-content/uploads/2026/12/WES-Club-Packet-2027.pdf. The id's creation
time (Dec 14) is what §1.16b expected. The NFHCA page links neither.

- **The feed is closed**, as the NITQ's was (§1.16d): `TournamentResults.aspx?IDTournament=…&nofile=true` answers a
  302 to an error page. `TournamentResultsLastUpdated.aspx` answers (`"v6_12\/17\/2026 9:09:49 PM"`), so the version
  check of §1.16 is unchanged, and the event reads the HTML pages (`source: 'pages'`).
- **Divisions on the tournament page**, in its (alphabetical) order, which is each division's key: GK/Shooter
  Showcase (1), OPEN Division (2, `h20261214174311972668b8d26b70e45`), READY2PLAY (3), U10 7v7 Division (4,
  `h202612141640526636d0406ccac1847`), U12 7v7 Division (5, `h2026121416405266363c9478ce29344`), U14 7v7 Division (6,
  `h20261214164052664b355c9aea5d641`) and UCS (7). The three showcases are sessions for individual players, not team
  games: `src/domain/tournaments/live-events.ts` `skipDivisions` leaves them out, and their pages are not fetched.
- **What these pages have that the NITQ's did not** (DESIGN §54.1):
  - "OPEN Division" names no age: slug `open`, short "Open", ordered after the aged divisions.
  - Fields are "Boombah Sports Complex - A1" to "- C4" (A1–A4, B1–B5 for Open; C1–C4 for 7v7): ids `field-a1` …,
    named "Field A1".
  - A placement side reads "A 1st Place" (no "Pool"), or "Bracket Winner B1" / "Bracket Loser B1" (U12's B21 and
    B22, fed by two other placement games).
    Once TourneyMachine names the team those words are gone, and the committed file's `from` (or `source`) is kept.
    With no committed file, a side in the bracket drawing's first column takes its team's own pool place (as the
    NITQ's crossovers do, §1.16d); a side in a later column (B21, B22) is refused, since a pool place there would be
    a guess the later refreshes would keep (review of PR #392).
  - U10's pool table lists two entries that are no teams, "U10 1st Place*" and "U12 5th Place*", each with one game,
    P11 (Sun 8 AM, C3), against the other. They are left out of the pool and the teams, and P11 is kept as a
    placement game: its first side is U10's Pool A 1st (the division has one pool); its second is the words "U12 5th
    Place" alone, since U12 has two pools and the page says no more.
    When TourneyMachine renames an entry (same id) or puts a pool's team in an entry's place (its id replaced), the
    committed file says P11 is that game: it stays a placement game with its committed sources, the team stays in
    its pool, and an entry left in the pool table with no game is no team (review of PR #392; neither edit has been
    seen upstream yet).
- **Structure on 2026-12-20.** 136 teams, 340 games, none played. Open: 106 teams in 12 pools (A to M, no I) of 8
  or 10, 265 games; every team plays five games, all against teams of its own pool, so a pool is not a round robin;
  no placement games. U10: one pool of 5 (10 games), then B1 (2nd v 3rd), B2 (4th v 5th) and P11. U12: Pool A of 4,
  Pool B of 5 (16 games); B1 (A1 v A4) and B2 (A2 v A3) Saturday 2 PM, B3 (B1 v B2) and B4 (B3 v B4) Sunday, then
  B21 (winners of B1 and B2) and B22 (their losers) Sunday 10 AM. U14: pools of 6, 5 and 5 (35 games); B1–B5 pair
  Pools B and C by place on Sunday; Pool A has no placement games. Games start on the hour: Fri 10 AM–9 PM, Sat
  8 AM–9 PM (only 7v7 games at 2 and 3 PM), Sun 8 AM–1 PM ET.
- **The club packet** (read 2026-12-20; `rulesUrl`): "Team Game Guarantee: 5 games • 55 minute games (2 x 25 min
  halves) • 5 minute half time • 5 minutes between games"; "REMINDER: NFHCA Winter Escape does NOT recognize pool
  winners for the 11 vs 11 age divisions. 7v7 will be awarded medals"; "The Fields: Boombah Sports Complex 3450 E Lake
  Mary Blvd. Sanford, FL 32773"; the showcases on Saturday, 2pm-4pm (Uncommitted: Fields A1–A4; READY2PLAY clinic: B2
  and B3; Shot Stopper & Shooter: B1 and B5); "All results and schedule updates will be posted in Tourney Machine".
  It states **no points system and no tiebreak order**, and not which 7v7 games decide the medals, so the pages
  claim none (`tiebreak: 'points'`: TourneyMachine's order, teams level on points sharing a rank). Its staff names,
  phone numbers and email addresses are not read into the site.

**Clubs (the `winterescape` event of `data/field-hockey/national-clubs.json`, DESIGN §56; `winterescape-clubs.json` until 2026-12-20), 2026-12-20.** 75 curated clubs cover 113 of the 136 teams;
the other 23 teams' clubs are made from their names, with no region claimed. 68 are clubs of Shooting Star's, the
festival's or the NITQ's clubs files whose match prefixes fit these team names (the organizer is Shooting Star's, and
the names are the same strings), copied with their quoted sources; a description that spoke of another event is
dropped. New:

- **Myto** (site club `myto`): https://mytofieldhockey.com/, "A non-profit field hockey club serving San Diego
  County".
- **RUSH Devils**: USA Field Hockey's 2026 National Club Championship qualified teams
  (https://www.usafieldhockey.com/events/2026/June/22/ncc/qualified-teams), "Rush Devils Encinitas, Calif. 11". A
  joint squad of RUSH and the Ventura County Red Devils (DESIGN §51.3), so it is a California club with no site club
  of its own.
- **Next Level (PA)**: the same page, "Next Level (PA) Lancaster, Pa. 5", beside "Next Level (MD) Kensington, Md. 7":
  not Shooting Star's Next Level, which is Maryland's, so that entry is not carried over.
- **Pine Tree Premier**: the same page, "Pine Tree Premier Dover-Foxcroft, Maine 3".
- **DIME, Louisville Magic, PlayPro Global**: name only, to keep one club's teams together ("DIME" and "DIME FHC";
  "Louisville Magic 12", "14" and "16"; "PlayPro Global Black" and "White"). "Alleigance BLUE" is matched to
  Allegiance, which also enters "Allegiance Orange".

California: HTC CA (two teams; HTC's page in §1.16b says it takes two West Coast and two East Coast teams, and "HTC
East Coast" and "HTC East Coast 2" fall to the Connecticut club), Myto, RUSH Devils and NorCal Wolves (a NorCal Impact
team, site club `norcal-impact`, the one Northern California entry), all in the Open division.

**The 23 teams with no club, 2026-12-21 (owner: "go ahead and do the research").** They made 15 clubs of their own
names. Eleven are now clubs of the registry, 86 in the event's list, and 18 of the 23 teams are tied:

- **By a page that names the showcase.** DELTA (https://www.deltafieldhockey.com/training-programs/winter-training):
  "We are excited to be attending the NFHCA Winter Escape Showcase this January 15 - 17th, 2027!". Long Island Field
  Hockey (https://www.longislandfieldhockey.com/winter-escape2025, its 2026-27 indoor season's page): "Winter Escape
  Tournament Details: Boombah Sports Complex …", with practices to "1/10/27". Premier Field Hockey Club
  (https://premierfhclub.com/programs/winter/): "Jan 16-18 Winter Escape Sanford, FL U16/19", which is last year's
  dates on this season's page, and names none of the U10, U12 and U14 teams; the registry already gave a bare
  "Premier" to this club.
- **By the team's name.** Black Bear Elite, Omega ("Omega FH Club"; the club's site is the one its program Omega
  Blue already cites), PA Revolution (its full name) and Empower, the one bare word: Empower Field Hockey Academy is
  the only club of the name found, Shooting Star's research ties the same word to it, and Alpha Hockey, its partner
  in the joint squad, enters on its own.
- **Four clubs new to the registry**, each tied by its name and each under the same name at the 2026 edition
  (TourneyMachine `h20251209192307715dbcf77a4c0d541`): **RNY Field Hockey** (Rochester, N.Y.;
  https://www.rnyfc-youth.com/page/show/7334850-field-hockey), **Rocky Mountain FHC** (Denver, Colo.;
  https://rockymtnfhc.com/, "We are Rocky Mountain Field Hockey Club, located in Denver, CO."), **Cross River Combo**
  (New Paltz, N.Y.; https://sites.google.com/view/crossrivercombo/home, a club's name, not a combined side) and
  **Live Oak Field Hockey** (Livingston and Oakland counties, Mich.; its own domain answers 404, so its website is
  its Facebook page and its description is from a local listing). Live Oak is the least sure: no page names the
  showcase, and it rests on there being one club of the name. "High Voltage/Live Oak U16" stays High Voltage's.
- **Left with no club (five teams, `teams` entries tied to none; three since 2026-12-28, below):** "YOLO TEAM 1" and "YOLO TEAM 2", the organizer's
  house teams for players with no club (Performance Sport Events: "YOLO Sportswear Sponsor of the 2027 Winter Escape
  House Teams!"); "Storm U14" and "Storm/LIFT" (MetroWest Storm's since 2026-12-28: the first by the owner's word, the second as
  LIFT Field Hockey of Milwaukee says at https://www.liftfh.org/winterescape); and "Ambush", as before
  (Charlotte Ambush's 2026-27 schedule sends its U12s to the Sunshine Showcase).

Profiles added with their quotes: DELTA (Middlebury, Conn.), Long Island (Long Island, N.Y.; no page gives a town),
Black Bear Elite (Belmont, Maine), Omega (Flemington, N.J.) and Premier (Massachusetts: it trains in Franklin,
Foxborough, Milford and Medway). No new club has a `state`: that field is USA Field Hockey's rankings' alone
(§1.16f). The seven name-made club addresses that are gone (`…/clubs/premier`, `…/clubs/omega-fh-club`) answer 404.

**Budget.** `.github/workflows/update-data-winterescape.yml`, a run every 10 minutes through each day of play: the
30-byte version check each time, the five pages (about 1.7 MB, 1.1 MB of it the Open division's) only when it moved.

### 1.16j USA FIELD HOCKEY'S NIT QUALIFIED TEAMS — its page

Kept in `data/field-hockey/nitq-qualified.json`.

`https://www.usafieldhockey.com/events/2027/february/12/nit/qualified` ("2027 NIT Qualified Teams"), read 2026-12-20 for
DESIGN §49.8 by `pnpm fetch-nitq --official` through `src/ingest/sources/usafh-nit-qualified.ts`; the two age groups' headings
and tables as read are `tests/fixtures/nitq/usafh-qualified.html`.

- **Shape.** One rich-text block: `<h4 id="U_16_Girls_NIT_Qualified_Teams_">`, then one `<table>` per site whose head
  reads "Ursinus College | December 12 | Results" (the link opens the division on TourneyMachine,
  `IDTournament=h2026120222322767611717e9ef87146&IDDivision=…`), its body cells the team names three to a row; then the
  same under `U_19_Girls_NIT_Qualified_Teams_`. The link's words, and the ", opens in a new tab" the page says after them
  to a screen reader, are left out of the kept heading. On 2026-12-20 it listed Collegeville alone, 12 per age group.
- **Names.** As USA Field Hockey prints them, often shortened from TourneyMachine's: "Next Level (PA) Maize" for "Next
  Level (PA) U16 Maize", "Hymax Lions" for "Hymax U16 Lions". A name is tied to the one team of its site and age group
  with the same words, leaving out "U16"/"U19", punctuation and letter case (`nitqNameWords`); a list with a name that
  hits no team, or two, is ignored and the results' reading stands.
- **When.** Posted a day or two after a site plays (Collegeville, December 12-13, was up by December 20). The refresh
  reads it daily; a page with neither heading, or a table it cannot read, keeps the committed lists.

### 1.16k NATIONAL INDOOR FESTIVALS — TourneyMachine's pages, for the club rating

Kept in `data/field-hockey/ranking-results/nif-*.json`.

Read 2026-12-20 for DESIGN §55. USA Field Hockey's National Indoor Festival (NIF) is its indoor event for club teams
that is neither a qualifier nor a championship: each pool crowns a pool winner ("After three days of competition and
plenty of fun, 21 Pool Winners were crowned", the 2026 recap). It is held each February in Virginia Beach and, since
December 2025, a second time in Ocean City, Md. ("NIF OC"). Listed in `src/domain/club-rating/nif-editions.ts` and captured by
`pnpm fetch-past-results --set ranking`, every division kept; the rating reads U-14 and older, a U-14 that co-ed teams play in as a kind of its own (DESIGN §70).

| Edition | USA Field Hockey's page | TourneyMachine | Dates (TourneyMachine) | Divisions on TourneyMachine | Rated |
|---|---|---|---|---|---|
| `nif-2025` | `…/events/2025/February/15/nif` | h20250131122639832abf5ea38b6214b | Feb. 15-17, 2025 | Co-Ed U-10, Co-Ed U-12, Co-Ed U-14, Girls U-14, Girls U-16, Girls U-19 | Girls U-14, U-16, U-19; Co-Ed U-14 as `coed` |
| `nif-2026` | `…/events/2026/february/14/nif` | h20260106155437085af5326bb19d644 | Feb. 14-16, 2026 | U10, U12, U14, U16, U19 | U16, U19; U14 as `coed` |
| `nif-ocean-city-2025` | `…/events/2025/december/19/nif-oc` | h2025110419290500278d26fd8bc434a | Dec. 20-21, 2025 | U10, U12, U14, U16, U19 | U16, U19; U14 as `coed` |
| `nif-ocean-city-2026` | `…/events/2026/december/19/nifoc` | h20261201144557342540bc34a365d4c | Dec. 19-20, 2026 | U-10 Co-Ed, U-12 Co-Ed, U-14 Girls, U-16 Girls, U-19 Girls | U-14, U-16, U-19 Girls |

- **Ids from USA Field Hockey's event pages** ("Schedule & Results"; "Schedule" on the 2025 Ocean City page). The
  venues are the Virginia Beach Sports Center (the pages print "Virginia Beach Sport Center", 1045 19th St) and the
  Roland E. Powell Convention Center, 4001 Coastal Highway, Ocean City. TourneyMachine's search
  (`api.tourneymachine.com/v2/Tournaments/Search?query=Indoor%20Festival`) lists only the current festival, not past
  ones.
- **The 2026 Ocean City festival** was still being played when the others were read (2026-12-20): its last U-16 and
  U-19 games were at 6:20 and 7:00 p.m. Eastern on the 20th. It was captured on 2026-12-21, all 201 games scored.
- **Gotcha: one U-14 for two.** Every event page lists a U-14 Co-Ed division beside U-14 Girls ("Divisions &
  Pricing"). The 2025 NIF keeps them apart on TourneyMachine; the 2026 NIF and the 2025 Ocean City festival print one
  "U14", and the 2026 NIF's holds teams that played the 2025 NIF's Co-Ed U-14 (Marojoka Fuchsia, Ambush Gray,
  Peninsula), so its pools cannot be told apart: neither "U14" is rated as a girls' division, and both are as one co-ed
  teams play in (DESIGN §70). No co-ed U-16 or U-19 was offered; the
  "U-19 Boys" the pages list has no division on TourneyMachine, and no team in a U19 division is named as boys.
- **Gotcha: a few games never scored.** Seven of the 2025 NIF's 291 games (two U-12 and one each of U-14 and U-16
  pool games, three U-19 crossovers), three of the 2026 NIF's 297 and one of the 2025 Ocean City festival's 176 have
  no score, months after the event: the rating skips them. The 2026 Ocean City festival's 201 are all scored.
- **Gotcha: a starred game is a played game.** An asterisk on a name in one game only (the 2026 Ocean City
  festival's U-19 P29, "High Styx Wolfpack*" 6–2 Hammers U19 Gray) marks a game TourneyMachine leaves out of that
  team's standings. Pool N has seven teams at five games each, so Wolfpack plays a sixth: P29 counts in Hammers U19
  Gray's row (0-5, 4 goals for, P29's 2 among them) and not in Wolfpack's (0-5 and 6 goals for, its other five
  games). The 2025 Ocean City U-12 crossovers carry the same star. Nothing on the page marks P29 an exhibition, and
  the JSON feed's per-team `Team1Exhibition` flag is gone once an event ends (§1.16d), so the rating keeps it, as
  it keeps a live file's marked games (DESIGN §69.2).
- **The team names** follow the qualifiers' ways (§1.16g): a club's teams by colour or number ("Freedom HKY 8",
  "Philly HC U16-3"), a trailing asterisk on some U-10 and U-12 names. New to these files: Summit Field Hockey's teams
  named for peaks ("Summit Monroe" in 2025, "U16 Monroe" in 2026), "PAAC" for PA Accelerated (USA Field Hockey's
  2021-22 qualifier assignments, `archive.teamusa.com/usa-field-hockey/events/2021/december/04/nitq/assignments.html`:
  "PAAC TOUGH | PA Accelerated | PA"), and clubs seen nowhere else (Delaware Surge, RAM, CFHC, Beastie Elite, Steel
  FHC, Sistas with Stix). "SFH" (three Ocean City teams) is not SF Hawks: DESIGN §55.2 lists the ties.

### 1.16l USA FIELD HOCKEY'S QUALIFIER SITE ASSIGNMENTS — for the club registry

Kept in `data/field-hockey/national-clubs.json`, DESIGN §64.1.

Read 2026-12-22. Before each indoor season USA Field Hockey posts which clubs play which qualifier site and **how many
teams each enters**, per age group. With a site's results that settles whose a bare "Thunder" is: the club one team short.

- **Pages.** `usafieldhockey.com/news/2024/october/01/2024-25-u-16-girls-nitq-site-assignments`,
  `…/2024/october/15/2024-25-u-19-girls-nitq-site-assignments` and
  `…/2025/october/17/usa-field-hockey-announced-2025-26-u-16-u-19-nitq-site-assignments`. The 2021 assignments print team,
  club and state on each row.
- **Fuller names.** `…/events/2025/february/14/nit/qualified-teams` and `…/events/2026/February/13/nit/qualified-teams` often
  print the club a results page leaves out ("Norlanco Stix Tsunami" for "Tsunami").
- **Gotchas**: clubs enter under other names than they play ("Shore Field Hockey" is TC Shore, "WCUFHA" Worcester County
  United, "San Francisco Youth FH" the Hawks); teams are added and withdrawn after posting, so a count settles a name
  only where every other team at the site is accounted for.

### 1.16m CLUBS' TOURNAMENTS, THE 2025 WINTER ESCAPE AND JUNIOR PREMIER HOCKEY — for the club rating

Kept in `data/field-hockey/ranking-results/`.

Read 2026-12-22 for DESIGN §68.

- **On TourneyMachine** (`src/domain/club-rating/club-event-editions.ts`, `pnpm fetch-past-results --set ranking`): the Cape Ann
  Winter Classic (`h2026120411292754868bde49dd11141`, Fitchburg, Mass., Dec 19-20, 2026; its U-12 division is not kept) and
  the 2025 Winter Escape (`h202412151542386269632aafbbac140`, Sanford, Fla., Jan 17-19, 2025: one open division of 108 teams
  and 216 games, one never scored). A finished tournament's pages still answer after two years, if its id is known.
- **Three more, read 2026-12-23 for DESIGN §72.1**: H2O's Holiday Hockey (`h2026080218573934906065a68c0404a`, Owings Mills, Md.,
  Dec 19, 2026), Howard County's Holiday Hockey (`h20261212155529006679091ac8b0546`, Ellicott City, Md., Dec 20; no score for its
  three finals) and Premier Sticks' Indoor Winter Series, December 19 (`h20261104173402631ad66e2be53894a`, Downingtown, Pa.). A
  tournament's page links its rules, which say what the page does not: that these are indoor, six a side.
- **Ten more, read 2026-12-24 for DESIGN §76.1**, each an event the rating did not know:

  | Event | TourneyMachine id | Where and when |
  |---|---|---|
  | 2024 Shooting Star Thanksgiving | `h202410161821209431f5c9b5ee19e43` | Midlothian, Va., Nov 29-Dec 1, 2024 |
  | 2025 Shooting Star Jamboree | `h20250319155658820b2e2b7577c8c49` | Frederica, Del., Apr 26-27, 2025 |
  | 2026 Shooting Star Easter | `h20260303182848865e3d167dcf8a043` | Frederica, Del., Apr 3-4, 2026 |
  | 2026 New England College Classic | `h202603041555033660bd65bed67e346` | Epping, N.H., Apr 25-26, 2026 |
  | 2026 Limelight Showcase | `h20260528125434690e185908ebaa546` | Manheim, Pa., Jun 6-7, 2026; teams of twelve, read as small-sided |
  | 2026 Cape Ann Summer Fling | `h20260529041401739382daf9ea2b04b` | Fitchburg, Mass., Jun 13, 2026; 7v7 |
  | 2026 Regional Cup Northeast | `h202605271332595786036cb6d311b40` | Taunton, Mass., Jun 27-28, 2026 |
  | 2026 CCFHL Fall Youth League | `h20260826122422507a1f71b3970ef49` | Providence, R.I., Sep 20-Oct 4, 2026; its U-14, 7v7 |
  | 2026 Premier Sticks Pre-Festival | `h20260722151948261853918c6c7554b` | Downingtown, Pa., Nov 14-15, 2026 |
  | 2026 Winter Bash | `h2026112811100309764bc96d847d649` | Hampton, N.H., Dec 12-13, 2026; indoor |

  Limelight lists a team once for each day it entered: RAM and Stateline are two rows each, one team on the club's page.
- **Two of December 27, 2026**, read 2026-12-28 for DESIGN §76.11: Howard County's Resolution Rumble (`h20261215130524581ae7123c9584b4d`, Ellicott City,
  Md.; indoor) and Performance Sport Events' Santa Jam (`h20261202183243513f47c8431098145`, Hampton, N.H.). The Santa Jam's page at
  performancesportevents.com says what TourneyMachine does not: its U-14 and "Open U16/U19" are 7v7 (6 and a goalkeeper), in an indoor arena.
- **The 2026 Pumpkin Classic**, read 2026-12-25 for DESIGN §76.10 (`h2026100813410259581a7cd7bcffd4a`, Northfield, Ill., Oct 25, 2026): one
  TourneyMachine division holds its U-14, U-12 and U-10, told apart by the first word of a pool's name, and "Texas Pride Red" is a team of
  each. The capture splits it (`splitByPool`) and keeps U-14. The host's page, windycityfieldhockey.com/page/tournaments, has the format.
- **Seventeen of autumn 2026**, read 2026-12-28 for DESIGN §81.3, each found on the list of finished tournaments below:

  | Event | TourneyMachine id | Where and when |
  |---|---|---|
  | 2026 Runway Rampage | `h2026072118243889768a34c410c9c49` | Downingtown, Pa., Oct 31; 7v7, its U-14 |
  | 2026 Union Sports Fall Fest, 7v7 | `h2026091714171331125d32eb06c5c42` | Chester, Pa., Nov 7 |
  | 2026 Union Sports Fall Fest, 11v11 | `h202609171418287705ae5e02d359341` | Chester, Pa., Nov 8 |
  | 2026 HCRP Fall Classic | `h202611021851276438cf113020ee543` | Columbia, Md., Nov 14; 7v7, its U-14 |
  | 2026 Surf & Sand Fall College Showcase | `h20260716124426839002451252fea4c` | Tinton Falls, N.J., Nov 15; 7v7, and 11v11 at U-16 and U-19 |
  | 2026 HCRP Fall Fest | `h20261109144702307b4dfcf4efa4b43` | Cooksville, Md., Nov 21; 7v7 |
  | 2026 HCRP Blizzard Bash | `h20261123215541625c824c872a90f4c` | Ellicott City, Md., Dec 5-6; indoor |
  | 2026 HCRP Winterfest | `h202612021928270412d462b06456c4f` | Ellicott City, Md., Dec 13; indoor |
  | 2026 HTC Winter Hardcourt Tournament I | `h20261208204003801829365a6048547` | Tolland, Conn., Dec 12-13; indoor |
  | Premier Sticks Indoor Winter Series | `h202611042120310895d183a25032e49`, `h20261104212322944f6979dc91d2848` | Downingtown, Pa., Dec 5 and 12 |
  | Premier Sticks Indoor Campus Series | `h202611271548571590d486db635bc40`, `h2026112716424658847509e499fe54a` | West Chester, Pa., Dec 12 and 13 |
  | Nook Sports Winter Series | `h20261127155929508109a176b5a374a`, `h202611271601173649921d378e0d34a`, `h20261204175524270575d7a7a4da244`, `h20261204175724167faff5b90af0743` | Manheim, Pa., Dec 5, 6, 12 and 13; indoor |

  How each is played is on its organizer's page: unitedsports.net for Premier Sticks, wsfsbanksportsplex.com for Union, and active.com, where Howard County and Spooky Nook
  register teams. TourneyMachine never scored seven of their games: Howard County's finals and placing games (five) and two of Nook's on December 12.
- **The spring United Club League of 2026**, read 2026-12-28 for DESIGN §81.7 (`h20250819195558956a31baf3fffd147`, Downingtown and West Chester, Pa., and six other fields, Mar 21-May 10, 2026):
  Premier Sticks' page for the league had moved on to the next season, and the owner found the link in the Internet Archive.
- **The 2026 Shooting Star Indoor Nor'easter**, read 2027-01-02 for DESIGN §81.9 (`h20261208202602877c5486f0e852a46`, Manheim, Pa., Dec 28-29, 2026). Its page at
  performancesportevents.com (`/tournament/shooting-star-indoor-noreaster-2026/`) says what TourneyMachine does not: "6v6 (Indoor rules!)".
- **A captured event can still change.** Ithaca's qualifier of Dec 19-20, 2026 did on Dec 28, when two scored games became forfeits. `TournamentResultsLastUpdated.aspx` (§1.16) says when an event
  last changed: one later than the file's `capturedOn` is a reason to capture it again.
- **TourneyMachine's robots.txt** (read 2026-12-28) turns AI companies' crawlers away by name, Anthropic's among them, and allows others.
- **A short link leads to a tournament**: `tourneymachine.com/R<number>`, numbered in the order tournaments are made. It is how an event no page
  links any more is found, by reading the numbers of the weeks it was probably made in, one a second.
- **The search that finds ids.** `https://api.tourneymachine.com/v2/Tournaments/Search?query=hockey&per_page=100` answers a
  plain GET with JSON. It lists current and coming tournaments only.
  `https://tourneymachine.com/public/mobile/TournamentList.aspx?sport=&state=&start=YYYY-MM-DD&end=YYYY-MM-DD` lists finished ones too, for
  about 90 days (leave `sport` empty: "Field Hockey" there returns ice hockey). After that only a saved id or a short link finds one.
- **What the Winter Escape's open division is.** The NFHCA's page (nfhca.org/events/winter-escape-showcase/): "11v11 games for
  2027-2030 grads. Each team has option to roster maximum of four 2031 grad athletes. … Two teams per club may participate
  per division."
- **Junior Premier Hockey** (`src/domain/club-rating/jph-editions.ts`, `pnpm fetch-jph-results`): `jph.altiusrt.com/competitions` lists
  every competition; `/competitions/<id>/matches` and `/teams` are plain HTML, read by `src/ingest/sources/altius.ts` (both leagues,
  28 competitions from December 2024 on; 2024's are §1.16n's). Earlier seasons are there and not captured, as no season before 2023-24 is rated.
- **Gotchas.** A forfeit is printed with a score and told apart only by its status ("Official Forfeit"); a friendly only by its title; final standings
  exist for the pooled divisions with shared places, so no placement is kept. The leagues' "Coed" and "Womens" settings differ
  between competitions of one league and do not say who plays: the Boys' Participation Policy does
  (juniorpremierhockey.com, `RULES-JPH-Boys-Policy-20250401.pdf`: "A maximum of one boy per team will be permitted on the field
  of play" indoors, two outdoors, "no boys are permitted to participate in any age division of a JPOL Elite competition").
- **Looked for and not found**: scores of the Battle of the Giants, the Spring Flick, the Southern Showdown, the Midwest's Regional Cup and
  last February's UC Davis 11v11 (DESIGN §68.4 lists how to catch the next ones).

### 1.16n FIELD HOCKEY'S 2023-24 SEASON — for the club rating

Read 2026-12-24 for DESIGN §76, so that 2024-25 is rated with a season before it. Kept in `data/field-hockey/ranking-results/` as 54 files, listed with
their sources in `src/domain/club-rating/history-2023-24-editions.ts`.

- **TourneyMachine** (30 tournaments, `pnpm fetch-past-results --set ranking`): the 2023 Festival and Shooting Star, the 2024 Winter Escape, Sunshine
  Showcase, National Indoor Tournament and Festival, National Club Championship and Shooting Star Jamboree, seven indoor qualifiers, and the winter days of
  Premier Sticks, Nook Sports, the Winter Bash and the Arctic Bash. USA Field Hockey's event pages link the national ones; the rest were
  found by TourneyMachine's short links (§1.16m), R136486 to R136757, R138300 to R139457 and R164161 to R164260.
  Two of the qualifiers came on 2026-12-25 (DESIGN §76.10), from 150 numbers read between R139458 and R140250: Charlotte
  (`h2023122218450046096d5ec6ce71d40`, R139566) and Downingtown (`h20231221195524060fb7918e5804949`, R139543).
  Three more of January 2024 came on 2026-12-28 (DESIGN §81.3): Premier Sticks' (`h20231227195746798f849d569fc1e4a`) and Nook Sports' (`h20231229170628676a97bc036856d41`) winter
  days of January 6, and the AIM Indoor Jamboree, Newtown, Conn., January 28 (`h20231229160855362a72b5acc9f674c`), which no page found describes.
- **USA Field Hockey's results pages** (22 files): the 2024 Regional Club Championships have no TourneyMachine link. Each region's page
  (`usafieldhockey.com/events/2024/may/04/rcc/result-<region>`) prints its games and final standings in tables. They were read once by hand and no reader is kept.
- **Junior Premier Hockey** (`pnpm fetch-jph-results`, `jpil-2024` and `jpol-2024`): AltiusLive's competitions 195-197 and 201-214.
- **A game nobody played can be printed 0-0.** The last placing games of the U-19 National Club Championship were not played in 2024 (B38, B41, B44) or
  2025 (B37, B38, B41, B44). TourneyMachine prints each 0-0, as it prints a draw. USA Field Hockey's report of July 3, 2025 says "several placement
  games were not able to be played, leading to several co-finishes"; for 2024 it says nothing, but its rankings of October 18, 2024 share the
  places. The editions' `unplayed` leaves them out.
- **Not found**: six of the season's thirteen indoor qualifiers (State College, Ellicott City, Louisville, Lock Haven, Hampton and
  Spring City), and Performance Sport Events' Whiteout, Nor'easter, Deep Freeze, Lucky 7s, Showdown and Regional Cup of 2024.
- **Unscored at the source**: 14 forfeits of the outdoor league, 26 placing games of Nook Sports' pools and one of Shooting Star's.

### 1.16o THE NATIONAL CLUBS' WEBSITES — the clubs that had none

Read 2026-12-25 for the owner's ask, "Look for the other clubs we don't yet have sites for", with the two sites the owner gave: Steel FHC's
(steelfhc.com) and PlayPro Global's (playproglobal.com). Kept in `data/field-hockey/national-clubs.json`. 43 clubs gained a website, 41 of them
found by the search; 44 had none then, and the owner gave SYRindoorFH's the same day.

- **How they were found**: USA Field Hockey's club finder (`usafieldhockey.sport80.com/api/public/widget/data/new/1?p=0&i=20&s=<name>&l=&d=`), whose
  entries can carry a website, a Facebook page and an Instagram handle; then web searches by name, state and town. A site counts only
  when the page itself, or another page that names the club, ties it to this club, and each entry's `evidence` quotes that page.
- **Sites a script cannot read**: Buffalo FHC's, MajestX's, Pittsburgh Venom's, Cape Cod's and Louisville Magic's sites answer scripts with a bot check or a
  refusal. The first two were read with a plain page fetch. The last three were not read, and rest on another page that names the address:
  a club listing (Venom), Longstreth's camp list (Cape Cod) and Field Hockey Kentucky's club page (Louisville Magic).
- **Facebook pages stand in for a site** only where the club has no other and the page was read signed out, or the finder gives it as the club's
  website: CNY, Saints FHC, Recon and Pine Tree Premier.
- **States**: Steel FHC (Pa.), Lions Cub Club (N.J.) and Dragon Runners (Calif., the owner's word) from the pages above; Team Chesapeake (Md.) from MAX
  Field Hockey's club directory; United FHC (Pa.) from USA Field Hockey's 2021 qualifier assignments. Four clubs have none.
- **Towns**: MAX Field Hockey's club directory (`maxfh.longstreth.com/club/?Club_ID=…`, all nine pages, read 2026-12-25; its robots.txt
  allows it and asks 10 seconds between requests) prints a club's name over its town and state ("Delaware Surge", "Felton · DE"). It lists
  neither Banana Devils nor Bearcats, which have no town here. SYRindoorFH's site is now `www.syrfieldhockey.com`; its
  `/facilities` page (robots.txt allows it) gives its building in East Syracuse, N.Y.
- **The owner's word**, 2026-12-25, where no page that can be read names the town: Kings and LA Tigers (Moorpark, Calif., as Dragon
  Runners), Beastie (Owings Mills, Md.), Oklahoma Field Hockey Club (Oklahoma City), Owego (N.Y.) and Rise Up FHC (Waxhaw, N.C.; USA Field
  Hockey registers it in South Carolina, across the line). `club-places.json` marks each as such (`source.owner`), with the post the
  owner gave, if any. Posts on Instagram and Facebook are linked and were not read.
- **Found and not linked**: Metro HC's (metrohockeyclub.org, a bot check, and no readable page names it) and Bay State FHC's
  (baystatefieldhockey.com, refused); sites with nothing on them yet or any more (JHS, Rise Up, Houston Velocity, NEPA Force, Coyotes, East End, and
  SYRindoorFH's old address); and
  Facebook pages that ask for a login (Club Lewy, Downingtown Drive, FSC, GoA Reds, Lead the Way, Maine Rapids, NEPA Force, Spirit of USA,
  TC Shore, Team Chesapeake, Weston).
- **Do not link**: `mainerapids.com` and `unitedfieldhockeyclub.com` were Maine Rapids' and United FHC's. Both clubs' Instagram profiles
  still give them, and both now carry gambling pages.
- **Instagram**: 18 accounts came with the round, from the clubs' own sites or their finder entries (§1.10).

### 1.16p THE MAP OF THE CLUBS — outlines, coordinates and where a club is

For `/rankings` (DESIGN §78.6, §78.7, §79), read and drawn 2026-12-25. No script here fetches any of it, and the page asks no other site for anything.

- **State outlines**: the U.S. Census Bureau's 2017 cartographic boundary files, as the npm package `us-atlas` 3.0.1 publishes them (ISC licence;
  `states-albers-10m.json`, already in the map's projection). `public/maps/us-states.svg` holds them simplified (topojson-simplify, threshold 0.35) and rounded to
  one decimal, one path a state, its id the postal code: the 50 states and D.C., with Alaska and Hawaii as insets. Neither the package nor a map library is a
  dependency of this site; `src/domain/club-rating/us-projection.ts` works out the same projection for a club's town.
- **Province outlines**: Natural Earth 5.1.1, public domain, `ne_10m_admin_1_states_provinces_lakes`
  (https://www.naturalearthdata.com/downloads/10m-cultural-vectors/), nine provinces in the same file, `AB` to `SK`. Cut in longitude and latitude at 52° N, eased down by 1.9° between
  95° W and 66° W (smoothstep) and level from there; put through the same projection; then simplified as one topology (topojson-simplify, threshold 1, rings under 3
  square units dropped) and rounded as the states are. Newfoundland and Labrador and Anticosti Island are left out (DESIGN §79). Statistics Canada's boundary files, the
  first choice, answered 403.
- **Coordinates of towns**: the Census Bureau's 2025 Gazetteer files, places first, then county subdivisions (New England's towns and Pennsylvania's townships are often only
  there): https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html. Each row is a place's internal point,
  the middle of its land and water together. San Francisco's, Portland's (Maine) and Rye's (New York) fall in the sea, so the spots of SF Hawks, Maine STYX
  and Rye FHA are the middle of the city on land, and each entry's note says so.
- **Coordinates of Canadian towns**: Natural Resources Canada's Canadian Geographical Names, asked by name (https://geogratis.gc.ca/services/geoname/en/geonames,
  2026-12-25): the point it gives the city or municipality. Open Government Licence – Canada, whose words and link are on the About page (docs/legal.md).
- **Where a club is** (`data/field-hockey/club-places.json`, 210 spots): a page's own words, kept with its address. 45 rest on USA Field Hockey's pages (its lists of qualified and regional
  teams, its clubs of the year), five of them on its archive (`archive.teamusa.com`), 6 on MAX Field Hockey's directory (§1.16o), 10 on the owner's word (PA Accelerated's Newville, Pa., and Rapid Fire Elite's Clifton, N.J., the latest), and most of the others on the club's own site.
- **Not used**: the pins of USA Field Hockey's club finder. Its robots.txt keeps programs out, and a pin may be someone's home.
- **To add a club**: find the page that says where it is, the club's own first; take the town's point from the Gazetteer, or for Canada from the Geographical Names; add the row with the page's words. `tests/data/club-places-file.test.ts`
  says what is missing, and that the spot is in the club's state.

### 1.16q YOUTH CLUBS WITH NO TEAM AT A TOURNAMENT HERE — the club directories and the clubs' own websites

Read 2026-12-31 and 2027-01-01 for the owner's asks: add Phoenix Hockey Club, and "look for other clubs we may have missed because they don't
play at the national tournaments in our age groups yet". Kept in `data/field-hockey/national-clubs.json`, each with `listed` (DESIGN §82). Nothing
refreshes them. To check one again, read its website: a club that has closed, or whose address now has someone else's page, comes out.

- **Where names came from**: USA Field Hockey's club finder read whole (313 clubs, §1.21 has the address) and MAX Field Hockey's club directory
  (about 200 clubs on nine pages, §1.16o; 10 seconds between requests), each matched by name, state and website against both club files here, then
  by eye. Neither is proof of anything: the finder keeps clubs that have closed, and its map pins were not used for a place.
- **What a club was listed on**: its own website, its `robots.txt` read first. It had to say that it is a field hockey club, or one in all but the word, running this season, for
  players of middle or high school age from more than one school or town. About 60 were read.

**Added, 20**, each on words quoted in its `evidence`:

| State | Clubs |
|---|---|
| Arizona | Phoenix Hockey Club (the owner's) |
| District of Columbia | DC Dragons (boys 12 to 18, and adults) |
| Florida | Prodigy |
| Maine | Maine Flames |
| Missouri | Kansas City, St. Louis Force (boys) |
| New Hampshire | Monadnock Moose |
| New Jersey | Finch State, Rt. 9 |
| New York | Accelerate, Buffalo Blizzard, DOOR5, She-Wolves, Syracuse |
| North Carolina | Dash, NC TarDevils |
| Pennsylvania | Fury Hockey Club |
| South Carolina | Charleston |
| Vermont | Vermont |
| Wisconsin | LIFT |

- **The least sure**: Finch State, set up in 2026, gives no ages and says it is for players working towards "making a school team, competing at club
  level, pursuing college hockey"; St. Louis Force's league is for ages 3 to 14, so it reaches middle school alone; She-Wolves calls itself no club, and
  runs a travel league for grades 3 to 6 beside its training for every grade.
- **Names that are another's**: "Storm/LIFT" at the 2027 Winter Escape is MetroWest Storm's, and "U16 monadnock" and "U19 Monadnock" at the 2027
  Fitchburg qualifier are Summit's (§1.16d).

**Left out**, so a later round need not look again:

- **Here already, under another name**: Southern Tier Storm, ELITE FHC (Small Town Sticks), Metro HC, NoVa Xtreme, Oranje, MajestX, CNY, ADK, NC Fusion, FSC,
  Elite H, Phoenix Elite, and Syracuse Indoor, which is SYR Field Hockey.
- **Camps, clinics or training, with no club**: Academy Field Hockey (Mass.), Beyond Sticks (Md.), 1UP Recreation (Seattle), Great Lakes Regional (Mich.), Able
  Athletics, Leap, Sprouts, Stick Power (Va.), and Xtreme Hawkey (West Chester, Pa.), which rents out its turf.
- **Its site gives no ages, or nothing of this season**: MKE Field Hockey Club (Milwaukee, founded in 2025; the likeliest to add next), and Prime Field Hockey
  (Peabody, Mass.), whose prices are of March 2024.
- **Nothing for youth players now**: Upstate Hockey Club (S.C.: "Our Travel Program is still in the works"), Revel and NYCFHC, which are adults'.
- **A site not finished**: M. Malik Stars (Md.).
- **One town's or one school's program**: Cohasset, Cranberry Coast, Dover-Sherborn, Forest Hills, Manheim Township, Mendham Chester, Mt. Lebanon, Nashoba, Needham,
  South Western (Mini Mustang), Stroud, Warrior, Wellesley, Wethersfield and Wyomissing.
- **Not read, since `robots.txt` turns Claude-User away**: Triangle (N.C.), the Philadelphia Field Hockey Association, Cosmic Storm (N.J.) and a few of the town programs.
- **No answer, or a refusal**: St. Louis Field Hockey Club, Clark-Garwood, Minuteman, Philly Premier and Salt Lake.
- **No website in either directory**, or a Facebook page alone: Allentown Scarlets, Blue Fusion, Brigade, Colonial, Crush, Maine Majestix, Moxie, Nashville, Shore STX,
  Team Upstream, Westwicktown and WH·PH.
- **Do not link**: `denverfieldhockeyclub.com`, which the finder gives for Denver FHC, now carries a gambling page, and the address MAX gives for the Maryland
  Monarchs, which opens its website builder's own home page.
- **California**: none was missing. The Northern California association's list of youth clubs (https://www.ncfha.org/youth) has eight, all here. No page that can be read
  was found for Tracy, Sacramento Hockey Academy or the Moorpark Coyotes, and Play Hockey Sacramento's form asks for a Google sign-in.
