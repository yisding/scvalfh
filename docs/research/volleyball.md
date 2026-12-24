# Research log: girls volleyball

> A research log, kept as it was written: what was looked for, where, and what was linked or left out, round by round.
> It is evidence for values in `data/`, not documentation of the site; the rules it applied are in `docs/data-sources/players.md` and `docs/people/`.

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
  volleyball, each from her school's student paper; Emi Yu-Yang (Palo Alto) to Hamilton, from
  her own SportsRecruits page (high since 2026-12-24, as the page's school entry names Palo Alto). From 2026-11-14: Chayse Courtney (Mitty) to Stanford, Abby Cardenas (Saint Francis)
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

### 1.11 VOLLEYBALL RECRUITING — profiles, clubs and commitments (`data/volleyball/*.json`)

Research by hand on 2026-11-13 for the girls volleyball build's 41 SCVAL and BVAL schools (569 varsity rows, 322
JV rows on MaxPreps), under the rules of §1.1j (profiles), §1.1j2 (clubs) and §1.1j3 (commitments). One change of
place: rule (b) asks for the roster's class year plus a hometown in the school's own area (its city or a
neighbouring one in Santa Clara County), not just a California one. Each pass wrote its findings apart from the
others; the files were assembled from them once, then are kept by hand. README, "Girls volleyball: recruiting",
has the counts.

- **Hudl** (`hudl.com/api/public/graphql/query`, the public endpoint of §1.1j; queries `fanSearch`,
  `teamHeadersForSchool`, `teamHeader{seasons}`, `roster`, taken from the fan.hudl.com bundle since introspection
  is refused). 40 of the 41 schools matched to a Hudl school in the right city (Lynbrook is filed under Sunnyvale,
  MacDonald as "Kathleen MacDonald High School", Sobrato as "Ann Sobrato High School"; James Lick not found). 91
  team-season rosters (2026 and 2025) of every volleyball team that is not the boys': 1,324 member rows, 1,062 with
  a public profile. 23 schools have a non-empty girls volleyball roster; 9 have no girls volleyball team on Hudl
  (Cupertino, Homestead, Milpitas, Santa Teresa, Del Mar, Gunderson, Lincoln, Prospect, San Jose) and 8 an empty
  one. Each matched profile page (`hudl.com/profile/<id>`) was read from the data in the server's HTML
  (`window.__hudlEmbed`) and kept when its own team list has a volleyball team of the player's school and its
  class year, when shown, is the roster's: 276 pages (230 varsity, 46 JV). 75 rostered players have only private
  profiles. Hudl's "2025" rosters of several teams hold current and former members together, so the season label
  is no evidence; the class year is. A second reader fetched all 272 distinct pages again and kept every one.
  The class year sits in two places (`user.graduationYear`, or `about.overview.graduationYear` when that is null).
- **Hudl team lists as club sources.** A kept page's team list also names the player's club teams (team name,
  organization, sport, years). One tie per club from the latest entry present in both readers' reads; not a
  coaches' account, not an entry that ends before the player's sixth grade (one page lists a "15s" team for
  2017-2018 on a class-of-2027 player), not a school. The first reader's filter for school-like names dropped every
  "Academy Volleyball" entry; the assembly rebuilt the Hudl ties from both reads instead. A range such as
  "2020 - 2024" is partly the team's lifespan on Hudl, so a past tie's year is approximate, and "2025" on a team
  named "25-26" is the 2025-26 club season (kept `unknown`, since "2025" alone may also be 2024-25).
- **NCSA** (`ncsasports.org/womens-volleyball-recruiting/california/<city>/<school-slug>[/<first-last>[N]]`). The
  school slugs came from 13 city pages; 45 school pages cover the 38 schools with players (seven schools have two
  slugs). A school page lists its athletes' names without links, so each match's address was built and fetched:
  27 kept (each names the school, women's volleyball and the roster's class year), seven addresses not found
  (NCSA numbers slugs irregularly). On 2026-11-13 NCSA answered plain curl with server-rendered HTML, so the second
  reader took exact strings, twice. The club ties come from the page's dated "Club Information" lines, not its
  undated "Club" header field; event names in that list (qualifiers, championships) are not clubs.
