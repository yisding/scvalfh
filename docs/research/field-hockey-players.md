# Research log: field hockey rosters and recruiting pages

> A research log, kept as it was written: what was looked for, where, and what was linked or left out, round by round.
> It is evidence for values in `data/`, not documentation of the site; the rules it applied are in `docs/data-sources/players.md`.

## Players' recruiting pages (DATA-SOURCES §1.1j)

**Players' own recruiting pages (`profiles` in `data/field-hockey/rosters-enrichment.json`; swept for SCVAL on 2026-10-02, BVAL, PCAL and MCAL on 2026-10-03, the EAL on 2026-10-04 and the 53 Southern California teams on 2026-10-06).** A second sweep on
2026-10-02 looked for each rostered SCVAL player's own recruiting profile, in two passes the same day.
It found 70 for 56 players: 37 SportsRecruits, 27 Hudl and 6 NCSA. 67 are on varsity rows; Los
Gatos' three are JV and not shown. Every non-NCSA page was re-fetched and checked **[V]** that day.
On 2026-10-03 the same rules found 29 more for 27 players: BVAL 12 for 12 (8 SportsRecruits, 4 NCSA:
Christopher 4, Gilroy 2, Leigh 3, Willow Glen 2, Westmont 1), PCAL 3 for 3 (1 NCSA, 2 Hudl: Hollister 1,
Stevenson 2), MCAL 14 for 12 (8 SportsRecruits, 6 NCSA: Tamalpais 4, University 5, Archie Williams 2,
Lick-Wilmerding 2, Convent 1). **All four leagues: 99 profiles for 83 players, 53 SportsRecruits,
29 Hudl and 17 NCSA.**
On 2026-10-04 the same rules found 33 for 29 EAL players: Chico 16 for 13 (12 Hudl, 2 SportsRecruits,
2 NCSA), Pleasant Valley 11 for 11 (10 Hudl, 1 NCSA), Davis 5 for 4 (3 SportsRecruits, 2 NCSA) and
Lassen 1 for 1 (NCSA); Bella Vista and Corning none (Corning has no players on MaxPreps). That is
5 SportsRecruits, 6 NCSA and 22 Hudl. **All five leagues: 132 profiles for 112 players, 58
SportsRecruits, 51 Hudl and 23 NCSA.** Each linked EAL page was re-read on 2026-10-04 by two
independent verifiers, one checking it against the rule and one trying to refute it, and kept only
when both kept it; the NCSA pages (WebFetch or curl) were opened rather than matched on a search
result.
On 2026-10-06 the same rules found 267 for 202 of the 842 Southern California rows: 134 Hudl, 64 NCSA,
55 SportsRecruits and 14 FieldLevel. **All six sweeps: 399 profiles for 314 players, 185 Hudl, 113
SportsRecruits, 87 NCSA and 14 FieldLevel.** On 2026-10-07 the 21 rows MaxPreps had added since (Marin
Academy's 18; Westmont's Kaylee True, Lexi True and Savannah Murdoch) were swept by the same rule: Kaylee's
and Lexi's NCSA field hockey pages name Westmont and the class of 2028 and are linked (401 for 316); no
field hockey page was found for the others (neither school has a Hudl field hockey team, NCSA lists no
Marin Academy athletes, and about 870 SportsRecruits and NCSA addresses were probed); both links were
re-read by an independent refuter. Four sweeps ran in parallel (Sunset and the independents;
City; North County; Metro), and every linked page was then re-read by two independent verifiers working
apart, a checker applying the rule and a refuter trying to break it; a page was kept only when both kept
it (269 candidates, 267 kept). By team (players linked of the team's rows, then pages):

| Team | Found | How it was tied to the player |
|---|---|---|
| Bishop's | 24 of 24, 37 (24 Hudl, 9 SportsRecruits, 3 NCSA, 1 FieldLevel) | Every MaxPreps row has a public Hudl profile on the school's 2026 varsity team; class years and jerseys agree. Seven SportsRecruits TEAMS blocks name The Bishop's School; Kate Watkins' and Leia Park's pages are linked on class year plus a California hometown. |
| Harvard-Westlake | 22 of 25, 25 (19 Hudl, 5 SportsRecruits, 1 NCSA) | Hudl's varsity, JV and Freshman field hockey teams were read in full; three players' Hudl pages redirect to fan.hudl.com and cannot be viewed. MaxPreps lists Téa Hunnius twice (Téa, Tea) and Sasha Leibzon twice (Sasha, Alexandra), the second rows created 2026-10-06: each page is linked on the row whose spelling it uses (Sasha's two rows are one person here since 2026-12-24). Five of the Hudl pages were gone when read on 2026-12-24 and are no longer linked. |
| Torrey Pines | 13 of 25, 24 (12 Hudl, 6 SportsRecruits, 3 NCSA, 3 FieldLevel) | Hudl's team roster; nickname pages (Vicky, Emme, Izzy) name the school. |
| San Dieguito Academy | 16 of 17, 18 (16 Hudl, 1 SportsRecruits, 1 NCSA) | The Hudl pages carry only the grade in the display name ("Ella Rennie 12"), no class year; the rows have no grade, so school and sport carry the link. Ten of the Hudl pages were gone when read on 2026-12-24 and are no longer linked. |
| University City | 13 of 21, 16 (12 Hudl, 3 SportsRecruits, 1 NCSA) | Seven more rostered players' Hudl profiles are private. |
| Chaminade, Bonita | 12 of 20, 13; 9 of 16, 9 | Hudl team rosters (Chaminade's entries dated 2022). Bonita's rows have no grade; Melony Hoffman's Hudl page is not linked (below). |
| La Jolla Country Day, Vista, Valley Center, La Costa Canyon, Mission Hills, Escondido | 9, 7, 5, 5, 6 and 5 players | Hudl team rosters (17 La Costa Canyon, 7 Vista and 2 Escondido profiles are private), NCSA school pages, FieldLevel organization rosters (Vista). |
| 23 other teams | 1 to 4 players each | Mostly NCSA and SportsRecruits pages that name the school. |
| Glendora, Mira Mesa, Point Loma, Canyon Crest Academy, Sage Creek, Olympian, Otay Ranch, Hilltop, Southwest | none found | |
| Chaparral, Fountain Valley, Marina, Newport Harbor, Fallbrook, San Pasqual, Bonita Vista, El Capitan | no MaxPreps rows | |

Southern California differences, all **[V]** on 2026-10-06:
- **NCSA** answered curl with a Cloudflare 403, but headless Chromium passed the check, so every NCSA
  page was opened (about 6,400 slug probes over the four sweeps, plus the schools' "Field Hockey
  Athletes" lists). Canyon Hills' NCSA page files players under "Serra High School (San Diego)", the
  school's name before its 2021 rename (Rylie Storm's own page says "Canyon Hills (formerly Serra)
  High"); Chaminade's says "Chaminade Preparatory High School, Canoga Park", where MaxPreps says West
  Hills.
- **SportsRecruits** has no school organization page for any of the 53 schools (several hundred slugs
  guessed); about 13,800 athlete addresses were probed, and every linked page was rendered in Chromium
  for its TEAMS block, which is where most of them name the school.
- **Hudl** was read through its public GraphQL endpoint: every season of every field hockey team of
  every school. Many profiles are private (`Page Not Found`), and an import leaves duplicates; one is
  linked per platform. A Hudl page whose headline team is another sport is linked when its Team History
  holds this school's field hockey team. Two Patrick Henry pages show only a 2020 team.
- **FieldLevel**: organization rosters are public for eight North County schools, and 14 profiles were
  linked from them and from guessed addresses.
- **A hometown with no state is not California** (the NorCal precedent, Chloe Arwin): Alexis
  Andersen's SportsRecruits page (class of 2028, "Thousand Oaks", no school) is not linked. Nor is
  Melony Hoffman's Hudl page: its Bonita field hockey entries run from 2020 with no class year, and its
  only class year (2028) is on a volleyball club team, so the refuter could not confirm it is the
  current player.
- **A class year that disagrees is not linked**: Isabella De Haro (Bonita), Emily Tracton, Olivia
  Sullivan and Addison Honeycutt (Chaminade), Emily Burgon (Eastlake), Chloe Angstead (Del Norte),
  Riley Hill (Patrick Henry), five La Jolla Country Day Hudl pages, and the Hudl pages of Ava Hauer and
  Lola Van Dyke (Torrey Pines; their SportsRecruits and FieldLevel pages agree and are linked).
- **Rows with no grade** (316 of the 842): a stated class year of 2027 to 2030 is accepted, and the note
  says so.

| Team | Found | How it was tied to the player |
|---|---|---|
| St. Ignatius | 23 SportsRecruits (every rostered player), 13 Hudl | The school's SportsRecruits team page (`nfhca.sportsrecruits.com/organization/stignatiuscollegepreparatorygirlsfieldhockey`) links all 23; class years and numbers agree. About 14 are bare team-created pages. The 13 Hudl profiles carry the school's varsity field hockey team (SICP Women's Field Hockey Varsity, Hudl team 409165); several list soccer first. |
| Saratoga | 9 Hudl | Created from Saratoga's 2024 varsity team (Hudl team 777233, ids 24030203-24030221). They name school and sport but no class year; all 9 players are juniors or seniors now. Six of the pages were gone when read on 2026-12-24 and are no longer linked. |
| Los Gatos | 1 NCSA, 5 SportsRecruits (3 JV) | Lizzie Moorehouse's NCSA profile is under the legal name, Mary Elizabeth; the SportsRecruits bio gives Lizzie as the name used. |
| Mitty | 3 SportsRecruits, 1 Hudl | Each page names Archbishop Mitty. |
| Saint Francis | 3 SportsRecruits, 2 NCSA, 1 Hudl | Each SportsRecruits bio names Saint Francis. NCSA lists Genevieve (Evie) Ferrini, and Aadya Kumar (the roster's Aadya Shivan Kumar; position and height agree). The Hudl profile is on SFHS Girls Varsity Field Hockey (team 26559). |
| Santa Clara | 3 Hudl | Created from Santa Clara's varsity field hockey team on Hudl (ids 23923742-23923757); no class year. The block's other names are not on the roster. All three pages were gone when read on 2026-12-24 and are no longer linked. |
| Los Altos | 1 NCSA, 1 SportsRecruits | |
| Homestead, Palo Alto, Lynbrook, Fremont | 1 NCSA; 1 NCSA; 1 SportsRecruits; 1 SportsRecruits | The Lynbrook and Fremont pages name no school: matched on class year plus hometown (Cupertino, Sunnyvale). |
| Cupertino, Valley Christian, Presentation, Monta Vista | none found | |
| EAL: Chico | 12 Hudl, 2 SportsRecruits, 2 NCSA (13 players) | The 12 Hudl profiles are on Chico High School Girls Varsity Field Hockey (Hudl team 694691), whose roster was read in full; jerseys agree where the page gives one. The school's SportsRecruits team page (`organization/chicohighschool_fieldhockey`) links two athletes, Olivia Council and Evie Nielsen (under the slug `evelyn_nielson`). The two NCSA pages name Chico High School. |
| EAL: Pleasant Valley | 10 Hudl, 1 NCSA | The Hudl profiles are on Pleasant Valley High School Girls' Varsity Field Hockey (Hudl team 244269), the 2026 import, all class of 2027 or 2028 and Chico, CA; three show a nickname (Addy, Emmy, Libby). Ruby Wantt's NCSA page names the school. |
| EAL: Davis | 3 SportsRecruits, 2 NCSA | Amelia Zedonis' and Kira Kelly's bios name Davis High School; Kate Loscutoff's page names no school and is linked on class of 2027 plus Davis, CA (her NCSA page names Davis Senior High School). Maisy Martin's NCSA page is not on NCSA's Davis school page. |
| EAL: Lassen | 1 NCSA | Brylee Leslie's page names Lassen High School, Susanville, CA. |
| EAL: Bella Vista, Corning | none found | Bella Vista's only near matches are another class year (Rosy Johnson) and lacrosse pages (since 2026-10-12, when profiles in any sport are linked, Rylee Tabor's lacrosse page is). |

*Grades, 2026-10-12.* MaxPreps leaves the grade blank on 413 varsity rows that nothing had filled,
326 of them Southern California's. Two passes filled 249. First, MaxPreps' own pages: each row's
career page (its `graduatingClass`, and the grade of every team it lists for a dated season, in any
sport: a past season's team link carries the season, `/24-25/`) and the team's 2025-26 and 2024-25
field hockey rosters (read with `parseRosterPage` after swapping the season id it checks, matched on
`careerId`, or on the name where the page has one row of it). A grade is filled only where every such
page agrees: 136 rows (`maxpreps-career`, derived, medium). Second, the 266 still blank were looked
up on the schools' own athletics sites (a 2026-27 roster first, then a 2025-26 one carried forward),
in school papers and in local news: 113 rows, 95 from school sites and 18 from papers (Home Campus
and SportsEngine athletics sites render with JavaScript; Home Campus player pages give "Grade N").
Medium where the page is not the school's own current roster, high where it is. A story that is not
about field hockey was used only for an exact name at the same school. Where sources disagree the
grade stays blank and each is recorded under `conflicts`; a source that would make a player a
13th-grader counts as a disagreement. Every grade note ends "Added 2026-10-12." and each page is in
its team's `sources`. 164 rows still have no grade, mostly at schools whose sites list names without
grades (Mira Mesa, Mission Bay, Point Loma, Clairemont, Scripps Ranch, Greenfield) or post no roster
(San Dieguito Academy, Canyon Crest, Mission Vista, Escondido, Mt. Carmel, Live Oak).

*The 2026-10-12 probe, in every sport.* A SportsRecruits profile-address probe (the `first_last` slug
and its numbered variants, following redirects to each association's subdomain) ran for all 1,673
varsity rows: 1,355 at first, and the other 318 later the same day, after the research environment's
two-hour limit stopped the first run. SportsRecruits answers bursts with HTTP 429, so the probe ran four requests at a time with a
back-off. A page was kept when its title names the player, its class year agrees with the roster (any
of 2027-2030 for a row with no grade), and it names the school's own team or gives a hometown in the
school's own area: San Diego County (with Temecula and Murrieta), Greater Los Angeles, the Bay Area
and Central Coast, or the Sacramento Valley and north state. "Same half of the state" was too loose:
it let through a volleyball page from Agoura Hills and a soccer page from Rowland Heights for San
Diego schools. Where a player's matching pages disagree on the hometown, only those in the school's
own city were kept; the other class-of-2027 Phoebe Miller (San Francisco) was left out; and soccer,
track and volleyball pages were kept only where the club named is a girls' club (a Santa Maria
volleyball page for a La Verne school was left out). Each kept page was then re-read.
118 pages for 116 players: 91 lacrosse (all on iwlca.sportsrecruits.com, the women's lacrosse site),
15 softball, 6 field hockey that the earlier sweeps had missed, 5 soccer and 1 track and field. One
shows a commitment not yet in `data/field-hockey/commits.json`: Campbell Trocha's, to Florida Tech, now added
(§1.1j3). NCSA, Hudl and FieldLevel were not probed in other sports, because their profile addresses
carry numbers that cannot be guessed (NCSA loads in a headless browser, but its school pages list
only a few recent athletes).

*Claimed MaxPreps pages, 2026-10-13.* MaxPreps keeps a career page for every rostered player
(`careerUrl`), and a player or a parent can claim it. The roster page's `linkedAthlete`,
`linkedParents` and `accountInformation` columns are null on every row of every capture (they fill
only for a signed-in viewer), so the claim is read from the career page itself: its RSC payload's
`careerPlayerData.isClaimed` **[V]**. A claimed page also renders MaxPreps' Claimed badge beside the
name (`CareerHeaderTextBlock__StyledClaimedBadgeIcon`) and carries `career-claimed` in its ad
targeting; an unclaimed one has neither. (Corrected 2026-12-19: `isClaimed` is an *athlete's* claim only. A page a parent
has claimed answers `isClaimed: false` and renders no badge on the career page, yet its ad targeting reads
`career-claimed-parent` beside the bare `career-claimed` (an athlete's claim reads `career-claimed-athlete`), and the
roster page badges the row "Claimed profile". The rule counts a parent's claim, so every sweep reading `isClaimed` alone
missed those pages; README, "2026-12-19 (owner's report): claimed pages the earlier rounds missed".) All 1,702 rows' career pages were read (three at a time,
500 ms apart, about 15 minutes): 260 claimed on 73 teams, 1,441 not, and one, Marin Catholic's
Alexandra Schmidt, answered 403 with a redirect to a MaxPreps support article, so is not linked. The
260 are linked as `platform: "maxpreps"` profiles at the row's own `careerUrl`, with no `sport` (one
page covers every sport) and `classOf` from the page's `graduatingClass` where it has one (221). They
are the page the row comes from, so they need no name, school or class-year match to tie them to the
player; `src/store/players/rosters.ts` instead refuses one whose URL is not its row's `careerUrl`. A `classOf` they
state is still checked like any profile's: it must agree with the grade the row shows, or the file
does not load (none of the 221 disagreed; a page whose `graduatingClass` did would be linked with
`classOf: null`). 159 of the 260 players had no other
profile, so the file then held 779 profiles for 569 players. The roster shows "MaxPreps profile"
after the recruiting sites' links, and its footnote says these are claimed pages rather than matched
ones. The claim is not refreshed by `pnpm fetch-rosters`: the flag lives only on the career page, one
600 KB page per player, so re-reading it is a re-run of this sweep, not part of the roster read. (One career page, Leigh's Adriana Yam's, shows another
player's name, Ayva Garcia; it is unclaimed, so nothing is linked.) The same day each claimed page's
`/bio/` page, where the athlete's own entries live, was read too. It shows **no college commitment**
for any of the 260: `careerCollegeInterestsData` (15 players) is a list of colleges with no status,
and the 11 of the 260 already in `data/field-hockey/commits.json` show nothing there. Its club-teams block lists 33
clubs for 32 players: the 22 field hockey ties were all in `data/field-hockey/clubs.json` already, and one source was
added (Eleanor Levy's VCRD entry, made after the 2026-10-06 sweep); the 11 clubs in other sports are not
linked, as that file holds field hockey clubs only.

*The 2026-11-03 probe, in every sport.* The SportsRecruits profile-address probe ran again for all
1,673 rows: the `first_last` slug with hyphen and multi-word variants, each bare and with suffixes 1 to
12 (23,270 addresses, four at a time; 670 live, 649 pages read once men's lacrosse was dropped). Kept by
the 2026-10-12 rule, at most one per platform in each sport, and re-read by an independent refuter, who
kept every one: 30 pages for 30 players (14 NorCal, 16 SoCal), 26 lacrosse, 3 field hockey and 1
soccer. Most were live before 2026-10-12 and that probe had not linked them, among them the own pages
of six committed players (Storey Lewis' lacrosse page and Gigi Colant's, Catherine Cecchini's, Kaye
Zilinskas', Violet Potts' and Emerson Davis'); Charlotte Painter's field hockey page (Fremont) was
created 2026-10-25. Two of judgement: Josie Marvel's page is titled "Jocelyn Marvel" at the address
`josie_marvel7`, with her class, club and city; Mariposa Serrano's names Live Oak but its bio says "a
2008 goalie", read as a typo for 2028 since the page and MaxPreps say 2028. Two lacrosse pages of
2026-10-12 had moved (`abigail_wisbach` and `reagan_roach` answer Page Not Found) and are re-linked at
`_2`. Bare pages (a class year, no school or place) and namesakes in other states are not linked.
All 228 SportsRecruits pages already linked were re-read and answer; Rylie Storm's now shows a
commitment (§1.1j3). The file now holds 809 profiles for 583 players. Not repeated: the claimed-MaxPreps
read (MaxPreps answered the career pages with HTTP 403 after a few dozen, so it was stopped), and
NCSA, Hudl and FieldLevel were not probed.

*2026-11-06: NCSA's school pages, and the JV players.* NCSA's field hockey school pages
(`/field-hockey-recruiting/california/<city>/<school>/`, read through WebFetch: curl gets a bot challenge)
list each school's athletes; the 45 schools with a JV roster were read (with the right school slug: several
redirect to a namesake school elsewhere, as `st-ignatius-college-preparatory` does to Chicago; Canyon Hills is
filed under `serra-high-school`, Hollister under `san-benito-high-school1`) and matched against the varsity
and JV names, along with 25 schools' women's lacrosse pages. Each match was re-read by an independent refuter.
Linked, all field hockey and each naming the school: seven pages for varsity-file rows (Abby Scharrenberg and
Carolyn Cordoni, Saint Francis; Ruhee Bhatnagar, Monta Vista; Bintu Deen, Santa Clara; Evelyn Jaimes,
Greenfield; Evalina MacLennan, Glendora, whose page says "Evie Maclennan", class of 2027: the roster has two
Maclennan seniors, Evalina and Brielle (MacLennan on MaxPreps, Maclennan on the school's site), the page does
not say which, and the owner identified her as Evalina on 2026-11-06, which the link rests on; Colette von Klemperer, Los Gatos, a row the school marks JV, under her nickname page
`coco-von-klemperer`, whose statement gives "Colette (Coco)") and one for a JV player with no varsity-file row
(Scripps Ranch's Katie Todd, whose page and school's list say Katherine). Left out: Fremont's Charlotte Painter and Helix's Kasia
Umholtz, listed with no address that answers. The lists seem to leave out older athletes, so recall is partial.
A FieldLevel address probe (`fieldlevel.com/app/profile/<first.last>/fieldhockeywomen`, 809 addresses for the
746 JV players) found one page, a Massachusetts namesake; hyphenated names redirect to sign-in and numbered
addresses cannot be guessed. Hudl (its GraphQL search was not used) and Captain U (behind a login) were not
searched.

*The 2026-11-06 SportsRecruits probe of the JV players.* The 746 JV players the team pages list, by the
varsity probe's method cut to the addresses that pay: the `first_last` slug (and a hyphen-free one for a
hyphenated name), bare and with the suffixes 2 to 5, which hold 252 of the 261 SportsRecruits pages the
overlay links (suffix 1 holds one, 6 to 12 the other eight): 3,800 addresses, read one at a time because
SportsRecruits answered this machine with HTTP 429 for the first hour (the 2026-11-03 probe ran four at a
time). 111 were live, all read. Kept by the 2026-10-12 rule and re-read by an independent refuter, who kept
every one: 33 pages for 33 players at 13 schools, 32 women's lacrosse and one field hockey (Mission Bay's
Jayla Gerrard). Five rest on the school named (St. Ignatius' team page for Mika Nejasmich and Simone
Stiefel; the bio for Marin Catholic's Laurel and Scarlett Wu and Lick-Wilmerding's Mira Mathus), the rest on
a hometown in the school's own area. The three Los Gatos pages already in the overlay turned up too. Not
linked: men's lacrosse pages (`imlca`), pages with a class and no school or place (Anna Shapiro, Cora
Gallagher, Zoe Shetti, Emersyn Manion, Kaleigh Houghton, Kieara Reno, Nina Wimmer) or a place and no class
(Ella Gunthermaher in Fair Oaks, Bella Vista's own town), a class that disagrees (Lauren Chow, Isabella Park,
a Utah Tessa Lambert), and namesakes elsewhere, several committed. No linked page shows a commitment.
`data/field-hockey/jv-profiles.json` holds 34 JV players with a profile at 14 schools. The varsity rows were not probed
again this day.

*2026-11-13: Hudl's team rosters and NCSA's school pages, for all 102 schools.* Hudl's public GraphQL
endpoint (the EAL route below) answered without a login for every school: all 88 schools with rows were
matched to a Hudl school and every field hockey team's roster read, the current season's or, where a team
has none, its latest. Hudl's season label can be stale: Christopher's team reads 2023 and Convent & Stuart
Hall's 2022 even on profiles created in August and September 2026, so the class year, not the team's
season, ties a page to a current player. 85 public profiles not linked before were kept (77 varsity-file
rows, 8 JV players), each listing a field hockey team at the player's school, its overview naming the
school, and its class year agreeing with the roster (two give none and name the school: Christopher's
Johanna Canseco and Bonita's JV Peyton Moronez): Christopher 15, University 15, Saint Francis 13, Gilroy 9,
Valley Christian 7, Convent 5, Berkeley 5 (all on Berkeley's JV team on Hudl, four of them varsity rows),
Mitty 4, Harvard-Westlake 4 (JV), St. Ignatius 3, Bonita 2 (JV), Great Oak 1 (JV), Marin Catholic 1 and
Pleasant Valley 1. Given-name pages are linked on the school and class year (Madison McDougall, Addison
Paradiso, Alexandra Pires, Lexie Osaki for the Lexi row, London Rose Harvey). Marin Catholic's roster has
both a Lexie Schmidt and an Alexandra Schmidt row, class of 2027; the Hudl page says Lexie Schmidt and is
linked on that row only (the school's own roster lists only Alexandra Schmidt, so the two MaxPreps rows may
be one player). NCSA's field hockey school pages were read through WebFetch for all 88 schools (99 pages,
both slugs where a school has two; Valley Christian's right slugs are `valley-christian-high-school-10` and
`-7`, as `valley-christian-high-school` is Chandler, AZ, and Southwest's is
`southwest-senior-high-school`, as `southwest-high-school` is Jacksonville, NC): four more pages, each
naming the school with a class year that agrees (Samantha Brunsell, St. Ignatius; Eleanor Navarrette, Mitty;
Junali Dutta, Lynbrook; Myla McCandless, Bishop's). An independent refuter re-opened all 89 and kept every
one. Not linked: 96 Hudl roster entries whose profiles are private (Valley Christian 22, La Costa Canyon 16,
Pleasant Valley 9, and others); Hudl pages whose class year disagrees with the roster (among them four La
Jolla Country Day pages a year earlier than the rows, which may mean those grades are off, and Genevieve
Ferrini's, a year off Saint Francis' Evie Ferrini); second Hudl profiles for rows that already link one;
NCSA listings with no profile address that answers (Dylan Powell, Maggie Magnano, Brooklyn Barnard,
Charlotte Painter, Kasia Umholtz); and 16 FieldLevel pages from an address probe of the 1,688 varsity rows
without one (`/fieldhockeywomen`, 1,773 addresses), which give a hometown but no class year or school.
The same day every linked SportsRecruits profile (294, varsity and JV) was re-read: all answer, and one
now shows a new commitment (McKenzie Rackleff's, §1.1j3). The SportsRecruits address probe was not
repeated. The same day's roster refresh put six JV-list players on their varsity rosters, Berkeley's Sage Murphy
among them, so her Hudl page is on her varsity row: the overlay then holds 903 profiles for 634 players (78
Hudl and 4 NCSA from this sweep), and `data/field-hockey/jv-profiles.json` 35 JV players at 15 schools (7 Hudl from it).

*2026-11-13: a search of four schools.* Sobrato, Cupertino, Lynbrook and Homestead (116 players: 72 varsity
rows, among them the 20 Sobrato rows new to the roster that day, and 44 JV) were searched for recruiting pages
on every platform and in every sport: a SportsRecruits address probe (4,550 addresses, name variants and
suffixes 1 to 12; the bare live pages also read rendered, twice, under the 2026-11-13 rule, §1.1j3), every
Hudl team of the four schools in every sport for 2022 to 2026 and a Hudl name search for every player, NCSA's
field hockey, lacrosse, soccer, softball, volleyball and basketball school pages and a guessed address for every
player, and FieldLevel in eight sports. Six pages for five players were kept and re-read by an independent
refuter, each naming the school with a class year that agrees: Sobrato's Cameron Isle (Hudl and NCSA
basketball), Lynbrook's Grace Cho (Hudl soccer), Cupertino's Allenah Watkins (NCSA field hockey; NCSA's school
list leaves her out, her address answers) and Homestead's Olivia Leyton Bravo (NCSA field hockey) and Aalya Jain
(NCSA softball): 909 profiles for 639 players. Not linked: an NCSA address under Sobrato goalkeeper Kinzie
Rasley's name that serves a page headed "Regan Stuart '28" (a Sobrato field hockey goalkeeper of the class of
2028) with her name nowhere on it, which looks like a renamed account but is linked only on the owner's word;
bare SportsRecruits pages that show no school or place even rendered; a private Hudl profile. Sobrato's and
Lynbrook's Hudl field hockey rosters are empty, and Cupertino and Homestead have only football teams on Hudl.
The same search filled six Homestead grades MaxPreps leaves blank (four from Stick Together's 2025 all-league
lists, derived; two from The Epitaph's Nov 2, 2026 game review), and Lynbrook's Trishna Sinha and Sahana
Rajamani keep the school site's grade 11 on the owner's decision, Stick Together's 2025 list (which would make
them 12 and 10) recorded as conflicts.

*2026-11-16: MAX Field Hockey.* MAX Field Hockey (`maxfh.longstreth.com`) keeps an athlete page per player
(class year, position, hometown, high school, club, college commitment; the player can claim it), now server-
rendered under two addresses, `athlete/?Athlete_ID=ID-<8 digits>` and the newer `players/<slug>/`. Since this
date it is a profile platform, `maxfh` (`MAX Field Hockey profile` on the roster; a field hockey page, so it names
no sport in this build). Its California pages were read in full: the player directory filtered to CA (57 current
players and 17 in the archive), the 109 California high-school pages, and the club pages those link (19, among
them the out-of-state clubs some California players list), which gave 305 `Athlete_ID` pages and 50 `/players/`
pages. Each was matched to the varsity and JV rosters by the profile rule above and re-read the same day: 51
pages for 51 varsity players at 20 schools (45 `Athlete_ID`, 6 `/players/`), 960 profiles for 640 players in all
(Tamalpais' Chloe Arwin had none). Every page but one names the school with a class year that agrees; Samantha
Brunsell's is tagged with the Chicago St. Ignatius (`(IL)`), a mislinked school record (§1.1j2 notes the same
slip), and is linked on class of 2028 plus her San Francisco, CA hometown and the San Francisco club. Six pages
give another form of the name and name the school (Eva Jo Allen, Francine Lemieux, Lala (Laura) Pellegrino,
Samantha Lee, Sammy Ippolito, Abigail Scharrenberg). Not linked: a Sophia Smith of Chicago (class of 2028, as
Mission Hills' Sophia Smith is, but St. Ignatius (IL) and Rise); California players at schools not tracked here
(Moorpark, Dougherty Valley, the Lycée Français) or at boarding schools out of state; archived graduates. The
three JV-list matches (Huntington Beach's Sarah Moniak, University City's Lala Pellegrino, Harvard-Westlake's
Margaux Schlumberger) are players also on their varsity rows, where the pages are linked.

*2026-12-13: grades from Hudl's team rosters.* For the varsity rows still ungraded (141 at 23 schools), every
field hockey team of each school on Hudl, at every level and in every season, was read through the public GraphQL
endpoint (`school(internalSchoolId){teamHeaders}`, `teamHeader{seasons}`, then the fan pages' own roster query,
`roster(input: {teamId, seasonId})`, whose rows carry `graduationYear`; one request a second), and each row was
matched by name to its own school's Hudl entries. Each cited roster page (`…/team/<id>/<slug>/roster?ss=<year>`)
was then opened in headless Chromium and showed the same names and years. 26 grades, all kind `hudl` in
`rosters-enrichment.json`: **San Dieguito Academy 16** (high, not derived: the coach's 2026-2027 roster on Hudl
team 911424 puts each player's grade, 10, 11 or 12, where a last name goes and gives no class year; the eight
marked 12 are on MaxPreps' 2026-27 roster, entered 2026-08-13, and Ella and Maya Rennie's SportsRecruits class
years agree), **Berkeley 1** (Sage Murphy, class of 2029 on the school's 2026-2027 JV team, 893034; medium; Hudl's
class years agree with MaxPreps' grade for the seven other Berkeley players it lists) and **Newport Harbor 9**
(class years on the team's 2025-2026 roster, 756723, its latest; derived, medium). Newport Harbor's players are on
the team site's own list (`otherRosters` `listed`), which no MaxPreps row backs, so the overlay's per-row records,
joined on a MaxPreps athlete id, cannot hold their grades: since this date a team's `listedFills` records a grade
another page gives for a player of that list, by the list's own name (`src/store/players/rosters.ts` `ListedFillSchema`,
which refuses a name the list does not have), and `pnpm build-players` reads it as the overlay's grade for her
(`src/ingest/player-registry/registry-sources.ts`): it fills only a blank, as every overlay value does. Not filled: Newport
Harbor's Jillian Becker (Hudl lists her twice, class of 2026 and of 2027), and Harper Morris and Teagan Joob,
whose linked NCSA pages give another class (2029 against Hudl's 2028; 2028 against 2027), so the sources disagree
and the grade stays blank. Most of the other schools' Hudl rosters are empty (Los Altos in all ten seasons since
2017, Canyon Crest, Mt. Carmel, Archie Williams, Thousand Oaks, Point Loma, Leland, Greenfield, Mission Vista) or
name none of the ungraded players (Escondido, Live Oak, Helix, Rancho Bernardo), and Homestead, Los Gatos, Redwood,
Salinas, Westview, Granite Hills and Glendora have no field hockey team on Hudl. Gotchas: a Hudl team's seasons
share members, so one roster entered once shows under every season it is attached to (San Dieguito's 16 under
2025 and 2026 alike), and one name can be two entries with two class years; a class year is read only where
every entry of the name agrees. 115 varsity rows have no grade after this round.

Gotchas, all **[V]**:
- **NCSA** (`ncsasports.org/field-hockey-recruiting/california/<city>/<school>/<first-last[N]>`)
  answers curl and WebFetch with a Cloudflare challenge (403, "Just a moment..."). Its six
  profiles were matched on the search result alone: the title, the school in the URL path, and the
  class year in the result summary where it gave one. Several schools have two NCSA school slugs: Los Altos
  (`los-altos-high-school1` and `los-altos-high-school-los-altos`), Fremont
  (`fremont-high-school-sunnyvale` and `fremont-high-school6`) and Monta Vista (`monta-vista-high-school`
  and `monte-vista-high-school-cupertino`). Every other field hockey profile the searches surfaced
  under these schools belongs to a graduate or someone not on the roster.
- **SportsRecruits** answers a missing athlete with HTTP 200 and the title "Page Not Found". A slug
  (`first_last`, `first_last2` …) is shared across sports; field hockey profiles redirect from
  `my.` to `nfhca.sportsrecruits.com`, which is stored. The body loads client-side, so the evidence
  is the title, meta description and JSON-LD. Bare "11v11 Roster Member" pages show a class year
  (sometimes a position) and no school or state; about a dozen such pages whose name, sport and
  class year agree with a rostered player (Saint Francis, Los Altos, Mitty, Palo Alto,
  Presentation, Fremont) were **not** linked.
- **Hudl** profile ids are numeric and cannot be guessed. A profile lists every team the athlete is
  on, but its meta description names only one (often soccer or basketball), so what was checked is
  the page's team list: a team with `sportName: "Field Hockey"` at this school. Profiles created
  from one team's roster import have consecutive ids, so scanning the ids around one known profile
  found teammates (St. Ignatius, Santa Clara); Mitty's and Saint Francis's did not cluster.
  **FieldLevel** profiles are mostly behind a login. Gabby Moll's SportsRecruits and FieldLevel pages give Los Altos, CA, not Homestead, and the
  roster has no class year to check, so only the NCSA profile (under Homestead) is linked.

EAL differences, all **[V]** on 2026-10-04: the six teams hold 95 players on `data/field-hockey/rosters.json` (Bella
Vista 19, Chico 20, Corning 0, Davis 19, Lassen 15, Pleasant Valley 22).
- **SportsRecruits** was probed for every player on `my.sportsrecruits.com/athlete/<first_last>` (suffixes
  1-7 and name variants, about 1,200 slugs). Chico's school organization page
  (`organization/chicohighschool_fieldhockey`) is the only one that exists for these schools; it
  links Evie Nielsen under a misspelled slug (`evelyn_nielson`) that a name probe misses.
- **NCSA** answered WebFetch, not curl (a Cloudflare 403), and WebFetch rate-limited at about 60
  requests, so lookups were paced. Every hit was checked on the page for sport, school and class
  year: slugs resolve by name whatever school is in the path, and same-name pages are common
  (wrong-sport or wrong-person pages for Liberty Wilson, Ava Knight, Emma Horsley, Bree Pedersen,
  Addyson Gallagher, Emerson Harris, Kira Kelly and Emily Barker were rejected).
- **Hudl** was read through its public GraphQL endpoint (`hudl.com/api/public/graphql/query`, found in the
  fan.hudl.com bundle): school, team and season rosters list every team member, so profile ids did
  not have to be guessed. A profile can be **private** (`hasPublicProfile` false; `/profile/<id>`
  returns "Page Not Found"): 13 current Chico and Pleasant Valley players are on the team rosters
  and cannot be linked. A team import also leaves older duplicates (no class year, or an earlier
  season) beside the current profile; one per platform is linked, the one with a class year and the
  2026 team. Bella Vista and Davis have a Hudl field hockey team with an empty roster, Corning's
  rosters are empty, Lassen has no field hockey team there, and three Bella Vista players' Hudl pages
  (Audrey Janeway, Morgan Cimino, Rylee Tabor; four profiles, as Audrey Janeway has two) carry
  lacrosse only.
- **A class year that disagrees with the roster grade is not linked, even on a page that names the
  school:** Zolie Judge (Chico; Hudl says 2027, the roster grade 11 = 2028, so the MaxPreps grade may
  be wrong) and Sienna Davids (Chico; Hudl says 2026, roster grade 12 = 2027). Other not-linked pages: Rosy
  Johnson (Bella Vista; SportsRecruits says Rose, class of 2030, no school) and Emily Barker (Lassen;
  2027, no school); lacrosse pages for four Bella Vista players; Olivia Council's track and field page.
- **FieldLevel**: 97 guessable addresses (`fieldlevel.com/app/profile/<first.last>/fieldhockeywomen`)
  were all "Page Not Found", and its listing pages are client-rendered, so none is linked.
- Recall is partial: a SportsRecruits page under an unrelated slug with no school page, an NCSA page its
  school page does not list (Maisy Martin's is not on Davis Senior's) and a FieldLevel profile with a
  numeric id could exist and not be linked; NCSA slugs with a suffix of 2 or higher were not tried.

BVAL, PCAL and MCAL differences, all **[V]** on 2026-10-03: NCSA pages answered WebFetch there
(not curl), so those profiles were read rather than matched on a search result, but NCSA slugs
resolve by name whatever school is in the path, so sport, school and class year were checked on
every hit. Teya Halali's SportsRecruits page (Westmont) is linked: it says class of 2029, Campbell,
CA, and a 2026-27 sophomore is class of 2029 (it was first left out on a miscounted class year).
Not linked: Adriana Yam (NCSA page is women's ice hockey, class of 2029), Julia Ahlstrand and Sofia
O'Riordan of Convent (class year disagrees), Chloe Arwin (a SportsRecruits page that names no school and
no state, only "Mill Valley"; dropped because it meets neither linking condition), and bare pages
with no school or hometown. SportsRecruits `nfhca.`
pages are client-rendered: the evidence is the title and meta description (class year, position,
hometown or school), and a missing athlete returns "Page Not Found". Hudl for BVAL and MCAL yielded
nothing (a Tamalpais team import, ids 18517700-18517876, holds only graduates); Stevenson's two
profiles carry Stevenson School's varsity field hockey team (Hudl team 284842).

**Recall is partial.** NCSA can only be found through search, and its pages cannot be fetched, so
a profile the search index does not surface stays unfound. Every school got NCSA sweeps by school,
class year and position. A name search (NCSA and Hudl together) ran for nearly every varsity player
on all 15 SCVAL teams (a few who already had a link were skipped; JV rows, which the page does not
show, were not searched). Every player on every roster was looked up directly on SportsRecruits;
FieldLevel lookups covered six teams. An NCSA or Hudl profile for anyone else could exist and not be
linked. The 2026-10-03 sweep's recall is lower. BVAL: SportsRecruits was looked up directly for every
player; NCSA directly for every Leland and Live Oak player but, for Willow Glen, Christopher, Gilroy,
Westmont and Prospect, only for juniors and seniors (freshmen and sophomores there, and Branham and
Leigh beyond their school pages, were not checked). PCAL: every `nfhca.sportsrecruits.com` lookup
returned "Page Not Found" under name variants (hosts cannot be searched), NCSA surfaced one
current player, and Hudl was found only by scanning ids around known Stevenson profiles. MCAL: web
search surfaced no Hudl field hockey profile for a current roster. A profile for anyone else could
exist and not be linked. Like the first sweep, this one is research, not a script.
The EAL sweep (2026-10-04) had the broadest recall of the three: every one of the 95 players was
looked up directly on SportsRecruits, Hudl was read from the teams' own rosters, and NCSA was
looked up directly for every player on five teams (Corning has none) after the school pages;
a profile outside those routes could exist and not be linked. The Southern California sweep
(2026-10-06) matched it: every row was probed on SportsRecruits, NCSA and FieldLevel and every school's
Hudl rosters were read; CaptainU and personal sites were barely covered, and a private Hudl profile or
an NCSA slug with an unguessed nickname stays unfound.

## Partial rosters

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
