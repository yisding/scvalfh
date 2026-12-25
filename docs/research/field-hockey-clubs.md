# Research log: field hockey players' clubs

> A research log, kept as it was written: what was looked for, where, and what was linked or left out, round by round.
> It is evidence for values in `data/`, not documentation of the site; the rules it applied are in `docs/data-sources/players.md`.

## Club ties (DATA-SOURCES §1.1j2)

*The 2026-10-05 recruiting-profile pass.* Every recruiting profile linked from
`data/field-hockey/rosters-enrichment.json`, `data/field-hockey/commits.json` or this file was re-read for the clubs it lists:
74 SportsRecruits pages, 36 NCSA pages and 51 Hudl pages. SportsRecruits renders an athlete's CLUB
and TEAMS blocks by script, so they are not in the page's HTML (its JSON-LD gives only the headline
club); those pages were read in headless Chromium. NCSA answers curl with HTTP 403 and was read with
WebFetch. Hudl lists school teams only. The pass found 14 ties for 13 players whose own profile lists
a club the file did not tie them to, all to clubs already in `clubs[]`: NorCal Impact (Alyssa
Montejano, Emma Traverso, Isabella Alonzo), Fly FHC (Katarina Smith, Sophie Dhillon, and Evie Nielsen
as a guest player at Cal Cup 2026), Infinity (Juliet Calderon), HTC (Maggie Magnano), SF Hawks
(Beatrix Hom), Chico Hotshots (Evie Nielsen, Quinn Karolyi, Olivia Council), D-City (Maisy Martin, a
spring training program) and Golden Gate Rippers (Josie Stout, 2021-2024, past). An independent
refuter re-opened every page; it confirmed every quote and roster match, and its three corrections
(one `basis` wording, and Quinn Karolyi current and Olivia Council `unknown` by the file's own
precedents) were applied. Left out: three Los Gatos players whose pages list NorCal Impact (one also
SF Hawks) are on JV rows; program teams ("U18 Sydney", "Oranje U19", "Futures/Nexus") are not clubs;
lacrosse and soccer clubs (STEPS California, ADVNC, Verve, San Francisco Glens) do not count; and
Kate Loscutoff's 2025 Sacramento Hockey Academy season and Gabrielle Moll's Cowtown Field Hockey are
not tied, because neither club has a record.