- **SportsRecruits** (`my.sportsrecruits.com/athlete/<first>_<last>[N]`). An address probe for 870 rows (the bare
  slug and suffixes 2 to 4, continuing while pages kept turning up, to at most 30; 4,472 addresses, about 1.3 a
  second, no 429). 1,017 live pages (957 on `my.`, the rest on the lacrosse and field hockey subdomains); 739 are
  volleyball. The script-drawn parts (the TEAMS block with the high school, club and team, the hometown, a
  commitment) come from one JSON call the page makes itself with no login
  (`api.sportsrecruits.com/api/v2/resources/athletes/<data-user-id>?query[include][@fragments][]=athlete-profile:basics`);
  the kept pages were read four times, agreeing. 44 kept (38 name the school, 6 rest on class year plus hometown).
  406 live pages state a class year that disagrees with the roster and about 530 show at most a class year. The
  probe wrote a hyphenated surname without its underscore, so `emi_yu_yang3` was reached by the commitment sweep
  instead. The athlete directory search every page embeds a key for was not used. Club rosters on SportsRecruits
  (`my.sportsrecruits.com/organization/<slug>/embed/?type=players&teamid=all`) were found for Academy only
  (`academyvolleyballclub_girls`).
- **MaxPreps career pages.** Each varsity row's `careerUrl` read once (569 of 569, about 1.3 s apart), then the
  `/bio/` page of the 153 that were claimed or listed a club. `careerPlayerData.isClaimed` is true on 144, the same
  144 that render the Claimed badge; the `career-claimed` ad-targeting string is on 199 and is not a sign of a
  claim. (Corrected 2026-12-19: it is a sign of one. The bare string is on every claimed page, and the pages it is on
  where `isClaimed` is false carry `career-claimed-parent`, a parent's claim, which `isClaimed` does not mark; §1.15,
  the 2026-12-19 entry.) `careerClubTeamsData` has no season field: a tie is `current` when the entry says year joined 2026 or
  later or was edited in 2026, `unknown` when last edited in 2025, `past` before that. Two pages show another
  person's name than the roster row (Palo Alto's Emi Yu-Yang, Lynbrook's Ashley Wilson); nothing is linked there.
  `careerCollegeInterestsData` lists colleges with no status, so it is interest, never a commitment.
- **FieldLevel** (`fieldlevel.com/app/profile/<first.last>/volleyballwomen`): 140 addresses at six schools, four
  live, none showing a school or class year in the served HTML; stopped.
- **Club registry.** ncva.com has no public club directory, so the candidates were the 84 club codes of the NCVA
  2025-26 Girls Power League points tables (15s to 18s), then every club a player's page names. Records were
  written from the clubs' own sites. With web search rationed, sites were found by guessing addresses; about 20
  Power League clubs' sites were not found. Same-named clubs elsewhere were ruled out by reading them (Pulse in
  Anaheim, Omni in Arizona, Prism in Washington, Prime in Orange County, Empire in Kansas; six Apex clubs in other
  states and Canada). Hudl's team location told which club of a name a player's entry is (The Edge: Lombard,
  Illinois). `visionvolleyballclub.net` is a Texas club, not San Jose's Vision (`visionvolleyball.com`).
- **Club rosters.** Mountain View Volleyball Club's 2026-27 LeagueApps rosters are public at
  `mvvclub.leagueapps.com/clubteams/<id>/teamRoster?teamId=<id>&ngmp_2023_iframe_transition=1` (the bare address
  is a script shell); Vision's 2025-26 teams and College Bound pages, NorCal's and Legend's team pages and
  Academy's SportsRecruits list were read too. All give names without schools. Most other clubs post no roster.
  NCVA league play is not on AES.
