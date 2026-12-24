# Research log: girls soccer and boys basketball

> A research log, kept as it was written: what was looked for, where, and what was linked or left out, round by round.
> It is evidence for values in `data/`, not documentation of the site; the rules it applied are in `docs/data-sources/players.md` and `docs/people/`.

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
to accept them. A grade conflict in the overlay may now be marked `rosterBehind` (`src/domain/players/roster-overlay-schema.ts`:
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
  careers, and BVAL's box scores were read again so the #12 line is Naol Benti's (MaxPreps' football and 2025-26
  basketball rosters show the two careers the other way round, so neither career page is linked since 2026-12-24); Hollister's Rudy Lopez Jr. and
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
  round a `rosterBehind` grade applies to that grade too (`src/ingest/player-registry/team-rosters/`). Not linked: seniors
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
  her linked volleyball one. The career MaxPreps has on two Palo Alto volleyball rows (`q6d0irhkaq155`) is `pa3def23eb3`'s, as
  MaxPreps' 2025-26 rosters show, so `pacf809f09b` has no page on it (corrected 2026-12-24).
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
  the other two were first left at MaxPreps' grade for want of a second page, and are marked `preferred` too
  (2026-12-24): MaxPreps' own 2024-25 and 2025-26 rosters agree with the list for p9aa8678f99, and its 2025-26 roster for
  p467e348968.
  Five rows are marked `rosterBehind` on the player's own Hudl page: Gemma Del Ben (Woodside) and
  Brennecke Daley (Stevenson) in soccer, Johanson Wu (Lynbrook), Rex Labatt (Menlo) and Lorenzo Gueco (San Mateo) in
  basketball. The Lynbrook mark was taken off on 2026-12-24: the school's own player page gives grade 10, as MaxPreps
  does, against the Hudl page alone. 13 claimed MaxPreps pages recorded with last season's class year now carry the one the page shows.
- **Recruiting pages: 341 for 334 players** (283 Hudl, 33 NCSA, 23 claimed MaxPreps career pages, 2 SportsRecruits);
  259 of the players had none. By roster: basketball 115 varsity, 60 JV and 101 freshman-list players, soccer 30
  varsity and 2 JV, volleyball 17 and 4, field hockey 5 varsity. Hudl's public rosters for the schools' teams in the
  four sports and NCSA's athlete lists were read whole and matched by name and class year. Six NCSA pages name another
  school and are linked as likely the player's, each note saying why (Makena Reeves, Lizete Quintero, Solcamila
  Rangel, Ciara Daly, Bronson Gulley, Barbara Armenta). Not linked: private Hudl pages, pages whose class year
  disagrees, and four claimed MaxPreps pages that show another name. Three more such pages, linked on 2026-12-19 (two at
  Priory, one at Cristo Rey San Jose), were taken out on 2026-12-24: each names an earlier player of the school. Seven more
  went the same day (Priory 2, Carmel 2, Alisal, Palo Alto and BASIS Independent Silicon Valley), because MaxPreps' own past
  rosters have the career under another player (`data/player-accounts.json` `notes`). Two more (Overfelt soccer, Yerba Buena
  basketball) went the same day: one page is headed with another student's name, the other is a graduate's of the same name.
- **Club ties: 20 new for 17 players, 2 raised to high, 1 lowered to medium** (each sport's `clubs.json`, last note).
- **One commitment:** Lila Latta (Carlmont) to Bryn Mawr, soccer, from the player's own SportsRecruits page. Every
  linked SportsRecruits page of the classes of 2027 and 2028 was read again, with twelve public commitment lists;
  nothing else was new.
- **Left open:** spellings that differ between Hudl and MaxPreps with no third source (Kaminmura and Kamimura, Cattlemore
  and Cattermole among them). St. Ignatius' two basketball players a letter apart are two people, each with a bio on the
  school's site and a Hudl page (`notSame`, 2026-12-24), and Seabron is right: the school's own page writes it so.
  Vasudevan and Meighen were settled on 2026-12-24 by MaxPreps' own earlier rosters, which write them as Hudl
  does (`data/player-identity.json` `names`).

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

**2026-12-24: what an audit of the player records corrected, all four sports.** The club ties are in
[the club rosters' log](club-rosters.md). Every page was read that day.

- **Classes.** Five rows show another grade than before. Westmont field hockey `p5dfed01aaf` is a junior (BVAL's own lists and
  the school paper), Homestead volleyball `p8ed3da77e0` a junior (MaxPreps' 2025-26 roster and a Hudl page) and Santa Cruz
  volleyball `p939e745cb3` a junior (MaxPreps' 2025-26 roster). Hollister `p11dd1f5672` and Sobrato `p1b2c4b1d1e` lose their
  `rosterBehind` mark, as earlier rosters agree with MaxPreps' grade and the one recruiting page is a year off; the page
  keeps its link with no class. Seaside `p7cacbb606d` and Woodside `pe7e56ea806` stay corrected, on Hudl as well as MaxPreps'
  earlier rosters. Open, for the owner: Piedmont Hills `p1c8fe64fb2`, whose MaxPreps career page, SportsRecruits page and
  league roster say class of 2028 and Hudl 2027.
- **Commitments.** Three soccer commitments are signed now, on the college's own release or newspapers' reports:
  `p3610d15281` (Crystal Springs) with UC Santa Barbara, `p5fb9ab4853` (Rancho San Juan) with Stanislaus State and
  `pff847840e1` (Carmel) with Minot State; the last two rested on the club's post, medium, and are high. `p4af3977e29` (Saint
  Francis) gains the school's own list as a source, and `pa3def23eb3` (Palo Alto volleyball) is high, its page naming the
  school.
- **Spellings.** Three basketball names (Santa Clara, Salinas JV, MacDonald) are respelled at the read
  (`src/domain/names/confirmed-spellings.ts`), as the schools' own pages write them.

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