*Status and confidence.* `current` = the source reflects the 2025-26 or 2026-27 club season (dated
August 2025 or later, a club's current-players page, or a live recruiting profile that lists the
club); `past` = dated earlier, an alumni list, or a club the player's own page lists for earlier
years; `unknown` = listed with no usable date: a source names the club without saying whether the
player is still with it (a profile not updated since an earlier season, or one a newer page
contradicts), which the site words "Listed by <source>, <date>" with the date or season the source
gives, never as current. `high` = one first-hand page names the player, the club and the school
(or it is the player's own profile); `medium` = the match rests on a club roster's class-year
heading plus the club's location, on a team nickname standing for the school, or on a single
self-reported line. On 2026-10-03: 55 current, 11 past, 6 unknown; 57 high, 15 medium.
With the 2026-10-04 ties: 60 current, 12 past, 8 unknown; 65 high, 15 medium. With the 2026-10-05
ties: 71 current, 13 past, 10 unknown; 79 high, 15 medium.

Gotchas, found in the research (most are recorded in an affiliation's `basis` or in `notes[]`):
- **SportsRecruits slugs** are shared across sports and people, and one player can have several:
  Caitlyn Hughes' `caitlyn_hughes3` (the profile her roster row links) names no club, while
  `caitlyn_hughes4` lists SF Hawks. Gigi Colant's only club statement is a line on her soccer
  profile; the field hockey ones name no club, so hers is medium.
- **Fly FHC was San Jose Fly** (`sanjosefly.com`, and an older San Jose Fly Field Hockey LLC
  site, which the club record keeps): NCSA profiles and MaxPreps club entries still say "San Jose
  Fly", mapped through the club's own about page. That page names no player, so it is not kept as
  a source of any tie (every source names the player, `notes[2]`). It is based in Los Altos, not
  San Jose.
- **Fly FHC publishes no roster page.** The 2026-10-03 research relayed names from a flyfhc.com
  team-roster page (names only: no school, no class year), but its path already answered 404 and
  it could not be re-read, so none of its names, and none of its team labels, are used. It was long
  recorded here as "behind a SiteGround captcha"; checked again on 2026-11-26, the site's pages load
  normally (they only carry SiteGround's bot-check script), the site's own page index
  (`/wp-json/wp/v2/pages`) lists eleven pages (home, about, contact, programs, registration and a gear
  form) and none is a roster, and `/team-rosters/`, `/rosters/` and `/teams/` answer 404. A Fly tie
  rests on the player's own pages (NCSA, MaxPreps' club-teams block), never on the club's.
- **NorCal Impact's per-player pages list earlier clubs by year** under "Other Field Hockey", which
  makes those clubs `past` (Melanie Henderson: San Jose Fly 2019-2022, and a "Lightning Field
  Hockey Club" 2015-2018 with no location, matched to Lightning by her Los Altos Hills hometown, so
  medium). Its blog names players by nickname with their school ("Addie", "Noli"), so those two
  Willow Glen ties are medium.
- **SF Hawks' current-players page** lists players under class-year headings only, with no school
  and no date. A tie whose only club evidence is a class-year listing (that page, or MAX Field
  Hockey's roster of the club) meets the rule through class year plus a San Francisco club and is
  medium (five players), even where a second page (the NFHCA academic squad, a MAX athlete page)
  confirms the school; Olivia Taylor is high because MAX's club page lists her with her school. Two
  rostered players are named Sadie Baker (Tamalpais, class of 2028; Lick-Wilmerding, class of
  2027): the class-year heading and Stick Together's "Tamalpais '28" pick one.
- **MAX Field Hockey can tag the wrong school record.** Its SF Hawks page lists Samantha Brunsell
  at "St. Ignatius College Prep (IL)"; her own MAX athlete page says San Francisco, so the tie rests
  on class year plus the club's location, not on that school tag.
- **The watchlists are a year apart.** A 2026 row's Class (First-Year to Senior) is the 2026-27
  grade and checks against the roster directly; the 2025 list's is a grade lower. The 2026 list
  prints "Convent High School" for Convent of the Sacred Heart, read as that school only because
  the 2025 list and the player's own profile give the full name.
- **Spelling variants match only with the school or class year on the same page.** MaxPreps prints
  Nora Lagenfeld; the NFHCA 2026 watchlist prints Langenfeld beside Saint Francis and First-Year
  (class of 2030), and the school's own roster prints Langenfeld with the same number and position.
  Nicknames were held to the same rule ("Maggie" Magnano is "Margaret" on her profile, "Evie"
  Ferrini "Genevieve" on the watchlist); since 2026-10-06 a nickname may also match on a class year
  and location when a second page backs it (the rule above). The site prints the roster's spelling.
- **A school nickname stands for the school in news stories.** The Gilroy Dispatch's 2025-07-18
  California Cup story groups Infinity's players as Cougars, which is Christopher; four ties rest
  on that grouping and are medium, and the story's date makes them `past`.
- **MaxPreps' club block is user-entered and dated.** Colette Boyd's Infinity entry was last
  modified in 2023 and nothing dates her with the club after July 2025, so she is `unknown`.
- **A newer page can name another club.** Gabrielle Moll's NCSA and MaxPreps pages list Fly FHC
  for 2025 (the MaxPreps entry is dated 2025-10-19), but her SportsRecruits profile (modified
  2026-10-03) lists Cowtown Field Hockey, a Fort Worth, Texas club whose SportsRecruits U19 team
  lists her too: Fly is `unknown` and medium. The two passes disagreed on her (the second would
  have made Fly current, as of 2025), and the more conservative call stands, as her `basis` says.
  (Her SportsRecruits and FieldLevel pages give Los Altos, not Homestead, as noted in (j).) Emma
  Traverso's NCSA profile lists San Jose Fly seasons through 2025, but her SportsRecruits profile,
  created 2026-01-02, says she has recently switched to NorCal Impact: Fly is `unknown`, and the
  2026-10-05 pass ties her to NorCal Impact (current) from that profile's club block. Brooklyn
  Barnard's one Fly entry is "2025 San Jose Fly - Guest goalkeeper" on an undated profile, so hers
  is `unknown` too.
- **Lightning's rosters are per sub-season** (`/roster/show/<team>?subseason=<id>`). Ruhee
  Bhatnagar is on the Spring 2025 U16/U19 roster and on neither Fall 2025 girls' roster, so she is
  `unknown`. Lightning runs in Los Altos Hills (practices at Foothill College), but NCFHA lists it
  under Fremont; the record follows the club's site. NCFHA likewise lists NorCal Impact under
  Campbell; it trains in San Jose.
- **HTC is a Connecticut club** (Madison, CT) whose California program trains in La Jolla and
  Chula Vista. One Gilroy player is tied to it, so it is in the file, in the region `elsewhere`,
  and no copy says every club is near these schools.
- **Golden Gate Rippers began as a lacrosse club** (2017; field hockey since 2019), and its site is
  still titled Golden Gate Lacrosse Club. Only its field hockey programs are recorded.
- **Other sports do not count.** Several rostered players have soccer or lacrosse profiles beside
  a field hockey one, and an NCSA profile under one rostered player's name belongs to an ice
  hockey player in another state.
- **The NFHCA 2025 watchlist is paginated on screen, not in its HTML.** It shows 10 rows, but all
  555 are in the page's HTML. One fetch on 2026-10-04 got a 403 and another a 200, so retry before
  reading it through a browser. Its Class column is the 2025-26 grade ("Sophomore" = class of
  2028). Kira Kelly and Amelia Zedonis are "Davis Senior High School | D-City" there, and "NorCal
  Impact FHC" on the 2026 list, so their D-City ties are `unknown`, by the newer-page rule.
- **Google Sites and TeamLinkt share a host.** D-City's site is
  `sites.google.com/view/dcityhockeyclub`, and Davis High's field hockey page is also on
  `sites.google.com`. Chico Hotshots' is `leagues.teamlinkt.com/chicohotshotsfieldhockey`, beside
  every other TeamLinkt league, and its news items sit under `/leagues/NewsItem/<association id>/…`.
  "The club's own site" is read by `clubSiteKey` (the host plus two path segments on Google Sites,
  one on TeamLinkt), never by host alone.
- **Roseville FHC's rosters give names only.** The Fall 2026 League and `/members` show first names
  with last initials; the Summer 2026 archive and the two tournament pages show full names; none
  gives a school or class year. One Summer name matches a Bella Vista row; by the rule that is not a
  match. Its "Women" division includes U16 and U19 players, so age does not rule it out either.
- **MaxPreps' club entries are Chico Hotshots' only player pages.** Its TeamLinkt site has team
  rosters switched off and names no player. Two Pleasant Valley players' own MaxPreps career pages
  list it: club "Chico Hotshots", one entered as team "Hot Shots", U19, Chico, Field Hockey, both
  under one MaxPreps club id. MaxPreps' career pages run on the App Router, so
  `careerClubTeamsData` sits in the RSC flight data (`self.__next_f.push` chunks), not in a
  `__NEXT_DATA__` script.
- **Corning has no roster rows.** A local news story (Action News Now, Aug 5, 2026) says a Corning
  senior has played for Chico Hotshots since age six, but Corning's MaxPreps roster is empty, so
  there is no row to tie anyone to.

*Recall is partial.* A player with no public page that meets the rule is not listed, whatever club
they play for. On 2026-10-03 the 72 ties covered 66 of the 716 varsity rows at 22 of the 43 schools;
five players are tied to more than one club. The 2026-10-04 EAL sweep used the NFHCA 2025 and 2026 high school watchlists,
the NCFHA youth directory, SportsRecruits profile slugs, NCSA, fhcollegepath.com classes 2026-2028,
MAX Field Hockey, the club-teams block of all 95 EAL rows' MaxPreps career pages, and the clubs' own
sites. It added 8 ties for five players.
- Kira Kelly, Kate Loscutoff and Amelia Zedonis (Davis) are tied to NorCal Impact ("Davis Senior
  High School | NorCal Impact FHC" on the watchlist published 2026-08-27, current).
- Kelly and Zedonis are also tied to D-City ("Davis Senior High School | D-City" on the watchlist
  published 2025-08-28, `unknown` because the newer list names NorCal Impact).
- Loscutoff is tied to D-City through her own NCSA profile, which lists it for 2023 and 2024, so
  that tie is `past`. The profile also lists a 2025 club, Sacramento Hockey Academy, which has no
  record and was not researched.
- Lilah Letcher and Kate Panighetti (Pleasant Valley) are tied to Chico Hotshots by the club-teams
  block of their own MaxPreps career pages (entries last modified 2026-09-29 and 2026-05-20,
  current).

The file then held 94 affiliations for 80 players at 25 schools; thirteen players were tied to more
than one club (with the Southern California sweep: 170 for 148 players at 48 schools, twenty players
tied to more than one club; 171 for 149 with the 2026-10-07 tie of Westmont's Kaylee True to Fly FHC; 173 for 150
since 2026-11-16, with Margaux Schlumberger's RUSH tie and Beatrix Monk's NorCal Impact tie moved from the JV ties). The sweep met three clubs near the EAL teams' schools, and all three were added on
2026-10-04: D-City FHC (Davis) and Roseville FHC, in the region `sacramento` (shown as the
Sacramento area), and Chico Hotshots, in the new region `north-state` (the North State). Neither
area was searched for every club, so `SEARCHED_REGIONS` is unchanged and `/clubs` says so.

| League | Players | By school |
|---|---|---|
| SCVAL | 36 at 12 of 15 | St. Ignatius 15, Saint Francis 5, Los Altos 3, Mitty 3, Fremont 2, Palo Alto 2, Cupertino 1, Homestead 1, Los Gatos 1, Lynbrook 1, Monta Vista 1, Presentation 1 |
| BVAL | 18 at 6 of 12 | Christopher 7, Willow Glen 4, Leigh 3, Gilroy 2, Leland 1, Westmont 1 |
| PCAL | 0 of 7 | none |
| MCAL | 17 at 4 of 9 | Tamalpais 6, University 6, Convent of the Sacred Heart 3, Lick-Wilmerding 2 |
| EAL | 9 at 3 of 6 | Davis 4, Chico 3, Pleasant Valley 2 |
| Sunset (2026-10-06) | 7 at 3 of 8 | Great Oak 4, Huntington Beach 2, Temecula Valley 1 |
| City (2026-10-06) | 33 at 9 of 12 | Bishop's 10, Scripps Ranch 5, University City 5, Canyon Hills 4, Cathedral Catholic 3, La Jolla Country Day 2, Mission Bay 2, La Jolla 1, Patrick Henry 1 |
| North County (2026-10-06) | 19 at 8 of 19 | Torrey Pines 7, Mission Vista 3, Mission Hills 2, Mt. Carmel 2, San Marcos 2, La Costa Canyon 1, San Dieguito Academy 1, Westview 1 |
| Metro (2026-10-06) | 4 at 2 of 9 | Helix 3, Eastlake 1 |
| Independents (2026-10-06) | 4 at 1 of 5 | Harvard-Westlake 4 |

None at 21 schools: SCVAL's Valley Christian, Santa Clara and Saratoga; BVAL's Branham, Del Mar,
Live Oak, Prospect, Silver Creek and Sobrato; all seven PCAL schools; and MCAL's Archie Williams,
Redwood, Berkeley, Marin Catholic and Marin Academy. Six of these (Del Mar, Silver Creek, Sobrato,
Monterey, Santa Catalina, Marin Academy) listed no players on MaxPreps, so there was no row to tie
anyone to (Marin Academy's 18 appeared on 2026-10-07, after the sweep). In the EAL, none at Bella Vista, Corning and Lassen (Corning lists no players on
MaxPreps). By club (2026-10-03; NorCal Impact is 22, all current, with the three Davis ties): SF Hawks 31 (all current), NorCal Impact 19 (all current), Fly FHC 10 (2
current, 4 past, 4 unknown), Infinity 8 (1, 6, 1), Lightning 3 (1, 1, 1) and HTC 1 (current); with the
2026-10-04 ties, D-City 3 (0 current, 1 past, 2 unknown) and Chico Hotshots 2 (both current). With
the 2026-10-05 ties: SF Hawks 32, NorCal Impact 25, Fly FHC 13 (5 current, 4 past, 4 unknown),
Infinity 9 (2, 6, 1), Chico Hotshots 5 (4, 0, 1), D-City 4 (0, 1, 3), HTC 2 (both current) and Golden
Gate Rippers 1 (past). Seven clubs have no tied player: Pac Heights, Performance Field Hockey, San Jose
Khalsa, Stryker, Hayward Hawks, Lions and Roseville FHC. No club was found on the Peninsula or the Central Coast,
though both were searched. The Sacramento area (D-City, Roseville FHC) and the North State (Chico
Hotshots) were not searched for every club. Five clubs publish a roster page the club page links (SF
Hawks, NorCal Impact, Lightning, Roseville FHC and HTC: 14 pages in all); the players on them who are not on the tracked rosters
are not named anywhere on the site.

*The 2026-10-06 Southern California sweep.* The schools of the 53 Southern California teams (842
varsity rows; Chaparral, Fountain Valley, Marina, Newport Harbor, Fallbrook, San Pasqual, Bonita Vista
and El Capitan have none) were swept with the same rule. Three sweeps ran in parallel, each with its
own sources, and the four recruiting-profile sweeps (§1.1j) recorded every club block they read:
- **Club records.** USA Field Hockey's club finder (read through its JSON API: 312 clubs, 28 in
  California), the SoCal Field Hockey Federation's sites, the San Diego Field Hockey Association's club
  and links pages, FieldLevel's California club list, FH College Path's class pages, the NFHCA
  watchlists' club column and the California Cup 2026 standings (25 division pages, rendered) gave the
  candidates; each record was read from the club's own site, then re-read by a separate verifier, which
  corrected wording on all twelve (RUSH is in Encinitas, not San Diego; no "nonprofit" where the page
  says "Inc."; a venue whose name contains a surname is described instead). Myto's site answers curl
  only with a browser User-Agent and refuses headless Chromium; West Coast Riptide's refuses both, and
  was read through WebFetch and then re-read. Twelve clubs: RUSH, Coastal Clash, Myto and the San
  Marcos Knights (`san-diego`), the Ventura County Red Devils and Bulldogs (`ventura`), West Coast
  Riptide and the LA Tigers (`los-angeles`), and the Royals, the Huntington Beach Surfers, the SoCal
  Strikers and the Orange County Field Hockey Club (`orange-county`). None was found in the Inland
  Empire. Left out: Poway Mystix (`powaymystix.com` does not resolve from here, and its SportsEngine
  listing is not the club's own site), Moorpark Coyotes and Ventura Roadrunners (sites unreachable),
  Santa Monica FHC, Hollywood Field Hockey and DragonRunners (no site of their own; DragonRunners has had a record since
  2026-12-25, when the owner placed it in Moorpark and gave its Instagram account), the Federation's
  adult clubs (The Kings, Oh Yeah!, Y2K, Brewdogs), 79 Field Hockey (an empty redirect) and two ice
  hockey clubs. HTC's region moved from `elsewhere` to `san-diego`: every HTC California season
  trains at The Bishop's School in La Jolla or the Chula Vista Elite Athlete Training Center. Its
  city now reads "La Jolla, CA (HTC California)", and its description no longer says
  "Connecticut-based", which the re-read could not confirm from the club's pages.
- **Ties from lists.** Both NFHCA watchlists (726 and 555 rows; 11 and 12 Southern California rows),
  MAX Field Hockey's 12 California club pages and 57 school pages (read in a browser), the
  SportsRecruits club pages of HTC California and Myto (Powerhouse U16, U19), a SportsRecruits athlete
  sweep of every row with each live field hockey page rendered for its CLUB and TEAMS blocks, RUSH's
  Elite Performance Group directory (21 profiles giving a graduation year only) and USA Field Hockey's
  event lists.
- **The MaxPreps club-teams block** of all 842 rows (1,684 pages, home and `/bio/`, none failed): only 23
  rows have one, 16 field hockey entries for 15 players, all quoted as found.
- **Players' own profiles**: the NCSA "Club Information" lines and FieldLevel Teams blocks of the pages
  §1.1j links, which gave ten more leads (earlier Coastal Clash and Myto seasons, Knights FHC).
Every candidate (72 ties and 10 leads) was re-opened by a checker that applied the rule and rewrote
the record, and separately by a refuter told to break it; only ties both kept are in the file. 75 ties
for 67 players at 23 schools were kept, and a 76th under the revised nickname rule (below): HTC 28 (24
current), RUSH 16 (14), Myto 15 (13), Coastal Clash
7 (2 current, 4 past), VCRD 6 (all current), Knights FHC 3 (2) and West Coast Riptide 1 (unknown); with the 76th,
61 current, 6 past and 9 unknown, 63 high and 13 medium. They rest on 173 source entries on 117 URLs:
SportsRecruits 80 on 64, other (MAX Field Hockey) 34 on 12, event (the watchlists, USA Field Hockey)
20 on 4, `maxpreps-career` 15 on 15, `club-site` (RUSH's directory) 13 on 13, NCSA 8 on 7 and
FieldLevel 3 on 2. By school, the most at Bishop's (10 players), Torrey Pines (7), Scripps Ranch and
University City (5 each). The club pages show the SoCal regions under the NorCal/SoCal switcher.

Southern California gotchas, all **[V]** on 2026-10-06:
- **"Rush Devils" is a joint squad, not a club.** The SoCal Field Hockey Federation's National Club
  Championship 2026 pages list "two RushDevils squads" drawn from RUSH (San Diego County) and the Ventura
  County Red Devils (VCRD), and USA Field Hockey registers "Rush Devils, Encinitas"; SportsRecruits'
  videos are titled "VCRD X RUSH Scrimmage". So a page that names only "Rush Devils" ties a player to
  neither club. A RUSH tie rests on a RUSH page (its directory, a MaxPreps club entry, the watchlist,
  NCSA) and a VCRD tie on a page naming VCRD. Left out on that ground: Alexis Andersen (Thousand Oaks)
  and Valentina Hernandez Ruiz (Harvard-Westlake), whose only club is "Rush Devils" (the checker would
  have credited both to VCRD by location; the refuter would not, and the conservative call stands), and
  a MAX Field Hockey "Rush" listing for Margaux Schlumberger, whom every other page ties to VCRD.
- **SportsRecruits event-registration organizations** ("HTC - CA (237586)", "Rush Devils (225539)")
  appear in a profile's CLUB block; the number is an event roster's id and is not part of the club name.
- **A profile with no date is current only while nothing older-looking contradicts it**: Cece Jeffery's
  and Delia Schwab's HTC profiles show nothing dated after 2024-01 and 2025-07, so they are `unknown`.
- **Common names need a school or a hometown.** Gabriella Jones (Myto) and Lucy Miller (RUSH) meet the
  rule as written (class year plus a San Diego club) but no page names their school or hometown, and
  the refuter could not rule out another player: both are left out. Abigail Karlander's pages say
  "Abby" and name no school, so the nickname rule as it then stood left her out; under the revised
  rule (a nickname backed by more than the name) she is tied to RUSH at medium: RUSH's directory and
  her SportsRecruits profile both give "Abby Karlander", class of 2029, San Diego, RUSH's directory
  has one Karlander, and no other Abby or Abigail Karlander plays field hockey on SportsRecruits, the
  watchlists or FH College Path. A fresh checker and refuter both kept it; its weak point is that the
  second page names only the joint "Rush Devils" squad.
- **A bare team card is not a club tie**: Dylan Rietti's HTC profile also shows an "SF Hawks U19" card
  with no club label or date, beside a Northern California event; it is not recorded.
- **The Los Angeles, Orange County and Ventura clubs publish no player rosters**, so ties there rest on
  the players' own pages and the watchlists, and schools there are nearly blank.

*2026-11-16: MAX Field Hockey.* The athlete pages of the profile sweep (§1.1j, recruiting profiles) each name a club; every club they
name for a tracked player was already tied here but one: Harvard-Westlake's Margaux Schlumberger, whose page and
MAX's Rush Field Hockey club page list her with "Rush". The tie is `unknown` (neither page dates it) and
`medium`, since her SportsRecruits club reads "RUSH DEVILS, VCRD", the joint squad this file ties to VCRD, and
MAX's "Rush" may stand for it. Beatrix Monk's MAX page also lists her 2026 freshman season as "Varsity #1"
("First freshman selected to Varsity team in program history", with her goals and assists), so her Los Gatos row
is varsity since that day, its `levelSource` her MAX page, though the school's own JV list, re-read the same day,
still holds her and its varsity list (27 names) does not; Los Gatos posts no MaxPreps stats to settle it. Casey
Moorehouse's MAX page claims no varsity spot, and her row stays JV.