- **Prep Dig** (`prepdig.com/player/<first-last>/`, `/team/ca/<slug>/`, `/commitments/?state=california`; plain
  curl). A player page reads "<Name> ... attends <school> in California and plays club volleyball for <club>", the
  school linked to a team page whose title gives the city; that link is what tells Mountain View from the El
  Monte school of the name. `los-altos`, `mountain-view`, `independence`, `lincoln` and `live-oak` team slugs are
  namesake schools. The commitments list needs the state spelled out and ignores `class=`; its dates are entry
  dates and are not used as a commitment's date.
- **PrepVolleyball** (`prepvolleyball.com`): the master commitment list has no high-school column; article bodies
  are paywalled but list "Players featured"; player pages show club and high school together.
- **College releases.** 292 athletics sites' news feeds (D1 169, D2 41, D3 70, NAIA 12): 28,317 stories listed,
  2,745 dated 2026-11-11 or later opened, 73 women's or beach volleyball signing releases, one naming a rostered
  player (Cal's). Classic Sidearm feeds hold ten stories a sport; many D2, D3 and NAIA programs had posted nothing
  by the evening of 2026-11-13. Tulane's beach release of 2026-11-12 names five signees, none ours.
- **News.** Student papers were found for 15 of the 41 schools and read through their own WordPress search and
  post feeds (6,091 posts since 2025-08-01 in one pass; 309 quoted-name queries on 20 hosts in another), with the
  Los Gatan, Gilroy Dispatch, Morgan Hill Times, Silicon Valley Voice, Palo Alto Online, Mountain View Voice and
  Los Altos Town Crier. mercurynews.com's search does not match phrases and was discarded.
- **Web search.** The session's allowance (200 calls shared by every pass, refilling slowly) ran out within
  minutes, twice. Name-by-name searches reached 104 of the 386 seniors, juniors and ungraded players; one pass ran 94 queries for 47
  more players through another engine's result pages before it was stopped. Nothing rests on a search result
  alone: every finding is a page that was then read.
- **Blocked or failing hosts.** `absolutevb.com` (Cloudflare challenge), `cupertinotoday.com` and
  `milpitasbeat.com` (403), `bhsbearwitness.com` (522), `overfelt.esuhsd.org` (certificate mismatch),
  volleyballmag.com (403). `hhsepitaph.com` answers a browser User-Agent and refuses a bare one.
- **Checking.** Every Hudl and NCSA page: a second, independent reader (303 profiles kept of 303; of the 200 ties
  first claimed from them, 1 dropped and 8 corrected, then all rebuilt from both reads). Club-roster ties: the
  second page fetched raw by the pass that confirmed them. Commitments: every quote matched against its page as
  served by the pass that found it and again at assembly. SportsRecruits and MaxPreps findings were read several
  times by one reader, not by a second.

**Round of 2026-11-14.** The WCAL and WBAL joined the build on 2026-11-14 (19 schools, 307 varsity rows, 92 JV rows
on MaxPreps), and the first round's name searches had stopped early. The same rules, run again by separate passes,
then assembled onto the first round's files (each new tie or profile says it is from this round):

- **Hudl**, as above, for the 19 schools: 18 matched (Notre Dame San Jose not found); 41 girls' volleyball teams at
  16 schools, 77 team-season rosters, 59 with members. Eastside's only Hudl teams are boys' basketball, Presentation
  has none, and Harker's girls rosters hold classes of 2021 to 2027 only. 257 rows matched a roster member; 208
  public pages, each fetched in two separate passes with identical parsed records; 206 kept, 2 ruled out by class
  year, 52 matches private. A name that is a nickname or another spelling (Momo for Momoko, Chin for Chinn,
  Tuipulotu for Tuipolotu) is kept when school and class year agree, and its note says so. A row matched to two
  Hudl accounts keeps the one with the later team entry.
- **NCSA through a headless browser.** NCSA's pages now load only in a browser; headless Chromium read them, one
  page every 2.5 to 4 s, no login. Two findings changed the method: a school page's "Select an athlete" list gives
  each listed athlete's exact address (`…/caitlin-brown27`), so addresses need not be guessed; but the lists are
  incomplete, and the athlete slug is global (any city/school path ending in it redirects to that athlete's own
  page, whatever the sport or state). So every named varsity and JV row at all 60 schools was also looked up by
  name: `<first-last>`, suffixes 1 and 2, and 3 to 6 only where an earlier address was someone else's. 3,377 page
  loads, no block. 89 pages kept (two runs agreeing on each; four with a name spelled differently, two ungraded
  rows on the school alone), 11 of them in another sport; 15 not linked (10 name another school, one a Live Oak
  High School in Live Oak, CA, four a class year that disagrees). The club ties come from the dated "Club
  Information" lines, as before. `hometown` is not read from NCSA: its header gives the school's city.
- **SportsRecruits** probe, as above, for the 379 named WCAL and WBAL rows (hyphen to underscore or dropped, joined
  multi-word surnames, middle names dropped): 1,747 addresses, 465 live pages, each read through the page's own
  JSON call; 45 kept for 42 players (41 name the school with its city; two rest on rule (b), Menlo Park for Menlo
  and San Carlos for Notre Dame Belmont; two keep a school whose city is misspelled or a neighbouring one). A school
  name shared by schools elsewhere (Notre Dame, Saint Francis, St. Ignatius, Valley Christian, Presentation, Mercy,
  King's Academy, Pinewood) counts only with the city. 133 live pages state a class year that disagrees.
- **MaxPreps career pages** for the 307 rows, as above: 53 claimed.
- **Prep Dig and PrepVolleyball** for every named junior, senior and ungraded row at all 60 schools, and every
  WCAL and WBAL row: Prep Dig's 19 team pages (slugs guessed, city checked in the title; `notre-dame-2` is
  Belmont's, `valley-christian-1` San Jose's, `saint-francis` Mountain View's), its player pages (`-2`, `-3` while
  the page was someone else's), and its WordPress search as a finder only (the record carries contact data that
  was not stored; every quote is from the HTML page). PrepVolleyball's player search
  (`prepvolleyball.com/player-search?field_address_administrative_area=CA&combine=<name>`) needs no login. A Prep
  Dig page whose club link goes to a Vision club in another state is not used as a club source.
- **Club records.** Absolute (San Rafael; the site answered on 2026-11-14), Club 415, Rage Westside, SF Juniors and
  Kamikaze were written from their own sites. Apex and Frisco Bay still have none.
- **College releases**, from the NCAA directory's member list for women's volleyball and beach volleyball
  (`web3.ncaa.org/directory/api/directory/memberList?type=12&division=<I|II|III>&sportCode=WVB`, each program's
  `athleticWebUrl`; D1 348, D2 288, D3 415) plus 14 West Coast NAIA sites: about 890 feeds read from 2026-11-11 on.
  72 sites answered with a bot check (Incapsula) and were not read, among them Cal, UC Irvine, UC Riverside, Nevada
  and Tulane; six volleyball signing releases were listed but not opened for that reason (Bowling Green, Florida,
  Montana, Nevada, Southeast Missouri, Syracuse). No release named a rostered player. The college records added
  (Stanford, UC Irvine, Nevada, UC Riverside, Portland) cite the NCAA directory or the college's own Sidearm page
  metadata for division and conference.
- **News**, for the 19 schools: student papers found for 7 (Harker's Aquila and Harker News, Menlo's Coat of Arms,
  Castilleja's Counterpoint, Saint Francis's Lancer, Mitty's Monarch, Crystal Springs' Gryphon Gazette), Sacred
  Heart Prep's PDF issues, Saint Francis's athletics feed, schools' college-athletes pages, Palo Alto Online, The
  Almanac, the Mountain View Voice, Cal-Hi Sports and Bay Preps Insider. The other schools' news lists are drawn by
  script and gave no stories; the San Mateo Daily Journal (403), Los Altos Town Crier and SF Examiner (429) were not
  read.
- **Web search** by name: every senior at the 60 schools, 40 of the 271 juniors, no ungraded row; one standard
  query per player. Nothing rests on a search result alone.
- **The commitment round of 2026-11-25** covered all four builds and is described in §1.15. For volleyball it found
  Sophia Giles (The King's Academy) signed with Santa Clara in softball, from Santa Clara's own release of 2026-11-11
  ("Sophie Giles … The King's Academy", with her All-WBAL volleyball season); the 2026-11-22 round's exact-name match
  had missed the nickname. Prep Dig, PrepVolleyball, Vision and the other 35 club sites gave nothing new.
- **The commitment round of 2026-11-22**, over the 876 varsity rows and 473 JV players of all 60 schools, in five
  passes, every finding re-read at assembly. Sites that refuse a plain request were read in headless Chromium under
  its ordinary identity where it was shown the page (no CAPTCHA, login or paywall passed). *Found:* Stella Broshear
  (Mitty, class of 2028) to Loyola Marymount in beach volleyball, medium: Vision's College Bound page lists "Stella
  Broshear 16G, OH 5'10" LMU (Beach)" under its class of 2028 and names no school, and Prep Dig's page
  (`/player/regina-stella-broshear/`, missed by the `<first-last>` probe and found through Prep Dig's own search)
  ties her name, class and Vision to Archbishop Mitty; no one page states it all, so it rests on the name, the
  class and the club she is already tied to, as field hockey's club-table matches do. Eileen Pfeffer is `signed`:
  Nevada's release of 2026-11-11 ("Nevada Volleyball announces 2026 national signing day class") names her with
  Saint Ignatius College Preparatory. New sources: the Mercury News' story of 2026-11-07 for Chayse Courtney (its
  deck, "Stanford-bound junior star", and a photo caption naming her; the body is subscribers' text and is not
  quoted, nor the headline, which the page's address repeats and `assert:copy` would read as a leak), Vision's lines
  for Maura Hambly and Aanya Hotha. *College releases:* 1,070 athletics sites (356 Division I, 265 Division II, 431
  Division III, 18 NAIA), 950 with a parsable feed, 13,739 stories of Nov 10 to 22 opened and matched, 1,009 with
  signing titles, 139 of the 141 women's and beach volleyball signing releases opened. Cal's and Nevada's name
  their players; Penn, Cal Poly (indoor; its beach release of Nov 16 names five others), Hamilton, UC Riverside and
  Portland had posted none; no posted release omits a listed player. 76 sites refused and were not read; Santa
  Clara's answered a bot check after eight pages, so its volleyball signing story of Nov 11, its beach volleyball
  story of Nov 16 and its other sports' signing stories went unread. *Lists:* Prep Dig's California list (163
  rows, one new since Nov 13), team pages for 58 schools (none for Lincoln or Notre Dame San Jose), player pages
  probed for all 589 class-of-2027, class-of-2028 and ungraded varsity rows (132 live, 50 naming the school), 893
  posts since Oct 15; PrepVolleyball's master list (836 rows) and California database (1,050 players, 177
  committed); 36 of the 37 clubs' sites (seven through the browser), SportsRecruits' `/committed/<org>` lists for
  four clubs (first rows only); the Prep Network's softball, basketball, soccer and lacrosse lists, TopDrawerSoccer,
  MileSplit, ADVNC; the 83 linked NCSA pages of seniors, juniors and ungraded rows, in the browser (no commitment
  shown). All 17 Prep Dig, PrepVolleyball and Vision quotes in the file are still on their pages. *News:* 2,838
  posts on 29 student-paper sites (1,944 since Aug 1; new this round, The Catalyst at Notre Dame Belmont and The
  Halo Tribune at Santa Teresa), 3,887 posts of Nov 1 to 22 on 12 local sites (the Mercury News, the Embarcadero
  papers, the Los Gatan, the Gilroy Dispatch, the Morgan Hill Times and others), the Town Crier, the San Mateo
  Daily Journal and the SF Examiner by search, the 19 WCAL and WBAL schools' news and athletics pages and 35 of the
  41 public schools' home pages. The signing posts found name no rostered player (Saint Francis, Nov 12: 8 names;
  Menlo: 3; King's Academy: 1; St. Ignatius' recognition list of 19 seniors, with no volleyball player, so nothing
  there says Pfeffer signed or did not). *Web search:* 60, one each for class-of-2028 varsity players at 17 schools
  (Mitty 5, Saint Francis 5, St. Ignatius 11, Valley Christian 3, Sacred Heart Prep 5, Menlo 3, Palo Alto 5, Los
  Gatos 7, Los Altos 4, Mountain View 4, Christopher 2 and one each at six more), 12 by the list pass and 11 by the
  college pass; none found a commitment. Site searches by name: Palo Alto Online for 126 juniors and seniors at 13
  schools, the San Mateo Daily Journal for 86 at 9. *SportsRecruits:* all 94 linked profiles read twice (two show a
  commitment, both in the file); an address probe for all 512 class-of-2027 and class-of-2028 varsity and JV rows
  with no linked profile (2,673 addresses, 619 live, 23 with a commitment: 22 of older classes and one Pennsylvania
  namesake); the commits feed for program ids 1 to 112, 454 to 474 and 1,045 to 3,700 (ids 6 to 453 were read on
  2026-11-13 and 2026-11-14; 475 to 1,044 never for this build). *Not read:* the 76 college sites; subscribers' text at the
  Mercury News and the Chronicle; sfhs.com, sandsantacruz.com, STEPS Lacrosse and SwimCloud (a challenge in the
  browser too); The Bear Witness (no answer); 31 NCSA pages of freshmen and sophomores; Instagram. No student paper
  was found for 32 schools, and 208 juniors not in the file got no web search of their own.
- **Checking.** Every new profile, club source and commitment source was fetched again at assembly by a script
  separate from the passes: Hudl through `window.__hudlEmbed`, MaxPreps for the claimed flag, SportsRecruits for
  title and description, quotes piece by piece; NCSA pages re-read by headless Chromium. All agreed, except
  where a page spells the name another way (Chin, Tuipulotu, Thornton, which the notes already say; Dalessandro without its apostrophe).


**Round of 2026-12-13, the 100 teams added that day** (the PAL, the SCCAL, the PCAL, the PSAL, the AAA and the nine
CCS independents; 995 varsity and 502 JV rows on MaxPreps). The same rules and the same sources, in four separate
passes whose findings were assembled by script; every page kept was read twice, in separate runs that agree.

- **Hudl**, as above (the public GraphQL endpoint; query shapes from the fan.hudl.com bundle): 57 of the 100
  schools are on Hudl, 37 with a girls volleyball team and 32 with a roster that has members; 240 team-season rosters
  (2023 to 2026, since Hudl's season labels lag; the class year decides), 3,324 member entries. 437 name matches for
  389 rows, 363 public pages; 315 linked (one page per player), and 4 soccer pages already linked that also show
  the school's volleyball team now count for volleyball (Alexa Tajeldin and Payton Dorsey, Capuchino; Sienna Cooper,
  Pacific Grove; Ella Dewig, St. Francis Watsonville). Two Design Tech rows, Sonia Teismann and Sonya Koltun, carry
  a `rosterBehind` grade conflict: their pages, on the school's team, state the class of 2027 against MaxPreps' grade
  11. Refused: 10 class years that disagree (5 seniors whose pages say 2026), second accounts, and Brennecke Daley
  (Stevenson), whose registry class disagrees with her grade. Look-alike schools refused: Mountain View High for
  Mountain View Academy, Eastside College Prep for East Palo Alto Academy, International High School for SF
  International. Not on Hudl: 43 schools, among them every PSAL school but Design Tech and Stratford, Lowell,
  Westmoor and most independents.
- **SportsRecruits** probe, as above, for 1,466 named rows (31 have only an initial or no surname): 7,108
  addresses, 1,399 live, 862 of them volleyball; 55 linked (39 name the school, 16 rest on class year plus
  hometown; 4 on rows with no grade under the rule of the 2026-12-03 round). 548 live pages state a class year that
  disagrees with the roster.
- **MaxPreps career pages** for every varsity row (991), and the bio page of the 184 claimed or listing a club,
  each read twice: 174 claimed, 163 linked (the rest already were, or are the same career under another address).
  Abby Bedolla's and Ameryse Thatcher's claimed pages show another person's name and are not linked.
- **NCSA** in headless Chromium, one page every 2.5 to 3.2 s: 38 city pages, 92 school pages and 1,159 name lookups
  (191 live); 59 linked. Not done: the 368 JV rows by name (they were reached through the school lists only) and
  the second suffix. Aby Teferi's second NCSA page (`abysinia-teferi1` is linked) and Bella Clawson's, which names
  a Monterey Peninsula district school, are not linked.
- **Clubs** (README, "Girls volleyball: recruiting"): `pnpm compare-club-rosters:volleyball` over the kept NCVA
  copy, each cited TM2Sign roster re-read live (161 rosters, all 200), and the club lines of the pages above and of
  Prep Dig player pages. 441 ties.
- **Commitments**: Prep Dig (its California list, team pages for 73 schools, a player-page probe of 848 juniors,
  seniors and ungraded rows), PrepVolleyball's California database (classes of 2027 to 2030), about 14 clubs'
  commitment pages, 21 news sites (student papers, the Santa Cruz Sentinel, the Monterey Herald, Palo Alto Online,
  the M-A Chronicle), Cal Poly's signing release, and the players' own pages: six commitments. The colleges' records
  were read on their own athletics sites the same day; the SCAC's site and the NCAA directory answered 403.
- **Blocked or failing hosts**: aragonoutlook.org (a Cloudflare challenge), smdailyjournal.com and hightidevb.com
  (403), montereycountyweekly.com and sfexaminer.com (429); imuavbc.com, northcoastvolleyballclub.com,
  whitestonevolleyball.com and riptidevc831.com did not answer. None was retried another way.
- **Not covered**: most colleges' signing releases, student papers at most PAL, AAA and PSAL schools, name-by-name
  web searches for most of the class of 2027, Hudl's athlete search for players at the 63 schools with no Hudl
  roster, and Prep Dig for grades 9 and 10.
- **The club round (2026-12-14; DESIGN §47; README, "Club players as people").** The players of the kept NCVA copy
  whose rows no club tie cites, by club and name (4,371 over the 2025-26 and 2026-27 club seasons), looked for by
  name on their own recruiting pages:
  - **SportsRecruits**: an address probe (about 22,700 addresses, one at a time with a pause, waiting out 429s; a live page
    is one that carries a user id, since a missing profile answers 200), then each live volleyball page's own public data
    call (clubs, teams, high schools, class, commitment). 5,357 live volleyball pages.
  - **Hudl**: the public athlete search by name (the fan site's GraphQL endpoint), volleyball athletes in California, then
    each profile's own data (its teams with organization and years, class, location): 2,732 profiles read.
  - **Prep Dig**: an address probe (`prepdig.com/player/<first-last>/`, then `-2` and on), the page's "About" line
    (class, school, club) and its claim block: 755 pages.
  - **NCSA** answered every request, a headless browser's too, with a Cloudflare challenge: not read.
  - **Kept** by the rule of DESIGN §47.3, each page read a second time the same day and kept only where the reads agree:
    2,152 pages linked for 1,816 club people (1,670 Hudl, 360 SportsRecruits, 122 Prep Dig); the high schools of 619 of them (175 at schools this site covers, 444 elsewhere) and 20 commitments in `data/volleyball/club-people.json`; 70 roster rows whose pages named a covered school's player became club ties of that player (49 new, 21 grown), with 83 of their pages filed under them. Two girls who changed clubs between the seasons, each with a Hudl page naming both, are one person each (`alsoOn`). Decided by hand: 15 schools (two pages naming two schools: the later, or the one more pages name; a "Saint Francis" or "Foothill" with no town, by the club's area: Mountain View, Pleasanton), one roster row judged a school player's (Vivi Casamento of Saint Francis, Genevieve on Red Rock's roster, `ONE_PLAYER_NAMES`), and two pages left out that matched two club people of one name with no club on the page.
  - **Left for a person**: nothing: the schools two pages disagree on and the ambiguous "Saint Francis" and "Foothill" were decided by hand (above). Not linked: 258 further pages of one platform for a player who has one there (a club often makes her a Hudl account a season), and 15 pages already filed under another person.
