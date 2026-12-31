# Research log: players matched to club rosters

> A research log, kept as it was written: what was looked for, where, and what was linked or left out, round by round.
> It is evidence for values in `data/`, not documentation of the site; the rules it applied are in `docs/people/club-rosters.md`.

## Girls soccer: the rounds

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
  (`src/domain/clubs/clubs-schema.ts`), which `src/domain/players/roster-join.ts` accepts for that source only and only one year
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
  Ignatius' JV Cora Gallagher, Lauren Chow, Anna Shapiro and Zoe Shetti, SF Hawks' current-players page; the
  last was taken out on 2026-12-24, as the school's page lists her as the team's manager, not a player); ties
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
  where a 2026-27 tie at another club is current (Brooklyn Gipson's and Abby Cardenas' Vision ties; 13 more on
  2026-12-24, and one soccer tie, whose page has a newer line naming the other club). Same review:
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

## The other sports: the rounds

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

**2026-12-24: volleyball club people who are players of the school lists.** The JV lists the schools' own sites gave came
after the club round of 2026-12-14, so 23 of its club people were a second record of a player on this season's volleyball
lists (Half Moon Bay, St. Ignatius, Riordan, Aptos, San Mateo and Scotts Valley), whose own row showed no club and no
page. The name and the school are the same in each and the class year agrees or is not given; one X Team row rests on the
name and class alone. Their league-roster rows are 24 ties of the school players in `data/volleyball/clubs.json` now, their
records are out of `data/volleyball/club-people.json`, and the build moved their pages with them. Four more pairs stay
as they are, since the school player has no volleyball row this season (one graduated, two in field hockey, one in soccer)
and a tie would show nowhere, while the club team's page would lose the school and page it shows.
Two names the clubs mistyped on TM2Sign (Absolute 14 White, the last name in the first-name field too; SF Elite 18 Gold, a
stray opening quote mark) are put right by `src/domain/names/confirmed-spellings.ts`, at the read. A third, on MVVC's G 13
Pink, a whole name typed as one word, is left as the club has it: no second source spells it.

**2026-12-24: club people under another form of the school's name.** The comparison above asked for one name. 24 more club
people are players of the school lists under a short form, a nickname, a second first name or half a surname (three share
the name whole, two of them common names the earlier rounds left out). What joins each pair is a page or list that gives both names, or the
club team and number the player's own Hudl profile gives, or a row of the same club the tie already cited. 17 ties cite
the row now and seven are new, all medium; 16 pairs the name rules read as two names are in `ONE_PLAYER_NAMES`. One, on
Silver Creek's JV, is a last name alone on MaxPreps (`data/player-identity.json` `names`).
**Not joined, for the owner:** `p7882c19c62` (Lowell) and `p63bdbadd34`, whose class, positions and number agree but
whose first names no source equates; and at Soledad `p06ab7f4f1e` and `p48958f9b1d`, and `p8c1b8891bd` and `p1c2d16d848`,
class of 2029 on an 18s team, which its age group does not admit.

**2026-12-24, the 2026-27 season on the clubs' and players' own pages.** An audit asked of each tracked player whose tie
dated from 2025-26, and of each on a club list with no tie, which club the player is with now. Every page cited was read
that day: the clubs' 2026-27 lists on SportsRecruits (Academy, Vision, MVVC, SF Elite, Panda, Sand City, Marin and others),
TM2Sign's rosters, the players' Hudl and SportsRecruits pages, their Passport records, and AthleteOne's and GotSport
Rankings' soccer rosters. A club list that names no season is read as 2026-27 where its age groups fit no other: its 16s
are mostly the class of 2029, who were 15s in 2025-26.

| Sport | New ties | High | Medium | Moved to the 2026-27 team | Set to past |
|---|---|---|---|---|---|
| Volleyball | 46 | 23 | 23 | 39 | 36 |
| Basketball | 28 | 7 | 21 | 0 | 0 |
| Soccer | 22 | 10 | 12 | 0 | 0 |
| Field hockey | 3 | 3 | 0 | 0 | 1 |

- **Volleyball.** 11 of the new ties are of players on the St. Ignatius, San Mateo and Riordan JV lists whom a club person
  was a second record of; the build has moved the pages of those records to the players. `pbeebd39a49` (St. Ignatius) and a
  Red Rock player of a like name are two people (`notSame`).
- **Basketball.** Bay Area Tar Heels (San Jose), which had no city before, has a record from its own site. One player on its
  2024 line (The King's Academy, JV) is not tied yet. In the rosters of The Passport one Serra row (`p809370afa3`) is a
  letter off MaxPreps' spelling, and no third source settles which is right.
- **Soccer.** `p133f2c411f` (Balboa) is current at two clubs, Palo Alto SC and SVSA, the academy that club runs. SVSA's
  roster on GotSport opens only to a sign-in, so that tie cites the kept copy.
- **Not tied:** `pc4e2c94801` and `p3e458726fc` (the list gives no class year or school), `p7b5a0ab3a5` at Academy (the
  same), `pd8c04fbb28` and `pe3d45f5d0a` (teams too old for the class), `p6b5225ca8f` (the page names another school) and
  `pfd957ab075` (the newest dated line names another team).
- **Open, for the owner:** `p8fca92c337` at Academy, `p9b4c2a92c3`, `p3bb78d108a`, `pcea4ff97b6` and `p14d5fbd551` at
  Burlingame SC (each page shows the name, the club and a team of the right age, and nothing else), and `p18ea64f43c` at
  San Francisco Elite Academy (class of 2030, on a team two years older).

**2026-12-30: the ties the weekly volleyball check still listed (issue #371).** The check listed 66 players on a league
roster with no tie to its club: BRX, Wink and others had posted their 2026-27 rosters, and the JV lists read from the
schools' own sites on 2026-12-23 brought new names. The owner asked for best judgment. Each cited roster was read again
that day, and every name is still on it.

- **Tied: 64.** 60 are new ties, all medium, 34 of them for 2026-27; four older ones cite this season's roster now. 19 ties
  of 2025-26 read past, since the player is on another club's roster this season, and three players have a past tie as well.
- **67 club people were second records** of these players. The build has joined them, with 18 pages of theirs; each page
  that gives a class year gives the school row's.
- **Kennedy Peterson** (Riordan JV) is read as the player MaxPreps had on Lincoln's varsity in 2025-26: one name, class and
  city, and Lincoln no longer lists the name. No page says so.
- **Not tied: two**, in `notSame` until a page says otherwise. Panda 14-1's Serena Wu may be Saratoga's (class of 2029) as
  well as Valley Christian's. Wink's Olivia Garcia has a common name, and plays 35 miles from Branham.
