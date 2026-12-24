# Research log: girls soccer and boys basketball, source by source

> A research log, kept as it was written: what was looked for, where, and what was linked or left out, round by round.
> It is evidence for values in `data/`, not documentation of the site; the rules it applied are in `docs/data-sources/players.md`.

### 1.13 LAST SEASON'S COMMITMENTS — soccer and basketball (`data/<sport>/prior-commits.json`)

Research by hand on 2026-11-18, for the 2025-26 varsity juniors and sophomores of the soccer and basketball
builds' 41 registry teams each. No page reads the files, which stay as this research's record: on 2026-11-21 the four
soccer players on a 2026-27 roster (Park, Bock, Cain, Neschleba) were copied into `data/soccer/commits.json`, which
the pages read, and the other four are on no 2026-27 roster (README, "Soccer and basketball: last season's
commitments"; §1.15).

- **Who was searched.** The registry's 2025-26 stints (MaxPreps stat sheets and all-league lists) plus each team's
  MaxPreps 2025-26 roster page (`<team URL>/25-26/roster/`), read once that day to list the players: girls soccer
  198 juniors and 166 sophomores, boys basketball 216 juniors, 64 sophomores and 7 ungraded Gunn rows. The roster
  pages were a research input only and are not stored; MaxPreps' edge answered some reads with 403 and the reads
  were retried slowly.
- **Name searches**: at least one web search per row, with the school, city or sport, by research agents working
  in batches; 35 soccer juniors got none after the session's web-search budget ran out.
- **Lists read whole**: TopDrawerSoccer's California girls commitment search for the classes of 2027 (221) and
  2028 (128), matched by name against every soccer row, then each match's profile and its college's commitments
  table; SoccerWire's monthly commitment lists (June to November 2026); Prep Hoops' NorCal commitments page (2023,
  no match). Prep Hoops' and Cal-Hi Sports' 2027 and 2028 basketball lists are behind a paywall.
- **Checked**: each kept quote against its page as served (curl) or rendered (headless Chromium, for PrepSoccer's
  and TopDrawerSoccer's script-filled pages); colleges' divisions and conferences from the NCAA directory's 2026-27
  women's soccer member lists; Santa Clara's signing release of 2026-11-12; Hawaii's and UC San Diego's women's
  soccer news feeds (no signing release naming a player here).
- **Refused or not reached**: calbears.com (Cal's signing release of 2026-11-12), Illinois' news feed, and every
  community college's PrestoSports site (West Valley, De Anza, San Jose City, Mission, Evergreen Valley, Gavilan);
  Foothill's site did not answer.
- **Rejected**: same-name players at other schools; TopDrawerSoccer rows with no high school and no hometown;
  "plans to play in college" without a college; a player's own social-media post; and the seniors the searches
  turned up, which are out of scope.

### 1.15 WINTER RECRUITING — girls soccer and boys basketball (`data/soccer/*.json`, `data/basketball/*.json`)

Research by hand on 2026-11-21 (the SportsRecruits probe ran past midnight UTC) for the two winter builds, over the
rosters MaxPreps had posted that day: girls soccer 32 of 82 teams (634 varsity rows, 704 JV rows), boys basketball
58 of 79 (782 varsity rows, 279 JV rows); many rows had no grade yet. The rules are §1.11's: those of §1.1j
(profiles), §1.1j2 (clubs) and §1.1j3 (commitments), with rule (b) asking for the roster's class year plus a hometown
in the school's own area. Each pass (Hudl, NCSA, SportsRecruits, MaxPreps, clubs, commitments; one set per sport,
the Hudl, NCSA and SportsRecruits passes each one run over both builds' rows) wrote its findings apart; one
assembler per sport built the files from them with a second read, and they are kept by hand from now on. README,
"Girls soccer and boys basketball: recruiting", has the counts.

- **Hudl** (the public GraphQL endpoint of §1.11, then `hudl.com/profile/<id>` read from `window.__hudlEmbed`; one
  request at a time, about 1 a second, no 403 or 429). The 70 schools with a roster in either sport were looked up.
  Soccer: 34 of the 35 schools with a soccer roster found (Notre Dame San Jose not: Hudl has Notre Dame High Schools
  in Belmont, Sherman Oaks and Riverside only); 51 girls soccer teams, 93 team-season rosters, 1,827 member rows
  (1,433 with a public profile); Homestead, Cupertino, Milpitas, Prospect and Terra Nova have no girls soccer team on
  Hudl and nine schools only empty rosters. Basketball: 57 of 58 found (Westmoor not); 139 boys basketball teams, 272
  team-season rosters, 7,641 member rows (6,994 public); Homestead, Cupertino and El Camino have no boys team there,
  and Monta Vista, Mt. Pleasant and Yerba Buena only empty rosters. Hand picks for namesakes: Los Altos, Mercy
  Burlingame, Serra (San Mateo), Sacred Heart Cathedral, St. Ignatius, King's Academy (Sunnyvale), Pinewood (filed
  under Los Altos) and Lynbrook (filed under Sunnyvale). A page is kept when its own team list has the school's team
  in the build's sport and its class year, when shown, is the roster's; a nickname or other spelling only when both
  agree. 867 public pages read for both builds; four redirect to fan.hudl.com and could not be read (all basketball
  matches). 79 soccer and 67 basketball matches are private. Every kept page was fetched a second time in a separate
  run (610 pages for both builds) and reduced to the same record: none disagreed. Club ties come from the page's
  team list as in §1.11 (Hudl's "AmFb Combine" entry, an event in Lincoln, Nebraska, is not a club).
- **NCSA** (`ncsasports.org/womens-soccer-recruiting/california/<city>/<school-slug>`,
  `/mens-basketball-recruiting/...`). On 2026-11-21 plain curl with a generic browser User-Agent got the
  server-rendered pages (HTTP 200), so no headless browser was needed (on 2026-11-14 one was); one request at a
  time, 2.5 to 3.2 s apart, no block. The athlete slug is global (§1.11), so every name lookup used one fixed path,
  `…/california/palo-alto/x/<first-last>[N]`, and recorded the address it redirected to. 3,621 athlete-address
  loads for both builds (866 live, 2,754 HTTP 404, 1 HTTP 410), about 49 city pages, about 100 school pages, and 170
  second reads of kept pages; 55 soccer and 71 basketball names from the schools' "Select an athlete" lists loaded at
  their exact addresses. Every varsity row's bare address was tried, then suffixes 1 and 2 (3 to 6 only where an
  earlier address was someone else's). The suffix-2 shortcut: from the 61st name on, suffix 2 was not tried where
  the bare address and suffix 1 were both missing (202 soccer and 503 basketball names); in the first 60 names, 9 of
  about 160 such names had a suffix page with no bare one. JV rows were looked up only as time allowed: 305 of 704
  in soccer, 62 of 279 in basketball. Kept when the page names the school with its city and a sport and its class
  year is the roster's (a row with no grade on the school alone); both loads agree on every field used. Club ties
  from the dated "Club Information" lines; KOPA basketball lines left out (not shown to be a travel program). No
  kept page states a commitment.
- **SportsRecruits** (`my.sportsrecruits.com/athlete/<first>_<last>[N]`). One probe for both builds, 2026-11-22
  00:32 to 02:34 UTC: the bare slug and suffixes 2 to 4, continuing while any of the last three answered, to at
  most 30 (suffix 1 not probed); hyphen, multi-word and nickname variants; about 1.3 requests a second, no 429, 403 or
  5xx. 10,736 addresses, 1,676 live pages (soccer rows 5,572 addresses and 815 pages, 222 of them soccer; basketball
  rows 5,164 and 855, 41 of them basketball). Each live page read through the JSON call the page makes (§1.11); every
  page passing the rule read three more times in separate runs, all agreeing. No page was opened in a browser and
  there was no second reader beyond the repeated reads. 356 soccer and 576 basketball row-page pairs were refused on
  a class year that disagrees. A commitment is the page's "Committed to …" value, dated by the profile entry.
- **MaxPreps career pages.** Each varsity row's `careerUrl` read once (1.3 s apart, no 403 or 429), then the `/bio/`
  page of each claimed or club-listing row; a second run re-read those and kept only what agreed. Soccer: 634 of 634
  read, 112 claimed (all linked), 31 bio pages with a club entry.
  Basketball: 772 of 782 read; Burlingame's 10 career addresses
  redirect to MaxPreps' "Inactive Careers" support article. 253 claimed on the first read (251 linked), 20 bio
  pages with a club entry. `careerCollegeInterestsData` is not a commitment and was not kept.
- **PrepSoccer, TopDrawerSoccer, SoccerWire** (soccer). Scouting and news sites, not the players' own pages: used
  as club-tie and commitment sources, and never linked as profiles, with these exceptions: since 2026-12-03 (owner
  decision) a PrepSoccer player page the player has claimed (below); since 2026-12-19 (owner decision) a
  TopDrawerSoccer player page that carries something the player or family put there (a Follow link, the
  contact-sharing line or a profile photo; the site shows no claimed mark), and every SoccerWire player page (a
  listing the family buys and fills in; §1.15, the 2026-12-19 TopDrawerSoccer and SoccerWire entry). PrepSoccer player pages
  (`prepsoccer.com/player/<first-last>[-N]/`) for the 634 varsity rows: 752 addresses, 63 live; a page counts only
  when its school link resolves to a team page in the right city (`team/ca/los-altos` is Hacienda Heights' Los Altos,
  ours `los-altos-1`; `mountain-view` is El Monte's; `central-catholic` Modesto's). TopDrawerSoccer's club-player
  search for all 634 rows (38 with matches, 35 profiles read; "High School" without a city) and its California girls
  commitment search for the classes of 2027 (225) and 2028 (128; 2029 and 2030 empty), matched against all 1,338
  rows. SoccerWire's commitment tracker (2027: 672, 116 in California; 2028: 244, 54). PrepSoccer's California list
  (167 rows), 1,704 posts since 2025-11-01 and 12 player pages. Pages drawn by script were read rendered in headless
  Chromium.
  *Claimed PrepSoccer pages, 2026-12-03.* A player page is server-rendered and carries a block with the id
  `verify-player`: "Player Claimed: This player is currently claimed" on a page a player (or a parent) has taken
  over, "Verify Player: Are you <name>? Claim Profile" on one nobody has. A claimed page is linked as the player's
  profile (`platform: "prepsoccer"`, README "Girls soccer and boys basketball: recruiting") when it also passes the
  profile rule: its school link leads to a team page titled with the row's own school and city (or, since
  2026-12-05 by owner decision, a page without a school link names that school and city in plain text, as Sophie
  Dettling's and Emmy Salita's "Saint Francis Mountain View" does), and its class year agrees with the row's grade. The round: `prepsoccer.com/player/<first-last>[-N]/` for all 2,250 varsity and JV
  rows, under every name the registry has for the person (2,352 addresses: a HEAD, then a GET of a live one, one
  request at a time in each of three workers; a suffix tried only after the one before it answered), 141 live, 72
  of them claimed; 39 row-page pairs for 36 players pass the school test, 32 of those players' pages claimed; every
  one of the 39 was fetched and parsed a second time, with no difference. One more claimed page was reached from a
  club roster's spelling (Jessica Ariana Lashgari, Valley Christian), which makes the 33 linked. The pages also gave
  one new club tie and a school-naming source for eight ties made from league rosters (README, "Girls soccer: club
  rosters"); the page's `article:modified_time` (else its "created on" date) is the source's date.
- **Prep Hoops, Prep Redzone, On3** (basketball). Not profiles, for the same reason; club-tie, commitment and
  stale-grade sources. Prep Hoops player pages (`prephoops.com/player/<first-last>[-N]/`) for every varsity row:
  1,036 addresses, 235 pages, 88 at our schools, 31 naming a club ("<Surname> attends <school> in Northern
  California and plays club basketball for <club>"); the commitments pass tried 1,238 Prep Hoops and 1,245 Prep
  Redzone addresses over all 1,061 rows (97 and 8 at the roster's school). The school is a link to a team page whose
  title gives the city, and that link decides: 304 team addresses tried, 71 answered, and the namesakes found
  include `los-altos` (Hacienda Heights), `junipero-serra` and its variants (Gardena: five Serra players' pages say
  "Junipero Serra-San Mateo" but link the Gardena team, and are not used), `valley-christian` (Cerritos),
  `st-francis` (San Luis Obispo), `fremont` (Oakland) and `el-camino` (Oceanside); King's Academy players' Prep
  Redzone pages link a King's Academy in Woodstock, Georgia. Prep Hoops' California article sitemap: 636 articles of
  2025-2026, 134 naming a rostered varsity player, whose evaluation cards repeat the profile (a second page, not an
  independent one); one article's 3SSB session roster dates the only current Prep Hoops tie. Prep Hoops'
  commitments list (`state=Northern+California`, 29 rows) and Prep Redzone's California list (the latest 200). On3's
  California class rankings, 2027 and 2028, basketball (38 and 25) and football (251 and 125). Prep Baseball
  Report's California commitments (319 rows, none ours). Article bodies on Prep Hoops and On3 are paywalled.
  *Claimed Prep Hoops pages, 2026-12-13* (owner decision): a Prep Hoops player page is linked as the player's
  profile (`platform: "prephoops"`) on PrepSoccer's terms: its `verify-player` block reads "Player Claimed: This
  player is currently claimed", its school link leads to a team page titled with the row's own school and city, and
  its class year agrees with the row's grade. A page's address is the site's own slug, not always the name it shows
  (Damian Arellano's is `damien-arellano`, Silas Brizard's `silas-brizzard`), so the round read each school's team
  page (`prephoops.com/team/ca/<slug>/`, which links the player pages that name the school) as well as probing the
  rows' names. Team addresses were made from the school's names, aliases and city (`<name>`, `<name>-<city>`), at most
  12 a school, one kept only where its title gives the school's own city: 141 of 158 schools. Name probes were HEAD
  requests, a suffix tried only after the one before answered (2,394 names, 498 live); three workers, 0.35 s apart,
  no 429 or 403. 562 pages read, 293 claimed; 61 linked, each read twice, then 4 more on the owner's word (a school
  named without its city, "BHS", and a claimed page naming the player's other school), 65 in all; and the club each
  claimed page names became a club tie (`kind: "other"`) where the row had none, 10 ties, three to clubs given a
  record that day (README, the 2026-12-13 entry).
- **EHA Connect and BallerTV** (basketball club rosters, 2026-12-13). EHA Connect (`ehaconnect.com/teams/<slug>`,
  `/programs/<slug>`), the Elite Hoops Association's league site: server-rendered Next.js pages whose payload holds
  each roster entry's first and last name, class year (`graduationYear`) and school as the player's record there
  holds them, with the team's game dates and events; plain GETs, 1.5 s apart, no block. BallerTV
  (`www.ballertv.com/api/ballertv_web/v1/`): `autocomplete?q=` finds teams and games by name, a team address
  redirects to its latest event entry, `event_team_profiles/resolve?event_slug=&team_slug=` gives the entry's id and
  `event_team_profiles/<id>` and `/roster` its event, division and roster (names and numbers only); plain GETs with
  `Accept: application/json`, no key. Read for the Silicon Valley Soldiers only (README, the 2026-12-13 entry).
- **Club registries.** Soccer: the candidates were NorCal Premier's club directory (302 clubs, 73 in San Francisco,
  San Mateo, Santa Clara and Santa Cruz counties), Girls Academy's member lists and the Aspire directory, and Cal North
  District 2's list; about 270 club pages read, each record from the club's own site. Cal North District 1's list and
  ECNL's member list (drawn by script) were not read on 2026-11-21; ECNL membership is as each club's site says (the
  leagues' own team lists were read the next day: the next entry).
- **ECNL league rosters** (2026-11-22; `data/soccer/club-rosters.json`, `pnpm fetch-club-rosters`, README "Girls
  soccer: club rosters"). ECNL's schedule site is TotalGlobalSports' Athlete One: one public "event" per league and
  season, `https://app.athleteone.com/public/event/<id>/schedules-standings` (4267 ECNL Girls Northern Cal 2026-27,
  4307 ECNL RL Girls NorCal 2026-27; NorCal Premier's ECNL Regional League page links the second, and theecnl.com's
  own widget for the first answered nothing that day; 4300 ECNL RL Girls Golden State 2026-27, added 2026-11-24, see
  the next entry). The page loads its data from `api.athleteone.com/api/…`,
  which answers the loaded page only (403 to a plain request, with or without a browser's user agent), so the
  script reads it through the page in a local Chromium: `Event/get-event-schedule-or-standings-athleteone/<event>`
  (divisions and flights), `Event/get-standings-by-div-and-flight/<division>/<flight>/<event>` (the teams) and
  `Event/get-individual-event-team-info/<event>/<team>` (the team page: `teamStandingInfo`, `playerList` with first
  and last name, position, `gradYear`, `playerType` and `hideFromPublicTeamRoster`, and a staff list the script
  never keeps). About 210 requests, 0.3 s apart. The team page prints the roster under its Roster button as name,
  position, label and number; the class year is in the data only. 199 teams, 3,255 players of high school age kept,
  833 younger left out, none hidden; 3 teams showed no player. Compared with all 634 varsity and 415 other JV rows
  by `pnpm compare-club-rosters`: 157 rows share a name with a roster row, 94 pass the league-roster rule, and 96
  ties in `clubs.json` cite a roster (kind `league-roster`; two more by hand, each resting on another page too). A
  second script opened the 34 team pages involved, pressed Roster and matched every cited row on the dialog as
  displayed. Club sites post no
  girls' rosters and their commitment lists name no school. Basketball: no directory lists the boys' travel programs
  of any area (the Nike EYBL team list is an image, the Puma Pro16 address redirects to a script-drawn page,
  `madehoops.com` answers 403, `jamonit.com` an empty page); only the adidas 3SSB program directory was read whole.
  Records were written from the clubs' own sites, found by guessing about 100 hosts and by name searches;
  `baycitybasketball.com`'s Cloudflare check refuses a bare client with 403 and answers a browser's headers.
  Same-named clubs
  elsewhere were ruled out by reading them (Splash City is a Minnesota podcast; West Coast Elite a Los Angeles
  program; `norcalwildcats.com` is Davis'). A club named with no site or city found has no record, so its ties are
  not shown (`clubs.json`'s notes list them).
- **ECNL RL Golden State** (2026-11-24). The ECNL Regional League runs a second Northern California girls conference,
  Golden State, for the second teams of the ECNL Northern Cal clubs (De Anza Force's "About ECNL RL Golden State"
  page; leaguetables.soccer's 2026-27 conference list). Ties in `clubs.json` already named these teams ("09G
  ECNL-RL" at De Anza Force, MVLA's and Bay Area Surf's RL teams) with no roster behind them. No public page links
  its Athlete One event: theecnl.com's Regional League standings widget draws nothing in a headless browser, and the
  clubs' pages link none. With the owner's approval the event names of 4250-4300 were read, one request 0.3 s apart
  through the public page (`team/get-event-details-by-eventID/<id>`), stopping at 4300 "ECNL RL Girls Golden State
  2026-27"; the owner confirmed the id. Read the same way as the other two: 57 teams of the 12 ECNL clubs (Santa Rosa
  United GU14-16 only, California Odyssey GU14-17), 1,167 players of high school age kept, 322 younger left out.
  The other two leagues, re-read the same day, had lost one player and gained one class year. `pnpm
  compare-club-rosters` then listed 38 varsity rows the copy matches and `clubs.json` does not cite (33 new ties,
  5 ties another page had made), at MVLA, Bay Area Surf and De Anza Force; all 38 linked the same day (`clubs.json`
  notes), after a second script found each of the 40 cited rows on its team page's Roster dialog as displayed.
- **Hudl club team rosters** (2026-11-26; README "Girls soccer: club rosters"). A club's Hudl organization lists its
  teams (`teamHeadersForSchool`), each team its seasons (`teamHeader{seasons}`) and each season its roster (`roster`
  with the team's and the season's ids), through the public GraphQL endpoint of §1.11; the roster page
  (`fan.hudl.com/…/team/<id>/<slug>/roster`) shows the same rows, with a "Season 2026-2027" heading, a position, a
  jersey and often a "Class of". Organizations were found with `fanSearch` (types ORGANIZATION and CLUB) under each
  club's name, one request a second, no 403 or 429. Of the 53 clubs with a record and the eight GA Northwest clubs,
  Almaden FC (GA U13-U18) and OV Toros FC (U8-U15) keep rosters there that hold tracked players; the ECNL clubs' current
  Hudl teams are empty but for one. A team's GotSport Rankings roster, where the same team has one, shows only the
  players linked to it on GotSport and everyone it has carried, so the Hudl roster replaces it (`supersededBy`).
  GotSport Rankings' own search is an open API (`system.gotsport.com/api/v1/team_ranking_data`, with
  `search[team_country]`, `search[age]`, `search[gender]` and `search[team_or_club_name]`), and a team's rows are
  `api/v1/teams/<team_id>/members?role=player&public=true`, what the roster page loads.
- **Monterey Surf Soccer Club** (2026-11-26; README "Girls soccer: club rosters"). `montereysurf.com` (a Byga site)
  answers a plain request; it has no team or roster pages, only a Coaches page that lists the teams by age group and
  league, and a home page feed of the club's social media posts (no source for a club tie; cited in `commits.json` as the club's
  own commitment announcements, §1.15). Its GotSport club id is 13007: the
  N1 League's and the Fall League's club pages (`system.gotsport.com/org_event/events/54043/clubs/13007`,
  `…/54541/clubs/13007`) answer a plain request and list its teams; `team_ranking_data` under "Monterey Surf",
  Female, ages 13 to 19, finds five teams (N1 G2013/14, ECNL RL G2012/13, N1 G2010/11, G2009/10 and G2008/09) and no
  U15 or U18 team, nor the Fall League's U16G Academy I. The three N1 rosters of high school age were read from the
  `members` endpoint and again on `rankings.gotsport.com/teams/<id>/roster` in headless Chromium: 25, 9 and 4 rows,
  the same rows both ways. The three Athlete One ECNL events, every girls division's standings read through the page
  (18 requests), hold one Monterey Surf team (ECNL RL G2012/13, club 4178). On Hudl, `fanSearch` finds the club only
  with type CLUB (the result's `club` field; organization 190053): five girls ECNL RL teams, seasons 2025 and 2026,
  every roster empty. 13 GotSport API requests, 9 Hudl requests, 9 page reads, one a second, no 403 or 429.
- **The NorCal Premier club audit** (2026-11-26; README "Girls soccer: club rosters", "The clubs an audit found").
  The two events' club lists (`system.gotsport.com/org_event/events/54043/clubs` and `/54541/clubs`) answer a plain
  request, as each club page does; a club page names the club's website. A Rankings team is the event team when the
  club is the same and the name is (the event's name is the club's name and the Rankings team's; some Rankings names
  repeat the club's: "JSC 2011/12G White", "San Carlos United SC 12/13G Blue", "2009 SENTINELS GIRLS"). 90 rosters
  kept from `api/v1/teams/<id>/members?role=player&public=true` (1.2 s apart) and re-read on
  `rankings.gotsport.com/teams/<id>/roster`: one headless Chromium driven over DevTools, a page at a time, waiting
  for the table to hold still, about 25 s a page (the first nine with a fresh Chromium each, slower); 10 pages that
  never drew were read again, four of them with a fresh Chromium. Every page showed the rows the API gave, under the team's name as its heading. Club sites
  read for the new records: `hollistertremors.org`, `nvysl.net`, `siliconvalleyeagles.com`, `smcfootball.club` and
  `pleasantonrage.org` answer a plain request; `pacificaunited.org` is drawn by script (Sprocket Sports) and was read
  in Chromium. `prepsoccer.com` player and program pages are server-rendered. Surf Nation's announcement of April 3,
  2026 (`surfsoccernation.com`) places South Valley Surf in Bakersfield. Not read: Cal North's leagues, DPL, GA
  Aspire, NorCal's State Cup, and the sites of East San Jose FC (parked), Central Coast FC, Real Salinas, Lobitos
  and San Juan Bautista SC (none found).
- **College releases.** Soccer: 1,043 athletics hosts (the NCAA directory's women's soccer member lists, D1 349, D2
  261, D3 415, read through headless Chromium since the API answers curl with 403, and 19 NAIA sites), 947 with a
  feed that parsed: 12,387 stories listed, 6,237 opened (3,236 dated 2026-11-11 or later); one names a rostered
  player (Illinois' signing release of 2026-11-11); 96 hosts gave no feed. Basketball: 304 men's basketball news
  feeds (291 answered), 114 signing stories opened; only Oregon State's names a rostered player. The NCAA directory's
  API answered 403 to the basketball pass.
- **News.** Soccer: 12 student papers read whole and 8 local papers by their own search (15,706 posts); no student
  paper found for 20 of the 32 schools; the San Mateo Daily Journal, Los Altos Town Crier and Half Moon Bay Review not
  read. Basketball: the WordPress search of 29 student and local papers (2,957 posts), and the Saint Francis, Serra
  and Bellarmine athletics sites. The Campanile (Palo Alto) of 2026-11-06 is one of the stale-grade signs below.
- **Web search.** Rationed for the whole session, as in §1.11: the soccer commitments pass used 12 calls, basketball
  commitments 16, soccer clubs 1, basketball clubs 10 (the Hudl, NCSA, SportsRecruits and MaxPreps passes read
  addresses and endpoints directly). There was no name-by-name search of every row.
  Nothing rests on a search result alone.
- **Blocked or failing hosts.** 247Sports (a script shell), VerbalCommits (drawn by script), Perfect Game (403),
  SportsRecruits' organization pages, the NCAA directory API to plain requests (403), Prep Hoops' and On3's article
  bodies (paywall); `mvlasoccer.com`, `burlingamesoccer.org` and `sfeliteacademy.com` (no answer), `pasc.org` (401);
  the community colleges' sites were not read in basketball and not retried in soccer (§1.13: PrestoSports refused
  every read on 2026-11-18).
- **Grades that are last season's.** MaxPreps' 2026-27 rosters at several schools still carried the 2025-26 grades
  on 2026-11-21. The evidence: of the 187 basketball Hudl pages refused on class year, 183 state a class exactly one
  year earlier than the roster's, clustered at a few schools; Archbishop Mitty's roster has no grade-12 row, and
  four of its "juniors" are class of 2027 elsewhere; six Serra "seniors" are class of 2026 on Prep Hoops; The
  Campanile calls Palo Alto's Aadi Tripathi a senior where the roster says grade 11; 13 of the 14 Prep Hoops club
  players refused on class year were the same one-year gap; and `data/players.json` holds 7 Palo Alto and 9 Branham
  players with the same grade in their 2025-26 and 2026-27 varsity stints (Leland, for comparison, has 7 who moved
  up one). The owner decided on 2026-11-21 to accept these players. The rule (`src/domain/players/roster-overlay-schema.ts`
  `RosterConflictSchema`, `src/store/players/rosters.ts` `classYearAgrees`): a varsity row MaxPreps gives a grade may carry
  one grade conflict marked `rosterBehind`, with `other` exactly `kept` + 1 and a cited page (kind `hudl` for a
  hudl.com profile, `recruiting-profile` for NCSA or SportsRecruits, `scouting-site` for Prep Hoops, Prep Redzone,
  On3, PrepSoccer or TopDrawerSoccer, `news` for a paper); a profile, club-tie source or commitment source stating
  either class then passes. A record refused only for that one-year gap was accepted when the page itself names the
  right school (rule (a), the right city for a namesake; for Hudl, the profile's own team list has the school's
  team), and the assembler re-fetched each page and confirmed school, sport and class first. Never on rule (b), a
  two-year gap, a page a year later, a JV-list row, or a roster grade 12: 65 Hudl pages stating the class of 2026
  on grade-12 rows (last season's seniors still on MaxPreps' roster) were refused, as was a Serra senior's Cal State
  San Marcos commitment on a page of the class of 2026. Of the 183 Hudl pages, 107 were accepted, 65 refused on
  grade 12, 9 dropped as a second Hudl page for a player already linked, one on a JV-list row and one on a row that
  already had a page stating the roster's class. Result: 109 basketball rows (107 citing the Hudl profile, 2 an
  NCSA profile) and 2 soccer rows (one Hudl, one NCSA).
- **Checking.** A second reader at assembly, with scripts separate from the passes'. Soccer: 302 checks on 241
  URLs, every club-tie and commitment source (quotes on the page as served; Hudl and SportsRecruits through the data
  the page loads; script-drawn pages rendered in headless Chromium), both stale-grade pages, and samples of 40 of
  the 234 other kept Hudl and SportsRecruits pages and 15 of the 84 kept NCSA pages: no failure. Basketball: all 88
  club-tie and commitment quotes, every page let in by a grade conflict (116 Hudl pages, 21 NCSA, 9 Prep Hoops and
  the commitment lists), all 13 SportsRecruits pages twice, and samples of 40 kept Hudl and 15 kept NCSA pages: no
  failure. What was dropped at assembly is in each file's notes (second pages for a player, two soccer pages whose
  class disagrees, ties to clubs with no record).

- **Rows with no grade, 2026-11-25** (owner's decision that day: a row with no grade may take a page whose class year
  is any high school class this season, the school, a hometown in its own area or the club the player is tied to
  standing in for the grade; README "Girls soccer and boys basketball: recruiting"). The rows: 907 varsity and JV
  rows with no grade in soccer, basketball and volleyball. *Hudl:* each school found through the public GraphQL
  endpoint's `fanSearch` (a school in the right city whose name holds the roster's school name; a city alone matched
  KIPP San Jose Collegiate to San Jose High School, caught and refused), its teams in the sport through
  `teamHeadersForSchool`, the seasons of 2023 on through `teamHeader{seasons}`, and each season's `roster`; one request
  a second. 279 name matches (the same surname, and the same first name or one sharing its first three letters or a
  known short form), 47 not yet linked and public; each read from `hudl.com/profile/<id>` (`window.__hudlEmbed`) and
  kept when its own team list has the school's team in the sport, its class year is a high school class this season
  and agrees with any graded varsity row of the same player, and the player has no Hudl page linked already: 15.
  *SportsRecruits:* an address probe as 2026-11-22's (bare slug, suffixes 2 on while any of the last three answered,
  to 30; hyphen and multi-word variants; a page is live when its HTML carries `data-user-id`): 845 address stems,
  about 0.8 s apart from each of two workers, 466 live pages, each opened in headless Chromium and the
  `athlete-profile:basics` response the page itself loads kept (class year, city, state, ZIP, the high school, club
  and team entries with their organizations). 209 state a high school class; 7 kept, each read a second time in a
  separate run, agreeing. Refused: a hometown outside the school's area (most were Southern California and Central
  Valley namesakes), a state with no city, a class year that disagrees with a graded varsity row (Maya Onalfo,
  Milpitas: the page and her club roster say 2029, her grade 2028; the grade was corrected and the page linked on
  2026-12-24), a second page for a player linked already.
- **The PCAL and PSAL teams, 2026-11-25.** Added that day and never swept: 41 soccer and 54 basketball teams, 17 and
  39 of them with a roster (698 varsity and JV rows). The same two passes over every row, graded or not, under the
  2026-11-21 rules (rule (b) asking for the roster's class year plus a hometown in the school's own area) and the
  rows-with-no-grade rule above. *Hudl:* 459 name matches at the 13 schools Hudl lists teams for, 134 public and not
  linked, read; 111 kept, one page per player (the longest run on the school's team where a player has two or three
  accounts). 25 basketball rows (grades 9 to 11) take a `rosterBehind` grade conflict citing the page, under the
  2026-11-21 rule: the page is on the school's team and states the class exactly a year before MaxPreps' grade.
  Refused: 8 grade-12 rows whose page says 2026 (Soledad 3, Watsonville 5), two pages years off (a Watsonville
  senior's says 2030, a Thomas More freshman's 2025), a second account, and Sergun Serttunc (Pacific Grove; the page says "Sergen", on a stale grade too). *SportsRecruits:* 624 address
  stems not probed already, 444 live pages read as above; 4 kept, each read twice. *Not read:* NCSA (Cloudflare's
  403 to an automated read) and MaxPreps' career and roster pages (MaxPreps serves its 403 page here), so there is
  no NCSA or claimed-MaxPreps profile for these teams; SportsRecruits addresses that redirect (307) to another
  sport's subdomain were skipped.
- **The commitment round of 2026-11-25, all four builds** (field hockey, volleyball, soccer, basketball; §1.1j3 and
  §1.11 point here). Over each build's rosters as they stood that day: field hockey 1,775 varsity rows and 860 JV
  names, volleyball 876 and 473, soccer 876 and 815, basketball 1,212 and 320; the PCAL and PSAL soccer and
  basketball teams, added that day, had never had a commitment round. Seven passes, each on one source family, every
  kept page read twice and re-read at assembly; refusing sites read in headless Chromium, stopping at any challenge,
  login or paywall. *Rule change (owner, 2026-11-25: "club only leads are fine if they match the club"):* a page that ties
  a commitment to the player through her club alone (the club's own announcement, or a list or profile naming the
  club and not the school) counts when the roster row is already tied to that club in `clubs.json`; such commitments
  are medium. Monterey Surf's and MVLA's announcements are the clubs' own posts, shown on their own sites from their
  own accounts. Two colleges' levels come from their own news, not the page metadata, which is a season behind:
  Menlo College (NCAA Division II, CCAA, since 2026-27) and Azusa Pacific (moving to Division III and the SCIAC).
  *College releases:* 1,083 athletics hosts; classic Sidearm sites answer
  `/services/archives.ashx/stories?index=1&page_size=200&sport=0&season=0&search=` with their latest 200 stories of
  every sport (924 hosts answered); WMT sites (Stanford, SJSU, UCLA, SDSU and others) through `/sitemap.xml`. 8,036
  stories of Nov 9 to 25 opened on 635 hosts (2,288 dated Nov 20 or later; 1,395 signing releases from 320 hosts),
  matched against every build's rows, boys included, by exact name, school plus surname, and first-name prefix near a
  California mention. 62 of 70 hosts that refused curl rendered in Chromium; 8 did not (Cal Maritime, Willamette,
  Penn State Harrisburg, Delaware Valley, Colby, Elizabeth City State, Macalester's main site, St. Thomas Aquinas), and
  Harvard's story pages showed a bot check. Found: Sophia Giles (volleyball, The King's Academy) signed with Santa Clara
  in softball ("Sophie Giles", with the school, in Santa Clara's release of Nov 11).
  *SportsRecruits and linked profiles:* every linked SportsRecruits, MAX Field Hockey, FieldLevel and NCSA profile
  re-read for a commitment line; eleven field hockey players' own MAX pages and Kendall Gann's FieldLevel page cited
  (MAX answers curl with 403 and was read in Chromium); an address probe of rows new since the earlier probes linked
  two soccer pages (Mills). SportsRecruits' commits feed was then read whole, every program id from 1 to 2,270
  (64,254 records in the ids the 2026-11-22 round had skipped, 113 to 453 and 475 to 1,044; 24,188 re-read, 41 of
  them new since that round); the records carry no state, date or gender, so every record of the class of 2027 or
  later was matched by name against all four builds and each class-agreeing match opened (291 profiles). It found
  Sophia Giles' own softball page ("Sophie Giles", The King's Academy, "Committed to Santa Clara University on
  7/6/2026"), a second source for the commitment Santa Clara's release had given (added 2026-11-26, after the round's
  merge), and Kaia Gurdak's (Pacific Collegiate) to Carleton in soccer, a lead only, her school's rows being JV.
  Eight 502s were retried and read. Two linked pages are dead (Mission Vista's `lauren_bailey10`, Leland JV's
  `jenna_yiseer`).
  *Lists and clubs:* field hockey and volleyball as on 2026-11-22 (MAX's table, now 1,759 rows; FH College Path 2027
  348 and 2028 209; Prep Dig's California list 166; PrepVolleyball 837; all 36 volleyball and 27 field hockey club
  sites), with nothing new for a rostered player; two new MAX player pages linked as profiles (Grace Moniak,
  Huntington Beach; Arshpreet Ruprah, Fremont). Soccer: TopDrawerSoccer's California search (2027: 225, 2028: 128)
  and all-state search, 198 roundups and features from July 2025, SoccerWire's tracker, PrepSoccer's California list
  (168; the filter wants `?state=California`) and 1,736 posts, 113 pages on 33 club hosts; found Caelyn Dyer and
  Jasmine Vemuri (Notre Dame San Jose, roster new since 2026-11-21) and, under the club rule, Rebecca Iffla, Audrey
  Pfeiffer, Kenzie Willerer and Kaitlyn Gray, and Monterey Surf's three (Bailey Portillo, Samantha Torres, Sherlyn
  Farfan), tied once Monterey Surf's N1 rosters were kept. Basketball: Prep Hoops' commitment lists and 711 player
  pages, Prep Redzone's California list and 624 pages, On3/Rivals' California rankings and a by-name search of all
  1,483 names, Prep Baseball Report, Perfect Game and VerbalCommits (readable in a browser this time), TopDrawerSoccer
  and SoccerWire boys, Cal-Hi Sports (200 posts), SwimSwam (1,200 posts): no new commitment; VerbalCommits for
  Emmanuel Ahamefule and Prep Hoops' second page for Brady Clugage (now high).
  *News:* Bay Area and Monterey Bay: 65 WordPress hosts read whole for Aug 1 to Nov 25 (13,062 posts; 40 student and
  24 local papers, the first full read of the Pajaronian, BenitoLink, Free Lance, Rustler, Salinas Valley Tribune,
  Press Banner, Good Times, Gilroy Dispatch and Morgan Hill Times), headlines only at six paywalled papers, schools'
  own pages (Saint Francis' Nov 12 roundup read at last, in its print view); found Alina Decker (Menlo-Atherton) to
  Brandeis in track and field, medium because MaxPreps lists her as "Decker Alina", and the M-A Chronicle as a source
  for Juliana Pandolfo. Southern California and the EAL: 18 student-paper and athletics WordPress hosts for Nov 17 to
  25, local outlets, about 100 school and district pages; The Tower (Bishop's) for Lola Conway and Emerson Davis.
  *Not read:* the Salinas Californian (HTTP 402), Aragon Outlook, kehillah.org, Branham's Bear Witness, the OC
  Register's signing list (subscribers only), hw.com, sdprepinsider.com, scrippsranchnews.com; 247Sports (CAPTCHA),
  SwimCloud and Inside Lacrosse (Cloudflare), ESPN's recruiting database, FieldLevel's commitments page; Perfect Game's
  rows were checked by eye, not saved, and nothing from it is cited. Web search ran short of new pages: about 65 calls
  over the passes, almost none returning anything published in November 2026. Many winter rosters (soccer at Saint
  Francis, Carmel, Hollister, Monterey and Stevenson; basketball at Carmel, Monterey and King City) were still empty,
  so stories naming their players could not be matched; the passes' reports list such leads for when they post.
- **The round of 2026-12-03, soccer and basketball** (README "Girls soccer and boys basketball: recruiting", "The
  2026-12-03 round"). Profiles over the 1,030 rows MaxPreps posted since 2026-11-25 (soccer 694, basketball 336);
  commitments over every row (soccer 2,250, basketball 1,799). Each host one request at a time, about 1 a second; no
  429 anywhere.
  *Hudl, the schools' teams:* each school's organization from `data/<sport>/hudl-teams.json`, confirmed through the
  GraphQL `school` query; `teamHeadersForSchool` for every team of the sport and gender at every level, each season of
  2023 on (soccer 51 teams, 168 team-season rosters, 3,563 member rows; basketball 59, 190, 5,031). Oakwood's one
  basketball team is named "Girls Varsity Basketball" but filed by Hudl as a men's team, and its rosters hold boys.
  Every public profile matched by name (252) read from `window.__hudlEmbed`; kept when its own team list has one of
  the school's teams in the sport and its class year, if shown, agrees; all 222 kept or rosterBehind pages read again
  in a separate run. Not on Hudl: Cindy Avitia, KIPP San Jose Collegiate, KIPP Navigate, Latino College Prep, Pacific
  Collegiate, Kehillah, San Francisco Christian, Summit Shasta, Westmoor. Only empty rosters: soccer at Capuchino,
  Carmel, Greenfield, Leigh, Menlo School, Monterey, Piedmont Hills, Silver Creek, Thomas More and Watsonville;
  basketball at Harbor. 58 soccer and 25 basketball matches are private profiles.
  *SportsRecruits:* 1,314 address stems (name variants as before), the bare slug then suffixes 2 on while any of the
  last three answered, to 30: 6,261 addresses, 1,021 live, 156 redirects to another sport's subdomain (followed);
  each page's data from the profile JSON it loads (`api.sportsrecruits.com/api/v2/resources/athletes/<id>`).
  *NCSA:* plain requests were answered this time (no Cloudflare 403): the fixed path
  `…/<womens-soccer|mens-basketball>-recruiting/california/palo-alto/x/<first-last>[N]`, bare, 1 and 2 (to 6 where a
  live page named another school), following the 308 chain to the athlete's own page: 4,428 addresses, 795 live.
  *MaxPreps:* each new varsity row's career page (693 of 694; Emmanuel Afuhaamango's redirects to a support article
  that answers 403) for the claimed flag, class and club entries, and the `/bio/` page of each claimed or
  club-listing career (97). MaxPreps served real pages this time.
  Rule (a) or (b) as before; a page in another sport is the person's own profile and is kept; pages naming another
  high school or a look-alike school are refused (Piedmont High for Piedmont Hills, Monta Vista for Monte Vista
  Christian, Monterey Peninsula district schools for Monterey); San Benito High School is Hollister's. Every kept
  page read twice in separate runs, all agreeing.
  *Hudl, profiles without the school* (owner decision that day): every soccer and basketball row, varsity and JV,
  with no Hudl page in its sport (1,888 and 1,060 rows; 2,709 people). The 99 clubs of the two `clubs.json` files
  searched on Hudl by name, short name and alias (`fanSearch`, types ORGANIZATION and CLUB): 33 organizations of 31
  clubs, chosen by name and city, 198 teams, 257 rosters of 2023 on, 3,630 member rows (only De Anza Force, Palo Alto
  SC, Santa Clara Sporting, Almaden FC, OV Toros, Team Esface and Gold Basketball list players), 373 members matching
  a row's name. Hudl's athlete search (the one the site's search box calls, on the same public endpoint) for 2,928
  name terms: 4,351 pairs in California with an agreeing name, the 1,368 filed under a Northern California city read.
  1,197 pages read (904 parsed, 287 HTTP 404, 6 unreadable), again in a separate run; 159 kept, of which two were
  dropped at assembly (a girls soccer row whose page shows only a boys' club team; a JV row with no grade whose
  player is a varsity senior, the page saying 2028). The rule is README's.
  *Commitments, soccer:* TopDrawerSoccer's California commitment search (2027: 225, 2028: 128), SoccerWire's tracker
  through its search endpoint, PrepSoccer's California list (173), 177 TopDrawerSoccer roundups and features since
  June 2025 (to the week of Nov 30), PrepSoccer pages for the 313 new upper-class rows, 26 club pages on 22 hosts in
  Chromium, every linked SportsRecruits (55) and NCSA (81) soccer profile re-read, and local and student news by
  WordPress search since Nov 20. *Basketball:* Prep Hoops' Northern California commitments list, Prep Redzone's
  California list (198), Prep Baseball Report's California lists, VerbalCommits' class of 2027 in Chromium (996),
  Prep Hoops and Prep Redzone player pages for the 145 new upper-class rows, the releases of 128 college athletics
  hosts dated Nov 25 to Dec 3 (football's early signing day was Dec 2; 112 hosts answered 403 to an automated read
  and were not read), and 29 local and student WordPress hosts since Nov 24. *Not read:* the Mercury News' list of
  Dec 2 signees (paywalled here), TopDrawerSoccer's player search (no results to automated reads; corrected 2026-12-19: with `area=all&type=player` it answers a plain request, §1.15's 2026-12-19 TopDrawerSoccer and SoccerWire entry), the college hosts
  that refused.

- **The round of 2026-12-12, all four sports** (README "Girls soccer and boys basketball: recruiting", "The
  2026-12-12 round"). Rows new since 2026-12-05 first in every probe, then rows with no page; each host one request
  at a time, about 1 a second or slower, backing off on 403, 429 and 5xx. *Hudl:* the GraphQL team sweep (soccer 113
  schools, 663 requests, 8,798 members; basketball 26 schools, 185; field hockey 92 schools, 2,187, 19,359 members;
  volleyball 318 requests, 2,558 members), every matched public profile read twice from `__hudlEmbed`. *MaxPreps:*
  the career page of every row without a MaxPreps account for the claimed flag (soccer 1,705, basketball 374, field
  hockey 1,505, volleyball 629), the claimed ones read again. *SportsRecruits and NCSA:* the address probes as
  before (soccer stopped for time at 600 of 2,248 SportsRecruits stems and 400 of 2,036 NCSA slugs; basketball 1,944
  and 1,258 addresses; volleyball 2,642 and 1,390; field hockey 3,796 and 1,765); *PrepSoccer* 1,767 addresses;
  *FieldLevel* 1,653. *Clubs:* `pnpm compare-club-rosters` over the copy re-read that day, every cited roster read
  again live; The Passport's player records for basketball (its team-history call answered 500 late in the day, so
  the last three ties cite the record alone); MVVC's LeagueApps rosters and Academy of Volleyball's and Fusion
  Volleyball's SportsRecruits player lists. *Commitments:* TopDrawerSoccer's California search (2027: 227, 2028:
  129), its roundups and profiles, SoccerWire's October and November lists, PrepSoccer's California list (174), SHC's
  signing story; Prep Hoops' NorCal list; Prep Dig's California list (167) and PrepVolleyball's database (1,105
  players); every linked SportsRecruits page re-read; college and school signing pages. *Not read:* On3's class
  pages (Cloudflare), VerbalCommits (404), several school athletics sites (403), SoccerWire's December list (404).
  *School pages:* each team's `schoolRoster` page re-read (soccer 45, basketball 47, volleyball 29, field hockey 39)
  for grades, positions, numbers and heights MaxPreps lacks.

- **The commitment round of 2026-12-13, all four sports** (README "College commitments", the paragraph before "When
  a roster refetch breaks it"). Every row of the four builds as they stood that day, varsity and JV (11,357 rows), in
  any sport; five passes, each on one source family, every kept page read twice and re-read at assembly; each host one
  request at a time or a few, backing off on 403, 429 and 5xx. *SportsRecruits' commits feed* read whole, program ids
  1 to 3,800 (88,891 records on 1,464 programs, 14,548 of the class of 2027 or later; no request failed); matched by
  first and last name against every row and by class year: 53 matches, all already in the file or the new Molly Ogden
  and Apollonia Cortese, save 11 profiles opened and found to be namesakes in other states. *Linked profiles:* every
  recruiting page linked to a row re-read (599 SportsRecruits pages with their profile data, 600 NCSA, 65 Prep Hoops,
  51 PrepSoccer, 53 MAX Field Hockey in Chromium, 17 FieldLevel); two SportsRecruits pages are dead
  (`jenna_yiseer`, `lauren_bailey10`, as on 2026-11-25). *Girls' lists and clubs:* MAX Field Hockey's table whole (74
  pages, 1,772 rows), FH College Path 2027 to 2031, Play College Field Hockey's sheet (164), Stick Together since Nov
  5, the field hockey clubs' pages; Prep Dig's California list (167), PrepVolleyball's California database (236) and
  national list, Vision's College Bound page and about 65 volleyball clubs' sites; ADVNC, Lacrosse Masters, Prep Girls
  Lacrosse and ten California lacrosse clubs' SportsRecruits commit lists; Cal Nuggets, Prep Softball and four NorCal
  softball clubs; Prep Girls Hoops, MileSplit's California signings (75) and the Collegiate Water Polo Association's
  posts (889). *Soccer:* TopDrawerSoccer's California search (2027: 227, 2028: 129; 2029 and 2030 empty), its national
  lists and 53 articles of Nov 18 to Dec 12; SoccerWire's October and November lists and search endpoint (its December
  list still 404); PrepSoccer's California list (174) and posts since Dec 2; all 60 soccer clubs' pages in Chromium.
  *Boys:* Prep Hoops' NorCal list (29) and Prep Redzone's California list (199), both sites' search for all 1,388
  grade-11 and grade-12 varsity rows, VerbalCommits' classes 2027 to 2029 in Chromium (1,623), On3/Rivals' California
  football and basketball rankings, Prep Baseball Report's California commitments (338). *College releases:* 904
  Sidearm hosts (27,662 stories of Nov 25 to Dec 13) and 43 WMT and sitemap hosts (2,727), about 1,370 signing stories
  opened, plus 211 hosts read for football's early signing period. *News:* 86 local, regional and student WordPress
  hosts since Nov 25 or 28 (about 17,000 posts) and about 30 schools' news pages. Found the four commitments, two
  signings and one new source the README lists, and Jace Cannon's USC signing, not written (roster drift). *Not read:* 75 college hosts that refuse automated reads (USC's and
  Harvard's sitemaps among them; USC's football release was read), the NCAA directory (403), 247Sports (a client
  challenge), the Mercury News' Dec 2 signee list past its paywall (not cited), Palo Alto Online, the Almanac, the
  Mountain View Voice, the San Mateo Daily Journal's site, Mission Local and other papers that answered 403 or 429,
  STEPS California (502), Myto and WC Riptide (403), ClubLax (certificate), SwimSwam (Cloudflare), Serra's and Saint
  Francis' school news (a challenge, 403). Leads left for when their rosters post: Leah McDowell (Sequoia, LMU soccer,
  the Raven Report of Nov 30) and a dozen football signees at roster schools who are on no basketball roster.
- **The CCS independents, 2026-12-15** (README, "CCS independents in the soccer build"). Oakwood's 16 varsity rows
  (Luis Valdez has no MaxPreps roster): MaxPreps career pages read twice (2 claimed, both linked; Maria Ti's shows
  another person's name), Hudl's athlete search by name (Hudl's Oakwood has no girls soccer team; Nalani Goulart's
  volleyball profile linked under the 2026-12-03 rule, on her tied club's team and Morgan Hill), NCSA by name at the
  fixed path (bare, 1 and 2; 48 addresses, 2 live, Goulart's volleyball profile and a Colorado Springs namesake),
  the SportsRecruits probe (100 addresses, 10 live, none passing the rule) and PrepSoccer (16 addresses, all 404).
  No soccer club tie, no commitment (web searches for the two seniors).
- **The new rosters, 2026-12-15** (README "Girls soccer and boys basketball: recruiting", the 2026-12-15 entry). Club
  ties from `pnpm compare-club-rosters` over `data/soccer/club-rosters.json` as read on 2026-12-12; no browser could load
  Athlete One's or GotSport's script-drawn pages that day, so no roster page was opened again. NCSA's school pages
  (`/womens-soccer-recruiting/california/<city>/<school-slug>`) list names without class years (their “Select an athlete” list does give each athlete's address, which this
  round missed: corrected 2026-12-18, below); read for
  Castilleja, Santa Cruz, Mitty, Oakwood, Everett Alvarez, King City and North Salinas, and three athlete pages read.
  `prepsoccer.com` returned an error; Hudl, SportsRecruits and MaxPreps career pages were not read.
- **The 2026-12-16 round** (README "Girls soccer and boys basketball: recruiting", the 2026-12-16 entry).
  - Club rosters: `pnpm compare-club-rosters` in each sport over the kept copies; every TM2Sign roster cited
    (`tm2sign.com/api/public/scheduler-teams/<id>/roster`) and every Passport roster and player record
    (`players/by-player-number`) re-read live, one request at a time.
  - Hudl's public GraphQL (`www.hudl.com/api/public/graphql/query`, the queries the fan site sends:
    `teamHeadersForSchool`, `teamHeader`, `roster`, `fanSearch`), about 1.1 s apart: the girls' flag football teams of
    145 schools (247 season rosters of 2024 to 2026; a team is a girls' one by its gender or a name with Flag, Girls or
    Women, since Saint Francis' and Newport Harbor's are filed as men's), and Hudl's athlete search by every soccer row's
    names (1,841 searches). A profile (`www.hudl.com/profile/<id>`) was read from the data in its HTML; private ones
    answer 404 (55 on the flag football rosters, Kailannie Argueta's among them). 32 Northern California schools have no
    Hudl organization that the search finds (Lowell, Notre Dame San Jose, Cristo Rey San Jose, the KIPP schools, ...).
  - NCSA: the women's soccer city and school pages of 99 of the 100 soccer schools (ACE Charter has none; 612 athletes
    listed) and the athlete-address probe (`palo-alto/x/<first-last>`, bare and suffix 1, suffixes 2 and 3 where both
    were another's): every varsity row, the JV rows as far as grade 10 (263 grade-9 JV rows not probed; three
    addresses answered 502 and were not retried).
  - SportsRecruits: every soccer row's name stems (2,338) with suffixes to the stop rule, 10,604 addresses, 1,498 live,
    each read through the `athlete-profile:basics` JSON; 987 page-row pairs refused on class year. PrepSoccer: 1,886
    addresses, 60 live, 21 claimed.
  - Commitments: TopDrawerSoccer's California search (2027, 2028) and articles since Dec 12, SoccerWire's tracker search
    (its December list is still a 404), the Prep Network's California commitment lists and December posts (soccer, hoops,
    girls hoops, volleyball as Prep Dig, softball, lacrosse), Prep Redzone, VerbalCommits' senior search (in a browser;
    its API wants a session), PrepVolleyball's California database and MAX Field Hockey's table. The one change is
    Sophia Norton's (UC Riverside).
  - Every kept page was read twice, the two reads agreeing.

- **NCSA's school athlete lists, 2026-12-18** (README, the 2026-12-18 entry; the owner's report of Alisson Soto's page).
  In Chromium (NCSA answers curl with Cloudflare's challenge), one request at a time, about 1 a second, retrying on
  error. *City pages*: `ncsasports.org/<sport>-recruiting/california/<city>` for every city of a row's MaxPreps career
  or roster page, in women's soccer, men's basketball, women's volleyball and field hockey (190 pages; Portola Valley
  lists no school), each listing its schools with their pages. *School pages*: those whose name holds the team's name
  (Saint/St., Mount/Mt. alike; the school slugs of the rows' linked NCSA pages too), by hand where the team is named
  for its city or no page matched (Summit Shasta is NCSA's "Summit Public Schools", Daly City; Priory is Woodside Priory,
  Redwood City; Design Tech is filed under Millbrae; South San Francisco under San Francisco): 625 pages, 2,527 athletes.
  The page's `select` of athletes (`option` value `/<sport>-recruiting/california/<city>/<school>/<athlete-slug>`, text
  the athlete's name) is the whole list; the "Top NCSA athletes" block beside it shows four. Matched against every
  row of the team, varsity, JV and freshman, on first and last name, a first name one is the start of the other's
  (Nico, Nicolo), or a last name that is part of the other (Zamora, Zamora-Sanchez); 107 not linked, each page read twice
  (its title, the header's school, city and sport, the Club line and the Club Information entries), all reads agreeing.
  A name's addresses run to suffixes far past what a probe tries (`aaron-lo124`, `andrew-jones349`); the probe of
  2026-12-16 tried suffix 2 only when the bare address and suffix 1 were both another athlete's, so a bare address
  that answers 404 (Alisson Soto's) stopped it.

- **The club reverse search, 2026-12-18** (README, the 2026-12-18 club entry). The 58 held-back roster matches of
  `pnpm compare-club-rosters[:basketball] --json` whose club has a record not yet tied to the player. One request at a
  time, about 1.1 s apart, no 403 or 429. *The Passport* (`api.the-passport.com/api/`): `players/by-player-number/<n>`
  (address, academicInfo, featuredTeamName), `events/<e>/teams/<t>/roster` and `players/<playerNumber>/team-history`
  (the Mongo id answers 500), about 75 requests, each read twice; team endpoints answer 401 without a token. *NCSA*:
  five athlete pages in Chromium. *Hudl*: the public GraphQL athlete search (`Web_Fan_FanSearch_r1`, type ATHLETE) for
  32 names, 16 Northern California profiles read from their HTML (3 answer 404). *SportsRecruits*: 108 addresses for 32
  names, 41 profiles, existence judged by `data-user-id` (a missing address answers 200 with "Page Not Found"),
  stopping after two misses. *MaxPreps* career blocks (`clubOrganizationName`) as already read. 9 basketball ties, no
  soccer tie; 49 cases not tied, each listed in the README entry's groups.
  Follow-up the same day: a player's own Instagram profile, sent by the owner, read in Chromium (the bio is in the page's
  `meta name=description`; a second read and any further profile answered 429), used to verify a match and never cited
  (social media is not a source, src/domain/clubs/clubs-schema.ts); the ECNL RL rosters' Roster tab in Chromium, Hudl's GA
  rosters and The Passport's event rosters and records read twice again; web searches in the extended mode (the
  standard mode found nothing for these names) for alternate athlete pages: MaxPreps careers, NFHS Network rosters, a
  Perfect Game profile (read twice with curl); 10 more ties (README).

- **St. Ignatius and Sacred Heart Prep girls soccer, 2026-12-18** (README, the 2026-12-18 St. Ignatius and Sacred
  Heart Prep entry). One request at a time, about 1 a second, no 403 or 429. *SportsRecruits*: St. Ignatius' team page
  (`sportsrecruits.com/organization/stignatiuscollegepreparatorygirlssoccer/girls_varsity_soccer`) read twice, the
  15 athlete links agreeing; each profile's data through the JSON the page loads
  (`api.sportsrecruits.com/api/v2/resources/athletes/<data-user-id>?query[include][@fragments][]=athlete-profile:basics`:
  name, `classYear`, positions, the high school organization and its team, the team's jersey number). Seven guessed
  organization slugs for Sacred Heart Prep all answer the site's not-found page. An address probe
  (`sportsrecruits.com/athlete/<first>_<last>[N]`, stopping after two misses) of 68 club players, stopped for its
  pace. *The schools*: siwildcats.com's women's soccer roster (Sidearm; newest season 2025-26); shschools.org's
  `z-2021-hpr-shp-team-detail?Team=144882` and `144881` (varsity, JV) for 2026-27 and 2025-26, schedules only.
  *MaxPreps*: both teams' 2025-26 varsity roster pages (and SHP's JV), parsed with `src/ingest/sources/maxpreps/roster.ts` at
  the season the page serves: no players. *Hudl* (`hudl.com/api/public/graphql/query`): `teamHeader(teamId)` with the
  team id base64 `Team<id>`, `school(internalSchoolId){teamHeaders}`, and `roster(input: {teamId, seasonId})`
  (`firstName lastName graduationYear jersey position height`) for every girls soccer team of both schools,
  2024-2026; `fanSearch(input: {searchTerm, types: ATHLETE, resultStartIndex, resultSize, organizationClassificationIds:
  []}) { athlete { id name city state } }` for the 972 untied players of the club rosters, then each California
  profile of the same name read from `www.hudl.com/profile/<id>` (its description line and `about.overview`: school,
  class, teams with years). *NCSA*: SHP's women's soccer school page and its three athletes' pages.
- **St. Ignatius and Sacred Heart Prep girls soccer, 2026-12-19** (same README entry). *MaxPreps*: SHP's all-time
  roster page (`maxpreps.com/ca/atherton/sacred-heart-prep-gators/soccer/girls/winter/roster/all-time/`, the owner's
  lead), read once: one block per season, the newest 2024-25 (21 players, names and classes). *The school paper*: The
  Heartbeat's index on shschools.org (`campus-life/clubs-and-activities/shp-heartbeat-articles`) shows the latest
  issue only (November 11, 2026) and loads its archive by script, not read; the paper's own site, shpmedia.org (SNO on
  WordPress), was then read: two articles the owner gave, and its public search
  (`shpmedia.org/wp-json/wp/v2/posts?search=soccer&per_page=100&_fields=id,date,link,title`), from which the team's
  stories of February 2025 and 2026 and the March 2026 commits story were read. *siwildcats.com*: the 2024-25 women's
  soccer roster (Sidearm, `/sports/womens-soccer/roster/2024-25`; 2023-24's address answers with the current roster),
  read to check Hudl's SI soccer team, which lists the school's field hockey players, against the school's own lists.
  *PrepSoccer* (the owner's leads): SHP's team page (`prepsoccer.com/team/ca/sacred-heart-prep/`) and its three
  player pages, each read twice. *TopDrawerSoccer*: SHP's women's roster tab (`team-profile/women/sacred-heart-prep/
  tid-26707/tab-roster`). *1974 Newark FC* (the owner's lead): its own site, `newarksoccer.org` (home, `/programs`,
  `/teams`), read for its club record; Dhiaan Plaha's NCSA page read again with WebFetch (NCSA refuses plain requests).
  *Club ties*: `pnpm compare-club-rosters` over the kept club rosters, no page reread.
- **The 15 teams rated highest by Elo, girls soccer, 2026-12-19** (README, "2026-12-19 (owner's ask): the 15 teams
  rated highest by Elo"). Every page and source kept was read twice that day. *SportsRecruits*: each athlete's
  profile JSON, with `Accept: application/json`, under `curl -g`, the id being the profile page's `data-user-id`:
  `api.sportsrecruits.com/api/v2/resources/athletes/<data-user-id>?query[include][@fragments][]=athlete-profile:basics`
  (school, club team, class year, hometown and commitment); club team pages
  (`sportsrecruits.com/organization/<club>/<team>`: De Anza Force's and Burlingame SC's girls teams); an address probe
  of the rows' names and short forms. *Hudl* (`hudl.com/api/public/graphql/query`): the school teams' rosters
  (`school(internalSchoolId)`, `teamHeader`, `roster(input: {teamId, seasonId})`), `fanSearch` for athletes and for
  clubs and organizations (`types: [CLUB, ORGANIZATION]`), the Almaden FC, Monterey-area and 1974 Newark FC club teams'
  rosters, and each profile's description line and overview. Profiles of Stella Woo, Synanska, O'Reilly, Roland,
  Kaludzinski, Ella Klein, Ella Toscani, Amaya Sole, Milks, Scarlett King, Portolan, Claire Higgins, Hollis Wright,
  Anya Swamy and a second Sakura Kapla answer 404 (private). *GotSport*:
  `system.gotsport.com/api/v1/team_ranking_data?search[...]` for club and team names (461 teams from 74 club and city
  terms, among them the Monterey, Salinas and Santa Cruz area, and 1974 Newark FC's 15 girls teams) and
  `/api/v1/teams/<id>/members?role=player&public=true` for their players, with the rendered `rankings.gotsport.com/teams/<id>/roster` once. *Athlete One*: Santa Cruz United's
  CNL RL G2009/10 (`app.athleteone.com/public/event/4307/...`). *MaxPreps*: Aptos' 2025-26 varsity roster and the
  career pages of every row still missing a page or club (no new claim; no club field filled). *News*: the Santa Cruz
  Sentinel's game stories and roundups of Dec. 2026 (Aptos' lineups, Hartnett's and Stateler's commitments), the
  Pajaronian, Athlete One's ECNL team list, SHP's student paper (shpmedia.org, Djacga's commitment), SoccerWire's
  player pages (Arya, Djacga), commitment tracker and monthly announcements; TopDrawerSoccer's weekly recruiting
  roundups, player pages and California commitment search. *PrepSoccer*: player and school pages by name (47 addresses in one pass), a page used
  only when claimed. *NCSA*: eight schools' athlete lists read in Chromium. *Colleges*: denverpioneers.com and
  nmstatesports.com answer 403 to curl, Chromium and WebFetch, so the conferences' own women's soccer pages
  (wccsports.com, conferenceusa.com) were read; hwsathletics.com for Hobart and William Smith; ivyleague.com's women's
  soccer page for Harvard. Blocked: norcalpremier.com (Cloudflare 403), Marin FC's recruiting-class pages (empty
  without script), TopDrawerSoccer's player search (nothing to plain requests; it answers them with `area=all&type=player`, 2026-12-19); siprep.org's, sfhs.com's and Mountain View's student paper sites (403).
- **Every player and roster, all four sports, 2026-12-22** (README, "2026-12-22 (owner's ask): every player and
  roster"). *Hudl* (`hudl.com/api/public/graphql/query`): `school(internalSchoolId)`, `teamHeader` and
  `roster(input: {teamId, seasonId})` for the schools' girls soccer, boys basketball, volleyball and field hockey
  teams, varsity, JV and freshman; each matched profile's title, description line and team list, read in two passes
  that agreed (318 profiles; a profile that answers 404 is private). *NCSA*: each school page's "Select an athlete"
  list, which gives a page's address; 49 pages read twice, their dated "Club Information" lines the source of most of
  the club ties. *MaxPreps*: the career pages of rows badged claimed since the last sweep, read with the roster page.
  *SportsRecruits*: every linked page of the classes of 2027 and 2028 again (433), from the page's profile JSON; one
  did not answer. *The Passport*: `api.the-passport.com/api/events/<event>/teams/<team>/roster` and
  `/api/players/by-player-number/<number>` (class year and hometown). *TM2Sign*:
  `/api/public/scheduler-teams/<id>/roster` (Main Beach 15 Elite's was empty). *ECNL*: Santa Cruz United's team page
  and the data it loads. *News*: the Santa Cruz Sentinel's all-SCCAL volleyball list, 2026-12-18 (names, schools and
  class words). *Colleges*: gobrynmawr.com and centennial.org for Bryn Mawr's soccer program.
- **Partial lists for field hockey, 2026-12-22** (README, "Partial lists for field hockey"). Ten teams: every page a
  value cites read twice. *MaxPreps*: varsity and JV roster pages for 2024-25 to 2026-27, the all-time, stats and
  schedule pages, and other sports' rosters at the schools. Only Bonita Vista, Fallbrook and Monterey list players for
  2025-26 (`maxpreps.com/ca/<city>/<team>/field-hockey/25-26/roster/`; San Pasqual and Santa Catalina for 2024-25). The
  career pages of the players still in school agree with the rosters' classes. *Baron News* (Fountain Valley):
  `baronnews.com/2026/09/28/…` and `/2026/10/14/…`; the first names Rogers in full only in its tags. *The Crusader*
  (Bonita Vista): `bonitavistacrusader.org/20846`, `/20879` and `/21127` for this fall, `/18539` for a position. *BVAL*:
  the all-league lists linked from `bval.org/all-league/` (Google Docs, read as text), 2024-25 to 2026-27. *Monterey
  Herald*: the 2025 PCAL all-league team (`montereyherald.com/2025/11/10/pcal-field-hockey-all-league-team-2/`), whose
  text the page serves. *John Devine on X* (Santa Catalina; the owner's leads, cited by the owner's decision that day,
  `src/domain/clubs/reporter-posts.ts`): `x.com/JohnJDevine/status/2105695729687949781` (Oct. 1, 2026),
  `/2107679848768688542` (Oct. 6) and `/2113480094056612283` (Oct. 22), read as text through `publish.twitter.com/oembed`; the grades are from MaxPreps'
  2026-27 soccer roster. *Hudl*: the schools' field hockey teams through the public GraphQL endpoint (Bonita Vista's list
  only; Silver Creek's and El Capitan's are empty). Not used: the Herald's and the San Diego Union-Tribune's other
  stories, which serve their text to subscribers only (the sites' WordPress search returns it all the same, which is
  no leave to use it), and The Village News (403 to automated reads).
- **Five soccer teams with no roster, 2026-12-22** (README, "2026-12-22 (owner's ask): five soccer teams with no
  roster"). *MaxPreps*: the five teams' rosters for 2026-27 (empty) and 2023-24 to 2025-26, the career pages of the
  players on them, and the schools' other 2026-27 girls' rosters. *VNN school sites* (palyathletics.com,
  westmontathletics.com): the roster tab has a season picker; the page loads
  `/sport/RefreshRosterAthleteStyle<n>ViewComponent/<team>?schoolYear=2025-2026` for each choice, and every season tried
  was empty. *Hudl*: the five schools' girls' teams, seasons 2025 and 2026 (Westmont has no soccer team there); the
  oldest graduates had gone from three carried-over soccer lists this season, so a shorter list is not proof that the
  team keeps it. *Student papers*: The Paly Voice, Viking, The Campanile (`/wp-json/wp/v2/posts?search=<name>`) and the
  M-A Chronicle. *News*: the Mercury News' 2026-27 preview (its story text through the same WordPress address; the page
  itself answers plain requests with its opening only), the Gilroy Dispatch, Los Gatan, the Morgan Hill Times and the
  Santa Cruz Sentinel. *League*: the WBAL's 2025-26 all-league page. *PrepSoccer*: `prepsoccer.com/team/ca/<school>/`.
  Not read: ndhsb.org's, tka.org's and chs.gilroyunified.org's team pages, which answered with a browser check, and
  smdailyjournal.com's search (403).
- **Saint Francis' girls soccer rosters, 2026-12-22** (README, "Freshman rosters"). `sfhsathletics.com/sports/<sport>/roster`
  for `womens-soccer`, `jv-womens-soccer` and `freshman-womens-soccer`: Sidearm pages that answer plain requests, each
  headed 2026-2027, with number, position, class and height (20, 18 and 18 players). They name no coaches.
- **Schools with a level missing, 2026-12-23** (README, "Freshman rosters"). Every school of the four builds with a list
  from its own site for one level was read for the others. *Sidearm* (`/sports/<sport>/roster`, the season as a last
  part, `/2026-27` or `/2026`): shcathletics.com, gowarriors.net, riordanathletics.com, sfhsathletics.com,
  siwildcats.com, bcpathletics.com, padreathletics.com and palmaathletics.org. The page's own heading names the season,
  and an address without the season can serve last year's or a 404. *Home Campus*
  (`/lower/<sport>-junior-varsity/roster/?selected_year=2026`, `-freshman` for the third level): the list prints names;
  each player's `/player/<name>` page has the grade and her teams by year, with a number and position where entered.
  *5 Star* (`/sport/RefreshRosterAthleteStyle2ViewComponent/<team id>?schoolYear=2026-2027`): the ids are in the
  level menu or tabs. *PlayOn* (`/sport/<sport>/roster?team=<id>&year=2026-2027`): hmbhsathletics.com and
  ksjcathletics.com have volleyball lists; the rest say "No roster". *Others*: hillsdaleathletics.com's rosters tabs,
  Presentation's `presentationhs.org/uploaded/2026-27_JV_Soccer_Roster.pdf` (the site's pages answer with a browser
  check, the PDF does not), schscardinalclub.org (Santa Cruz's boosters), hbfieldhockey.com, and
  svhs.scottsvalleyusd.org, which renders by script and was read in a headless browser.
- **Varsities MaxPreps lists few players for, 2026-12-23** (README, the same section). Looked up on the schools' own sites
  with a crawl of their athletics pages and, for most, a web search. *A fuller list*: everettalvarezathletics.com and
  ksjcathletics.com (volleyball), stfrancisscp.homecampus.com (soccer). *No player list on the pages read*: Harbor
  (soccer), O'Connell (soccer and basketball), Marshall, Silver Creek, KIPP Navigate, Mountain View Academy (basketball),
  King City, Pescadero, San Francisco Christian (volleyball), Greenfield (field hockey). *Answered with a browser check or a refusal*: North
  Salinas, Chartwell, East Palo Alto Academy, Mid-Peninsula (basketball; all four recorded as having no roster page on
  2026-11-28), Summit Prep (volleyball). *Not reached*: KIPP San Francisco and RISE University Prep (basketball), St.
  Abraham's (volleyball). Also looked at, where we show nobody: Santa Catalina's, York's, Kirby's, Khan Lab's and Terra
  Nova's volleyball pages name no players.
- **Saint Francis girls soccer, player by player, 2026-12-22** (README, "2026-12-22 (owner's ask): Saint Francis girls
  soccer, player by player"). Every name form of the 56 players. *Hudl* (`hudl.com/api/public/graphql/query`): the
  school's girls' and flag football, water polo, field hockey, lacrosse, volleyball and basketball teams' rosters for
  2024 to 2026 (`school`, `teamHeader`, `roster`), and `fanSearch` by name (its input takes `searchTerm`, `types`,
  `organizationClassificationIds`, `resultStartIndex` and `resultSize`). *NCSA*, in a headless browser: the three school
  slugs' lists for soccer (`st-francis-high-school24`, `saint-francis-high-school`, `st-francis-high-schoolmountain-view`),
  their other girls' sports in part, and an address probe (bare and 1 to 6; higher for some names): the address
  redirects to the athlete's own page whatever school or sport it is asked under, and answers 404 for nobody.
  *SportsRecruits*: `/athlete/<first>_<last>` until three misses, then the page's profile JSON. *PrepSoccer* and
  *SoccerWire*: address probes. *TopDrawerSoccer*: its player search. *Athlete One*: the seven cited ECNL and ECNL RL team
  rosters, live. *Commitments*: `mvlasc.org/commitments`, `svsa.org/college-commitments` and SoccerWire's October and
  November 2026 lists (December's answered 404).
- **The two lists put together here, each player's page, 2026-12-19** (README, "2026-12-19 (CodeRabbit on #382; the
  owner's leads)"). *Santa Cruz Sentinel*: its WordPress search
  (`santacruzsentinel.com/wp-json/wp/v2/posts?search=Aptos%20girls%20soccer&after=…`), every story since 2025-11-15
  read for the Aptos names and the class words beside them. *MaxPreps*: Aptos' 2025-26 and SHP's 2024-25 and 2025-26
  season roster pages (grades and positions from the rendered table). *The Heartbeat*: its WordPress search for
  "soccer" (`shpmedia.org/wp-json/wp/v2/posts?search=soccer`). *San Mateo Daily Journal*: the story of 2026-12-03
  (`smdailyjournal.com/sports/local/carlmont-girls-team-clinches-first-ever-ccs-team-tennis-title/…`) serves its body
  encrypted to non-subscribers, so only its metadata was read; its words are the owner's. *Hudl*: Faith Vrionis'
  profile (`hudl.com/profile/30459537`), its description line and team list, read twice. *Club rosters*: the kept copy
  (`data/soccer/club-rosters.json`) for the Dongnguyens and Vrionis. A web search found no other page for the three.
- **Sequoia girls soccer, 2026-12-19** (README, "2026-12-19 (owner's ask): Sequoia's roster from the coach's sheet").
  *The roster*: the head coach's Google Sheet, "Girls Soccer Schedule 2026-27"
  (`docs.google.com/spreadsheets/d/1iq0RHZwE6oA8d9bo67Yr9qyFP68J3ulkLlH1jCVpjhU`), given by the owner, who says the
  school's girls soccer page (sequoiahs.org, which answers automated reads with a Cloudflare check) links it: its
  Varsity Roster, JV Roster and Frosh Roster tabs read twice through Google's Sheets API (number, last and first name,
  and a "Grad Year" column that holds grades 9 to 12). *Athlete One*: each matched ECNL and ECNL RL team's data through
  `api.athleteone.com/api/Event/get-individual-event-team-info/<event>/<team>`, which answered a plain request.
  *GotSport*: `system.gotsport.com/api/v1/teams/<id>/members?role=player&public=true` for the four N1 and GA teams.
  *SportsRecruits*: an address probe (`my.sportsrecruits.com/athlete/<first>_<last>[1-3]`) of 35 of the 40 names, and
  each live page's profile JSON as above. *Hudl*: `teamHeadersForSchool(input: {schoolId})` for Sequoia (school 9259:
  Girls Varsity Soccer 295116, Girls JV Soccer 310594), `roster(input: {teamId, seasonId})` for 2024-2026, and each
  public profile at `www.hudl.com/profile/<id>` (`window.__hudlEmbed`: graduation year, team list). The JV team's
  roster is a list of graduates. *NCSA*, with WebFetch (the owner's go-ahead that day): the school's women's soccer
  pages (`sequoia-high-school1`, `sequoia-high-school4`) and Sienna Sommerfeld's profile. *TopDrawerSoccer*: Sequoia's
  women's roster tab (`team-profile/women/sequoia-high-school/tid-28967/tab-roster`: Kayla Halada and three graduates)
  and Halada's player page. *Commitments*: web searches by school and by the seniors' names; none found.
- **2026-12-19 (owner's report): parent-claimed MaxPreps pages and missed claimed PrepSoccer pages** (README, "2026-12-19
  (owner's report): claimed pages the earlier rounds missed"). *MaxPreps career pages*: every `careerUrl` in every
  sport's `rosters.json`, `jv-rosters.json` and `freshman-rosters.json` (9,952 careers; curl, four at a time, 300 ms
  apart, about 35 minutes; one 403), each page's `careerPlayerData` (`isClaimed`, name, school, `graduatingClass`) and
  its ad-targeting string (`"tracking":"career,..."`) kept. A claim is `isClaimed: true` (the athlete's; the page also
  carries `career-claimed-athlete`) or `career-claimed-parent` (a parent's; `isClaimed` false, no badge on the career
  page, MaxPreps' "Claim" button still shown). *MaxPreps roster pages*: every varsity team's `rosterUrl` with status ok
  (455 teams, 7,381 rows) fetched again and read with `parseRosterTable` (`src/ingest/sources/maxpreps/roster-table.ts`) for the
  rendered "Claimed profile" badge, which marks both kinds of claim. The badge and the career page agree on 7,356 of
  the 7,357 rows both cover (Hillsdale's Kayla Tam is badged, her page unclaimed: not linked); a page is linked only
  where both say claimed, so each is read twice. `pnpm fetch-rosters --capture` does not write under `--dry-run`
  (`prepareCapture`), so the roster pages were fetched apart. *PrepSoccer*: `prepsoccer.com/player/<slug>/` for every
  name form the registry and this season's soccer stints give (2,995 slugs; a HEAD, then a GET of a live page; bare
  and suffixes 1 to 3 always, further while each answers, as `sophia-norton-8` shows the suffixes can run long),
  11,986 addresses, 193 live, 110 claimed; the 19 kept fetched and parsed a second time, with no difference, and each
  school link's team page title read. Olivia Peters' page answered at its bare address, claimed, on both reads; why
  the 2026-12-16 probe did not keep it is not known (its claim may be newer).
- **2026-12-19 (owner decision): TopDrawerSoccer and SoccerWire pages** (README, "2026-12-19 (owner decision):
  TopDrawerSoccer and SoccerWire pages"). *SoccerWire*: the site is WordPress, and its REST API lists every player
  page (`/wp-json/wp/v2/players?per_page=100&page=N&_fields=id,slug,link,title,date,modified`: 6,570 pages on 66
  pages of results, `date` the day the listing was published, `modified` its last change). Each title was matched
  against every name form of every person on this season's school lists in all four sports (10,755 people), full name
  or first and last word, and then by surname with a first name of the same first three letters or a common nickname,
  140 pages in all, read with curl. A player page is server-rendered: the name in `h3.player-info__main__title`, then
  "high school:" and "graduation:" in `player-info__main__graduate`, the bio in `player-info__main__story`, "Birth
  Year:", "Location:" and "Position:" in `player-info__main__personal`, and above the name, after the photo,
  "Committed:", "Youth club:" and "Youth league:" (a Featured page's photo block is long, so read back from the name
  far enough to reach them). The tier is the class on `div.directory.single-player`: `featured` on Featured and
  Featured PLUS listings, absent on Basic ones; `committed` where a college is listed. Ten matched pages answer HTTP
  500 ("WordPress › Error") to any request. The 26 kept were fetched and parsed a second time, with no difference.
  *TopDrawerSoccer*: `/search/?area=all&query=<name>&type=player` answers a plain request with server-rendered results
  (`div.siteSearch__player`: the page link, the name, and "club · state · position · Class of YYYY", the college if
  any); `area=clubplayer` returns no players, perhaps why earlier rounds found the search empty. A
  full-name query returns the players of that name; a one-word query stops at 20. Each search takes about five
  seconds on the site's side, so the 3,284 searches (every name form, and first and last word of a longer one, of the
  2,927 people on this season's soccer lists) ran five at a time, about an hour. A result counts where its state is
  CA and its name is the row's or another first-name form with the surname. A club player page
  (`/club-player-profile/<slug>/pid-<id>`) is server-rendered: the `<h1>` name, then "position - Class of YYYY -
  college" (with `<a href="/club/verified-signing" title="Verified signing">` where the site has verified the
  commitment), a "Follow:" block of `target="_blank"` links to the player's social accounts where she gave any, the
  "Update Profile" button every page has, `img.imageProfile` (`/media/player/?mediaId=N`) where a photo was uploaded,
  the line "This player has enabled contact info sharing to verified college coaches" where she turned it on, then
  "Club:", "Team Name:", "Jersey Number:", "High School:" (often `N/A`; never a city) and "Region:". The 66 kept were
  fetched and parsed a second time, with no difference in name, class, school, club, college or the three signs.
