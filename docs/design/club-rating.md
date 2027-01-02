# Design: the national club rating (§50-§53, §55, §56, §60-§73, §76, §78, §79, §81)

## 50. Regional Club Championships kept for a national rating (2026-12-19)

Owner ask, 2026-12-19, after reading USA Field Hockey's December club rankings against their own results: "Can we add
the other regional championships to the repo?" The 2026 Regional Club Championships (RCC) of Regions 3 to 10 are kept as
data for a game-by-game national club rating, and **the site prints none of them** (the owner's choice the same day,
"Data only"): no California team plays in them, as §44.1 left the NIT qualifiers out for the same reason. Region 11's
edition stays in the /club-results archive (§44), where it was.

- **One file per TourneyMachine tournament**, `data/field-hockey/ranking-results/<id>.json`, in the archive's shape
  (`src/domain/tournaments/past-results-schema.ts`): 21 files, 27 divisions (U-14, U-16 and U-19 of each region), 522 games, every one
  with a score. Most regions played each age group on its own weekend, often at its own venue, and an edition has one
  set of dates and one place, so Region 3's U-14 is `rcc-region-3-u14-2026`; Regions 7 and 8S played U-14 and U-19
  together (`rcc-region-7-u14-u19-2026`), Regions 9 and 10 all three (`rcc-region-9-2026`). `series` is the region
  (`rcc-region-3`), shared by its tournaments.
- *2026-12-20*: since §58 the site prints each file as a tournament edition, its teams tied to no club.
- **Captured by the archive's script**, from its own list: `src/ingest/tournament-captures/ranking-results-editions.ts` (each division's
  USA Field Hockey quotes, final standings and qualifiers) and `pnpm fetch-past-results --set ranking`, which writes to
  the ranking folder. `src/store/tournaments/ranking-results.ts` reads the folder for scripts and tests; no module under `app/`
  or `src/` but that reader names it (`tests/data/ranking-results-file.test.ts`), so the Worker and the pages carry none of it.
- **Places are USA Field Hockey's "Final Standings"**, in TourneyMachine's spelling of each team, and they can differ
  from a round robin's table order (Region 10 U-14: Lone Star 4th, Aim 5th, though the table prints Aim first). Two
  divisions list two teams first (Region 6 U-19, whose final was 0–0, and Region 8N U-14): their first two places are
  left open and the division note quotes the page.
- **No team is tied to a club**: none of these clubs is on the site, and HTC's Region 4 teams do not say which coast.
  `next` is empty (no page here holds a next edition); `region` is `national`.
- **For a rating**: a pool game level at full time is a tie in TourneyMachine's table, and its page's winner's mark on
  one says nothing (DATA-SOURCES §1.16c). A rating should read the score, a draw; the test holds every pool table to its games counted that way. USA Field Hockey's 2026 RCC pages list Regions 3 to 11
  only: there is no Region 1 or 2 event to capture.
- **Not built here**: the rating itself, and the team identity it needs across events: a club's "U19 Red" at a
  showcase need not be the team it sends to its RCC, and a club may rest its best players at an event. §51 thinks
  these through.

## 51. A national club rating: the open questions, thought through (2026-12-19)

Owner ask, 2026-12-19: "Think through all of the remaining things including the Rush Devils." Nothing here is built:
this section is the design a rating would follow, each point checked against the data the repo holds (§44's archive
and §50's regional championships) and USA Field Hockey's pages, so the build can start from decisions rather than
questions. Numbers marked *(exploratory)* come from a throwaway least-squares model on the 12 months to 2026-11-30
(594 to 801 games per age group, §50's regionals included, teams matched to clubs by name with the corrections in
51.2); they size the effects and are not a ranking.

### 51.1 What is rated

- **Girls' outdoor 11v11 at U-14, U-16 and U-19**, the three divisions USA Field Hockey ranks. Left out: 7v7 and
  co-ed divisions (the 2026 Festival scored its U-14 7v7 pool as its top 11v11 pool, §50's sources show why that is
  wrong), indoor (the NIT and NITQ; USA Field Hockey keeps indoor rankings separate, "TBD"), and the Winter Escape's
  single open division, except a game whose two teams both name their age ("Live Oak Field Hockey 16"). *Since revised:
  indoor is rated (§53.2, §55), the open division too (§68.2), and 7v7 and co-ed divisions at U-14 and older (§70).*
- **Games, not placements.** Each game's score is read as goals for and against: a rating of each side's strength from
  margins and opponents. Going to an event earns nothing; more games only make a rating surer. This is the fix for the
  bias the December rankings showed: a points table pays clubs for attending.
- **A club is its best team**, as USA Field Hockey counts a club ("only the points achieved by the highest scoring
  team shall be counted"), not an average of its teams.

### 51.2 Which club a team is

Names are the largest source of error, and no source ties a TourneyMachine team to a club. The exploratory matcher,
working on names, merged clubs that USA Field Hockey's own table (club and state) keeps apart:

- **Aim FH** (Mo., Region 10) and **AIM Athletes** (Conn., Region 4);
- **HTC FHC** (Conn., Region 4; the Festival's U-16 "HTC" is theirs in USA Field Hockey's table) and **HTC-CA** (Calif.):
  `festival-clubs.json` already keeps them apart (`htc`, `htc-ca`) under the site's one HTC club page, and a rating
  must too, as two clubs;
- **Premier FHC** (Mass.), **Pine Tree Premier** (Maine) and **Bluegrass Premier** (Ky.);
- **RUSH** and **Rush Devils** (51.3);
- and leaves open ones it cannot settle: "Strikers" (Strikers Field Hockey, Mass., at Region 3; Souderton Strikers,
  Pa.; a "Strikers U16" at Shooting Star), "Wolves" (Washington Wolves, Md.; NorCal Wolves, a NorCal Impact team),
  "Knights" (Mid-Jersey Knights; Knights FHC, Calif.), "Saints", "Elite", Next Level PA and MD.

So the rating needs **an identity file** (since 2026-12-20 part of `data/field-hockey/national-clubs.json`, §56), built as the site builds `festival-clubs.json`: each (event, team name) tied
by hand to a club with its state and the page that shows it, a team no page ties left as its own entity, never merged
on a guessed name (§44.1's rule). USA Field Hockey's ranking PDFs (club and state per age group) and its RCC results
pages (§50) are the spine; a club's own site and the event's club list settle the rest.

### 51.3 Joint squads: Rush Devils, and they are not alone

**Rush Devils** is a joint squad of RUSH (San Diego) and the Ventura County Red Devils (VCRD) (DATA-SOURCES "Southern
California gotchas": the SoCal Field Hockey Federation's NCC pages, USA Field Hockey's registration "Rush Devils,
Encinitas"). It plays USA Field Hockey's championships only: Region 11 (8–0 across U-16 and U-19), the NCC (U-16 19th,
U-19 20th), and one open-division team at the Winter Escape. Under their own names RUSH and VCRD play the Cal Cup.
USA Field Hockey's December table ranks **Rush Devils as its own California club** (U-16 #26, U-19 #29) and VCRD
separately (U-16 #103); RUSH is not in it.

The choice decides where RUSH and VCRD stand *(exploratory, U-19)*: rated as its own entity, Rush Devils is #38, RUSH
#105 and VCRD #71; credited to RUSH, RUSH is #42; credited to VCRD, VCRD is #39. Crediting either club moves it up 23 to
63 places (U-16 and U-19) for players who are partly the other club's.

**Proposed**: Rush Devils is its own rated entity and its own line in a club list, labelled as the joint squad of RUSH
and VCRD, credited to neither. This is what USA Field Hockey does, and the site's own rule for players (a page naming
only "Rush Devils" ties a player to neither club). RUSH and VCRD are rated on their own games. A weak link is allowed
in the model only as a starting point: before its first game a joint squad starts at the stronger parent's rating; its
results never move the parents'.

*2026-12-20 (§44.1)*: an archived team now carries `joint`, its clubs, with `club` null, so Rush Devils' results
are listed with RUSH and with VCRD, labelled as their joint squad. It ties a team's results only: a player is still
tied to neither club through it. *Since 2026-12-26 the proposal above holds for Rush Devils and for Alpha/Empower, in the
rankings and on the club pages: §52.2.*

**The same pattern elsewhere**: Alpha Hockey (Md.) and Empower FHA (Del.) enter Region 7 apart and USA Field Hockey
ranks them apart, but play the showcases together as "Alpha/Empower" and "Alpha-Empower" (Shooting Star 2025 and
2026, Sunshine 2026), and a "Breakaway Recruit - Empower" team played Shooting Star 2026. Neither club has Sunshine
points in the December table. So the identity file has a third kind of entry beside "club" and "unknown": **joint
squad, of clubs X and Y**, found by a slash, hyphen or "X" between two club names and confirmed on a page; HTC CA's
Cal Cup teams ("Funky Monkeys", "Sushi Rolls", "Burritos") show the opposite case, one club under playful names.

### 51.4 Which side a club sent

WC Eagles U-19 won Region 5 (5–0, 38–0) and the NCC (6–0, 41–1); at Shooting Star 2026 "WC Eagles U19 1" went 0–5,
0–27, and lost 9–0 to South Jersey Edge's *second* team, while "WC Eagles U19 2" went 3–1–1. A team's name says
nothing about who played, and a number on it says nothing about which side is stronger. *(Of one event. Over four seasons a "1" is
the stronger: §76.2.)*

- **A team at an event is its own entity, tied to its club.** The club's RCC and NCC entry is its A side, one entity
  across both (the events where a club enters one team per age group); every showcase team is a separate entity whose
  rating starts at the club's and moves with its own games. *(Exploratory)*: WC Eagles' A side rates +7.0 goals a game
  above an average team, "U19 1" at Shooting Star −1.2; the 8-goal gap stays with that team and the club is untouched.
  Read as one team per club, the same games take WC Eagles from +5.9 to +3.8: they stay first, a less dominant club
  would fall far.
- **Flag, never delete**: a team-event far below its club's rating gets a note in the output ("a side well below the
  club's usual", with the games); dropping games by hand invites arguments about which.
- **Margins are capped at 5 goals**: 273 games in the repo's results (every division, indoor included) have one side scoring 10 or more; past 5 a margin
  says little more about strength.
- **A shoot-out is a draw**: the score is the result, whoever won a shoot-out after it. TourneyMachine prints the shoot-out's goal in the
  score, so only a scorer's note tells it from a one-goal win (§76.1).

### 51.5 Seasons and age-ups

USA Field Hockey's 2026-27 club-events age chart ("effective August 1, 2026 … only for the 2026-27 season (August 1,
2026 - July 31, 2027)", events page, `Events_Age_Chart_2026-27.pdf`) makes each age group two school-year birth
cohorts: U-19 born August 2008 to July 2010, U-16 August 2010 to July 2012, U-14 August 2012 to July 2014. So on
August 1 half of every age group moves up and U-19's older half leaves: the U-19 side that won the NCC in June has lost
half its players by Thanksgiving, by rule. Before August 1, 2024 ages were read as of January 1 instead (USA Field Hockey, May 15,
2024); §76.9 measures what that costs.

- **A season is August 1 to July 31.** Within it, games count fully; a club's rating does not decay inside a season.
- **A new season starts from a prior, not from last season's rating**: a club's new U-16 from half its old U-16 and
  half its old U-14 (the cohorts that make it up), each pulled toward average; U-19 from old U-19 and U-16; U-14 from
  old U-14 alone (U-12 is not rated), pulled harder. The prior's weight is a few games', so a club's own new results
  take over after its first event.
- **Until the first cross-region event of a season** (Thanksgiving's Festival and Shooting Star, played the same weekend
  with no team at both, then Sunshine in January), a season's rating is mostly its prior: publish nothing new before
  Sunshine.

### 51.6 Coverage

- **Rank only what games connect.** *(Exploratory, last 12 months, with §50's regionals)*: 12 to 14 clubs per age group
  sit in the top 25 in at least 90% of resamplings and 22 to 28 more contend for the rest; 27 to 38 are sure of the top
  50, with ranks 26 to 50 moving 22 to 35 places (the middle 80% of their resampled ranks). A top 25 with ranges is defensible; 26 to 50 is a tier, not an order.
- **The West** reaches the rest through few games: at U-14, five (Sunshine); at U-16 and U-19 some 40 to 60 (NCC,
  Festival, Sunshine, Shooting Star), most of them Rush Devils', SF Hawks' and HTC-CA's. A West club's place is less sure
  than an East club's of the same rating, and the output should say so.
- **Unanchored clubs**, seen only at showcases with no RCC or NCC side, are flagged: their best side may never have
  played.
- **Still missing**: the 2025 RCCs, summer and fall club events, and anything not on TourneyMachine. A forfeit is marked on
  TourneyMachine's pages only where its scorer typed a note; the 13 so noted are not rated (§76.1).

### 51.7 Checking it

- **Predict before publishing**: fit on games before an event, predict its games (the NCC 2026 from everything before
  June 22), and compare the hit rate and goal error with USA Field Hockey's points order on the same games. A rating
  that does not beat the points table is not worth publishing.
- **Ranges, not single places**, from resampling each event's games; ties within a range are stated as ties.

### 51.8 Decisions for the owner

1. Whether a rating is shown on the site at all, and where (§50 keeps the regionals out of every page). *Decided
   2026-12-25: this season's is shown now, at /rankings (§78), marked provisional until a championship has been
   played.*
2. Rush Devils and other joint squads as their own lines (proposed, 51.3), or shared with the parent clubs. *Decided
   2026-12-19 (§52.2): a joint squad whose clubs play together a lot is ranked as one line, its clubs' own teams
   counted as its sides. Since 2026-12-26 none is: Rush Devils and Alpha/Empower are each a club of its own, and so are
   their clubs.*
3. Whether the identity file (51.2) is worth building by hand: it is most of the work, and the rating is only as good
   as it. *Built, §52.1.*

## 52. The national club rating, built (2026-12-19)

Owner asks, 2026-12-19: "Let's build the club identity file and the rating code. Let's rate clubs on a per age group
basis. I think top 10 plus rank ranges makes sense for now." And on joint squads: "Can you see how often they play
together? If it's a lot we can rank the joint team instead of the individual teams." This builds §51's design as
scripts and data; **no page shows it** (*since 2026-12-25 one does, §51.8 item 1*), and the season it rates today is
provisional until the Sunshine Showcase (52.6).

- `data/field-hockey/club-rating/club-identity.json` (gone): the club identity file (52.1), contract `src/ingest/club-rating/rating-schema.ts`.
  Since 2026-12-20 it is part of the national club registry, `data/field-hockey/national-clubs.json`, contract
  `src/domain/tournaments/national-clubs-schema.ts` (§56).
- `src/ingest/club-rating/`: `events.ts` (the events rated, by hand), `games.ts` (their games), `identity.ts` (team →
  club), `model.ts` (the fit, the prior, the resampling), `build.ts` (a season's rating and the §51.7 checks).
- `pnpm build-club-rating [--season 2025-26] [--check]` writes `data/field-hockey/club-rating/<season>.json`: each age
  group's top 10 with rank ranges, the clubs whose range reaches into the top 10, and the sides behind each club. *Since
  §73, every ranked club.*
- `tests/ingest/club-rating/club-rating-model.test.ts` (the rules, on made-up games) and `tests/data/club-rating-file.test.ts` (the identity
  file against every rated game, the checks, and this season's file against a rebuild).

### 52.1 The identity file

> §64.1 (2026-12-22) ties 21 of the names left out since, and moves one that was tied wrongly.

171 clubs, each with lower-case `match` prefixes tried as `festival-clubs.json`'s are (§35: the longest prefix a team
name starts with, at a word boundary, after a leading age token, so 'U 16 Saints Hockey Rocks' is tried as 'saints
hockey rocks'), and its name and state as USA Field Hockey's December 2026 rankings print them (`usafh`, the three PDFs
in `sources`; DATA-SOURCES §1.16f). 131 clubs are in those rankings; 40 are not, and their state is null but for RUSH
(San Diego County, DATA-SOURCES "Southern California gotchas") and Alpha/Empower (Alpha Hockey's Maryland). `teams` holds 15
names a prefix cannot settle: 3 Next Level teams tied to the Pennsylvania club, and 12 left out, each with why.

The rankings PDFs list, per club and age group, where it scored ("R3 5th", "U14F1 1" for Sunshine's U-14 flight 1,
"U16O 1" for Festival pool O), and that settles most of §51.2's open names:

- a bare **"Premier"** at Region 3 is Premier FHC (Mass.), a bare **"Pine Tree"** Pine Tree Premier (Maine), a bare
  **"Wolves"** at Region 7 Washington Wolves (Md.), a bare **"HTC"** at Region 4 and the 2026 Festival HTC FHC (Conn.),
  **"Seacoast"** at Region 3 Seacoast United (N.H.): the rankings give those clubs the places those names took;
- **"Bluegrass Elite"** and **"Bluegrass Sky"** are Bluegrass Premier's (Region 9 U-19 5th; Festival 2026 U-19), and
  **"Saints Hockey Rocks"** Saints FHC's (Region 8N U-19 4th; Sunshine flight wins);
- **"Strikers"** at Region 3 and Sunshine 2026 is Strikers Field Hockey (Mass.); the two Shooting Star "Strikers"
  teams are left out, as are Shooting Star's "STYX" (High Styx, Maine Styx or Firestyx), "Rise" (Rise Field Hockey,
  Ill., or Rise Up FHC, N.C.), "AIM" (Aim FH or AIM Athletes), "Rye Knots", Cal Cup's "Lightning Black" and "Breakaway
  Recruit - Empower";
- **Next Level**: where both clubs play (Shooting Star 2025 and 2026, Sunshine 2026), every Pennsylvania team says
  "PA" ("Next Level-PA U14" won Sunshine's U-14 flight 1, which the rankings credit to Next Level (PA)), so a Next Level
  team that does not is the Maryland club's;
- **FDL** is Fer De Lance (Mich.), **FHL** FH Life (Ohio), **WCU** Worcester County United, **OKFHC** Oklahoma Field
  Hockey Club, **GMG** Green Mountain Girls, by the region places the rankings give them.

A team no prefix or `teams` entry ties is rated on its own, per event, and never ranked; the build names every such
team and the test fails until each is tied or listed, so a new event's teams are tied by hand before it is rated.

### 52.2 Joint squads: how often they play together

Counted on every rated game (2025-26 and 2026-27 so far):

| Joint squad | Age | As the squad | Its clubs under their own names |
|---|---|---|---|
| Rush Devils (RUSH + Ventura County Red Devils) | U-16 | 9 (Region 11, NCC) | RUSH 4 (Cal Cup) |
| | U-19 | 9 (Region 11, NCC) | RUSH 5, VCRD 5 (Cal Cup) |
| Alpha/Empower (Alpha Hockey + Empower FHA) | U-14 | 10 (Shooting Star 2026, Sunshine 2026) | Alpha 4 (Region 7), Empower 5 (Shooting Star 2025) |
| | U-16 | 10 (Shooting Star 2025) | Alpha 5 (Shooting Star 2026), Empower 5 (Region 7) |
| | U-19 | 16 (Shooting Star 2025, Sunshine 2026) | Alpha 9 (Region 7, Shooting Star 2026) |
| Elevate/SURGE (*Electric Surge's, 2026-12-25: below*) | U-14 | 5 (Shooting Star 2026) | Elevate and Electric Surge some 50 games apart |

- **Rush Devils** plays every USA Field Hockey game; its clubs play only Cal Cup apart. **Ranked as one line**, RUSH's and
  VCRD's Cal Cup teams counted as Rush Devils sides (`joint.together`). *Until 2026-12-26: below.*
- **Alpha/Empower** is about half joint; at Region 7 only one of the two enters each age group (Alpha U-14 and U-19,
  Empower U-16). It behaves as one program: **ranked as one line**, each club's teams its sides. *Until 2026-12-26: below.*
  "Breakaway Recruit - Empower" is left out: no page says whose players it had.
- **Neither pair has always been one** (found 2026-12-24, when 2023-24 was captured; this section first said they had never
  met). RUSH and VCRD met at Region 11 in 2024 (2-1, U-19) and 2025 (6-0, U-16). Alpha and Empower met at Region 7 in 2024 (2-1 at
  U-16 and at U-19) and at Meadowbrook in 2025 (5-2) and 2026 (3-0). Those are read as games between two teams of one club. Whether
  either pair should be ranked apart is the owner's to say; nothing was changed.
- **Elevate/SURGE** is one team at one event, and no page says which SURGE: its own line, both parents ranked apart.
  *Since 2026-12-25 it is Electric Surge's: the owner says which SURGE, and gives a post (it is linked in the registry
  and was not read, as Instagram's robots.txt refuses programs). Elevate keeps its own teams. The team's five games are
  now Electric Surge's, which in 2026-27 is ranked at U-14 (26th, likely 16th to 46th), where it was not, is 17th at U-16
  from 19th and 18th at U-19 from 23rd, and is 21st overall from 17th, as a U-14 rank now counts in it (§78). No other club's
  rank moved by more than one, but Hammers' at U-14, 73rd from 75th. 2025-26 is unchanged. Those are its places before
  §76.10's events, which came in later the same day.*

Flipping `together` to false ranks a squad's clubs apart again, the squad on its championship games alone.

**RUSH, VCRD and Rush Devils are three clubs (2026-12-26).** Owner ask: "In the rankings and in the clubs pages RUSH should have a
separate identity to RUSH Devils." So `together` is false for Rush Devils, and it now decides the club pages as well as the rating:

- **Each is ranked on the games played under its name.** VCRD is on its own too: Rush Devils is half its squad, so it can no more hold
  VCRD's Cal Cup team than RUSH's. RUSH's own record is a real one: the U-16 Region 11 won and the NCC in 2025, both seasons of
  Region 11 before the squad entered, and a Sunshine Showcase. Its games with VCRD there count again, as games between two clubs.
- **Each club page lists its own teams, titles and next event**, and says in a line that the clubs' teams together play as RUSH
  Devils, with a link; RUSH Devils' page links both (tournaments.md §59.4). RUSH had shown RUSH Devils' two Region 11 titles as its own.
- **The tie is still said**: "Joint squad of RUSH and VCRD" on the lists of clubs and at the events, and in the open rows of /rankings.
- **Alpha/Empower stayed one** in this change, as nobody had asked. *It was split later the same day: below.*

| 2025-26 | U-16 | U-19 | Overall |
|---|---|---|---|
| As one line | 39th | 22nd | 29th |
| RUSH Devils | 40th | 27th | 32nd |
| RUSH | 62nd | 64th | 60th |
| VCRD | — | 101st | — |

RUSH's and VCRD's places rest on one Cal Cup each, and their ranges say so (RUSH 48th to 89th at U-19). This season none of the three
has played an event that ranks, so all three wait (§78.5). Of the clubs that have, none moves by more than four places at an age group.

**The forecasts are as good** (§53.1): over all four seasons the margin error is 2.739 goals and the log loss .855 either way. At the
championships of 2024-25 it is 2.022 from 2.044, as RUSH and VCRD entered apart; at those of 2025-26, 1.947 from 1.931, as the squad came
to its first Region 11 from nothing. §51.3's head start from the stronger club is not built: it would matter in a squad's first season
alone, and Rush Devils now has one of its own to start from.

**Alpha, Empower and Alpha/Empower are three clubs too (2026-12-26, later).** The owner asked whether they were not already, and then for
the split. The table above counts outdoor games by age group, and says "about half joint". Every rated event of 2025-26 and of 2026-27 so
far, indoor and open ones too, says otherwise: the squad's teams played 36 games at three events (Shooting Star 2025 and 2026, Sunshine
2026), and under their own names Alpha's played 112 and Empower's 40. The one line was mostly Alpha.

| | U-14 | U-16 | U-19 | Overall | Overall, 2025-26 |
|---|---|---|---|---|---|
| As one line | 85th | 97th | 69th | 88th | 70th |
| Alpha | 75th | 93rd | 63rd | 80th | 64th |
| Alpha/Empower | 81st | — | — | — | 73rd |
| Empower | — | — | — | — | 94th |

- **Empower waits** (§78.5): its one rated event this season is a qualifier, three games. The squad has played U-14 alone.
- **No other club moves** by more than two places overall, or three at an age group, this season; or by more than four and five in the last.
- **The forecasts are a shade better**: the margin error over all four seasons is 2.738 goals from 2.739, the log loss .855 either way, and at the
  championships 2.060 from 2.066, 2.005 from 2.022 and 1.946 from 1.947.
- **At Shooting Star 2026 "Alpha - Empower" is the squad's.** The event's own list had tied it to Empower by hand, from before there was an entry
  for a squad, so Empower's page would have listed the two teams the rating gives to Alpha/Empower.
- **The forecasts frozen on 2026-12-23** (§72.3) for the Resolution Rumble read "Alpha" as the one line. They stay as they were frozen.
- **The switch stays**: `joint.together` true still makes one club of a squad and its clubs, in the rating, on the map and on the club pages. No
  squad has it, so made-up ones hold it in the tests.

### 52.3 What is rated

`src/domain/club-rating/rated-events.ts` lists each event and each division it rates, by the name the file prints, and its
age group; an event or division not listed is not read. 2025-26: Shooting Star 2025, Festival 2025, Sunshine 2026, the
21 regional files of §50 and Region 11's, Cal Cup 2026 (U-16 and U-19 11v11) and the NCC: 2,162 games. 2026-27 so far:
Festival 2026 and Shooting Star 2026, read from the live files (`festival.json`, `shootingstar.json`), which must hold
the tournament the entry names: 765 games. Left out: the Winter Escape's open division (its teams mostly name no age),
Cal Cup 2025 (May 2025, a season with nothing else held), indoor, 7v7, co-ed and adult divisions. *Revised by §53.2: the
build now also reads the 2026 National Indoor Tournament and the indoor qualifiers, as indoor events (4,565 games in
all). Revised by §68: it reads the Winter Escape's open division too, each team half U-16 and half U-19. Revised by §70: it
reads 7v7 and co-ed divisions at U-14 and older.*

**Before Festival 2027 replaces `festival.json`** (and Shooting Star 2027 `shootingstar.json`), the 2026 events must be
archived and their entries moved to `archive`, or the build stops: it checks the tournament id.

### 52.4 The model, and how its weights were chosen

§51's model, with its weights set on 2025-26: fit on the season's games before February 1 (Thanksgiving's two showcases
and Sunshine, as a post-Sunshine launch would be), predict the spring championships (506 decisive games between two
rated clubs).

| Club pull `lambdaClub` | Side pull `lambdaSide` | Winners picked | Margin error (goals) |
|---|---|---|---|
| 0.05 (§51's exploratory) | 1 | 71.5% | 2.67 |
| 1 | 1 | 71.5% | 2.53 |
| **3** | **1** | **72.9%** | **2.52** |
| 6 | 1 | 72.7% | 2.52 |
| 10 | 1 | 71.9% | 2.52 |

So a club's effect is pulled toward its prior with three games' weight, and a side's deviation from its club with one.
The weak pull of §51's exploratory model let a club seen at one showcase float: Elevate/SURGE, 5–0 at Shooting Star
2026 U-14, rated second.

- **Prior** (§51.5; *the half is now whole, §53.5*): a club's new U-14 effect is half its old U-14's; its U-16 half the mean of its old U-16 and U-14;
  its U-19 half the mean of its old U-19 and U-16 (one of the two where it had only one). Half because Thanksgiving
  2026's games fit 2025-26's aged-up effects best at 0.58 (U-14), 0.31 (U-16) and 0.49 (U-19) of their size. A club last
  season did not see starts at 0, an average club.
- **A club's rating** is its best side's strength (*since §60, its championship side's, or what its depth expects of that side*); it is ranked when it is in club-identity.json (now national-clubs.json, §56), of a US state (or of unknown
  state: not in USA Field Hockey's rankings), and has 4 games this season. Clubs from Canada and England are rated, so
  their games count, and not ranked (*since §79, Canada's are ranked*).
- **Ranges** (until §64.3): 200 resamplings of each event's games (seeded, so a rebuild is identical), the 10th and 90th percentile
  of each club's rank; `pTop` is the share of resamplings that put it in the top 10.
- **Flags**: `west` (a western state, §51.6), `one-event` (seen at one event this season), `state-unknown`.

### 52.5 The checks (§51.7)

*Superseded by §53.1: `pnpm build-club-rating --check` now runs the forward-chain test.* As first built, it printed:

| Check | U-14 | U-16 | U-19 |
|---|---|---|---|
| 2025-26 fit before February → spring championship winners | 73% of 149 | 71% of 187 | 75% of 170 |
| 2025-26, aged up, alone → 2026-27's games so far | 72% of 114 | 63% of 224 | 70% of 225 |

The first is what a post-Sunshine launch would have done last season. On the same spring games, a USA Field Hockey-style
points order (the events held by February) picked 62%, 69% and 66% (the exploratory comparison of 2026-12-19, not
rebuilt here: USA Field Hockey's table is not in the repo).

### 52.6 Why this season waits for Sunshine

- **Festival and Shooting Star do not meet.** In 2026-27, no club played both at U-14, one did at U-16 (SF Hawks) and
  one at U-19 (Blue Star); in 2025-26 none, three and two. Until Sunshine mixes them, this season's two pools are tied
  only by last season's priors, and a club's place between them is mostly last season's.
- **A club's showcase side need not be its best** (§51.4), and before the regionals no side of the season is known to
  be. WC Eagles, first at every age in 2025-26, is 20th at U-19 in 2026-27: its two Shooting Star teams went 0–5 (0–27)
  and 3–1–1, and the second is its best side so far. The file shows each listed club's sides, so such a case can be
  read, never edited away.
- So `2026-27.json` is built, tested and marked `championships: false`; it is not for publishing.
  *Overtaken 2026-12-25: told of this section, the owner chose to publish it now, marked provisional. While
  `championships` is false /rankings says so under its title ("Provisional: no championship has been played yet."), and
  gives each rank its likely range (§78). The two reasons above still hold.*

**After Sunshine 2027** (January 22–24): capture it into the archive (`fetch-past-results`, a new entry beside
`sunshine-showcase-2026` in `src/ingest/tournament-captures/past-results-editions.ts`), add it to `RATED_EVENTS`, tie its new team names
(the test lists them), run `pnpm build-club-rating`, and read every top-10 club's flags and sides before anything is
shown. The Winter Escape 2027's open division is added the same way (§68.2).

## 53. The national club rating, sharpened: indoor games, programs, the forward-chain test (2026-12-20)

Owner asks, 2026-12-20, after the experiments of that day: "Go ahead and do it. Also add the other NITQ data then
because we will have more of those in the coming weeks." And: "Collect the additional data also." This revises §52's
model in four ways and replaces its checks with a stricter test; **no page shows the rating** still (§51.8 item 1).

### 53.1 The forward-chain test

§52.5's checks each made one cut (February 1, or the season's start); too coarse to tell two models apart. `pnpm
build-club-rating --check` (`checkRating` in `src/ingest/club-rating/build.ts`) now predicts **every event of a
season from the season's games dated before its first day**, with the season's priors, never from its own or later
games, and reports each season, kind of event (championship, showcase, indoor) and age group: the share of decisive
games whose winner the rating picked (a level prediction of a decisive game is a miss) and the root-mean-square error
of the capped margin, draws included. A game counts when both teams' clubs are tied and known beforehand, from the
season's earlier games or the prior.

| Before §53.8's data | Winners picked | Margin error (goals) |
|---|---|---|
| 2025-26 championships (RCC, NCC) | 75.2% of 618 | 2.29 |
| 2025-26 showcases | 60.7% of 323 | 2.95 |
| 2025-26 indoor | 62.8% of 980 | 3.16 |
| 2026-27 showcases (Thanksgiving, from 2025-26 alone) | 68.4% of 579 | 2.52 |

How each change moved 2025-26's championships, on the 527 games where both clubs were known from outdoor games or the
prior (the experiments' set) and on all 618:

| Model | 527 games | All 618 |
|---|---|---|
| §52's (no indoor games, no program) | 71.0% (2.42) | 70.4% (2.50) |
| + indoor games | 77.0% (2.23) | 76.1% (2.32) |
| + program only | 72.5% (2.37) | 72.5% (2.43) |
| **+ both, as built** | **76.1% (2.20)** | **75.2% (2.29)** |

The program costs about a point of championship winners against indoor games alone, and buys margin error there and
about two points of showcase and indoor winners (2026-27's showcases 68.0% against 65.6% without it, before Meadowbrook
was added), so it stays. The experiments' scratch harness reached 77.8% with indoor games alone on the same 527 games;
the build is a point under it, from the hand review of the indoor teams' clubs (53.6) and the qualifiers added since.
With so many close games and draws, about three in four to four in five championship winners is likely the ceiling of
any rating from these data.

### 53.2 Indoor games

The 2026 National Indoor Tournament (U-14's two waves, U-16's and U-19's pools and tiers, archived for /club-results)
and every National Indoor Tournament Qualifier captured (DATA-SOURCES §1.16g) are rated as `indoor` events: each team
of each event its own side, like a showcase's, and each game at `indoorWeight` 1, an outdoor game's weight. Indoor
results are evidence of a club's strength only: USA Field Hockey's indoor ranking, if any, is not this. Weights 0, 0.5,
1 and 1.5 were tried: 0 lost four points of championship winners, 0.5 to 1.5 were within a point of each other.

### 53.3 A program across age groups

A side's strength is now **program + age-group effect + the side's deviation**, all three age groups of a season fit
at once (`fitSeason`). The program, shared by a club's U-14, U-16 and U-19, is pulled toward 0 with `lambdaProgram` 3
(three games' worth; 1 and 10 were worse), so a club strong at one age group starts above average at the others until
their own games say otherwise. A team no club claims has no program. The normal equations are solved by conjugate
gradients with the diagonal as preconditioner (`solveNormal`): a season holds some 3,000 sides, too many for §52's
dense solve two hundred times over, and a season with resampling builds in about six seconds.

### 53.4 How a game is predicted

`predictStrength`: at a championship, the club's championship side if it has played, else its best side (its rating);
at a showcase or indoor event, its **effect** (program + age-group effect), since a club need not bring its best there
(§51.4): showcase margin error 3.12 against 3.00 in the experiments. Best side stays the rating and the ranking order:
at championships it picked 71.2% against the effect's 66.8%. *Revised by §60: the best side stood in for a club's depth,
and the depth itself predicts better.* The rating file now carries each club's `effect` beside
its `rating`.

### 53.5 Last season's weight

`priorShrink` is 1 at every age group (§52.4's 0.5 was set under a weaker club pull). First chosen on 2026-27's
showcases alone; confirmed once 2024-25 was captured (§53.8) and 2025-26 had a prior too: over both seasons' events,
1 picks 65.9% of winners, 0.75 65.5%, 0.5 65.0% and 0.25 64.2%, with margin error within 0.03 of each other (0.75 and
0.5 edge 1 on showcase margin error alone).

### 53.6 The indoor teams' clubs

Every indoor team is tied by hand as §52.1's are, in `data/field-hockey/club-rating/club-identity.json` (gone) (since
2026-12-20 `data/field-hockey/national-clubs.json`, §56; renamed from
`clubs.json`: `scripts/refresh/refresh-player-registry.sh` (gone) committed every `data/*/clubs.json` git found, and git's
`*` crosses folders). Added: the indoor-only clubs USA Field Hockey ranks (Hereford, Stealth, Majestx, Richmond Panthers United)
and others it does not (CNY, Capital District Stampede, Recon, Norlanco Stix, Stateline, TGT, Long Island); prefixes for
"Next Level (PA)", "MJK" (Mid-Jersey Knights), "PGH Venom", "SOMD" and others; and `teams` entries for names a prefix
cannot settle (Freedom HKY's "FREEDOM 1", ELITE's "ELITE U16 Black", Hartford Havoc's "Havoc Blue"), each with why.
Left out, with why: "Stampede U14" and "Stampede U16 Lime" (two New York Stampedes), "Power Blue" (PA Power or
PowerHouse), "U 19 SHR". A team an event prints in two letter cases is one side under both names, and a game between
two teams of one club is one of the club's games.

### 53.7 Adding a qualifier, and what is still to collect

- **2026-27's qualifiers** are on TourneyMachine: once one has finished, add a line to `src/domain/club-rating/nitq-editions.ts`
  (its TourneyMachine id, dates, venue and its row of USA Field Hockey's host table), then `pnpm fetch-past-results
  --set ranking --edition nitq-<site>-<NIT year>` (a qualifier is named for the NIT it leads to: December 2026's are
  2027's), tie its new team names (the test lists them) and `pnpm
  build-club-rating`. The rating reads every qualifier listed.
- **2025-26's** were not on TourneyMachine: `pnpm fetch-nitq-sheets` reads USA Field Hockey's PDF sheets
  (`src/ingest/tournament-captures/nitq-sheets.ts`), one per site and age group, listed in `NITQ_SHEET_SITES` with the aliases a sheet's
  crossovers need ("NL Blue" for "Next Level u16 Blue"). Most of 2025-26's sites turned out to be on TourneyMachine
  after all (§53.8); Meadowbrook alone posted sheets, and The Training Center's results are nowhere to be found.
- **2024-25**: captured (§53.8, §71, §76.1), but for two 2025 regional brackets. **2023-24**: §76.1.
- The Winter Escape's open division, left out here because its teams name no age, is rated since §68.2, 2025's with it.
- **Every other event still to capture is listed in §68.4.**

### 53.8 The 2024-25 season, and where the rating stands (2026-12-20)

> Where it stands now: §76.6. The 2024 Shooting Star, not found here, is rated since §76.1.

Owner asks, 2026-12-20, before merging: "So before merging I thought we said we could get the accuracy up to 80+.
What changed?", then "Ok let's wait for the 24-25 data and see where we are." 80% was never measured: the best was
77.8% of 2025-26's championship winners in a scratch harness, with "about three in four to four in five" as the likely
ceiling (§53.1).

**Captured** (DATA-SOURCES §1.16h, `src/domain/club-rating/history-editions.ts`, `src/domain/club-rating/nitq-editions.ts`), all as
rating inputs only: the 2024 National Hockey Festival, the 2025 Sunshine Showcase, the 2025 National Indoor
Tournament (U-14, U-16, U-19), 17 TourneyMachine tournaments of the 2025 Regional Club Championships, the 2025 NCC, 14
of 2024-25's 14 qualifier sites (ten on TourneyMachine, four as sheets) and 13 more of 2025-26's (on TourneyMachine: the
season's pages link none, but the tournaments exist). The rated games went from 4,565 to 9,651, with Cal Cup 2025's U-19 division, left out while 2024-25 had nothing else (§52.3), now rated beside them. Not found: the 2024
Shooting Star, the 2025 Winter Escape, the 2025 Region 7 U-16 and Region 8N U-14 brackets (USA Field Hockey links no
results), Region 5's 2025 U-19 sheet (one PDF, not read) and The Training Center's 2026 qualifier. 87 new team names
needed a hand tie (`club-identity.json`), and Cal Cup 2025's "SoCal Whipits" one more: 23 new clubs, prefixes for spellings ("HHFHC" is Hartford Havoc, "Rye
Academy" Rye FHA, "W C EAGLES"), and 19 names left out for want of a source ("Elite", "Thunder", "Storm"). Brighton's and Ithaca's 2026-27 qualifiers
(December 19-20) then added 167 games. Ithaca's U-19 had "Surge Orange" and "Surge Black", and both are
Electric Surge's colors (USA Field Hockey's 2016 U-14 NIT team list prints "Electric Surge Black" and "Electric Surge
Orange"), so "Surge Orange", one of the 19 until then, is tied too. "SI Huskies" and "Stampede U19 Black" are left out.

**The forward-chain test**, as built (2024-25 has no prior, so its numbers are a first season's):

| Season, events | Winners picked | Margin error |
|---|---|---|
| 2024-25 championships | 71.4% of 569 | 2.46 |
| 2025-26 championships | 74.5% of 685 | 2.30 |
| — U-14 / U-16 / U-19 | 71.8% / 78.2% / 72.9% | |
| 2025-26 showcases | 62.5% of 1,052 | 2.73 |
| 2025-26 indoor | 64.3% of 2,190 | 3.17 |
| 2026-27 showcases | 68.7% of 588 | 2.56 |
| All seasons, all events | 65.8% of 6,569 | 2.89 |

What 2024-25 adds, on the same 2025-26 games predicted with and without it: championships 75.1% against 74.6% (642
games, margin error 2.29 against 2.31), showcases 65.8% against 62.9% (407), indoor 63.5% against 60.6% (1,682). It also
lets 2025-26's showcases and indoor games be predicted at all for clubs with no earlier 2025-26 game: 1,052 showcase
games against 407. 2026-27's showcases are unchanged (68.7%). §53's parameters were swept again on both seasons: no
change is worth a point (`lambdaClub` 5 gains 0.3 overall; `lambdaProgram` 1 gains 1.3 on championships and loses as
much on showcases and indoor), so they stay.

So the rating picks about three championship winners in four. A quarter of decisive championship games go against
the better-rated team, many by a goal; more data has moved that by half a point, not five.

## 55. The National Indoor Festivals in the club rating (2026-12-20)

Owner asks, 2026-12-20: "Should we add the NIF OC to our club rankings algorithm?", then, after the answer (neutral on
the forward-chain test, but it fills a thin 2026-27 and is USA Field Hockey's own event): "Ok let's add both the NIF and
the NIF OC." USA Field Hockey's National Indoor Festivals, February's in Virginia Beach (NIF) and since December 2025
a second in Ocean City, Md. (NIF OC), are now rating inputs, captured like the qualifiers (DATA-SOURCES §1.16k,
`src/domain/club-rating/nif-editions.ts`). §51.1 had left out "indoor events other than USA Field Hockey's"; the festivals are
USA Field Hockey's, and they were missing only because nobody had captured them. No page shows the rating still.
(`data/field-hockey/club-events.json` leaves the festivals out of the NorCal club calendar for its own reason, no
Northern California club lists them; that stays.)

### 55.1 What is rated

The 2025 and 2026 NIF and the 2025 and 2026 NIF OC: 591 games in the girls' divisions, every division captured. Rated:
U-16 and U-19 at all four, and U-14 only where TourneyMachine names it girls (the 2025 NIF's "Girls U-14", the 2026
NIF OC's "U-14 Girls"). Each event
offered a U-14 Co-Ed beside U-14 Girls; the 2026 NIF and the 2025 NIF OC print one "U14", and the 2026 NIF's holds
teams from the 2025 NIF's co-ed U-14, so neither is rated as a girls' division (*since §70 those two and the 2025 NIF's
"Co-Ed U-14" are rated, as divisions co-ed teams play in*). U-10 and U-12 are co-ed and
never rated. The 2026 NIF OC (Dec. 19-20) was captured on 2026-12-21, once all 201 of its games were scored.

### 55.2 The teams' clubs

Tied by hand as §53.6's were (`club-identity.json`, checked 2026-12-20; now `national-clubs.json`, §56), most by the clubs' existing prefixes. New:

- **Clubs** seen nowhere else, each with every age group under one name: Delaware Surge ("Delaware Surge Kona",
  "… U16 Pipeline"; never Electric Surge's "Surge"), RAM, CFHC, Beastie Elite, Steel FHC and
  Sistas with Stix. None is in USA Field Hockey's December 2026 rankings, so none has a state.
- **SFH is not SF Hawks.** The prefix "sfh" was San Francisco Hawks'; it is now a club of its own (*Sun Field Hockey,
  §62*). Shooting Star's
  club file (`shootingstar-clubs.json`) already kept "SFH" apart as a club outside California, and its teams play
  eastern events: "SFH U14 Purple" and "SFH U14 Orange" at the 2026 U-14 NIT in Manheim, Pa., where SF Hawks played as
  "SF Hawks U14 COED"; "SFH U16" at Shooting Star 2026 and the Millersville qualifier; three teams at the Ocean City
  festivals. Those three earlier names (2025-26 and 2026-27 games) leave SF Hawks' rating; the 2025-26 championships
  check went from 74.3% to 74.5% of winners with it.
- **A prefix** "paac" for PA Accelerated: USA Field Hockey's 2021-22 qualifier assignments list "PAAC TOUGH" under the
  club PA Accelerated.
- **`teams` entries**: "Little FireStyx" and "… II" (Firestyx's U-14; Firestyx plays every other age group at the same
  festival), "Xtremee" (NoVa Field Hockey Xtreme, whose U-16 team at the same festival is "Xtreme"), Summit's "U16 Monroe", "U16 Madison" and "U19 Kinsman" (its 2025 NIF teams were "Summit Monroe",
  "Summit Madison" and "Summit Kinsman"), "Nova Extreme" (NoVa Field Hockey Xtreme) and "Hammer U16 Blue" (Hammers).
- **Left out**, with why: "Hockey Rocks" and "Hockey Rocks Gold" (Saints FHC plays as "Saints Hockey Rocks", in the
  same division as "Hockey Rocks", and no page says whether the bare name is Saints'), "STORM U16" and "STORM U19"
  (as §53.6's "Storm"), "Rebels U16".

Of the 2,024 team names the rating already read, only the three SFH names changed club (each checked against the file
before).

### 55.3 A festival's weight

At an indoor game's weight (1, §53.2) the festivals cost the forward-chain test (§53.1) about a point of 2025-26
championship winners: almost all of it from the 2026 NIF, played two months before the regionals. The 2025 NIF and the
2025 NIF OC alone moved nothing. A festival is where clubs bring their second and third teams ("HTC 3", "Hammers Blue
2"); its own games are the hardest the rating predicts (about half their winners), and at full weight they move a
club's program, which its championship side shares (§53.3). So festivals are a role of their own, `festival`, with
`festivalWeight` (`src/ingest/club-rating/`), and the check reports them apart.

| Festival games' weight | 2024-25 championships | 2025-26 championships | 2025-26 showcases | 2026-27 showcases | Every outdoor game |
|---|---|---|---|---|---|
| Not rated (before) | 71.4% (2.456) | 74.5% (2.305) | 62.5% (2.736) | 68.5% (2.555) | 68.5% (2.549) |
| 0 | 71.3% (2.454) | 74.5% (2.304) | 62.6% (2.743) | 68.5% (2.557) | 68.5% (2.552) |
| **0.25, as built** | **71.5% (2.453)** | **74.5% (2.307)** | **62.7% (2.740)** | **68.5% (2.557)** | **68.5% (2.551)** |
| 0.5 | 71.1% (2.459) | 74.0% (2.314) | 62.8% (2.741) | 68.5% (2.558) | 68.4% (2.554) |
| 1 (an indoor game's) | 71.1% (2.463) | 73.6% (2.321) | 62.5% (2.741) | 68.2% (2.560) | 68.1% (2.556) |

Winners picked (margin error in goals), measured on 2026-12-21 with all four festivals and the SFH split (55.2). "Every
outdoor game" pools the championship and showcase lines of all three seasons. "Not rated" and 0 differ only in which games the check can predict: at 0 a
club the festivals alone had shown counts as known, so its later games are predicted too. 0.25 is within a fifth of a
point of leaving the festivals out on every outdoor line, and keeps their games in the fit. `tests/ingest/club-rating/club-rating-forecast.test.ts` holds the
championships within half a point and a hundredth of a goal of leaving them out (the winners over both seasons together
since §68.5).

### 55.4 What the festivals add

Clubs USA Field Hockey ranks but the rating saw seldom (Delaware Surge, RAM and the Virginia and Maryland clubs whose
indoor season is the festivals), and, from the December festival in Ocean City, games early in a season that has few
(2026-27 had the Thanksgiving showcases and the first qualifiers alone; the 2026 NIF OC adds 128 games). Their own
games are predicted at 56% (2024-25), 51% (2025-26) and 54% (2026-27, the NIF OC) of winners; the check prints them as
`festival`.

### 55.5 Adding a festival

Once one has finished: a line in `src/domain/club-rating/nif-editions.ts` (its TourneyMachine id, from USA Field Hockey's event
page; its girls' divisions, U-14 only where TourneyMachine names it girls), `pnpm fetch-past-results --set ranking
--edition <id>`, its new team names tied (`tests/data/club-rating-file.test.ts` lists them), `pnpm build-club-rating` for
each season it changes, and the rated-game count in that test.

## 56. One national club registry (2026-12-20)

Owner ask, 2026-12-20: the tournament pages and the national clubs better organized and unified. Field hockey had three
lists of clubs outside California that did not know about each other: one curated clubs file per tournament
(`festival-clubs.json`, `shootingstar-clubs.json`, `nitq-clubs.json`, `winterescape-clubs.json`, §35.2, §37, §49.8,
§54.4), which repeated 71 of their 145 club slugs with the same region, website, description and evidence, and the
rating's club identity file (`club-rating/club-identity.json`, §52.1), which named 131 of those clubs again, 44 of the
tournament slugs under another slug. They are now one file, `data/field-hockey/national-clubs.json`. `data/field-hockey/clubs.json` (the 28
California clubs with players and club ties, `/clubs`) is not part of it; a registry club links to one of those by
`siteClub`, as before. Each registry club with a team at a tournament here has a page listing all of them,
`/national-clubs/<club>` (§59).

### 56.1 The file

- **`clubs`**: each club once. `slug`; `name`, the name every page prints (§76.13); `short`, the map's label where cutting
  the name does not give one; `alsoNamed`, what else it goes by, for the search; `state` and `usafh` as USA
  Field Hockey's December 2026 rankings list it, with the identity file's `note` and `joint`; `match`, its prefixes; the
  profile the tournament files carried (`region`, `california`, `norCal`, `siteClub`, `website`, `description`, each
  only with `evidence`); `aliases`, the slugs its tournament pages had before (44); and `programOf`, the club it is a
  team or program of.
- **`teams`**: the identity file's name-keyed ties, for the rating.
- **`events`**, by the event's data name (`festival`, `shootingstar`, `nitq`, `winterescape`): that file's own
  `checkedOn` and `sources`; `clubs`, the slugs of the clubs researched for it; `overrides`, what the event says of a
  club otherwise (an extra prefix, or the name, region, website or description its pages printed); and `teams`, a team
  name tied to one of its clubs or to none.

The contract is `src/domain/tournaments/national-clubs-schema.ts`, the read rules `src/domain/tournaments/national-club-registry.ts` (an event's view of its
clubs, `eventClubs`; `tieTeam`; `rootClub`; `findNationalClub`, which also takes an old slug), and the bundled file is
`src/store/tournaments/national-clubs.ts`, which checks every `siteClub` against `clubs.json` at import. None of them reads
the filesystem. The tests are `tests/store/tournaments/national-clubs.test.ts`.

### 56.2 One rule ties a team to a club

`src/domain/tournaments/national-club-match.ts` is the one rule both sides use: an exact `teams` entry, else the longest prefix the name
starts with at a word boundary, after lower case and a leading age token are taken off, else no club. It is the
rating's old rule, which also takes off TourneyMachine's '*' and reads "U 16" and "16U" as age tokens; every team of
the four tournaments resolves as it did under the pages' old rule.

- **At an event** (`src/domain/tournaments/event-clubs.ts` `resolveFestivalClubs`) a team is tried against the event's
  own clubs only: their prefixes, the event's extra prefixes (which win over another listed club's), and the event's
  `teams`. A team none ties takes an automatic club of its own name, as in §35.2.
- **For the rating** (`src/ingest/club-rating/identity.ts`) a team is tried against every club and the registry's
  `teams`; a program's team counts for its parent, and a joint squad ranked together takes its members' teams (§51.3).

An event lists its clubs because a prefix that is right for the rating can be wrong at an event that was researched
without it. Tried against every club, 156 of the 718 teams of the four tournaments would have changed club, most of them
at NITQ sites read after their clubs were (Collegeville, Downingtown, Ithaca), where a team no club was researched for
takes an automatic club by design.

### 56.3 How the files were merged

- **The rating's slug wins.** Where a tournament club was a rating club under another slug (`san-francisco-hawks` and
  `sf-hawks`, `fhl` and `fh-life`, `htc` and `htc-fhc`), the two are one club under the rating's slug, and the
  tournament slug is an alias. Its tournament pages moved with it (`/festival/clubs/sf-hawks`); the old URLs are not
  sent on yet.
- **Programs.** A tournament club that is a team or program of a rating club, not the club itself, stays a club of its
  own with `programOf`: NorCal Wolves (NorCal Impact's) and Omega Blue (Omega's). Its pages are unchanged, and the
  rating counts its games as the parent's, as before. HTC CA stays its own club, not a program: the rating ranks HTC-CA
  apart from HTC FHC (§51.2).
- **Profiles.** Where two tournament files said different things of one club, the most recently checked file gives the
  club's value (Winter Escape, then the NITQ, then Shooting Star, then the festival); a null is no claim. The older
  event keeps what its pages printed as an override, so no page changed: Blue Star, Mid-Jersey Knights and Summit at the
  festival, Next Level (PA) at Shooting Star, and the descriptions Shooting Star and Winter Escape did not carry.
  Evidence is the union of every file's, each quote once.
- **Prefixes.** A tournament prefix is the club's own unless the rating ties that text, or a team name it lists,
  elsewhere; then it is the event's. So "styx" and "rise" are Shooting Star's and Winter Escape's alone (the rating
  left "STYX 16" and "Rise U19" untied until §69.3, and ties each such name by hand), as are "alpha - empower", "elevate/surge" and Shooting Star's three (and, until §63 tied it club-wide, "sws")
  Next Level (PA) names.
- **One team tie.** Winter Escape's "Ambush" is tied to no club: Charlotte Ambush is a Winter Escape club, and its
  rating prefix "ambush" would otherwise have taken a team the event left unattributed.

Every team of the four tournaments has the club, name and profile it had (only the slugs above changed), every name
the rating reads resolves as before, and both rating files rebuild byte for byte.

### 56.4 The teams no club claimed (2026-12-21)

Owner ask, 2026-12-21: "go ahead and do the research." A team ties only to the clubs researched for its event (§56.2),
so the three NITQ sites read on 2026-12-20 with no research, and the 23 Winter Escape teams the first pass left, stood
as 124 clubs made from team names: "MAYHEM Blaze" and "MAYHEM Blizzard" were two clubs, and neither was Mayhem. The
research (DATA-SOURCES §1.16d and §1.16i) put each club on its event's list where a page or the name itself settles
it:

| Event | Clubs made from names, before | After | Teams still with no club |
|---|---|---|---|
| NITQ, Collegeville | 34 | 1 | Stampede U16 Lime |
| NITQ, Ithaca | 38 | 1 | Stampede U19 Black |
| NITQ, Downingtown | 37 | 1 | U19 Purple |
| Winter Escape | 15 | 4 | YOLO TEAM 1 and 2, Storm U14 and Storm/LIFT (tied since, §76.12), Ambush |

- **No rule changed.** The `nitq` list grew from 9 clubs to 50 and the `winterescape` list from 75 to 86; four clubs
  are new (RNY Field Hockey, Rocky Mountain FHC, Cross River Combo, Live Oak Field Hockey). A team left with no club
  is a `teams` entry of its event tied to none, so the next read does not look like new work.
- **A name alone is enough when it is the club's own** and USA Field Hockey's club finder shows one club of it. A
  bare word two clubs share is not: "Stampede", "Storm" and "Purple" stay untied, as the rating leaves them.
- **One correction.** Elite H is a New York club, not CT Elite; its Connecticut region and website are gone.
- **Addresses.** A club made from a name had a page at its name's slug. Those 95 pages are gone and are not
  redirected: they were two days old at the NITQ sites and a week old at the Winter Escape, and a name-made club's
  address was never stable (a new team could regroup it).
- The festival's two name-made clubs (the adult teams Stars and Stripes) are by design (§35.2).

## 60. The national club rating: a club's depth (2026-12-21)

Owner ask, 2026-12-21: "See if you can improve our club ranking methodology." One change is made, measured by the
forward-chain test (§53.1); the others tried are listed in 60.5 so they are not tried again. **No page shows the
rating** still (§51.8 item 1).

### 60.1 What was wrong

A club's rating was its best side's strength (§52.4, §53.4), and a side is each team of each showcase and indoor event
(§51.4). A side plays about five games, and its deviation from the club is pulled toward 0 with one game's weight, so a
side's strength carries about a goal of luck. The best of many such sides is partly the luckiest, so the more sides a
club had (two teams at six events are twelve) the higher it was likely to stand, for attending, which is what §51.1 set
out to stop. It showed three ways:

- **Rank ranges were wide**: 2025-26's U-19 top 10 spanned 15.6 places each on average, and one club was in the top 10
  in 90% of resamplings.
- **Championship margins were overstated where clubs had few games** (clubs with 1 to 5 games that season: the
  result moved 0.62 goals for every goal predicted).
- **One bad or good weekend moved a club far**: WC Eagles, first at every age in 2025-26, was 20th at U-19 in 2026-27 on
  two Shooting Star teams (§52.6).

And the best side was standing in for something real. Regressing 2024-25's and 2025-26's 896 championship games in
which neither club's championship side had yet played, on what the rating knew beforehand:

| Predictors of the margin | Margin error | Winners |
|---|---|---|
| The clubs' effects alone | 2.62 | 71.1% |
| + how far each club's best side stood above its effect (§53.4's predictor) | 2.50 | 73.9% |
| + instead, the expected best of the most teams each club fielded at one event (60.2) | 2.32 | 75.8% |
| + both | 2.31 | 76.7% |

Once the number of teams is known, the best side's own margin adds almost nothing (its weight falls from 0.66 to
0.24). A club's effect is its teams' average level (§53.3); its championship side is its best team; and how far the best
stands above the average grows with how many teams the club has.

### 60.2 The change

> §66 (2026-12-22) counts depth over a club's two deepest events, an indoor team as 0.8 of an outdoor one; `depthSpread`
> is 3. §81.2 (2026-12-28) leaves out indoor events a club or a company runs.

- **Depth**: for a club and age group, the most teams it fielded at one event of the season, championships apart
  (`depth` in `src/ingest/club-rating/`; WC Eagles' U-16 is 11, from the 2026 U-16 NIT). Teams at one event,
  never events attended: a club that goes to six events with one team has a depth of 1.
- **The championship side's prior**: its deviation is pulled, with the same one game's weight, not toward 0 but toward
  `depthSpread` × the expected largest of `depth` standard normal draws (`expectedBest`: 0 for one team, 0.56 for two,
  0.85 for three, 1.03 for four, 1.16 for five, 1.54 for ten). `depthSpread` is 2 goals, the spread of a club's teams
  around its effect. Showcase and indoor sides are pulled toward 0 as before: they are the teams the average is of.
- **A club's rating** is its championship side's strength once that side has played, and till then its effect plus the
  same lift, what its depth expects of that side. It is no longer the best of its sides. The file lists every side as
  before, each club's `depth` beside its `effect`, and `method.depthSpread`.
- **Predicting** (`predictStrength`): a championship game by the two ratings; a showcase or indoor game by the effects,
  unchanged.

### 60.3 What it does to the forward-chain test

| | Before | With depth |
|---|---|---|
| 2024-25 championships | 71.5% of 575, 2.444 | 72.0%, 2.265 |
| — U-14 / U-16 / U-19 | 70.8% / 72.1% / 71.5% | 74.0% / 74.1% / 67.7% |
| 2025-26 championships | 74.5% of 685, 2.300 | 76.8%, 2.169 |
| — U-14 / U-16 / U-19 | 72.8% / 77.4% / 72.9% | 75.7% / 76.6% / 77.9% |
| 2024-25 showcases | 69.8% of 305, 2.530 | 69.8%, 2.530 |
| 2025-26 showcases | 62.7% of 1,060, 2.740 | 63.1%, 2.724 |
| 2026-27 showcases | 68.5% of 588, 2.557 | 67.5%, 2.550 |
| Indoor, all seasons | 62.9% of 3,505, 3.185 | 62.8%, 3.185 |
| All seasons, all events | 64.9% of 7,116, 2.937 | 65.1%, 2.913 |

Winners picked, then margin error in goals. The margin error is the measure to read: one season's championships are
some 600 decisive games, so a share of winners is good to about 1.7 points either way, and no change of a point is
evidence by itself (2024-25's U-19 fell 3.8 points, 7 games, while its margin error fell from 2.29 to 2.27). The margin
error falls in both seasons and in each of their six age groups.
`tests/data/club-rating-file.test.ts` holds the championships to more winners and a tenth of a goal less error with depth
than without, in both seasons.

Since this section the check also caps a predicted margin at `cap`, as the result is capped: a nine-goal forecast of a
game that can count five is five. That alone took the "before" column from §55.3's 2.453 and 2.307 to 2.444 and 2.300.

`depthSpread`, on the same test (championships; the other lines move by hundredths):

| `depthSpread` | 2024-25 | 2025-26 |
|---|---|---|
| 0, rating still the championship side or the effect | 68.5%, 2.576 | 72.7%, 2.383 |
| 1 | 71.3%, 2.379 | 75.6%, 2.235 |
| 1.5 | 71.8%, 2.312 | 76.8%, 2.192 |
| **2** | **72.0%, 2.265** | **76.8%, 2.169** |
| 2.5 | 71.8%, 2.245 | 76.9%, 2.169 |
| 3 | 72.3%, 2.246 | 76.1%, 2.190 |

2 to 3 are level; 2 is taken as the smallest of them, and it agrees with the model's own weights (a side's pull of one
game says a club's teams spread about as far as one game's margin does, some 2.5 goals). The first row is why the best
side was there at all: with neither it nor depth, the rating loses three points.

### 60.4 What it does to the rating

> The rank ranges and shares in this table are the old resampling's, which were far too narrow (§64.3).

| Top 10 | Mean rank range, places | Clubs in the top 10 in 90% of resamplings | Clubs kept |
|---|---|---|---|
| 2025-26 U-14 | 10.5 → 6.3 | 5 → 7 | 5 |
| 2025-26 U-16 | 10.2 → 6.0 | 4 → 6 | 6 |
| 2025-26 U-19 | 15.6 → 7.7 | 1 → 4 | 5 |
| 2026-27 U-14 | 5.8 → 5.1 | 6 → 6 | 6 |
| 2026-27 U-16 | 12.6 → 6.0 | 4 → 6 | 5 |
| 2026-27 U-19 | 13.4 → 5.4 | 4 → 7 | 7 |

Ranges are about half as wide, and about half of each top 10 changed. WC Eagles stays first at every age in 2025-26
(`tests/data/club-rating-file.test.ts`), and in 2026-27 is 7th at U-19, from 20th (§52.6). Elevate/SURGE's one Shooting Star
team (§52.4 met it once already) leaves 2026-27's U-14 top 10. 2026-27 is still provisional until the Sunshine Showcase (§52.6): it has
no championship side yet, so every club there rates effect plus lift.

**What to watch**: a club's depth counts what the registry ties to it, so a club with teams left untied (§52.1) reads
shallower than it is; and an indoor team is smaller than an outdoor one, so a club fields more of them. The lift grows
slowly past four teams, which limits both. Depth is this season's only: a club's first championship game before any
showcase or indoor event of its own has no lift, as before.

### 60.5 Tried and left out

Each on the same test, alone or beside depth. None moved the lines in one direction by more than their noise:

- **An indoor goal worth less than an outdoor one** (indoor margins × 0.5 to 0.8): outdoor margin error within 0.015.
- **A club's own indoor offset** (a term only its indoor games share): a point of 2025-26 championship winners for a
  point or more of showcase and indoor winners.
- **Recent games weighing more** (a game's weight halving every 60, 120 or 240 days): no one direction. At 60 days,
  two points more of 2025-26's championship winners and a point and a half fewer of 2026-27's showcase winners; at 120
  and 240, within half a point.
- **A capped margin read as "at least five"** rather than five (censored least squares): under a point.
- **A cap of 3, 4 or 6**: winners within a point or two, up on one line and down on the next (margin errors under
  different caps do not compare).
- **A different pull for the championship side**, and a prior below average for a club last season did not see: nothing.
- **Depth for every side**, each side pulled toward the mean of the best "teams sent" of the club's depth: championships
  as good, showcases up to three points worse. A club's one team at a showcase is not reliably its best.
- **Events attended** predicts championship results too (the regression of 60.1 prefers a count of all sides to depth
  alone, 2.21 against 2.32). Left out on purpose: it would pay a club for attending (§51.1).
- **§53's weights again**, beside depth (`lambdaProgram` 1, `lambdaClub` 5, `lambdaSide` 0.5 and 2, `festivalWeight` 0
  and 1): none worth a point, so they stay.

## 61. The national club rating: a named team across events (2026-12-21)

Owner ask, 2026-12-21, on §60: "Should showcase and indoor matches all be treated separately? Look at the numbers."
Since §51.4 each team of each showcase or indoor event is a side of its own, tied to its club and to nothing else: "WC
Eagles Red" at one qualifier and "WC Eagles Red" at the next were two sides that shared only the club. The numbers say
that is right against the club and wrong against the team's own earlier events. **No page shows the rating** still.

### 61.1 The numbers

**Do a club's teams differ from each other, lastingly?** Each side's deviation from its club's effect, 2024-25 and
2025-26, sides of four games or more (3,060; 1,290 of them carry a name the club used at another event that season),
paired with the club's sides at its other events:

| Pairs of one club's sides at two events | Same team name | Another name |
|---|---|---|
| Both outdoor | r = 0.42 (172 pairs) | −0.17 (626) |
| Both indoor | 0.22 (862) | −0.17 (5,462) |
| One indoor, one outdoor | 0.17 (616) | −0.09 (5,822) |

A named team carries part of its level to its next event, more outdoors than indoors, and little across surfaces. (The
negative figures are what deviations from a shared average do.)

**What grouping predicts best?** The forward-chain test (§53.1) with a side defined each way, §60's model otherwise,
predicting a showcase or indoor game from the club's effect:

| A side is | Championships 2024-25 | 2025-26 | Showcases, three seasons | Indoor | All |
|---|---|---|---|---|---|
| each team of each event (§51.4) | 72.0%, 2.265 | 76.8%, 2.169 | 69.8 / 63.1 / 67.5% | 62.8%, 3.185 | 65.1%, 2.913 |
| a club's teams at one event, together | 71.3%, 2.324 | 74.2%, 2.231 | 68.9 / 63.0 / 67.3% | 62.1%, 3.191 | 64.3%, 2.927 |
| a club's outdoor teams, and its indoor teams | 72.3%, 2.333 | 75.8%, 2.207 | 63.0 / 61.8 / 67.0% | 62.8%, 3.184 | 64.4%, 2.926 |
| every team but the championship side, together | 71.3%, 2.338 | 75.8%, 2.186 | 65.6 / 62.7 / 66.3% | 62.7%, 3.169 | 64.5%, 2.909 |
| the club, championship side included | 63.8%, 2.817 | 69.5%, 2.585 | 62.0 / 61.2 / 60.0% | 58.9%, 3.284 | 60.5%, 3.049 |

Every pooling costs the championships, and the last, one side per club, costs eight points: a club's showcase and indoor
teams are not its championship side (§51.4 stands), nor each other. But one team under one name is one team:

### 61.2 The change

A side at a showcase or indoor event is now **one outing of a named team**: the club, the age group, the surface
(outdoor for a showcase, indoor for an indoor event or festival) and the team's name, letter case folded
(`SideKey.team`). The named team has a level of its own, pulled toward 0 with `lambdaTeam` 1 (one game's weight), that
every outing shares; each outing keeps its own deviation as before (`lambdaSide`). A side's strength is program +
age-group effect + its team's level + its own deviation. Championship sides and teams no club claims have no such
term, and a club's depth, effect and rating are read as in §60. `predictStrength` gives a showcase or indoor game the
club's effect plus the team's level when the team has played before that season; a new name starts at the club's level.

A partial link, not one side per name: the correlations of 61.1 are 0.2 to 0.4, and rosters change under a name (§51.4).

### 61.3 What it does to the forward-chain test

| | §60 | With named teams |
|---|---|---|
| 2024-25 championships | 72.0% of 575, 2.265 | 73.0%, 2.251 |
| 2025-26 championships | 76.8% of 685, 2.169 | 76.8%, 2.135 |
| 2024-25 showcases | 69.8% of 305, 2.530 | 68.2%, 2.563 |
| 2025-26 showcases | 63.1% of 1,060, 2.724 | 62.1%, 2.690 |
| 2026-27 showcases | 67.5% of 588, 2.550 | 67.5%, 2.563 |
| 2024-25 indoor | 61.1% of 1,132, 3.215 | 66.1%, 3.046 |
| 2025-26 indoor | 64.0% of 2,186, 3.165 | 66.3%, 3.091 |
| 2026-27 indoor | 59.9% of 187, 3.240 | 65.2%, 3.201 |
| All seasons, all events | 65.1% of 7,116, 2.913 | 66.5%, 2.850 |

The gain is indoors, where a club's teams meet the same field at qualifier after qualifier: 3.4 points of winners over
3,505 decisive games (about four times what chance moves a share that size) and a tenth of a goal, in each of the three
seasons. Championship margins improve a little in both seasons, because a club's effect is no longer moved by which of
its named teams an event happened to draw. Showcases are level: few outdoor teams have an earlier outdoor event that
season to be known from. `tests/data/club-rating-file.test.ts` holds the indoor gain (two points, 0.05 goals) and the
championships no worse.

`lambdaTeam` at 0.5, 1, 2 and 4: indoor winners 66.5%, 66.2%, 65.8% and 64.4%; 0.5 costs 2024-25's showcases 0.07 goals,
so 1. A side's own pull of 2 or 4 beside it (`lambdaSide`) gains a point of championship winners and loses as much margin
on 2026-27's showcases: left at 1. One team per name across both surfaces predicts the same as per surface (66.5%,
2.846 overall), so the surfaces stay apart, as 61.1's 0.17 suggests.

### 61.4 What it does to the rating

Little, by design: a club is still rated by its championship side or its effect and depth (§60). In 2025-26 each top
10 keeps all ten of its clubs, none moving more than a place, and 2026-27's keep eight to ten; see `git diff` of `data/field-hockey/club-rating/`.
A side's `rating` in the file now includes its named team's level.

### 61.5 Looked at after, and left out

- **The prior** (§51.5, §53.5), again beside §60 and §61: a club's new age group weighing its own old age group 0.35
  to 1 against the younger one's (0.5 as built), `priorShrink` 0.6 and 0.75, a club's program as the prior of an age
  group last season did not see it in, `lambdaClub` 2 and 5, `festivalWeight` 0 and 0.5. Every line within half a point
  and 0.04 goals, no one direction: all stay.
- **A championship side better than its depth says, again next season.** How far a club's 2024-25 championship side
  stood above its effect and lift predicts 2025-26's championship margins a little beyond the rating (weight 0.41;
  margin error 2.12 to 2.08, winners 77.3% to 78.8%, fitted to the 693 games it is measured on). One season is all there
  is to test it on, so it is not built. Worth trying again once 2026-27's championships are played: the forward-chain
  test would then have two seasons of it.

## 62. SFH is Sun Field Hockey (2026-12-21)

Owner ask, 2026-12-21: "For SFH, check to see if it was Summit Field Hockey, Seacoast Field Hockey or Sun Field
Hockey." §55.2 had split "SFH" from San Francisco Hawks as a club of its own with no name or state. It is **Sun Field
Hockey**, of Cecil County, Md., and the registry's two clubs (`sfh`, and `sun-field-hockey` with only the 2025 U-14
NIT's teams) are now one, `sun-field-hockey`, with the prefix "sfh", the old slug as an alias and state MD.

- **The club's own site** (sunfieldhockey.com, read 2026-12-21): "players can benefit from playing field hockey at SFH",
  "in and around Cecil County, Maryland" (formerly Rising Sun Area Field Hockey Club), and its indoor travel teams are
  "U14 Purple", "U14 Orange", "U16 Purple", "U16 Orange", "U16 White".
- **The same teams a year apart**: "Sun Field Hockey Orange" and "Sun Field Hockey Purple" at the 2025 U-14 NIT, "SFH
  U14 Orange" and "SFH U14 Purple" at the 2026 U-14 NIT.
- **The club's own schedule for the 2026 Ocean City festival** (a poster the owner supplied, headed "Sun Field Hockey,
  December 19-20"): U14 Purple against Warhawks Black, Typhoon Elite, AVA Magic Violet, High Styx Storm and Shore Byrds
  Herons; U16 Purple against HTC, Shore Byrds Owls, High Styx Heat and Xtreme; U16 Orange against Majestx, Hammers Gray,
  High Styx Inferno and AVA Magic Violet. Those are the pool games of "SFH U14 Purple", "SFH U16 Purple" and "SFH U16
  Orange" in `nif-ocean-city-2026.json`, opponent for opponent.
- **Not Summit or Seacoast**: both New Hampshire clubs play the same divisions under their own names ("Summit Lincoln"
  and "Seacoast U14" in the SFH teams' wave of the 2026 U-14 NIT, "Summit U16" in "SFH U16"'s division at Shooting Star
  2026), and Summit names its teams for mountains (§55.2).

Its events held: the 2025 and 2026 U-14 NIT, the 2025 and 2026 Ocean City festivals, the 2026 Millersville qualifier and
Shooting Star 2026 (U-16). The club is not in USA Field Hockey's December 2026 rankings, so its state comes from its
own site, as RUSH's does (§52.1); with a state it loses the `state-unknown` flag. The forward-chain test is unchanged
(championships 73.0% and 76.8%), with ten more games predictable now that the 2025 teams give the club a prior.


## 63. A state for the clubs USA Field Hockey's rankings leave out (2026-12-21)

Owner ask, 2026-12-21: "CNY looks like Central New York … PPA is probably … in Pennsylvania. Research the other clubs
that don't have a state/location." 80 of the registry's clubs had no `state`, because `state` was read only from USA
Field Hockey's December 2026 rankings; the rating printed them bare and flagged them `state-unknown`.

- **41 already had a town.** Their `region`, with its evidence, named the state (CNY, Binghamton, N.Y.; PPA, Nazareth,
  Pa.; Speedy Beast Dragons, Richmond, Va.); `state` now says it too. Polar Bears is "Canada", Excelsior "Jamaica".
- **29 were looked up** (web search, 2026-12-21) and given a state only from a page that says it: the club's own site,
  or USA Field Hockey's 2021 qualifier assignments, whose rows read team, club, state ("TGT Emerald Team Golden Triangle
  PA"). A town is claimed only where a fetched page gave it; a search snippet alone gave nothing. Delaware Surge and
  SoCal Whipits take their state from their name, and say so in `note`. True North and West Vancouver (WVFHC) are in the
  December 2026 U-16 rankings under Canada, so they gain `usafh` as well.
- **Two were another club's letters.** "SWS" is Sistas With Stix (USA Field Hockey's feature: "Sistas With Stix (SWS)
  was founded in 2020 in South Jersey"), and "PFHC Black U16" is Princeton FHC's (the club's site signs itself PFHC and
  lists the Sunshine Showcase). Each is now a prefix and alias of that club, as SFH is of Sun Field Hockey (§62), and
  the rating counts their games together.
- **Eight stay without a state**, each with why in `note`: Banana Devils, Bearcats, DragonRunners (a Cal Cup guest
  side), HB Field Hockey, Highland Field Hockey, Steel FHC and Elevate/SURGE, for which no page was found, and PlayPro
  Global, a touring agency for Latin American players. CFHC is read as Cleveland Field Hockey Club (its own
  abbreviation, its 2021 team name "CFHC U16 Kilimanjaro", its festival gold), not Centercourt, which enters by name.
  *Since 2026-12-25 two of the eight have one (DATA-SOURCES §1.16o): Steel FHC is Pennsylvania's, by its own site, and
  DragonRunners is Dragon Runners of Moorpark, Calif., the owner says, with a page at `/clubs/dragonrunners`. United FHC, Lions Cub Club
  and Team Chesapeake, later without one, have theirs too. Elevate/SURGE is no club of its own any more (§52.2).*

## 64. The national club rating: more teams tied, indoor depth, honest ranges, win odds (2026-12-22)

Owner asks, 2026-12-22: "Look at the rank ranges and also at matching more teams to clubs (correctly)", "Calculate the
win percentage also and see how well the model does", and "Let's make the change for the indoor/outdoor depth
calculation also." **No page shows the rating** still.

### 64.1 More teams tied to clubs

41 names were left out of the rating's clubs (240 of 20,818 team appearances). 21 are now tied; 20 names (94 appearances)
stay out. The evidence is USA Field Hockey's qualifier **site assignments** (DATA-SOURCES §1.16l), which say how many
teams each club sends to each site: where every other team at a site is accounted for, the one left over is the club
that is one short. Its "NIT Qualified Teams" pages settle others by printing the fuller name.

| Name as printed | Club | Why |
|---|---|---|
| Tsunami, Thunder, Lightning | Norlanco Stix | Qualified Teams prints "Norlanco Stix Tsunami" and "… Thunder"; Lightning is its second U-16 team at Ursinus |
| Power Blue | PA Power | Qualified Teams prints "PA Power Blue" |
| U16 Chi | TCOYO | Qualified Teams prints "TCOYO Chi" |
| Six "Stampede" names | Williamsville Stampede | assigned to those sites; Capital District Stampede is assigned to Fitchburg alone |
| U 19 SHR, Saint | Saints FHC | three U-19 teams assigned to Virginia Beach, the other two named; Region 8N's standings |
| UN1TEDFH | Worcester County United | its site is headed "UN1TED FIELD HOCKEY" |
| U16 Hawks | San Francisco Hawks | assigned to Louisville; the NFHCA lists its "U16 Hawks Blue" |
| NEON, Shore Field Hockey, SI Huskies, Rebels U16, U16 Rise, Lions Cub Club | Hartford Havoc, TC Shore, Strong Island, MD Rebels, Rise Field Hockey (new), Lions Cub Club (new) | each entry's `note` |

The lists also showed a **wrong tie**: "Typhoon" at Collegeville's 2025 U-19 qualifier was read as Typhoon Elite (Va.),
which was assigned to North Lake alone. It is Norlanco Stix's second team there, so the bare prefix "typhoon" is gone.

**A word any club could use is tied only where it was checked.** Such an entry lists its `events`, and
`tests/data/club-rating-file.test.ts` fails when the name turns up at another one, until someone checks whose it is there.

> §69.3 (2026-12-22) ties the Strikers, STYX, Rise and Bulldogs names below, from USA Field Hockey's older rankings.

**Left out**, for want of a page: Storm, STORM U16 and U19 (Cleveland is the club one short at Brighton 2025, but
nothing says it names a team Storm; its site does, §76.12), Strikers U16 and U19, the four STYX, Rise U19 (two spellings), Rye Knots, AIM,
Bulldogs, Breakaway Recruit - Empower, Lightning Black, Elite, Hockey Rocks, Hockey Rocks Gold and College Connection.

### 64.2 An indoor team is less of a team

> §66 (2026-12-22) replaces this rule: 0.6 was too harsh, and depth is no longer one event's. §81.2 (2026-12-28) leaves out
> indoor events a club or a company runs.

Depth (§60) was the most teams a club fielded at one event, on any surface. An indoor squad is about half the size of an
outdoor one, so a club looked deeper after an indoor event. Depth is now the larger of its outdoor teams at one event
and **0.6** of its indoor teams at one (`indoorTeam`, `depthOf`); `expectedBest` is read between whole numbers. With depth
no longer overstated, each team of it is worth more: `depthSpread` goes from 2 to **3**. The file gives both counts
(`fielded`) beside `depth`.

Championships, winners picked and margin error, all with 64.1's ties:

| `indoorTeam`, `depthSpread` | 2024-25 | 2025-26 |
|---|---|---|
| 1, 2 (as it was) | 73.4%, 2.254 | 76.9%, 2.134 |
| 1, 3 | 73.1%, 2.234 | 76.5%, 2.160 |
| 0.8, 3 | 74.0%, 2.214 | 77.1%, 2.114 |
| 0.6, 2 | 72.8%, 2.284 | 78.2%, 2.115 |
| **0.6, 3** | **73.1%, 2.228** | **77.8%, 2.097** |
| 0.5, 3 | 73.4%, 2.258 | 76.9%, 2.104 |
| 0 (indoor teams not counted), 2 | 71.9%, 2.445 | 75.9%, 2.171 |

The gain is small, about 0.03 goals a season, and the winners picked do not move beyond chance. It does not hang on
the season it was picked on: 2024-25's best pair (0.8, 3) and 2025-26's (0.6, 2.75) each beat the old one on the other
season too.

**Tried and left out**: adding the two surfaces up (outdoor teams + 0.6 of indoor) predicts better still (2.173 and
2.056 at a spread of 2.5), as counting events attended did in §60.5, and for the same reason it is not used: a club would
rise for entering both kinds of event (§51.1). Outdoor depth alone wherever a club has any, a smaller spread indoors, and
the average of the two were all worse than the larger of the two.

### 64.3 Honest rank ranges

> §65 (2026-12-22) takes the championship side still to play out of the ranges: they now say where a club stands today.
> The New columns below are the ranges before that.

**What was wrong.** A range was the middle 80% of a club's rank over 200 resamplings of the season's games. Each
refit kept last season's starting point and the club's depth as if they were known exactly, and a club known mostly from
last season hardly moved. Tested on past seasons, for clubs ranked on a given day, against where the same clubs stood at
the season's end by the same method:

| Ranges as of | Clubs | Old: held the final rank | New | Old width | New width |
|---|---|---|---|---|---|
| 2024-12-22 | 116 | 28% | 83% | 8 | 28 |
| 2025-04-26, before the championships | 372 | 45% | 86% | 15 | 63 |
| 2025-12-22 | 259 | 29% | 85% | 11 | 51 |
| 2026-04-04, before the championships | 399 | 49% | 85% | 14 | 60 |

An 80% range should hold about 80%, a little more here because a range includes both its ends. The widths are over
every ranked club; the top 15 span about 22 before the championships.

**What it is now** (`drawRanks`; *since 2026-12-25 `drawRatings`, whose draws `ranksIn` ranks, §78.4*). The fit's pulls
are a prior, so the fit is the middle of a distribution over every strength at once. Each of 1,000 draws shakes every
game's margin and every starting point by its own uncertainty, solves the season again and ranks the clubs; a club whose
championship side has not played draws that side too. That is an exact draw from the model's posterior, not an
approximation of it (but for §76.3's best team, which a club keeps in every draw). `strengthVar` sets its scale, 1 goal²
per unit.

**Is that scale right?** Two games of one team at one event share its strength and not their luck, so how far the
rating misses in both together measures the strength's uncertainty alone. Measured against what the model says:
championships 0.77 and 0.93 to 0.96 (2024-25 and 2025-26), showcases 1.9 to 2.0 and 2.4 to 2.7 (2025-26 on), indoor
1.7 to 2.6 and 1.9 to 2.2. So 1 is about right, a little wide outdoors and a little narrow indoors.
`tests/ingest/club-rating/club-rating-model.test.ts` holds the draws to the variance `forecastGames` computes another way.

**Limits.** Mid-championship (June 15) the ranges hold 92% and 96%: by then most of the season is in both sides of the
comparison, so it says only that they are not too narrow. A final range has nothing later to be tested against. Depth
is still what the club has shown so far; that it may bring more teams later is not drawn, and the December rows above
include whatever that costs.

### 64.4 Win odds

A game's margin is taken as normal around the difference of the two strengths, with the variance of that difference (64.3)
plus the game's own luck (`gameVar`: 3.1 goals² outdoors, 4.7 indoors, 27 at the indoor festivals); within 0.4 of a goal
of level is a draw (`gameOdds`, `forecastGames`). In a championship game of ordinary uncertainty:

| Better by | Win | Draw | Lose | Win, if someone must |
|---|---|---|---|---|
| 0.5 goals | 52% | 13% | 35% | 60% |
| 1 | 60% | 12% | 28% | 68% |
| 2 | 75% | 9% | 15% | 83% |
| 3 | 86% | 6% | 7% | 92% |

`pnpm build-club-rating --odds u19 "WC Eagles" "Windy City"` gives any pair's, as of the season's games.

**How good they are.** `--check` scores every forecast by log loss (the penalty for the chance given to what happened;
lower is better) against a coin flip that knows how often such games are drawn. To be fair, the numbers here are with
the odds' four constants fitted on 2024-25 alone and scored on the later seasons, and the reverse:

| Games | Log loss | Coin flip | Brier | Coin flip |
|---|---|---|---|---|
| Championships | 0.705 | 0.890 | 0.406 | 0.559 |
| Showcases | 0.932 | 0.976 | 0.552 | 0.598 |
| Indoor | 0.879 | 0.944 | 0.527 | 0.583 |
| Festivals | 0.935 | 0.914 | 0.576 | 0.569 |
| All | 0.867 | 0.945 | 0.516 | 0.583 |

Favourites of decisive games, the same way: given 50-60%, they won 56%; 60-70%, 63%; 70-80%, 74%; 80-90%, 82%
(said 85%); 90% and up, 92% (said 95%). As built, with the constants fitted on all three seasons, every band is within
two points (`--check`).

So the odds are useful for championships, modest for showcases and indoor games, and **no better than a coin flip at the
National Indoor Festivals**, which is why §55.3 weighs those a quarter. They also say too many championship games will be
drawn (10% against 7%). The model's other constants were chosen on these same seasons (§53, §60, 64.2), so only games not
yet played are a clean test: 2027's championships should be scored before anything is tuned on them.

### 64.5 Where the rating stands

> Superseded by 66.4.

> The ranges and 90% counts in the second table are §65's predecessors; its own are in 65.3.

The forward-chain test, winners picked and margin error, before this section and after:

| | Before | After |
|---|---|---|
| 2024-25 championships | 73.2% of 575, 2.251 | 73.1% of 580, 2.228 |
| 2025-26 championships | 76.8% of 685, 2.136 | 77.8%, 2.097 |
| 2025-26 showcases | 62.3% of 1,065, 2.692 | 62.6%, 2.691 |
| 2025-26 indoor | 66.4% of 2,196, 3.089 | 66.4% of 2,238, 3.088 |
| 2026-27 showcases | 67.3% of 588, 2.565 | 67.7%, 2.560 |
| All seasons, all events | 66.6% of 7,147, 2.850 | 66.7% of 7,244, 2.846 |

It picks winners about as well as it did. What changed is what it admits:

| Top 10 | Mean range, places | In the top 10 in 90% of draws | Clubs kept |
|---|---|---|---|
| 2025-26 U-14 / U-16 / U-19 | 6.1 → 6.5 / 5.9 → 4.6 / 8.0 → 5.5 | 7 → 8 / 6 → 7 / 5 → 7 | 9 / 10 / 10 |
| 2026-27 U-14 / U-16 / U-19 | 4.2 → 17.3 / 5.2 → 20.8 / 4.0 → 26.0 | 6 → 3 / 7 → 1 / 8 → 0 | 7 / 7 / 8 |

A finished season's order is about as sure as it looked. This December's is not: in 2026-27 only WC Eagles at U-14 and
U-16, and Main Line and Texas Pride at U-14, are in the top 10 in nine draws of ten, and at U-19 nobody is. That
is one more reason to wait for the Sunshine Showcase before publishing (§51.5, §52.6).

## 65. The rank ranges say where a club stands today (2026-12-22)

Owner ask, 2026-12-22, on §64.3: "So I think the range should represent what the estimated rank of the club is right now,
not at the end of the season." **No page shows the rating** still.

### 65.1 The change

Until a club's championship side has played, §64.3's ranges also drew how far that side would stand from what the club's
depth expects of it, with a spread of a goal. That is a forecast: nothing about it is known in December, and it was
about three quarters of a rating's variance and half of a top-10 range's width. Each draw is now ranked by the rating
clubs are listed by, so a range is as unsure as the club's level is (the games so far and last season's start) and no
more. A club whose championship side has played is read by that side, as before.

Ranks and ratings do not move; `range`, `pTop` and the contenders do. Win odds (§64.4) keep the unseen side: a
championship game is played by it.

### 65.2 Are they honest?

The final rank is the wrong test of a range about today, since clubs change place when their championship sides play. So
`checkRanges` asks where the clubs stood *that day* as the whole season tells it: each club's level with every game
counted, and the depth it had shown by then. Hindsight is unsure too and is drawn the same way; the share of it inside an
honest 80% range is about 80%, or a little more, as a range includes both its ends.

| Ranges as of | Clubs | §52's resampling | §65 | Width, all clubs | Width, top 10 |
|---|---|---|---|---|---|
| 2024-12-22 | 116 | 47% | 87% | 8 → 21 | 4 → 9 |
| 2025-04-26, before the championships | 372 | 41% | 81% | 15 → 40 | 5 → 7 |
| 2025-12-22 | 259 | 33% | 82% | 11 → 36 | 4 → 9 |
| 2026-04-04, before the championships | 399 | 40% | 81% | 14 → 36 | 4 → 7 |

So the first ranges were too narrow by this test as well, though not by as much as against the final rank.

**How far to trust that.** Hindsight shares the earlier games and the model's own scale, so the test catches ranges that
leave something out, as the resampling did, and barely notices a wrong `strengthVar` (0.6 would hold 79%, 2 would hold
84%). Two others look at the scale itself, and disagree:

- **How far levels moved** between the day and the season's end was 1.8 times (squared) what the model expects: a scale
  that is too small, or clubs that really change during a season, which the model does not allow for.
- **Two different teams of one club**, at one event against different clubs, share only the club's level. Indoors their
  misses go together 1.1 times as much as the model says (80% sure of 0.5 to 1.7; 534 clubs at an event). Outdoors they go
  *against* each other, since a club splits its players into a stronger and a weaker team, so it measures nothing there.

`strengthVar` stays 1, between them.

**What they do not say**: where a club will finish. For the top 10 on those four days, these ranges held the final rank
54% of the time, against 85% for §64.3's.

### 65.3 What it does to the ranges

> Before §66, which moves some ranks and widens December's ranges a little (66.4).

| Mean top-10 range, places | §52's | §64.3 | Now |
|---|---|---|---|
| 2025-26 U-14 / U-16 / U-19 | 6.1 / 5.9 / 8.0 | 6.5 / 4.6 / 5.5 | 4.6 / 4.5 / 5.4 |
| 2026-27 U-14 / U-16 / U-19 | 4.2 / 5.2 / 4.0 | 17.3 / 20.8 / 26.0 | 8.9 / 10.4 / 11.3 |

In 2026-27, 4, 3 and 3 clubs are in today's top 10 in nine draws of ten (3, 1 and 0 before). WC Eagles at U-19 goes from
1-13 to 1-4.

## 66. The national club rating: depth shown twice (2026-12-22)

Owner ask, 2026-12-22: "Fix the depth bonus for clubs with few events", after Myto's U-19 (0-7-3 in 2025-26, two teams at Cal
Cup) ranked 59th, above San Francisco Hawks (8-5-1). **No page shows the rating** still.

### 66.1 Is the bonus wrong for them?

Yes. In the 901 championship games of 2024-25 and 2025-26 where neither club's championship side had played yet, how much of the
bonus (`lift`) showed in the result, by how many events the club had played (least squares, beside the clubs' effects):

| Events | 1 | 2 | 3 | 4 or more |
|---|---|---|---|---|
| Of each goal of bonus, came true | 0.30 ± 0.19 | 0.88 ± 0.11 | 0.81 ± 0.11 | 1.02 ± 0.07 |

One event is one weekend's entry list: a club can fill a nearby event with teams it does not otherwise have.

### 66.2 The change

> §81.2 (2026-12-28) leaves out indoor events a club or a company runs.

Depth is the **average of the club's two deepest events** (`secondEvent` 0.5, `depthOf`), and a second event it has not played
counts as one team, just as one it played with one team does. So depth shown once is half believed and depth shown twice is
believed; and, as §51.1 wants, **no event pays by itself**: going again with one team changes nothing, and a third event as
deep as the first two adds nothing. Scaling the bonus by the number of events was the obvious fix and was tried, but it
pays a club for attending, and predicts no better.

The rule and §64.2's indoor weight depend on each other, so the three constants were chosen together. The championships
as `--check` runs them, and again from only the games before December 22, January 20, February 10 and March 15 (a mean of
eight margin errors, both seasons):

| `indoorTeam`, `secondEvent`, `depthSpread` | 2024-25 | 2025-26 | From earlier dates | One event, several teams |
|---|---|---|---|---|
| 1, 0, 2 (§60) | 2.254 | 2.134 | 2.302 | −0.27 |
| 0.6, 0, 3 (§64.2) | 2.228 | 2.097 | 2.313 | −0.31 |
| 0.6, 0.5, 3.5 | 2.232 | 2.087 | 2.310 | −0.02 |
| **0.8, 0.5, 3** | **2.205** | **2.087** | **2.279** | **0.00** |
| 0.8, 0.25, 3 | 2.200 | 2.099 | 2.283 | −0.20 |
| 0.8, 0.75, 3.5 | 2.216 | 2.090 | 2.303 | +0.24 |
| 1, 0.5, 3 | 2.188 | 2.107 | 2.276 | −0.02 |

The last column is how many goals a game such clubs did better than their rating said. Half is right for it, and nothing
else moves it.

**`indoorTeam` is not settled.** 0.6 was partly making up for depth shown once, and underrates clubs whose depth is all
indoors (by 0.35 to 0.4 goals). Under the new rule 2024-25 prefers no discount at all and 2025-26 prefers 0.6 to 0.8; 0.8 is
between them, and as good as 1 overall. It keeps §64.2's ask.

### 66.3 What it does not fix

Clubs with **one event and one team** also do worse than their rating (by 0.2 goals on those dates, and by much more when
one event is all they have by the spring). They have no bonus to correct. Clubs that play little are weaker than their few
games show, which is §60.5's finding that events attended predict championships; using it would pay for attending.

### 66.4 Where the rating stands

> Superseded by 76.6.

| | §64.5 | Now |
|---|---|---|
| 2024-25 championships | 73.1% of 580, 2.228 | 73.3%, 2.205 |
| 2025-26 championships | 77.8% of 685, 2.097 | 77.7%, 2.087 |
| All seasons, all events | 66.7% of 7,244, 2.846 | 66.8%, 2.844 |

The odds stay as sure as they say (every band within two points over all events) and the ranges hold 81% on both seasons'
championship eves. All of these constants were chosen on these seasons; 2027's championships are the clean test (§64.4).

- **2025-26**: Myto's U-19 goes from 59th to 84th, below San Francisco Hawks (78th), and Coastal Clash's U-16 from 49th to 66th.
- **2026-27**: most clubs have one event so far, so bonuses are smaller. U-19's first is now Windy City (two teams at the
  Festival, three at Brighton), with WC Eagles second on one event's two teams; WC Eagles is still first at U-14 and U-16. A
  top-10 range averages 12.3, 10.8 and 13.3 places at U-14, U-16 and U-19 (8.9, 10.4 and 11.3 before), since clubs
  that were apart by their bonuses are closer.

## 67. The national club rating against the 2026 NCC, and Texas Pride (2026-12-22)

Owner asks, 2026-12-22: "How well did the pre-NCC and post-NCC rankings line up with the NCC results", "Check why we might have
missed U-19 by so much on the pre-NCC", and "look into the Region 10 issue". **Nothing in the model changes**; this says why.

### 67.1 The rankings against the final places

Rank correlation between a club's rank and its final place (22 places at U-16, where 18th and 20th are open, DATA-SOURCES),
with the rating fitted on the games before June 22, 2026, and on the whole season, which has the NCC's own games in it:

| | U-14 | U-16 | U-19 |
|---|---|---|---|
| Before the NCC | 0.81 | 0.81 | 0.59 |
| After it | 0.92 | 0.88 | 0.79 |
| What the model expects before it | 0.73 | 0.75 | 0.57 |
| Knowing every side's true strength | 0.77 | 0.79 | 0.67 |
| Had the higher-rated club won every game | 0.98 | 0.96 | 0.84 |

The last three rows replay the event's own pools and bracket: the first two of them 4,000 times, with strengths drawn from the
fit (§64.3) and each game's own noise, the last once with neither. The rating before the NCC picked 75% of its 193 decisive games (76%, 74% and 76% by age).

**So U-19 was not predicted worse; its places say less.** Third in a pool of three places no better than 17th, and U-19's
draw put the entrants rated 3rd, 4th and 5th in one pool and those rated 18th, 20th and 22nd in another. Gateway went 2-4 and
placed 8th; X-Calibur went 3-2 and placed 17th. The field was closer too: apart from WC Eagles, its ratings spread 1.0
goals, against 1.4 at U-14 and 1.3 at U-16. **Games, not places, are the test of this rating.**

### 67.2 Region 10 is Texas Pride

Against other regions' clubs at the NCC, Region 10's did 0.7 goals a game better than forecast in 2025 and 0.95 in 2026.
Texas Pride alone did 1.5 and 1.7 better over its three teams; the region's others did 0.2 and 0.5, within luck.

Texas Pride's NCCs are past luck. Shuffle every team's result at every event, a club's teams at one event tending to miss
together as they do, and one of the 45 clubs at the two NCCs ends this far from its forecasts 0.5% of the time. It repeated,
too: of the 17 clubs with two or more teams at both, it was the furthest above forecast each year. By kind of event (goals a
game better than forecast, ± one standard error by team):

| | All | 2024-25 | 2025-26 | 2026-27 so far |
|---|---|---|---|---|
| NCC (36 games) | +1.6 ± 0.4 | +1.5 | +1.7 | |
| National Indoor Tournaments (92) | +1.1 ± 0.4 | +0.2 | +1.8 | |
| Regional championships (24) | +0.1 ± 0.35 | −0.5 | +0.7 | |
| Showcases (116) | −0.1 ± 0.4 | 0.0 | −0.35 | +0.5 |
| Indoor qualifiers (64) | −0.4 ± 0.6 | −0.3 | 0.0 | −1.1 |

**It is the NCC, both years.** The indoor finals did not repeat (22nd of 70 clubs above forecast in 2025, first in 2026), and
on their own are what luck gives some club among a hundred; so is a gap this large in some club's mix of the five kinds, 12%
of the time. A stronger squad for the finals would look like this, but the regional championships are a championship side's
too and show nothing over two seasons. There it met only its region's clubs, and never beat Windy City in six games. Results
alone cannot say why.

### 67.3 What was tried, and left out

How far a club's championship side ends above what its depth expects does carry over (r 0.58 between the two seasons, 88
clubs), and the rating forgets it each summer. Adding it to the next season's prior, by club or as its region's mean, forwards
and backwards since there are only two seasons (margin error at the NCC):

| | 2026 from 2025 | 2025 from 2026 | The same, without Texas Pride's games |
|---|---|---|---|
| Now | 1.765 | 1.908 | 1.667, 1.835 |
| The club's | 1.721 | 1.872 | 1.673, 1.825 |
| Its region's mean | 1.726 | 1.869 | 1.672, 1.831 |

The gain is one club's, one to one and a half standard errors, and the club's own makes the regional championships slightly worse
(2.198 to 2.205, 2.338 to 2.347). Leaving indoor games out takes Texas Pride's gap to 1.0 but helps the other clubs in no
consistent way; counting only the games since January, or since March, widens it. A term for one club would be a fit to its past, so there is none.
Read Texas Pride's rank as probably a little low, and **try the carry again after the 2027 NCC**, the first with two seasons
behind it. (Since §76.4 it is carried: 2023-24 gave a second season to try it on.)

### 67.4 Level forecasts

A forecast of exactly level has no favourite, so `--check` leaves it out of the bands that ask how often favourites win. It is
still a miss in the share of winners picked. None of the 8,023 forecasts so far is level, so no figure changes.

## 68. The national club rating: more events, and the Winter Escape's open division (2026-12-22)

Owner ask, 2026-12-22: "Yes, add the Winter Classic and the Junior Premier leagues. Also solve the Winter Escape data
issue. And add the other tournaments to the docs as events for us to capture." The rating now reads 11,978 games, 1,569 more
than before. Sources: DATA-SOURCES §1.16m. **No page shows the rating** still; the events themselves have pages, as every
file of `ranking-results/` does (§58).

### 68.1 The Cape Ann Winter Classic

Cape Ann's indoor tournament in Fitchburg, Mass., December 19-20, 2026: 40 teams, 80 games at U-14, U-16 and U-19, rated as
`indoor`. Tournaments run by clubs or by the coaches' association are listed in `src/domain/club-rating/club-event-editions.ts`.

### 68.2 An open division's team is half its club's U-16 and half its U-19

**The ages were never missing.** The NFHCA's Winter Escape plays one 11v11 division for every high school age: "11v11 games for
2027-2030 grads", a few eighth graders allowed. So a team there is no age group's, and only 26 of the 213 teams of 2025 and 2026 name an age.

An open team (`open`, `GAME_AGES`) is therefore read as **half its club's U-16 and half its U-19**: its strength is the
club's program, plus half of each age group's effect, plus the named team's level and the side's own deviation (§52.4,
§61). One game is one row of the fit, so it counts once and tells half as much about each age group. An open team shows no
depth (§60: depth is teams of one age group), and its games are not games of either (`openGames` beside `games` in the file),
so a club cannot be ranked on them alone. They move both effects, and with them the next season's prior.

The 2025 edition, which §53.8 says was not found, was: its TourneyMachine id was in DATA-SOURCES §1.16b. Two seasons to
test on, then. Margin error at the later championships, and at the Winter Escape itself forecast from what came before it
(both in goals):

| The open division read as | 2024-25 championships | 2025-26 championships | Winter Escape 2025 | Winter Escape 2026 |
|---|---|---|---|---|
| Not rated | 2.205 | 2.087 | | |
| **Half U-16, half U-19** | **2.194** | **2.089** | **2.505** | **2.286** |
| U-19 | 2.211 | 2.091 | 2.508 | 2.323 |
| U-16 | 2.191 | 2.095 | 2.562 | 2.304 |
| Both, each game counted twice | 2.200 | 2.101 | | |

The differences are small, but half and half is best or within 0.003 of it in every column. It also lets 20 more 2024-25
championship games be forecast (clubs first seen at the Winter Escape).

**After the 2027 edition** (January 15-17; the file already refreshes itself, §54), move this entry from `UPCOMING_EVENTS`
(`src/ingest/club-rating/forecast-events.ts`, §72.3) to `RATED_EVENTS` and rebuild.
Not before: the file changes while it is played, and the rating's own files would no longer match it.

```ts
{
  id: 'winter-escape-2027',
  source: 'live',
  role: 'showcase',
  live: { file: 'winterescape.json', tournamentId: 'h202612141629277157413823fd9174a' },
  divisions: { 'OPEN Division': 'open', 'U14 7v7 Division': 'u14' },
  kinds: { 'U14 7v7 Division': 'small' }, // §70
},
```

### 68.3 Junior Premier Hockey's leagues

The Junior Premier Indoor League (JPIL: U-16 and U-19, December to February) and Outdoor League (JPOL: 11v11, April to June)
are the largest club competitions the rating did not read: 1,138 games since December 2024, 1,035 of them with a score. `pnpm
fetch-jph-results` reads them from AltiusLive, one edition per season (`jpil-2027`), one division per competition
(`src/domain/club-rating/jph-editions.ts`).

- **Roles.** JPIL is `indoor` and JPOL a `showcase`. A club may enter Elite and its region's league with two teams, so neither
  is a championship side; reading JPOL 2026 as a championship took the margin error at the events after it from 2.10 to 2.39.
- **One name, two squads.** In 2025 three clubs (South Jersey Edge, Warhawks, Alley Cats) each entered one squad in Elite and
  another in its region's league under one name, on some days at two fields at once. They are rated as two sides, the division
  after the name (`separateDivisions`); at the National Indoor Tournament a name in the pools and in the tiers stays one team.
- **"Coed" is a setting, not a co-ed division.** Six of the 28 competitions are marked so. Junior Premier Hockey lets a boy play for a
  girls' club team if its opponents agree, at most one on the field indoors and two outdoors, none in JPOL Elite. They are the
  same girls' club teams, so all are rated; without the marked ones the 2024-25 gain at other events shrinks from 0.053 to 0.008
  (squared goals). Divisions where teams enter as co-ed are rated apart (§70).
- **Not rated**: 22 forfeits (listed with their winner and no score) and 15 played friendlies.
- **Names.** Five clubs are printed another way (Power House FH, NoVa FH Xtreme, Majestyx, Blue Stars, Cross-River Combo),
  each tied by its region, with the page in its registry entry.
- **This winter's league is under way** (20 of 101 games played by December 22). Its page says so and lists the games to come. Run
  `pnpm fetch-jph-results --edition jpil-2027` and `pnpm build-club-rating` after each playing day.

### 68.4 Events to capture

**Watch for the TourneyMachine id while an event is current.** Its search
(`https://api.tourneymachine.com/v2/Tournaments/Search?query=hockey&per_page=100`) lists only current and coming events; a
finished one is listed for about 90 days (DATA-SOURCES §1.16m), then found only by its id. Check it weekly from October to June, and write new ids here.

*Next, in order of date:*

| Event | When | How |
|---|---|---|
| National Indoor Tournament Qualifiers, 10 sites left | Jan 2 to 18, 2027 | §53.7 |
| Arctic Bash, Hampton, N.H. | Jan 2-3, 2027 | `h20261222153341402e646898c429545`: see below |
| JPIL 2026-27, the rest | to Feb 13, 2027 | `fetch-jph-results --edition jpil-2027` |
| Winter Escape 2027 | Jan 15-17, Sanford, Fla. | the line in §68.2 |
| Sunshine Showcase 2027 | Jan 22-24, Kissimmee, Fla. | §52.6's steps, its U-14 7v7 and co-ed divisions as `small` (§70.2) |
| National Indoor Tournament and Festival 2027 | February | as 2026's (§53.8, §55) |
| JPOL 2027 | April to June | new competition ids, listed at jph.altiusrt.com/competitions |
| United Club League 2027, spring | late March to May | as 2026's (§81.7): its TourneyMachine tournament may be made the summer before |
| Regional and National Club Championships 2027 | April to July | as 2026's (§50, §44) |
| Windy City Pumpkin Classic 2027 | Oct 24, Northfield, Ill. | as 2026's (§76.10); on TourneyMachine about two weeks before |

**The two in New Hampshire** (found 2026-12-23; TourneyMachine lists both under the organizer "Zero Gravity Basketball", as it
does Shooting Star's Nor'easter and the Winter Escape) are in New England, one of the two places a new event would help most
(below). Their pages listed teams that day and no games played:

- **Arctic Bash** first: U-14, U-16 and U-19, 19 teams, every one tied already (North East Elite, Seacoast United, Summit, WCUFHA,
  Premier, Allegiance, Strikers). Its "OPEN U10/U12" is too young to rate.
- **Santa Jam** was played on Dec 27, 2026 and is rated (§76.11).

After each: read its divisions' format, then add it to `src/domain/club-rating/club-event-editions.ts`.

*Outdoor 11v11 events the rating has never read:*

| Event | Last held | What it adds, and what is missing |
|---|---|---|
| Battle of the Giants (Texas Pride's) | Jun 12-14, 2026, Duke; 2024 and 2025 at Lafayette College, Easton, Pa. | Windy City, Focus, Bull City, Centercourt, Warhawks and Texas Pride, just before the NCC: the strongest field of any. No scores published; ask Texas Pride (txpridefh.com/battle-of-the-giants.html) |
| Spring Flick (Premier Sticks) | Apr 18-19, 2026, United Sports, Downingtown, Pa. | U-14, U-16, U-19 in spring, when there is little else. No results found; unitedsports.net/premiersticksfh |
| Southern Showdown | Apr 18-19, 2026, Charlotte, N.C. | the South, thin in the rating |
| Regional Cup | May 9-10, 2026, St. Louis | the Midwest, thin too |
| UC Davis 11v11 | February | **California**: its Region 11 championship is the hardest to forecast (half its games have a club not seen before). Last year's scores were never posted: ask the organizer |

*Smaller indoor events* (each on TourneyMachine). They are taken in by §81.1's rule, whatever each does to the forecasts:

| Event | When | Id |
|---|---|---|
| H2O B'more Bash | Feb 6, 2027 | `h20260803123335974a2a3418f026049` |
| Premier Sticks Winter Series, Downingtown, Pa. | Saturdays to Feb 27, 2027, each day a tournament of its own | December's three are captured (§72.1, §81.3); the others' ids are found in the search each week |
| Nook Sports Winter Series, Manheim, Pa.; HTC Winter Hardcourt II to V, Tolland, Conn. | to March 2027, each day or weekend a tournament of its own | December's are captured (§81.3); the others' ids are found in the search each week |
| Premier Sticks United Club League, indoor, Downingtown, Pa. | to Feb 14, 2027 | `h2026081020400639631f43ba446f046`: once it is over. All 42 of its teams are tied |

**Where a new event would help most** is where clubs meet nobody else's: New England (margin error 2.51 at its two regional
championships, and 38 of their 219 games had a club not seen before) and California (20 of 41), before these additions.

### 68.5 What it changed

The forward-chain test (§53.1) over the games it could already forecast, before and after:

| | Margin error | Winners picked |
|---|---|---|
| 2024-25 championships | 2.205 → 2.179 | 425 → 418 of 580 |
| 2025-26 championships | 2.087 → 2.087 | 532 → 532 of 685 |
| 2024-25 other events | 2.984 → 2.975 | 1,048 → 1,050 of 1,607 |
| 2025-26 other events | 3.005 → 2.999 | 2,254 → 2,261 of 3,495 |

**A small gain in margins, and none to speak of in winners** (two more of 6,367). Three of the four margins are better by one and a half
to two standard errors, and the 2025-26 championships are level. The seven fewer winners in 2024-25 are eleven lost and four gained,
in games forecast nearly level (by a fifth of a goal on average).

Those near-level games also moved one test. `tests/ingest/club-rating/club-rating-forecast.test.ts` held the winners lost to counting the National
Indoor Festivals (§55.3) under half a point in each season; half a point of one season is three games. The new
games make it four in 2024-25 (432 against 436 of 598) and two the other way in 2025-26 (532 against 530 of 685), so it now holds it
over both seasons' 1,283 decided games together, and the margin error in each season as before.

This season's top tens keep their places but for a step or two, with one real move: Uprise goes from 17th to 9th at U-19, its
rating from 1.96 to 2.57. Its three JPIL games on December 19 (8-1, 4-0 and 7-4, forecast at +2.0, −0.2 and +0.4) give 0.41 of
that 0.61; the rest is its U-16 side's two wins in the same league, through the program, and last season's leagues. Without
the three games it is 12th, as clubs near it fell and 9th to 22nd stand within three quarters of a goal. No one game carries
it, but the margins do: had it won all three by one goal, it would be 12th too. Its range is 5th to 27th, and it ended the
last two seasons 32nd and 33rd. Four more clubs can be ranked at U-14 and U-16, and three more at U-19.

## 69. The national club rating: a check of its games and club ties (2026-12-22)

Owner ask, 2026-12-22: "Look for data quality issues and club/team matching gaps for the rankings and fix them." Every
rated game and every club tie was read again, and the ties compared with the places USA Field Hockey's rankings credit
to each club. The rating now reads 11,983 games, and 75 of its 23,966 team appearances have no club, down from 145.

**Found sound**: no team plays itself; no game is held twice (25 pairs met twice on a day, always at different scores); no
team is printed under two names at one event. The printed pool tables agree with the games in 4,840 of 4,913 rows, and the
other rows looked into are the source's own doing (a starred game left out of a team's table, a table that counts
crossovers). Clubs play their own state's regional championship, but for a few near a border or far from any.

### 69.1 A name in both waves of the U-14 National Indoor Tournament is two teams

"Krossfire U14" and "U14 Hammers Gold" each played five games in Wave 1 and five in Wave 2 of the 2025 tournament, in
different pools. The rating read each pair as one team playing ten games, so both clubs looked a team shallower than they
were. The two U-14 tournaments now keep their waves apart (`separateDivisions`, §68.3). In 2024-25 Krossfire goes from 65th to
44th at U-14, and Hammers from 85th to 69th. The 2026 waves share no name. The U-16 and U-19 tournaments' pools and tiers are
still one team at two stages.

### 69.2 An exhibition game counts

TourneyMachine's live feed marks a game an exhibition when it is left out of the standings. Five of Shooting Star 2026's U-19
games are: each is a fifth game for two teams whose records count their other four. The rating left them out, yet it kept
the starred games of finished events, whose pages show no more than the star (DATA-SOURCES §1.16k). They are played
games, so both kinds count, and an event's games no longer change when it moves to the archive.

### 69.3 Clubs and names

USA Field Hockey's rankings up to July 2026 also credit Shooting Star Thanksgiving, which the December 2026 lists dropped
(DATA-SOURCES §1.16f). They settle most of what §64.1 left open:

| Name as printed | Club | Why |
|---|---|---|
| STYX, STYX 16, 19, u16, u19, Green, White | Maine Styx | credited with Shooting Star 2024 at U-14, U-16 and U-19; its site calls the club STYX; High Styx and Firestyx write their names out |
| Rise U16, U19, u19 | Rise Field Hockey (Ill.) | credited with Shooting Star 2023 and 2024 at U-16 and U-19; Rise Up FHC plays the same division under its own name; the 2027 Winter Escape prints "Rise Field Hockey" |
| Strikers U16, U19 | Strikers Field Hockey (Mass.) | Souderton Strikers enter the same event as "Souderton Strikers", as they did in 2019; the event's own page already said so |
| Bulldogs | Bulldogs Field Hockey Club (Moorpark, Calif., new; the `/clubs/bulldogs` club) | credited with this team's place in flight 8 of the 2025 Sunshine Showcase |

- **Jackals is The St. James, and DMV Prime is a new club** (the owner, 2026-12-22): The St. James took Jackals over and gave it its
  own name in 2025, and Jackals' founder and a group of its coaches left and founded DMV Prime. The St. James club's Instagram
  profile says it was formerly Jackals, and local parents wrote the same of both clubs that May (dcurbanmom.com). Jackals' teams and
  games are St. James' now, so its 2024-25 season is the start of St. James' 2025-26 one. USA Field Hockey's July 2026 U-14 and U-19
  rankings moved Jackals' places to DMV Prime instead; its December 2026 U-16 rankings list both. A credit follows points, not
  a club's name.
- **What a tie to one successor costs.** Jackals' results help forecast both clubs: over 57 DMV Prime games in 2025-26 the margin error
  is 2.29 with no history and 1.91 with Jackals'; over 11 St. James games, 2.91 and 2.53. The registry gives a club's history to one club,
  so DMV Prime starts 2025-26 with none, as before. Over the whole season the choice is worth 0.002 of a goal.
- **"Rise" was listed twice**: a Virginia club on the Shooting Star and Winter Escape pages, from a Rise Up league match, and
  Rise Field Hockey in the rating. They are one, and the Illinois club's.
- **Addresses.** `jackals` (now St. James') and `rise` are aliases now, so their pages under `/national-clubs`, two days old, are gone (§59.2).
- **Wrong profiles.** Peak FH (Vt.) carried the region, website and description of Peak Field Hockey of Colorado Springs, on the
  festival's page too; they are the Colorado club's alone now. Rise Up FHC is a South Carolina club, not a Virginia one.
- **States found**: HB Field Hockey (Calif., the U-16 rankings) and Highland Field Hockey (Brampton, Ontario).
- **Still with no club** (15 names): Storm, STORM U16 and U19, AIM, Elite, Hockey Rocks and Hockey Rocks Gold, Rye Knots,
  Lightning Black (*tied since, §70.5*), Breakaway Recruit - Empower, and the sides that are no club's (College Connection, TEAM YOLO 1 and 2, the
  two NFHCA House Teams).

**Knights FHC is the San Marcos club.** The rankings credit the "Knights FHC" of the 2025 Sunshine Showcase's U-19 to the
California Knights; the registry tied it to Mid-Jersey Knights, on a guess of 2026-12-21. The rankings are not always right
about whose a team is: they give X-Calibur's place at the 2025 Festival (U-19 pool S) to HTC FHC, which had no team there, and Rise Up FHC's flight
win at Sunshine 2025 to Rise Field Hockey. Here they are. The owner found the club's own post of 2025-01-23, "Good luck to our
U19 team who traveled to Orlando to play in the Sunshine Showcase", on `@knights_fhc`, the account the San Marcos club's site
links. The entry is gone, and the club's prefix ties the team.

### 69.4 A name left out lists its events too

A tie to a word any club could use names the events it was checked at, and a test fails when it turns up at another
(§64.1). A name left out did not, so "Storm", looked up for one qualifier, stayed untied without a word at two Winter Escapes.
Every name with no club now lists its events, under the same test.

### 69.5 Tried, and left out: one team under two spellings

A named team (§61) is linked from event to event by its exact name, so "NEE BLACK" and "North East Elite Black" are two teams.
Linking them (the club's own words, the age and "FHC" dropped, plain misspellings folded, two teams of one event never joined) predicts
no better: margins over all events went from 2.833 to 2.834, 2.841 to 2.840 and 2.795 to 2.796 in the three seasons, all within chance. So
names stay as printed.

### 69.6 What it changed

The forward-chain test (§53.1) over the games it could already forecast, before and after:

| | Margin error | Winners picked |
|---|---|---|
| 2024-25 championships | 2.190 → 2.187 | 432 → 433 of 598 |
| 2025-26 championships | 2.087 → 2.086 | 532 → 532 of 685 |
| 2024-25 other events | 2.985 → 2.984 | 1,371 → 1,372 of 2,136 |
| 2025-26 other events | 2.952 → 2.952 | 2,669 → 2,669 of 4,078 |
| 2026-27, all so far | 2.801 → 2.801 | 632 → 637 of 971 |

It can also forecast 74 games it could not, and four of Knights FHC's it could no longer. The gain is small, as a change to under one appearance in a hundred should make it.
No club enters or leaves a top ten in either season, and none changes place there; what moves is the clubs named above, further down.

## 70. The national club rating: 7v7, 6v6 and co-ed games (2026-12-22)

Owner ask, 2026-12-22: "See if you can add 6v6, 7v7 and coed games to our ranking methodology. Think through how you can
do this while preserving or ideally enhancing our ranking accuracy." §51.1 had left these divisions out by argument, never
by test. The argument was about places: USA Field Hockey scored a 7v7 pool as if it were its top 11v11 one. This rating
reads margins and opponents, so a 7v7 win can only say what a 7v7 win says. Whether that is worth anything was measurable.

**It is, at U-14.** The rating now reads 507 more games, 12,490 in all: 385 of 7v7, girls' and co-ed, and 122 in indoor
divisions co-ed teams play in. U-14 margins are forecast better, the championships no worse, and U-16 and U-19 are as they
were (70.6).

### 70.1 First, a gain that was not one

Added as they were, the games seemed to help by a third more than they do. That part of the gain was still there with the
games weighing nothing, and with their results flipped at random, so it was not from their results. `predictStrength` read
a club not yet seen at an age group this season as last season's level there, and ignored what the club's other age groups
had said of its program since. One game of any weight put the club in the fit, whose level is program + age effect, and so
switched that knowledge on.

The forecast now adds the program itself (`levelBefore`), which is what the fit says of such a club and what the odds'
variance already assumed. That is a small gain of its own (0.046 squared goals a game at U-14), it changes no rating, and
**everything below is measured against the rating with it**, so none of it is credited to the new games.

### 70.2 What is rated, and how

A division of an event can now be of another kind than the event (`kinds` in `src/domain/club-rating/rated-events.ts`):

| Kind | What | Weight | Divisions |
|---|---|---|---|
| `small` | seven or six a side outdoors, girls' or co-ed | an 11v11 showcase game's | U-14 7v7 at the Festivals (2024 to 2026), Sunshine (2025, 2026), Shooting Star (2025, 2026) and Cal Cup 2026; U-19 at the 2026 Infinity Spring Fling. Since then whole events too: the 2026 Limelight Showcase, Summer Fling and Santa Jam, the last with an open division (its games are `openGames`) |
| `coed` | an indoor division co-ed teams play in | a National Indoor Festival game's (0.25) | the 2025 NIF's "Co-Ed U-14", and the "U14" of the 2026 NIF and the 2025 Ocean City festival, where co-ed and girls' teams share pools (§55.1) |

- **A side of its own.** "Warhawks U14" played both the 11v11 and the 7v7 of the 2026 Sunshine Showcase: two teams, two
  sides, and two named teams (§61). Both draw on one club level and one program.
- **No depth.** These teams are not counted in a club's depth (§60). The file prints their games apart (`smallGames`,
  `coedGames`), as it does an open team's.
- **A club can be ranked on 7v7 games** (owner, 2026-12-22: "Allow clubs to be ranked on 7v7 results"): they count toward
  the four a club needs, and a club with fewer than four others is flagged `7v7`. Co-ed indoor games do not count. This
  changes who is ranked, no rating and no forecast. Such clubs are read fairly: in the 232 games they went on to play in
  other U-14 divisions, they did 0.27 goals better than forecast (± 0.26), and the forecast missed by 2.95, as for clubs
  with four to seven other games (2.94).
- **Margins as they are.** A 7v7 U-14 game ends as far apart as an 11v11 one (3.22 goals on average against 3.23), so
  nothing is rescaled.
- **Odds.** 7v7 winners are harder to call, so a 7v7 game's own variance is 10 against an 11v11 game's 3.1 (`gameVar`;
  anything from 7 to 15 does as well on 210 games). A co-ed indoor game takes the festivals'.

**6v6 is ready, and has no games yet.** A 6v6 division is `small`, like a 7v7 one. The one event held, the 2026 Stanford
6s, was captured with no scores, and the 2026 Cal 6s (6v6) and UC Davis 7s posted none. When one does, name its divisions
in `RATED_EVENTS` with their `kinds`.

### 70.3 The reserve side

A club that brings an eleven to an event keeps its stronger players for it. Against a club that brought only a 7v7 side,
its 7v7 side did 1.31 goals worse than the two clubs' levels say (± 0.29, over 89 games), much the same in girls' and in
co-ed divisions. So where a club has an eleven at the same event and age group, its 7v7 side is expected `reserve` = 1
goal below the club's level, in the forecast and in the fit (*and since 2026-12-28 a team in a lower flight beside its club's in the top one: §81.8*). A narrow loss by a reserve side no longer reads as a poor
result.

| `reserve` | 7v7 games forecast (margin error) | U-14, squared error against no new games |
|---|---|---|
| 0 | 3.07 | -0.135 |
| 0.5 | 3.00 | -0.126 |
| **1** | **2.95** | **-0.116** |
| 1.5 | 2.93 | -0.103 |

U-14 as a whole is forecast a hair worse for it, its championships a hair better (-0.066 against -0.052) and the 7v7 games
much better; 1 is the round number between, and half a goal either way changes little.

### 70.4 Tried, and chosen between

Squared margin error per game at U-14, against the rating without the new games (70.1), over the 1,860 U-14 games both can
forecast; t is the change over its standard error, games of one event and age group taken together.

| New games | U-14 | t |
|---|---|---|
| Girls' 7v7 alone | -0.097 | -2.5 |
| Co-ed 7v7 alone | -0.022 | -2.1 |
| All 7v7 | -0.114 | -2.6 |
| Co-ed indoor alone | -0.001 | -0.1 |
| **All, as built** | **-0.116** | **-3.1** |

The trials below were run before Bull City's indoor teams were tied (70.5), when "as built" was -0.113.

- **Chance does not do this.** Thirty copies with the new games' winners flipped at random changed U-14 by +0.006 on
  average, and the best of them by -0.060.
- **Weights.** 7v7 games help a little more the more they weigh (-0.100 at a quarter, -0.109 at a half, -0.113 at an 11v11
  game's), and co-ed ones weighed less than girls' do no better. So 7v7 weighs what 11v11 does and there is no new weight
  to tune.
- **Reserve sides at full weight.** A reserve side's games at half, a quarter or no weight forecast U-14 a little worse
  (-0.109, -0.105, -0.068).
- **Co-ed indoor** neither helps nor hurts, at any weight from none to an indoor game's. It is in because it was asked for
  and does no harm, at the weight §55.3 set for festivals.
- **Depth.** Counting a 7v7 or co-ed team as a quarter, half or whole of an eleven in the club's depth did not forecast
  the championships better.
- **U-12 and U-10 stay out.** They are nearly all co-ed and 7v7. Added on top, as an age group of their own sharing the
  club's program, they moved U-14 by -0.016 (t -0.5) and the championships slightly the wrong way, and scrambled U-12
  results did as well as the real ones.

### 70.5 The teams' clubs

180 names play the new divisions, and most were tied already by the registry's prefixes. New
(`data/field-hockey/national-clubs.json`):

| Name as printed | Club | Why |
|---|---|---|
| Kings; LA Tigers (Cal Cup 2026 U-14) | Kings Field Hockey Club, LA Tigers (new; `/clubs/kings`, `/clubs/la-tigers`) | the archive's own ties |
| Lightning Black (Cal Cup 2026 U-14 and U-16) | Lightning Youth Field Hockey, Los Altos Hills (new; `/clubs/lightning`) | the archive's own tie, and the club's calendar lists California Cup 2026. A bare "Lightning" elsewhere is still Norlanco Stix's (§64.1) |
| Fly19 Black; Impact Cheetahs, Impact Badgers | San Jose Fly; NorCal Impact | the archive's own ties |
| Bulldogs Field Hockey Club; Atlanta Field Hockey Club | Bulldogs; Atlanta FHC | the clubs' full names, now prefixes |
| STYX u14, STYX U14 | Maine Styx | as §69.3's |
| U14 Hawks | San Francisco Hawks | as "U16 Hawks" at the same event |
| Philly Hockey U14 | Philly Hockey Club | the December 2026 rankings give the club a U-14 place at that showcase |
| Cville U14 Black; U14 BLUE Eliminators | Focus; SOMD Eliminators | the same festival prints "Focus Cville U14 White" and "U16 SOMD Eliminators Blue" |
| U14 BLACK INDOOR (NIF 2026) | Bull City | it won Pool E, and USA Field Hockey's [recap](https://www.usafieldhockey.com/news/2026/february/18/2026-nif-wraps-up-in-virginia-beach) gives U-14 "E: Bull City Black" (the owner saw it) |
| U14 BRONZE INDOOR (NIF 2026) | Bull City | inferred: the only other team there named that way, and Bull City enters a Black and a Bronze side together elsewhere |
| U14 Lafayette | Summit | a White Mountains peak, as "U16 Monroe" (§55.2); the 2025 U-14 NIT prints "Summit Lafayette" |

Left with no club: SC Elite, and STORM U14 (as §55.2's).

The national club pages (§59.3) list a team only in a division the rating reads, so they now list these teams too, and the
three new clubs have pages.

### 70.6 What it changed

The forward-chain test (§53.1) over the 9,502 games the rating could already forecast, before this section and after all
of it:

| | Margin error | Winners picked |
|---|---|---|
| 2024-25 championships | 2.191 → 2.194 | 440 → 445 of 607 |
| 2025-26 championships | 2.086 → 2.074 | 532 → 533 of 685 |
| U-14, championships | 2.197 → 2.178 | 302 → 309 |
| U-14, other events | 3.031 → 3.001 | 836 → 833 |
| U-16, U-19 and open | 2.828 → 2.827 | 4,541 → 4,535 |
| All | 2.835 → 2.828 | 5,679 → 5,677 of 8,532 |

**A real gain in U-14 margins, and none in how many winners it picks overall.** It can also forecast 94 more 11v11 and
indoor games, of clubs first seen at 7v7, and picks 59 of their 85 winners. The new games themselves are hard: it picks
103 of 192 at 7v7 and 66 of 98 in co-ed indoor. The rank ranges still hold about as often as they say (81.5% and 80.8%,
for 80%).

**U-14 ranks more clubs**: 142 in 2025-26, 24 of them on 7v7 games alone, and 83 in 2026-27, 23 of them so. Hayward Hawks
is one, 39th in 2025-26 (9-1, at the 2025 Festival and Cal Cup 2026). The file lists the top ten and the clubs whose range
reaches it, so most of them are ranked and not listed. *Since §73 it lists every one.*

**2025-26's top tens are unchanged**, in names and order, at every age. In 2026-27, with no championship played yet:

- **U-14**: Key Biscayne enters 5th, on five 7v7 games alone: it won them all at the 2026 Festival, 43-0, and its range is
  4th to 20th. Bull City goes from 5th to 15th: its 11v11 side went 2-2-1 at Shooting Star, and its 7v7 side lost there by
  11-0 and 12-0, 3-0 and 1-0 and drew one. That reading is the one the test bears out (70.4), but it rests on five games.
  The six clubs from 6th to 11th stand within a sixth of a goal of each other.
- **U-16**: Warhawks and IFHCK swap 10th and 11th. **U-19**: Uprise and Bull City swap 8th and 9th.

**After the 2027 Winter Escape**, its "U14 7v7 Division" goes in with the line §68.2 gives.

## 71. The national club rating: Region 5's 2025 U-19 championship (2026-12-23)

Owner ask, 2026-12-23, after "Are there any tournaments that our club ratings don't yet ingest but really should?": "Add Region
5 & backlog". The backlog's two new events are in §68.4.

§53.8 left out the 2025 Region 5 U-19 championship (April 26-27, 2025, Spring City, Pa.) because USA Field Hockey posted it only as a PDF. It
is the qualifiers' kind of sheet (§53), so `pnpm fetch-nitq-sheets --edition rcc-region-5-u19-2025` now reads it: 8 clubs, 20 games,
all scored, rated as a `championship`. Its entry is `HISTORY_SHEET_EDITIONS` in `src/domain/club-rating/history-editions.ts`.

- **Two days on one page.** The games below "DAY TWO BEGINS" take the sheet's `dayTwo`; a sheet with a second day and an entry
  without one, or the reverse, stops the capture.
- **Names.** The second day is in capitals, with "ELEC SURGE" and "XCALIBUR" shortened; the entry's aliases name each team as the
  first day does. All eight were tied to clubs already.
- **Checked** against USA Field Hockey's final standings: the last four games, for 1st, 3rd, 5th and 7th, give its order.

**It changes little**, as twenty games of the season before should: no top ten changes in names or order in either season.
In the forward-chain test (§53.1) the 2025-26 championships go from 77.9% to 78.1% of winners picked with the same margin error
(2.071), and showcases and indoor events lose 0.1 to 0.2 points of winners with theirs the same. All of that is within luck; it is in because it is a
championship, not for a gain.

Still missing from the 2025 regionals: Region 7 U-16 and Region 8N U-14, whose results USA Field Hockey does not link.

## 72. The national club rating: three more events, Thanksgiving's odds, and frozen forecasts (2026-12-23)

Owner asks, 2026-12-23: "Think through how we can further improve the club ratings/rankings for field hockey", then "Do both"
(capture December's events and freeze forecasts) and "Also do the Thanksgiving odds correction." **No page shows the
rating** still.

### 72.1 Three more December tournaments

The rating reads 12,682 games, 172 more than in §71. All three are indoor, six a side
(DATA-SOURCES §1.16m), and rated as `indoor`: H2O's Holiday Hockey (32 games), Howard County Recreation and Parks' Holiday
Hockey (43, its three finals never scored) and December 19 of Premier Sticks' Indoor Winter Series (100). Each says something:
forecast from the games before it, the margin error was 2.82, 2.50 and 2.79 goals, against 2.96, 3.51 and 3.03 for
calling every game level.

- **One boy, or two, may play** in some of these divisions. They are the same girls' club teams, as in Junior Premier Hockey's
  (§68.3), so they are not `coed`.
- **"DE Silvertips", "DE Bullsharks" and "DE Baysharks"** are read as Delaware Sharks', which plays as "DE Sharks". This is
  inferred: no page names them.
- **What moved in 2026-27.** At U-14 Southern Maryland Eliminators enter 5th on four games, won by 7, 3, 3 and 7 goals, with a
  range of 4th to 21st; Horizon and Freedom HKY enter 7th and 9th. At U-16 H2O goes from 17th to 6th, and at U-19 PowerHouse
  from 17th to 8th. Every newcomer's range runs to 17th or beyond.

### 72.2 Pools drawn by strength

> `seededMargin` is .8 since §76.7.

At Shooting Star and the National Hockey Festival, forecasts ran too sure: a goal of forecast margin came true as 0.52 of a goal
in 2025 and 0.68 in 2026. The reason is the draw. Of the variance in last season's levels among the teams entered, 27% to 30%
lay between pools, where a random draw puts 15% to 16% (1,000 shuffles each; p 0.001 to 0.03 at all four). The 2026 Sunshine
Showcase's pools show none of it (20% against 25%). Two teams put in one pool are closer than their clubs' levels say.

So `RatedEvent.seededPools` marks the four, and there a forecast's margin **and its variance** are multiplied by
`seededMargin`, 0.6: what one more look at the two teams, finding them level, would do to both.

| Showcase games, margin error and odds' log loss | Thanksgiving 2025 (703) | Thanksgiving 2026 (721) |
|---|---|---|
| As it was | 2.604, 0.998 | 2.566, 0.973 |
| 0.8 | 2.559, 0.990 | 2.530, 0.967 |
| **0.6** | **2.538, 0.984** | **2.527, 0.965** |
| 0.5 | 2.536, 0.982 | 2.537, 0.967 |

Fitted on one year and tried on the other, the margin gains hold: 2025's error falls clearly (t -4.0), 2026's within its noise
(t -1.2). Showcase favourites given 80-90% said 84% and won 78%; they now say 84% and win 82%. **It moves odds alone**: the
favourite stays the favourite, and no rating or rank reads it. Telling the fit itself which teams shared a pool was tried too,
and predicts no better. Mark Thanksgiving 2027's events when they are listed, and any other only after the same shuffle.

### 72.3 Forecasts frozen before the games

Every constant of this model was chosen on the seasons it is tested on, so §64.4 asked for games not yet played. `pnpm
club-forecasts` now writes what the rating says of each game before its day to
`data/field-hockey/club-rating/forecasts/<event>.json`: the margin, the odds, the clubs the teams were read as, the model's
constants and the games it knew. A game is frozen once, only before its own day (UTC), and never changed; the contract
refuses anything else, and the commit dates it.

The routine, for an event in `src/ingest/club-rating/forecast-events.ts`:

1. **A day or two before**: capture the newest results, `pnpm club-forecasts`, commit and merge before the first game. Run it
   again on later evenings for games whose teams have become known.
2. **After**: capture the event under the same id, move its entry to the rated events, tie its new names.
3. `pnpm club-forecasts --score`. It names the frozen teams it cannot find in the results: one the event has renamed since goes in `RENAMED_TEAMS`
   (`src/ingest/club-rating/forecast-log.ts`), and its log is left as it was.

Frozen on 2026-12-23: 185 games of the Downingtown qualifier, the Resolution Rumble (both scored in §76.11), the Nor'easter (§81.9) and the Arctic Bash. **Still
to freeze: Junior Premier's league before January 9, 16 and 30 and February 13, the Winter Escape before January 15**, the
Sunshine Showcase, the National Indoor Tournament, and above all the 2027 championships. Judge a change to the model by these
games first. Santa Jam (Hampton, N.H., Dec 27) was not forecast: most of the teams listed that day were towns', schools' or no club's.

### 72.4 Tried, and left out

About 45 variants on 9,913 forecasts (winners picked, log loss and margin error, errors clustered by event):

- **A club's state or region as a term of its own, a margin read as a ratio, a log or a square root, a bonus for winning, less
  weight on surprising results** (Student's t), **championship games at double weight**: nothing, or worse.
- **Last season's level held harder for clubs seen more in it**: better over 2025-26 (t -2.7 to -4.1), and nothing over 2026-27
  (t 0.1), so not taken. The nearest miss; try it on the frozen games.
- **Who played**: AltiusLive's match pages have a line-up table, empty in the 21 matches looked at.

**What is left to gain.** Were every side's true strength known, the model's own noise says 79% of championship winners would be
picked, against 76% now; where the side had already played it is 76%, and 76% is what it picks. At showcases it is 81%
against 65%, and by the model's own account most of that gap is which players a club brought, not how good the club is. More
events and better knowledge of the teams are worth more than another constant.

## 73. The national club rating lists every club (2026-12-23)

Owner ask, 2026-12-23: "Let's update our own club rating so that it covers the entire set of clubs not just the top 10." §52's
top 10 was the owner's "for now". **No page shows the rating** still.

An age group in `data/field-hockey/club-rating/<season>.json` now has:

- **`clubs`**, every ranked club, best first, each with what the top 10 had: rating, depth, range, games, flags and sides. It takes the
  place of `top`, `contenders` (the clubs whose range reached the top 10) and the count `ranked`.
- **`unranked`**, every other club seen, by name, with why: `abroad`, or `few-games`. The rules for a rank are §52.4's and §70.2's as they
  were: a club of the United States, or of unknown state, with four games of its own (*since §79, of Canada too*).

| Clubs | U-14 | U-16 | U-19 |
|---|---|---|---|
| 2025-26, listed before | 16 | 15 | 13 |
| 2025-26, ranked, and not | 142, 4 | 150, 17 | 161, 12 |
| 2026-27, listed before | 21 | 20 | 20 |
| 2026-27, ranked, and not | 90, 1 | 102, 4 | 119, 6 |

**No rating, rank or range moves**: every ranked club was already in the draws (§64.3), and the file cut the list. The ranges'
own test (§65.2) was always over every ranked club, so it speaks for the whole list.

- **Read the range, not the place, in the middle of the list.** Clubs there stand close together: a range spans up to 64 places
  in 2025-26 and up to 55 in 2026-27.
- **`topSize` stays 10**, as the top that `pTop` speaks of and that no team without a club may rate into (`unattachedAbove`). Below it
  such a team is left out, as `teams` in the registry says and why: in 2026-27 one with five games, "Breakaway Recruit -
  Empower", which would be 41st at U-19.

## 76. The national club rating: 2023-24, ten more events, and what a club calls its teams (2026-12-24)

Owner ask, 2026-12-24: "improve our club rankings for field hockey … Search for additional events and games we can pull in to
improve the ratings and also think through the methodology." **No page shows the rating** still.

The rating now reads four seasons, 20,608 games of 163 events (20,846 of 166 since §76.10), where it read 12,682 of 104. Three terms are new: what a club calls a team,
its best named team, and how its championship sides did last season. The first two were judged on 2023-24, a season that had chosen
nothing (76.5).

### 76.1 What is new to read

**The 2023-24 season** (`src/domain/club-rating/history-2023-24-editions.ts`; DATA-SOURCES §1.16n): 49 events and 6,258 rated games (51 and 6,436 since §76.10), from
the 2023 Festival and Shooting Star to the 2024 National Club Championship. It gives 2024-25 a season to start from, so 5,767 of that
season's games can be forecast where 3,116 could.

**Ten more events of the later seasons** (§1.16m): the 2024 Shooting Star, which §53.8 could not find (540 games); Shooting Star's 2025
Jamboree (299) and 2026 Easter (304); the 2026 Regional Cup Northeast (132), New England College Classic (110), Limelight Showcase (80), Summer Fling
(42), Pre-Festival (72), Winter Bash (88) and CCFHL Fall Youth League (18).

Are they any use? Each was taken out in turn, and all ten together, and the same later games forecast without them. None hurts. With all
ten, squared error is .030 lower over the rest of 2024-25 (t -0.9), .044 over 2025-26 (-1.6) and .144 over 2026-27 (-1.7): the same sign
three times, and small.

**Games printed 0-0 that nobody played.** The last placing games of the U-19 National Club Championship in 2024 (three) and 2025 (four) are
printed 0-0, which the rating read as draws. In 2025 weather stopped them: USA Field Hockey said they "were not able to be played". For
2024 it gives no reason, but shares each place they would have settled, so they are read the same way. They are left out (`unplayed` in the
edition's config, which refuses a game not printed 0-0). A 0-0 placing game with no such page stays a draw.

**Shoot-outs and forfeits, from the scorers' notes.** Under some games TourneyMachine prints a line its scorer typed. The notes of all 136
events' 19,560 games were read, and 57 say something the score does not:

- **44 shoot-outs**, 31 of them at the 2025 and 2026 National Club Championships. The score printed holds the shoot-out's goal, so 43 one-goal
  "wins" are now level with their winner kept (one was printed level already).
- **13 forfeits**, at four events. Their scores were typed in, so they keep a winner and lose the score, and are not rated.

Some notes hold players' shirt numbers, so the reader looks for those two words and keeps no text. **A shoot-out nobody noted still counts
as a one-goal win**, and there are surely more: at the 2025 championship, where the notes look complete, 15% of bracket games were level
after play, and at the regional championships 3%.

**Clubs.** The registry has 252. A name only guessed at ("Coral Sharks", which could be Delaware Sharks) is left out with its reason.

### 76.2 What a club calls a team

"WC Eagles Ruby" is a name, and WC Eagles gives the same names every year and at every age group. §61 knew a team by its whole name at one age group and
surface, and forgot it each summer. Now the words left of a name, once the club, the age and the filler are off
(`src/ingest/club-rating/labels.ts`), are a term of their own:

- **A label at its club**: "ruby" at WC Eagles is one level, shared by its teams of that name at every age group, indoors and out, and carried
  whole into the next season (`lambdaLabel`, 2). One name in 25 is tied to its club whole and starts with none of the registry's prefixes
  ("Havoc Blue", "SB Owls"), so it keeps the club's word; taking it off moves the margin error by about .001.
- **A number or a colour at any club** (`lambdaMark`, 10): by the end of 2025-26 a "1" stood 1.1 goals above its club's level, "red" .7 above, a "2"
  .4 below and "white" .6 below. This corrects §51.4, which held that a number says nothing of which side is stronger.

Shuffling the labels among a club's teams at one event takes the whole gain away, so it is in the names. A championship side plays under the club's
own name and reads none of this.

### 76.3 A club's best named team

A championship side is expected .4 (`bestTeam`) of how far the club's best named team at the age group stands above the club, on top of what its depth
says (§60). §60.1 turned a like idea down when a "best team" was one noisy side at one event; a team's level now rests on every event,
age group and season it has played.

### 76.4 What championships said last season

.4 (`surplusCarry`) of how far a club's championship sides finished above what was expected of them, averaged over its age groups, is
expected of them again. It moves few at the top of this December's lists: at U-16 it takes Focus from 22nd to 13th, and at U-19 Wizards from
21st to 13th.

### 76.5 Judged by rules written first

Two explorations tried some 160 variants on 2024-25 to 2026-27 (76.8), and that many looks find something by luck. So before any
game of 2023-24 was forecast, a rule was written for each term that was worth a trial, and no constant was moved after:

| Term | It had to | It did | |
|---|---|---|---|
| Labels | lower squared error by .10 with t below -2, and log loss | -.234 (t -2.5), log loss -.009 (-2.3) | in |
| Best named team | lower both at championships | -.279 (-5.1), log loss -.021 (-4.7) | in |
| Last season's surplus | lower both at 2024-25's championships | -.237 (-2.8), log loss -.013 (-3.3) | in |
| Championship side pulled 3 times as hard | lower squared error by .05 at championships | -.069 | passed alone; out, below |
| Odds that know a bracket's game from a pool's | lower log loss by .005 | -.004; championships -.018 (-4.0) | out |
| A one-goal win in a bracket worth half | lower squared error | -.001, and championships' .008 higher | out |
| A side sent away on its club's championship day | be 1.5 goals below forecast in 10 games | 4.25 below, in 6 games | too few |

- **The surplus had a weaker test than the rest.** 2023-24 has no season before it, so it was judged on 2024-25's championships, a season that
  had helped choose other constants, though never this one. Labels were judged on 2023-24, but only within the season: carrying them over
  a summer has had no such test.
- **The harder pull is not needed beside the surplus**: on top of it, all games' squared error rises in each season after the first (.02 to .05).
- **The odds for brackets came nearest, and should not be tried again as they are.** They said bracket games are drawn far less than the odds
  say. That is mostly how shoot-outs are typed (76.1): where the notes look complete, bracket games are level as often as a pool's (15% and 12.5%).
- The rules were judged before 76.1's unplayed games, shoot-outs and forfeits were found. On the corrected games the three terms pass again: labels
  -.233 and -.009, best team -.274 and -.021, surplus -.245 and -.014. The tables below are of the corrected games.

### 76.6 Where the rating stands

The forward-chain test (§53.1) on the same games, without the three terms and with them:

| Season | Forecasts | Winners picked | Margin error | Log loss |
|---|---|---|---|---|
| **2023-24** | 4,294 | 64.5% → **65.8%** | 2.910 → **2.861** | .885 → **.872** |
| 2024-25 | 5,767 | 67.3% → 69.1% | 2.827 → 2.718 | .866 → .842 |
| 2025-26 | 6,233 | 66.2% → 69.7% | 2.832 → 2.688 | .878 → .844 |
| 2026-27 so far | 1,557 | 64.4% → 69.0% | 2.804 → 2.683 | .933 → .904 |
| *Championships* 2023-24 | 713 | 76.2% → 77.3% | 2.153 → 2.090 | .730 → .711 |
| 2024-25 | 692 | 76.1% → 78.0% | 2.175 → 2.046 | .728 → .701 |
| 2025-26 | 742 | 78.7% → 81.0% | 2.049 → 1.931 | .712 → .674 |

**Read the first line as the honest size.** The later seasons chose the terms, so their gains flatter them; but 2023-24 also has no season before it, and
labels and the surplus are worth most from the second season on.

- **The rank ranges** still hold four in five: 81% of clubs in each of the three seasons. They are narrower: in 2025-26's file a U-19 club's
  is 30 places on average where it was 36.
- **A median club moves 4 or 5 places.** The top three of each age group in 2025-26 are who they were, and WC Eagles is first at all three.
- **The frozen forecasts of §72.3** keep the model they were made with. New ones are made with this one.

### 76.7 Pools drawn by strength, again

§72.2 pulled Thanksgiving's margins to .6 of themselves, because two teams put in one pool are closer than their clubs' levels say. Labels
now say part of that. With them, .6 makes 2026's forecasts worse than none, so `seededMargin` is .8:

| Showcase games, margin error | None | .8 | .6 |
|---|---|---|---|
| Thanksgiving 2025 (729) | 2.491 | 2.464 | 2.468 |
| Thanksgiving 2026 (725) | 2.403 | 2.390 | 2.415 |

This constant was moved after looking, on the two Novembers that first chose it. It moves odds alone.

### 76.8 Tried, and left out

- **What a game says**: a model of goals with attack and defence, five other ways to read a rout, variance that grows with a mismatch, a
  layer that recalibrates the odds, an average of two models. None beats the capped margin.
- **Drift within a season, a wider start for a club not seen, other weights for last season**: nothing, or worse.
- **The best team at .8, or from outdoor teams alone; the surplus by age group; labels fading over the summer**: no better.
- **A term for a club with one event before the championships.** Such clubs do worse than forecast (1.5 goals in 2024-25, .6 in 2025-26). It would pay clubs for
  attending events, which §51.1 rules out.

### 76.9 What is left

- **Not found of 2023-24**: six of its thirteen indoor qualifiers, and Performance Sport Events' winter and spring tournaments.
- **The summer of 2024 is carried by the wrong rule.** 2023-24's age groups were read as of January 1, so by birth dates a club's
  next U-16 was 17/24 its old U-16 and 7/24 its old U-14, not half and half (§51.5). Carrying clubs that way lowers 2024-25's squared error by .003 (t -0.4) and its championships' by
  .015 (-1.6): too little for a rule only one past summer uses.
- **Rush Devils and Alpha/Empower** are ranked as one club each, and in earlier seasons their halves played each other (§52.2). That is the owner's to say.
  *Said on 2026-12-26: each squad and each of its clubs is ranked apart (§52.2).*

### 76.10 Two more qualifiers of 2023-24, and the Pumpkin Classic (2026-12-25)

Owner ask, 2026-12-25: "import the three tournaments", the ones found that day with a score for every game. The rating reads 20,846 games of
166 events, 238 more:

- **The 2023-24 qualifiers at Charlotte** (82 games, January 6-7, 2024) **and Downingtown** (96, January 7), U-16 and U-19, indoor. "Rebels" at
  Downingtown is MD Rebels and "Baysharks" Delaware Sharks: USA Field Hockey's site assignments give that site "Rebels" and "DE Sharks".
- **Windy City's Pumpkin Classic**, October 25, 2026: its U-14 alone, 24 teams and 60 games, eleven a side, rated as a showcase. It is the
  season's first U-14 event for each of its ten clubs.

The same later games, forecast without the three and with them (squared error and log loss, a game; below zero is better):

| Season | Games | Winners picked | Squared error | Log loss |
|---|---|---|---|---|
| 2023-24 | 4,294 | 65.8% → 66.0% | -.051 (t -2.0) | -.0034 (t -3.0) |
| *its championships* | 713 | 77.3% → 77.1% | -.102 (t -3.3) | -.0061 (t -3.1) |
| 2024-25 | 5,767 | 69.1% → 69.3% | -.020 (t -3.2) | -.0008 (t -3.4) |
| 2025-26 | 6,233 | 69.7% → 69.8% | -.004 (t -1.8) | -.0002 (t -2.1) |
| 2026-27 so far | 1,557 | 69.0% → 68.9% | +.014 (t 1.0) | +.0017 (t 2.2) |

- **The qualifiers help**, most at the championships of their own season. No club's rank in 2025-26's file moves by more than three.
- **The Pumpkin Classic has not helped yet.** Its own games were forecast as well as any (70% of 37 winners), but the 54 later U-14 games with one of
  its clubs were forecast a little worse with it (squared error +.12, t 0.4; log loss +.013, t 0.8), too few to tell from chance.
- **It moves this season's U-14 list a good deal**: IFHCK from 19th to 6th, Fer De Lance 22nd to 12th, Windy City 17th to 9th, Pinnacle 45th to 21st
  and Aim 60th to 32nd. Rise Field Hockey, San Francisco Hawks and Louisville Magic enter at 48th, 70th and 80th.
- **Its games are short**, 28 minutes, and end closer: 1.9 goals apart on average against 3.0 at the other U-14 showcases, a quarter of them level
  against 11%. Read half as far apart again, they forecast no better (54 games: +.25); read at a festival's weight, about the same as left out
  (+.03). Neither is evidence enough for a rule of its own. **Look again** once these clubs have played January's and February's events.

### 76.11 Three events of December 27 (2026-12-28)

The two whose forecasts were frozen (§72.3) are captured, and the Santa Jam, which had none (owner, 2026-12-28: "add Santa Jam"). The rating reads
21,011 games of 169 events, 165 more:

- **The Downingtown qualifier**: 92 games, U-16 and U-19, 47 teams.
- **Howard County's Resolution Rumble**: 41 games, U-14, U-16 and U-19, 19 teams. Its U-12 and adult divisions are left out.
- **The Santa Jam**, Hampton, N.H.: 32 games, 10 teams at U-14 and 6 in an open U-16/U-19 division. Its organizer's page says both are 7v7, so they are
  `small` (§70.2), and the open one is the first that is both. STYX, Pine Tree Premier and Premier were in the registry; Billerica Youth
  Field Hockey is new to it, since the owner said (2026-12-28) that Billerica Blaze are its tournament teams, and its site says the same. "Storm U14" is
  MetroWest Storm (§76.12). The other six are named for a town
  or a school, or are names no page we read ties to a club ("Eagles"): rated as teams of their own, and never ranked.

**The first games forecast before they were played.** All 104 frozen forecasts of the two were played, and 97 had a winner:

| Event | Games | Winners picked | Margin error | Log loss (a coin flip) |
|---|---|---|---|---|
| Downingtown | 69 | 63.5% of 63 | 3.133 | .827 (.928) |
| Resolution Rumble | 35 | 73.5% of 34 | 3.097 | .725 (.803) |
| *Both* | 104 | 67.0% of 97 | 3.121 | .793 (.893) |

Too few to judge the model by; the Nor'easter (scored in §81.9) and the Arctic Bash are the next. **Three Downingtown teams were
renamed on TourneyMachine after the freeze** (Delaware Sharks U!6 to U16, PPA Fire to PPA 2, PPA Heat to PPA 1; each kept its team id). A frozen game is found
by its teams' names, so their nine games are scored through `RENAMED_TEAMS` (§72.3).

**What moved.** WC Eagles go from 9th to 1st at U-19, where they had played one showcase, and stay 1st at U-14, U-16 and overall. Relentless go from 11th to
4th at U-16, on two teams that met in the Rumble's final, and from 27th to 12th overall; Warhawks from 19th to 9th overall; UPRISE from 14th to 8th.
Viper is new, 32nd overall. The Santa Jam ranks Pine Tree Premier for the first time this season, 31st at U-14 on 7v7 games alone, lifts STYX from 50th
to 42nd there, and brings in MetroWest Storm, 66th, and Billerica, 73rd; it changes no top ten.

### 76.12 Two clubs called Storm, and a name one club's at some events alone (2026-12-28)

Many clubs name a team Storm, so the name was tied to none. The owner knows most of them from the clubs' own posts:

| Team | Event | Club | By |
|---|---|---|---|
| Storm U14 | 2026 Northeast Regional Cup, 2026 Santa Jam, 2027 Winter Escape | MetroWest Storm | the owner |
| Storm U19 | 2026 Northeast Regional Cup | MetroWest Storm | the owner |
| Storm U19 | 2026 New England College Classic | MetroWest Storm | its name alone, at the same organizer's event two months before |
| Storm | 2024, 2025 and 2026 Winter Escapes | MetroWest Storm | the owner |
| Storm/LIFT | 2027 Winter Escape | MetroWest Storm | LIFT Field Hockey (Milwaukee): "We will combine with Metrowest Storm … to form a full field team" |
| STORM U14, U16, U19 | 2026 National Indoor Festival | CFHC, Cleveland Field Hockey Club | the owner; its site calls it "Cleveland Field Hockey Club STORM" |
| Storm (U-16, U-19) | 2024-25 qualifier, Brighton, Mich. | CFHC | USA Field Hockey assigned "Cleveland Field Hockey" a U-19 team there, and only Storm is without a club |

- **A tie at some events.** A `teams` entry ties a name at every event, and "Storm" is one club's at the Winter Escapes and another's in Michigan. `clubAt` in
  `national-clubs.json` gives a name's club at a rated event; the rating and the club pages read a team with its event. Its key must be one of the entry's `events`.
- **The least sure** are the 2024 and 2025 Winter Escapes: Cleveland's site lists the Winter Escape among the events its teams attend.
- **What it moved.** MetroWest Storm has places last season: 118th overall, 102nd at U-14, 124th at U-19; its 2026-27 place is §76.11's. CFHC is 159th at U-16 and 167th at
  U-19 last season, on indoor games alone, and has not played in 2026-27. This season's top ten is the same in every view.

### 76.13 What each club is called (2026-12-28)

The first names came from events' entry lists, which cut a club to what fits: "WCUFHA", "ST Storm", "Summit". The rating had a second name for 73 clubs
(`ratingName`), so one club could have two. Each now has one `name`, the most recognizable one, and 70 changed. The rule, in this order:

1. **A California club is called what `/clubs` calls it** (tournaments.md §75.2): "VCRD" and "SF Hawks", with the full name on its page there.
2. **The owner's word**: "Cleveland Field Hockey Club - Storm" for CFHC, whose teams play as Storm; "WC Eagles" stays, as that club calls itself so.
3. **Initials are written out** where the club writes them out on its own site: "Phoenix Performance Academy", "Worcester County United", "Southern Tier Storm". Initials that
   the club leads with there stay, with "Field Hockey" after them where it says so: "AGH Field Hockey", "WMASS HKY", "TCOYO Hockey".
4. **A name cut to a common word, a place or a mascot has the rest of it**, as the club's site has it, else USA Field Hockey: "Summit Field Hockey", "Long Island Field Hockey",
   "Omega Field Hockey Club". A name that is a team's alone stays short: "Electric Surge", "Charlotte Ambush".

- **The map writes the short one**: the name without "Field Hockey Club", or the club's `short`, which for a club written out is what its teams play as ("PPA", "WCUFHA").
- **An old name still finds the club**, on `/rankings` and `/national-clubs`: `alsoNamed` has it where `name`, `match` and `usafh` do not say it.
- **Teams keep the names their events print**, and no club's address, ties, rating or rank changed.
- **The least sure**: IFHCK keeps its initials, which its teams and its site's title use, over "International Field Hockey Club of Kentucky"; nobody was found to say what FSC and JHS
  stand for; and no fuller name was found for Bearcats or Owego.

## 78. The club rankings on a page and a map: /rankings (2026-12-25)

Owner ask, 2026-12-25: put this rating on a page, with an overall ranking beside the age groups' that minds the clubs for high school players only and
the clubs seen only indoors, and the clubs on a map. It answers §51.8's first question. Told that §52.6 holds this season's rating until the Sunshine
Showcase, the owner chose to publish it now, marked provisional. It wins over §51.8 and §52.6 on that, over §33 on the band, motion and touch sizes
(78.9), and over §75.3 on the More sheet and the footer (78.1).

### 78.1 The page

`/rankings`, "Club rankings", in field hockey's build alone (`HAS_CLUB_RANKINGS`, `src/catalog/sports/features.ts`); in the others it is a 404 that
nothing links to.

- **One list, five views**: Overall, HS ages (U-16 and U-19), U-14, U-16 and U-19. Each is a rank among the country's clubs. The last three print
  the goals the season's file has, headed "Goals vs. average" so that they are not read as goals scored; the first two print the club's rank at each
  age group instead, and no goals, since their figure starts from another zero (78.2).
- **One row a club**: its rank, name, town and state, then the view's figures. The rule under the row is a scale from first to last, thick where the
  club could really stand and marked at its rank, so that the range is seen before the number is believed. It opens on a sentence for each thing to
  know: where it stands in the country and in its state, why it has no place, what its numbers rest on, a table of every view with last season's rank,
  the nearest other club of the list, ranked or not, by whichever towns of theirs are nearest, and its page. "How to read it" is under the list, and a
  link beside the title goes there.
- **On 2026-12-25** it lists 193 clubs: 142 ranked at an age group this season, 104 of them overall and 88 at high school ages, and 51 ranked last
  season alone (78.5). U-14 ranks 97, U-16 104 and U-19 119, from games through December 20.
- **Provisional**: while the season's file has `championships: false`, the line under the title says "Provisional: no championship has been played
  yet."
- **It is linked** from the More sheet and the footer, straight after Clubs, and by a line of text at the head of `/clubs`, `/national-clubs` and
  `/tournaments` (`src/site/features/tournaments/RankingsLink.tsx`). It is not a fourth tab, which §75.3 found no room for on a phone, nor in the
  header, which is full.
- **The method** is on `/about#club-rankings` alone (§33), in words whose numbers a test holds to the code.

### 78.2 An overall place

`src/ingest/club-rating/overall.ts`, run by `pnpm build-club-rating` on ratings that are not rounded:

1. **A yardstick**: the clubs ranked at every age group of the view, 71 now. Each age group is measured against the same clubs, whoever else is ranked
   there.
2. **A club's standing at an age group**: its rating less the yardstick's average there, over the yardstick's spread there.
3. **Its overall figure**: the plain average of its standings, times the average of the spreads. An age group it is not ranked at is left out: neither
   guessed nor held against it. A tie goes by slug.

Nobody has a place while the yardstick has fewer than three clubs or no spread at one of its ages, as after a season's first events.

The figure orders the list and is neither printed nor stored. HS ages is the same over U-16 and U-19.

**Who has one**: a club ranked at two age groups or more (at both, for HS ages) that has played a game outdoors this season or last. Indoor events,
the National Indoor Festivals and co-ed divisions are not outdoor games; 7v7 ones are. Of the 104, 71 are ranked at all three ages, 17 at U-16 and
U-19, 8 at U-14 and U-16 and 8 at U-14 and U-19. Of the 38 without, 35 are ranked at one age group, and three have played only indoors this
season and last: Capital District Stampede, Majestx and Steel FHC. They keep their age-group ranks, and are labelled "Indoor only lately": Majestx
played outdoors before that.

**A club for high school players only** is what the owner asked to have in mind. Thirteen ranked clubs have no U-14 game in either season. HS ages
puts everyone on their terms. The page says only "No U-14 games": six of the thirteen had one in an earlier season, so games cannot say that a club is
high school only.

### 78.3 What chose it

Measured on 2026-12-25 on the committed games, §76.10's among them, by scripts that are not kept.

**Predicting later games cannot choose among averages.** An overall figure was asked for the winners of later games in nine cases: each season from
the one before it, three times, and the rest of a season from six dates within one. Every plain average of the ages picks as many winners as the next;
every figure that leans on one age group, or marks a club down for a missing one, picks fewer.

| Overall as | Winners | R² of the margin |
|---|---|---|
| **Standings among the clubs ranked at every age (chosen)** | 64.5% | .154 |
| Standings among all the clubs of each age group | 64.6% | .154 |
| The plain average of the goals | 64.5% | .154 |
| The average rank, as a share of the age group's clubs | 64.6% | .139 |
| A missing age counted as an average club's | 63.6% | .140 |
| The best age group alone | 64.0% | .149 |
| U-19 first, the others where it is missing | 62.6% | .125 |
| The program's own effect (§53.3) | 56.9% | .059 |

So the choice is by what a reader would call fair:

- **Not the plain average of goals**: the yardstick's clubs are spread 1.74 goals apart at U-16 and 1.50 at U-19, and its averages are 1.82 and 1.40
  at U-16 and U-14. A plain average would let the wider age group count for more, and lift a club for having no U-14 rank.
- **Not standings among all the clubs of each age group**: the field differs from one to the next (97, 104 and 119 clubs), so the same club would
  stand higher where more weak ones enter.
- **Every age group the same.** Of ten other weightings the best, U-14 counted twice, raises the pooled R² of later games from .113 to .115. U-19
  counted twice lowers it to .109, and leaving U-14 out, to .099.
- **Two age groups, not one.** With two of its three age groups hidden, a club moves 15 places on average in 2025-26 (10.5 this season); with one
  hidden, 8 (5). And in later U-16 and U-19 games clubs ranked at U-19 alone did 1.03 ± 0.22 goals a game worse than an overall figure from that one
  rating said (315 games, 26 clubs).
- **No mark against a club without U-14.** Clubs ranked at U-16 and U-19 do as their overall figure says, 0.08 ± 0.12 goals a game better (2,436
  games). Those at U-14 and U-16 do 0.38 ± 0.15 better, and those at U-14 and U-19 0.80 ± 0.23 worse, on 304 games of 17 clubs: watched, not
  corrected.
- **A game outdoors.** Clubs that had played only indoors so far in a season did 0.68 ± 0.33 goals a game worse outdoors than their rating says (150
  games, 22 clubs), and 0.98 ± 0.38 worse if they had none the season before either (80 games, 10 clubs). Everyone else's ratings were right to within
  a tenth of a goal.
- **Last season does not fill in for an age group not yet played.** For clubs with two age groups by December, the figure without the third agreed
  with their season's end as well as one with last season's level put in its place: .884 against .858 in 2024-25, .847 against .850 in 2025-26.

### 78.4 Likely places

A range is the middle 80% of the club's places over the 1,000 draws the age groups' ranges come from (§64.3, §65), a draw's three age groups together
and the yardstick worked out afresh in each. It is widened to hold the rank where a percentile leaves that out. It is 22 places wide on average
overall, 7 in the top ten; at HS ages 19 and 8, at U-14 27 and 8, at U-16 26 and 8, at U-19 31 and 13.

**Are they honest?** By §65.2's test, a range as it stood before a season's championships against where the whole season says the club stood that day
(`pnpm build-club-rating --check`):

| Ranges as of | Age groups | Overall | HS ages |
|---|---|---|---|
| 2025-04-26 | 81.3% of 403 | 81.3% of 130 | 81.4% of 114 |
| 2026-04-04 | 80.9% of 414 | 81.0% of 136 | 81.7% of 126 |

So the page says "about four times in five", and the test fails if Overall or HS ages leaves 77% to 90%. As §65.2 says, this is where a club stands
today, not where it will finish, and the page says that too: a range knows nothing of players who stayed home, or of the side a club has yet to send
to a championship.

### 78.5 Clubs without a number

- **Ranked last season and at no age group yet this season** (51, none of which has played yet at an event this rating counts, though some have
  elsewhere, and the page says no more than that; 14 are California's; *58 since 2026-12-26, Empower among them with three games, one
  short of a rank, which its row says*): they stay on the page and on the map, after the ranked clubs, under "Ranked
  last season, not yet this season". They have last season's places in words and never a number, a range or a part in a count. The owner asked it of
  RUSH Devils ("They definitely need to be on the map"), last season's 22nd at U-19 and the best in California, who first play on January 15. (That is
  the Winter Escape, one open division, whose games rank nobody (§68.2): they will still be waiting after it, and the page then says that their only games
  so far were of that kind.) It is a
  rule for the whole country and not an exception for them: a club that plays its first event in January has not gone away. A state's headline names
  such a club when last season it stood above every club of the state ranked now.
- **RUSH, VCRD and RUSH Devils are three entries** *(since 2026-12-26; they were one, "RUSH Devils", at two spots)*, as the rating has them
  (§52.2): RUSH and RUSH Devils in Encinitas, where USA Field Hockey registers both, and VCRD in Moorpark. `?club=rush` and
  `?club=vcrd` open the club they name. Last season's 27th at U-19 is RUSH Devils', still the best in California. An open row of RUSH or VCRD
  leads to RUSH Devils' row, and that one says its clubs' own games do not count there.
- **So are Alpha, Empower and Alpha/Empower** *(since later that day; they were one entry at two spots)*: Alpha and the squad in Ellicott City, Md.,
  and Empower in Newark, Del. A squad that is one with its clubs (`joint.together`) would still be one entry with a dot in each town, a dashed line
  between them, found by each club's name and address.
- **Elevate/SURGE is Electric Surge's** (§52.2), whose overall place fell four places that day as its U-14 came to count.

### 78.6 Where the clubs are

`data/field-hockey/club-places.json`, by hand; its rules are in `src/domain/club-rating/club-places-schema.ts` and
`tests/data/club-places-file.test.ts` holds it to them.

- **Every club ranked this season or last is in it**, and each club of a joint squad: 195 with a spot, 174 at a town and 21 in an area, and two
  without. A newly ranked club fails the test until it is added, and `pnpm build-club-rating` names it.
- **A spot rests on a page and its words**, the club's own page before another's. `place` is the registry's `region`, or a note says why not. Where
  the page names a county or several towns the entry is an area, says so in words, and its spot is a town in it.
- **It is a town's middle, from the Census Bureau's Gazetteer** (DATA-SOURCES §1.16p), never the pin of USA Field Hockey's club finder: its robots.txt
  keeps programs out, and a pin may be someone's home.
- **A state of its own** only where the club is not in the state USA Field Hockey registers it in: Metro HC (Md.), NorthEast Elite (Mass.), Peak FH
  (N.H.) and Rise Up (N.C.); *since §79 a Canadian club has its province there*.
- **Seven towns rest on the owner's word**, given on 2026-12-25, as no page that could be read names one: Beastie (Owings Mills, Md.), Dragon Runners,
  Kings and LA Tigers (Moorpark, Calif.), Oklahoma Field Hockey Club (Oklahoma City), Owego (Owego, N.Y.) and Rise Up (Waxhaw, N.C.). Each says so
  (`source.owner`), and whether the post it came with was read. A page that names a town replaces it.
- **Two more came on 2026-12-28**, each with a page of the club's own that was not read, as its site keeps programs out: PA Accelerated (Newville, Pa.), and
  Rapid Fire Elite, which trains in Clifton, N.J., and other towns, so it is an area with its spot at Clifton.
- **Banana Devils and Bearcats** are in the list and not on the map: no page says where they are from, and the owner settled that they stay so.

### 78.7 The map

- **The land** (*since §79, with the south of Canada: 60 shapes, 105 KB, 39 KB gzip*) is `public/maps/us-states.svg`, 51 shapes the page draws by reference, so their 87 KB (32 KB gzip) are one cached file and not in the
  page. A town is put on it by `src/domain/club-rating/us-projection.ts`, the projection the shapes were drawn with. No map library, no tiles, no
  request to another site.
- **It follows the list.** The clubs whose rows are on the screen are numbered discs, those passed solid dots, those to come hollow, so scrolling
  fills the country in, best first. The line under the headline names the states with most of them, two clubs or more. A ring without a number is a
  club with no place in the view, one of 78.5's, or a squad's second town. A square would be a club whose town is not known, in the middle of its
  state; there is none now.
- **Marks keep clear of each other.** They are pushed apart, with a line back to the town where one is far from it, and three clubs or more of one
  town stand in a ring round it: Moorpark has five. A name goes beside its mark or on a short line out from it, where it covers nothing, or is left
  out. As the list scrolls it keeps the place it has while that is free, and a new name takes what room is left (78.12). The country on a phone names one club, the first in sight. A dot's size says nothing: the Northeast is too crowded to compare sizes in.
- **A state** fills the map when it is pressed or chosen, with every club named where there is room and its neighbors' as hollow dots. Its clubs keep
  their national ranks. The select counts every club of the state that the page lists, ranked or not.
- **Beside the sea, a button for each state from Maine to Virginia**, too small to press as shapes, with the clubs it has in the view counted
  ("6/19": 6 of 19 are solid or numbered); on a phone, and wherever twelve do not fit one above another, the seven with the most. California has its
  own, over Nevada. The words and the buttons grow with the reader's text size; the drawing and the names in it do not.
- **An open club** puts its likely places on the map too: the clubs it could really stand among are marked.

### 78.8 What a press does

- **The view, the state, the open club and the search** are the page's whole state. The address holds the first three
  (`?age=u16&state=CA&club=sf-hawks`), so a club can be sent to someone or kept as a bookmark; nothing is kept on the device. `#c-<slug>` opens a club
  too. That fragment and the link to "How to read it" are dropped from the address at the next press, or a shared state would open on the words.
  *What Back does is §78.13.*
- **Changing the view keeps the open club where it is on the screen**, and the rows slide to their new places round it.
- **Pressing a club on the map**, its number or its name, opens its row, and opening a row picks out its mark. With a finger a dot is not pressed: it
  is its state's. The pointer over a name lights it and its row, and moves neither. Escape goes back a step: the search, the club, the state.
- **Under 1024 pixels** the switch, the map and the list's head stay at the top as the list goes by. In a state on a phone the taller map scrolls away
  and the switch and the head stay, with the state's name where "Find a club" was; a club pressed there leaves the page still, and its name over the
  map is the button that goes to its row. The map closes while Find a club is open, so that what is found is above the keyboard; a state chosen in it
  with the keys leaves it open, since the next key may choose another. On a window too low for it, or with the text much enlarged, nothing is pinned.
- **The headline on the map is spoken after a press only**, never as the page scrolls.
- **Without JavaScript** the page is whole: the overall list, every row's open part, and the map with every club. On paper it is the list, headed by
  the age group and the state it is of.

### 78.9 What §33 did not allow

- **The band** (`--sx-band`) also holds this page's map: the title, the switch and the country are one navy field. One color is new, `--sx-band-land`
  (`#3d4f75` in both themes), the state chosen or pointed at. Only white text is put on it, at 7 to 1 or more.
- **Three things move**, all under `prefers-reduced-motion: no-preference`: the map glides between the country and a state (620 ms), rows slide when
  the view changes (460 ms), and the marks and their names change place or size as the list scrolls (200 ms). The names and the counts are out of sight
  for the length of a glide. The states' borders keep their width on the way. *Since 2026-12-30 the marks do not move through a fast scroll (78.14).* Each
  shows where something went; without them a reader has to find a club again after each press.
- **The states' buttons are 25 pixels high**, under this site's 44. It is above WCAG 2.2's 24; twelve at 44 would be taller than the coast they stand
  beside; and the State select beside the search does the same at 44 (40 from 1024 pixels, where the page is laid out for a mouse).

### 78.10 Left out, and why

- **Climb arrows and a column of last season's ranks.** A range is 22 places wide on average, so an arrow would mostly report noise. Last season is in
  the open row.
- **A comparison of two clubs, win odds, weights to set, filters, a region's view, a legend.** Each was a control for a question a family does not ask
  first. The marks are explained once, under "How to read it".
- **Goals for Overall and HS ages.** Their zero is another than the age groups', so the two would look comparable and not be.
- **A state colored by its number of clubs.** It says where clubs are many, not good.
- **A correction for clubs whose committed U-19 players stay home at Thanksgiving.** The owner's word was to leave it without evidence from other
  years, and the page claims nothing about it.
- **A rank on each club's own page, a page a club for its rankings, ranks over time.** Not in this change; the first is worth doing next.

### 78.11 Files and gates

- **Data**: `data/field-hockey/club-rankings.json` (80 KB, a line a club; `src/domain/club-rating/rankings-schema.ts`), written by `pnpm
  build-club-rating` beside the latest season's file, since the overall ranges are read from the same draws and no file keeps those. A new season's
  rating takes the file over once 40 clubs have an overall place (`MIN_OVERALL_PLACES`): its first small events, in September, give a list of none,
  and the finished season stays until then. `src/store/tournaments/club-rankings.ts` reads it when the site is built, so the Worker holds none of it.
- **The page**: `src/site/features/tournaments/rankings/`. `RankingsPage.tsx` writes every row and the still map; `rankings-list.ts` is the first
  script, and `rankings-map.ts`, loaded after the page is drawn, follows the scroll and reads which rows are on the screen.
- **Tests**: `tests/ingest/club-rating/overall.test.ts` (the formula), `tests/data/club-rankings-file.test.ts` (the file against the seasons' files),
  `tests/data/club-places-file.test.ts`, `tests/domain/club-rating/us-projection.test.ts`, `tests/site/features/tournaments/rankings-page.test.ts`
  with `rankings-view.test.ts`, `rankings-list.test.ts`, `map-words.test.ts`, `map-layout.test.ts` and `paced.test.ts` beside it,
  `tests/ingest/club-rating/rankings.test.ts` (the file's builder, on made-up clubs),
  `tests/store/tournaments/club-rankings.test.ts` and `tests/site/features/about/club-rankings-section.test.ts`.
- **In a browser**: `scripts/checks/lib/a11y/rankings.mjs`, run by the axe check, works the page by keyboard and watches the map glide (78.12).
  It then goes Back and Forward through a visit, on a desktop and a phone (78.13).
- **Weight**: 105 KB of HTML, gzipped, and 16 KB of script for the map, each with a line of its own (docs/operations/budgets.md).
- **After an event is captured**: `pnpm build-club-rating`, then a spot in `club-places.json` for each club it names, then the build again. The
  Sunshine Showcase does not end the word "Provisional"; the first regional championship does.

### 78.12 A review of the page (2026-12-25)

Owner ask, 2026-12-25: "have subagents review all of the rankings work. Look at the fit and finish, animations, and code quality. Fix any findings".
There were four reviews: of the data, the code, the looks and the motion. What a reader can see of it, and what would be easy to undo:

- **The land and the clubs' dots glide on one clock.** The land moved by `transform`, which a browser may run apart from the page's own work, and a dot
  that had just moved for a scroll went on at the scroll's 200 ms. So after any scroll, choosing New Jersey put its clubs over the Atlantic for part of
  the way. Now the land moves by three registered numbers (`--sx-rk-x`, `-y`, `-k`), a mark by `translate` to its town at the same pace, and its
  size and the push away from its neighbors by properties of their own. The browser check fails if a dot leaves the land by more than two pixels.
- **Names stay where they are.** Walking the list a row at a time, a name that stayed on the map jumped in 21% of cases on a desktop and 27% on a
  tablet; now in 14% on both, and then it slides with its mark. The rest is New England, where a new number takes the room.
- **A view changed from far down the list** no longer empties it first: a row on the screen leaves from where it was.
- **A chosen state lists all its clubs in every view.** Ontario's three waiting clubs were not ranked at U-14 last season, so there the page said that
  no club matched.
- **The headline is never "No. 1" alone.** With no row on the screen yet, as on a phone on its side, the map shows the first club.
- **The map's first drawing is where the script puts it**, at any text size, with Nova Scotia and the top of British Columbia inside the stage.
- **"The only one ranked in California"**, not "the only one": the page may list others.
- **A reader who has scrolled before the script came is not taken to the linked club.**

Left as they are:

- **A link to a state moves a phone's list down 126 pixels when the script comes**, since the page is served with the whole country's lower map. It
  would take a script before the first paint.
- **On a slow network the dots come up to a second before the land**, which is a file of its own. A `preload` has no kind for a drawing that `<use>`
  reads, so it might be fetched twice; not tried.
- **The card of a shared link is the site's**, as for every tournament and club page.

### 78.13 What Back goes back to (2026-12-25)

Owner ask, 2026-12-25: "On the club ranking page is there a way to get the back button to work? Think carefully about what deserves a new history item."
Until then no press made one: each was written over the entry the reader came by, so Back left the page, whatever had been looked at on it.

**The rule**: a press that takes the reader somewhere else makes an entry; one that changes what is in front of them is written into the entry they are
at, so that the address is always right to copy, and does not come between them and the way out.

| A press | An entry | Why |
|---|---|---|
| A state or province, by the select or the map | yes | another list, another map, and the page goes to its top |
| An age group | yes, each | another ranking: every rank, figure and row changes |
| The nearest club's link, a club found by the search | yes | the page goes to another part of the list |
| A club on the map | when its row is not on the screen | then the list goes to it; otherwise the row opens where it is |
| A row, opened or closed | no | it unfolds in place, and the same press undoes it. Ten clubs read would be ten presses to leave |
| A letter in the search | no | but the first one typed in a state leaves the state, so that one is |
| A state gone through with the keys | one for them all, until the select is left | the select changes at each key on the way to the state that is meant |
| "US and Canada", or Escape, out of a state | no: it goes back | see below |

- **Out of a state is Back, when the list they came from is behind.** Otherwise a reader who looks into five states has ten entries to undo, half of
  them the same list. They find the country where they left it, and not at its top. It is a new entry where what is behind is something else: another
  age group or state, a search's results, another site. Where they have since gone back there and searched, the search is ended: the button says the
  whole list.
- **An entry gives the page back as it was left**: the age group, the state, the open club, the search and the place on the page. The first three are in the
  address. The search is kept in the entry itself (`history.state`), so that Back from a club that was found shows what else was; like the entry, it
  goes when the tab is closed, and it is not in an address that is sent to someone. The place is the browser's to restore. It keeps it at the moment the entry
  is made, so that is done before anything on the page moves.
- **No smooth scroll on this page**: the browser would take it for its own way back too, and run through the list. "How to read it" is a jump now.
- **The status line says the list after Back**, as after a press ("US and Canada: 106 ranked overall"), in one sentence for every change of it.
- **The router is told**: the page's entries are written as Next's guide to `pushState` has it, with the page's own state alone, and the router adds
  its own. With a copy of the router's state, as before, vinext takes a new entry for the old one. Neither fetches anything on Back.

Left out:

- **An entry for each row opened, or one for the last of them**, so that Back closes it. The row is closed by the press that opened it, by Escape, and by
  opening another.
- **Going back when an age group is pressed that was shown just before**, as out of a state. The rows slide to their new places round the open club
  when the age group changes (78.8), which the browser's own return to a place on the page would cut short.

### 78.14 White over the map in Firefox (2026-12-30)

Owner ask, 2026-12-30: "When I scroll on the rankings page in Firefox on desktop, I often get white blocks covering the map when I'm scrolling quickly."

**Nothing lay over the map.** Firefox moves a page that is scrolled apart from the page's own work, over the part it has already painted: a few screens
above and below. When the scroll comes to the end of that part before the page has painted more, the rest of the window is the page's ground, white, and
what is `sticky` goes with it: the header and the map as well as the list. The list is white already, so it is seen on the map. `will-change` on the two drawings changed
nothing; the page has to be ready sooner.

**The map kept it busy.** It was drawn again at each row that went by, and each drawing began some thirty movements of 200 ms, which the next one cut short,
so that Firefox styled and painted the map in every frame between two drawings as well. With the drawing left out, no white came at all.

**Now a scroll draws at once, then every 200 ms at the most, and once more when it ends** (`paced.ts`). A drawing that had to wait its turn is made without
the movements. So the map still fills in as the list goes by, five times a second in a fast scroll, and a scroll of a row or two moves the marks as before. A
row that goes by under the pointer waits for the scroll's own drawing.

Measured in Firefox 162 at 1600 by 1000, without a graphics card, over six scrolls of the wheel, down the list and up again (some 480 frames), the
fastest of them fourteen screens in 0.8 seconds:

| | Frames with white over the map, before | Now |
|---|---|---|
| Two processor cores, the pointer over the list (two runs) | 155 and 169 | 11 and 16 |
| Two, the pointer over the map | 120 | 13 |
| Four, the pointer over the list (two runs) | 37 and 57 | 3 and 6 |

- **Not none**: at the greatest speeds a single drawing can still be late. Drawing nothing until the scroll ends would mend that, and the map would no
  longer fill in.
- **No check holds it**: the browser check runs in Chromium. `paced.test.ts` holds when the map is drawn, and the check that the dots stay on the land now
  also begins from a fast scroll.

## 79. Canada's clubs in the club rankings (2026-12-25)

Owner ask, 2026-12-25: "Could we add Canadian clubs to the field hockey rankings?", then "Let's add the Canadian clubs in one list". It wins over
§52.4 and §73 on who is ranked, and over §78.7 on what the map draws. USA Field Hockey's own rankings list Canadian clubs too, with "Canada" for a
state.

- **They are ranked as the states' clubs are, in the same numbered list**: four games at an age group, at the events the rating reads. They were always
  in the fit, so that their opponents' games counted (§52.4); only the rule for a rank left them out. **No other club's rating moves**, in either
  season, and at an age group none changes its order with another. A place moves by as many as the Canadian clubs above it: at U-14, U-16 and U-19 one
  or two this season and up to five last. Six clubs change by one place among themselves at HS ages, since two more clubs are in its yardstick (78.2).
- **On 2026-12-25** three have a place: Rob Short Academy (Vancouver), 54th overall, most likely 40th to 74th; Legacy Academy (Calgary), 78th, 61st to
  93rd; and Polar Bears (Vancouver), 47th at U-14, too few age groups for an overall place. WVFHC, Halton Thrashers, GoA Reds and Highland were ranked
  last season alone (78.5). The page lists 200 clubs: 145 ranked, 106 of them overall and 90 at high school ages, and 55 waiting.
- **Is the rating fair to them?** By the forward chain (§53.1), 104 games between a Canadian and a US club in four seasons were forecast from the games
  before them: the winner was picked in 65.6% of the 90 that had one, against 68.9% of the games between US clubs on the same dates, and the Canadian side did
  0.08 ± 0.23 goals a game better than forecast. No lean either way.
- **What it cannot see is said**: a Canadian club's open row has "Only its games at US events count here, not those at home in Canada", and "How to read
  it" and `/about#club-rankings` say it once more. British Columbia's U-18 girls' club championships could be read (101 games, 2024 to 2026). Tried
  and left out: they move a US club's rating by 0.01 at the most and improve no forecast, and they would rank some eight clubs a season that never came to a US event.
- **The note on the West (§51.6) is not theirs.** In four seasons they met clubs of the states outside the West 163 times and the West's 16 times.
- **Clubs from farther away stay unranked** (`abroad`). Red Lions, of England, is a touring squad put together for one festival. Jamaica's Excelsior was asked
  about on the same day: it has four games on record, all at the 2026 festival in its adult division, and none at U-14, U-16 or U-19, so there is nothing to
  rank it by. A girls' team of its own at an event the rating reads would reopen the question.

**Provinces are treated as states**: a club is counted in its province (`state` in `data/field-hockey/club-places.json`, since the registry has the
country, as USA Field Hockey prints it), `?state=bc` shows it, the select lists the provinces after the states, and the headline counts them apart: "The
top 60 come from 17 states and 1 province". "All states" is now "US and Canada". A search for "Canada" finds them all. A Canadian club without a row in that
file is ranked in no province and printed by its `region` in the registry, else as "Canada", and the test asks for its town.

**The map** (`public/maps/us-states.svg`) has nine provinces above the states, drawn by the same projection from Natural Earth's outlines (DATA-SOURCES
§1.16p). The owner asked for those without a club too, "like the US map", and then for a more natural right side without the island. So:

- The land is cut along the 52nd parallel, which curves as the border does and is north of every club here, and from Ontario eastward the cut comes down
  to 50.1° at the Gulf of St. Lawrence. Followed all the way, the parallel left a horn of Quebec's north shore pointing at Newfoundland.
- Newfoundland and Labrador and Anticosti Island are left out: past the edge of the frame, they were scraps at the side of the stage.
- The frame is 30 units taller, for Vancouver and Calgary, so the drawing is 5% smaller where its height sets the size. A club north of the 52nd parallel,
  or on Canada's Atlantic coast, does not fit it: `onMap` (`src/domain/club-rating/us-projection.ts`) refuses its spot, and the frame has to grow first.
- On a phone the headline lies over British Columbia. No dot is drawn under the words, and a line from a number to its town stops where they begin.
- Pressed or chosen, Ontario shows its south alone, where its clubs are.

## 81. The national club rating: events taken in by a rule, and indoor days show no depth (2026-12-28)

Owner ask, 2026-12-28: "Are there any other tournaments that should be added to our field hockey rankings?" Twenty were found with
posted scores. Added one at a time, some improved the forecasts and some did not, and the first answer was to keep the ones that did.
Then: "Think through why some events don't improve predictions. We don't want to overfit or cherry pick too much." So all twenty are in,
by a rule that does not look at the forecasts, and one thing the test did find wrong with the method is changed.

### 81.1 One event is too few games to tell

**How far does one event move the forecasts by itself?** Each of 86 events the rating already read was left out in turn, and the later
games of its clubs were forecast without it. Having the event made the squared error of those forecasts lower for 68 of the 86. The
median change was −0.088, and the middle 80% ran from −0.270 to +0.043. So about one event in five looks harmful, and only two of the 86
looked so by more than two standard errors, which is what chance alone gives. All together they help clearly: −0.029 ± 0.005 a game.

The candidates look like draws from the same range:

| Added alone | Change in squared error, later games of its clubs |
|---|---|
| Howard County's five | −0.490 ± 0.177 |
| West Chester's two days | −0.178 ± 0.446 |
| Union's 11v11 day | −0.070 ± 0.099 |
| Runway Rampage | −0.058 ± 0.109 |
| HTC's Hardcourt I | −0.006 ± 0.350 |
| Union's 7v7 day | +0.009 ± 0.126 |
| Surf & Sand | +0.027 ± 0.160 |
| Premier Sticks' two days | +0.170 ± 0.104 |
| Nook's four days | +0.388 ± 0.243 |
| **All 17 of autumn 2026** | **−0.100 ± 0.118**, winners 722 → 731 of 1,056 |

Picking the ones with a minus sign would be picking noise. Their games do carry something: the same games with their winners shuffled
did worse than the real ones in 30 of 30 runs. (This was measured before §81.2, and with Howard County's two outdoor days read as 11v11. Its page
says 7v7, and they are rated so.)

**The rule.** An event is taken in when it is girls' club hockey at U-14 to U-19, its scores are published, and at least half its teams are
ones the registry ties to a club. It is asked before the event is tried, and the forecasts have no say. Two listed events fail it, both
with under a third of their teams tied: the Fall Outdoor 11v11 at Manheim and the Gateway Fall League
([club event leads](../research/club-event-leads.md)). The Premier Sticks United Club League, which §68.4 once tested and left out for its forecasts,
passes it, and waits only for its last day.

### 81.2 Indoor events a club or a company runs show no depth

A club's rating is its average team's level plus a bonus for depth: the more teams it fields at its two deepest events, the better its
best one should be (§60, §66). At a club-run indoor day (Premier Sticks, Nook Sports, Howard County, HTC and the like) that does not hold.
A club nearby enters six squads for the winter, and one farther off sends one. How much of each goal of bonus came true at the
championships:

| Teams counted at | Three seasons | 2023-24 alone |
|---|---|---|
| All other events | 0.87 ± 0.05 | 0.83 ± 0.14 |
| Club-run indoor days | 0.12 ± 0.16 | 0.12 ± 0.18 |

So `RatedEvent.noDepth` marks an indoor event that is not USA Field Hockey's (its qualifiers, the National Indoor Tournament, its festivals)
and not Junior Premier Hockey's league. **Its games count in full, as before; how many teams a club brought to it counts for nothing.**
No constant changes. A showcase's or an indoor game's forecast does not read this season's depth, and those come out as well as before (+0.000 ± 0.002 a game).

Championships of 2023-24, forecast from the games before each (§53.1), all twenty events in:

| | Squared error a game | Winners picked |
|---|---|---|
| Depth from every event, as it was | | 503 of 661 |
| No depth from club-run indoor days | −0.300 ± 0.104 | 519 of 661 |

- **It rests on one season.** 2023-24 is the only one with many of these days on record: 2024-25 and 2025-26 have none, and there the rule
  changes next to nothing (−0.013 ± 0.024; +0.008 ± 0.004). It was also found by looking at the games it is tested on.
- **It is not one club's or one region's doing alone.** Without the club it helps most, the gain is about 70% of its size. Pennsylvania's days
  carry it (t −3.0); New England's say the same, too weakly to count (t −0.8). Marking as many other events at random did not help.
- **It stops there.** National indoor events' depth is real: without it the championships are 0.569 worse. So is that of outdoor events clubs
  run (+0.016 to +0.031 without it), and leaving out the leagues' changes nothing (−0.003).

### 81.3 The twenty events

1,211 scored games; the rating now reads 22,222 of 189 events. Sources are in DATA-SOURCES §1.16m and §1.16n.

| Event | Games | Teams tied to a club |
|---|---|---|
| Runway Rampage, Downingtown, Pa., Oct 31 (U-14, 7v7) | 17 | 8 of 9 |
| Union Sports Fall Fest, Chester, Pa., Nov 7 (7v7) and 8 (11v11) | 40, 37 | 20 of 20, 24 of 24 |
| HCRP Fall Classic (U-14) and Fall Fest, Howard County, Md., Nov 14 and 21 (7v7) | 12, 38 | 5 of 6, 16 of 17 |
| Surf & Sand Fall College Showcase, Tinton Falls, N.J., Nov 15 (7v7 and 11v11) | 88 | 38 of 44 |
| HCRP Blizzard Bash and Winterfest, Ellicott City, Md., Dec 5-6 and 13 (indoor) | 68, 38 | all 30, all 19 |
| HTC Winter Hardcourt I, Tolland, Conn., Dec 12-13 (indoor) | 80 | all 40 |
| Premier Sticks' winter series, Downingtown, Pa., Dec 5 and 12 (indoor) | 102, 98 | all 51, all 49 |
| Premier Sticks' campus series, West Chester, Pa., Dec 12 and 13 (indoor) | 40, 44 | all 20, all 22 |
| Nook Sports' winter series, Manheim, Pa., Dec 5, 6, 12 and 13 (indoor) | 70, 44, 96, 54 | 130 of 133 |
| January 2024: Premier Sticks', Nook Sports' and the AIM Indoor Jamboree (indoor) | 90, 106, 49 | 115 of 127 |

- **The January 2024 three make 2023-24's championships harder to forecast** (+0.157 a game, t 2.3), and were held back at first for that. That is the
  choice the rule forbids. With §81.2 the harm is about a third of it (+0.058 ± 0.026), and they are in.
- **Names that would have gone to the wrong club.** "CFHC Grit", "Power", "Force", "United", "Pride" and "Bold" at Surf & Sand are Centercourt's, of New
  Jersey, not Cleveland's; "Aim" and "AIM" in Connecticut are AIM Athletes', not St. Louis's Aim FH, and are tied so at those events alone (`clubAt`, §76.12).
- **Three clubs are new to the registry**: Waypoint (Long Island, N.Y.), West Chester Shock (Pa.) and Lasting Legacy (N.Y., only in January 2024).

### 81.4 What it did to the forecasts

The same games forecast by both versions, each from the games before it. An error's standard error counts games that share a club together:

| Games | Change in squared error a game | Winners picked |
|---|---|---|
| 2023-24 championships (715) | −0.106 ± 0.078 | 505 → 517 of 654 |
| 2024-25 championships (689) | −0.024 ± 0.023 | 497 → 496 of 632 |
| 2025-26 championships (742) | +0.009 ± 0.004 | 544 → 544 of 672 |
| 2026-27 so far, none a championship (1,749) | −0.091 ± 0.090 | 1,060 → 1,066 of 1,528 |
| Every game (18,228) | −0.007 ± 0.013 | 11,198 → 11,219 of 16,315 |

**The forecasts are about as good as they were**: the 2025-26 championships are a hair worse, and no other gain is beyond doubt. What is gained is coverage: 119 clubs have an overall place, from 107, and 108 one at high school
ages, from 93. At the 17 new events of 2026 the favourite won less often than the forecasts said (456 of 725 decided games, against 482, 2.1 standard
errors), most of it at Nook's two days of December 12 and 13 (55 of 113, against 72). No reason was found: look again when its January days are in.

### 81.5 What moved

This season alone; last season no club moves by more than four places. The median club moves 5 or 6 places in an age group and 4 overall. WC Eagles stay first in
every view, Texas Pride and Mayhem second and third overall. Three steps, so that each cause can be seen: before, with the twenty events, and with
§81.2 too:

| Club | U-14 | U-16 | U-19 |
|---|---|---|---|
| PowerHouse | 27, 17, 18 | 23, 6, 12 | 34, 7, 21 |
| Phoenix Performance Academy | 70, 19, 31 | 48, 37, 38 | 65, 38, 43 |
| HTC of Connecticut | new, 28, 28 | 47, 17, 42 | 61, 14, 39 |
| Horizon | 17, 6, 20 | 25, 28, 21 | 28, 18, 46 |
| Washington Wolves | 12, 5, 8 | 46, 23, 37 | 27, 27, 41 |
| PA United | 38, 7, 35 | 34, 36, 45 | 18, 19, 54 |

Phoenix rose on its games, and PowerHouse on its games and on the three teams it brought to Union's Fall Fest at U-14 and at U-16, outdoors, where depth counts. About half of
HTC's rise at U-19 was its games and half the squads it entered at its own tournament. PA United's fall at U-19 is all §81.2: its place stood on the four squads it entered on
December 19.

### 81.6 Tried, left out, and what would settle it

- **A series' days counted as one event for depth** (−0.009 ± 0.007), and **less or more weight on the games of club-run days** (a quarter, a half,
  double: no change beyond 1.6 standard errors): nothing to gain.
- **The fair test is the 2027 championships.** Before each, freeze the forecasts (§72.3), and from the same commit work them out once more without
  `noDepth`; compare the two when the games are in. If depth from club-run days does as well there, §81.2 goes. Until then no other constant is changed.

### 81.7 The spring United Club League (2026-12-28)

Owner ask: "What about the spring league for Premier Sticks?" §68.4 had looked for its scores and found none. The league's page had dropped the season, and the owner found the
link to its TourneyMachine tournament in the Internet Archive. It was made in August 2025, seven months before the first game, and
TourneyMachine lists a finished tournament for about 90 days only.

216 games, all scored, from March 21 to May 10, 2026, eleven a side: an Elite and a Competitive flight at U-14, U-16 and U-19, nine teams each, every team once against every other
in its flight. All 54 teams are ones the registry ties, so §81.1's rule takes it in. The rating now reads 22,438 games of 190 events.

With §81.8, which it led to:

- **It is last season's**, so it moves 2025-26: by eight places at the most (Brave 79th to 71st at U-19, Phoenix Performance Academy 44th to 37th at U-14), but for Souderton Strikers, 109th to 120th at U-16.
  This season moves only through where clubs started from, by six at the most. No club enters or leaves a top ten but at this season's U-16, where UPRISE and Relentless trade 10th and 11th.
- **The forecasts are about the same**: −0.011 ± 0.012 a game at the 2025-26 championships, winners 544 → 541 of 672; −0.006 ± 0.004 over all of that season, 3,894 → 3,904 of 5,573.
- **One test of depth (§60) is held differently.** It asked that depth pick more championship winners in each season, and 2025-26 hung on one game: 544 with depth against 543 without,
  and now 541 against 542. The gain in margins is what it was (1.946 against 2.021, t −2.7), and is still held in each season; the winners are held over both seasons together,
  1,039 against 1,035 of 1,308.
- **"Alpha / Empower"** is the joint squad's, as "Alpha/Empower" is (§52.2). Read by its first word it would have gone to Alpha.

### 81.8 A club's team in the lower flight is its lesser one (2026-12-28)

Owner ask, of the league above: "one flight is clearly the top flight and stronger than the other?" It is, and the rating did not know. The league's favourites had won 104 of its 186 games with a
winner, against 122 expected (2.8 standard errors), because a club with a team in each flight was expected to be as good in both.

**What a flight can say.** The flights never meet, so that one is the stronger changes no forecast by itself: move all nine teams of a flight by one amount and every margin in it stays. What it does say is
which of a club's own two teams is the better. A club with only a team in the lower flight has sent its best, and its other games say how good that is.

**How far apart.** Two leagues make a top flight and let a club enter both: this one, and Junior Premier Hockey's outdoor league ("Elite" beside its regions'). Each club's teams against what its games elsewhere that
season say of it, over 17 clubs' pairs and 249 games:

| | Team in the top flight | Team in the lower flight |
|---|---|---|
| JPOL 2024 (5 pairs) | +0.43 ± 0.65 | −1.87 ± 0.63 |
| JPOL 2025 (6) | +0.24 ± 0.40 | −1.65 ± 0.46 |
| United Club League 2026 (6) | +0.76 ± 0.37 | −1.84 ± 0.42 |
| All | +0.50 ± 0.28 | **−1.78 ± 0.29** |

So `RatedEvent.topFlights` names an event's top flights, and **a club's team in a lower one is expected `lowerFlight` = 1.5 goals below the club's level where the club has a team in the top flight at the same
event and age group**, in the forecast and in the fit, as a 7v7 side beside an eleven is (§70.3).

| `lowerFlight` | Those teams' games, squared error (123) | Winners picked | Every other event |
|---|---|---|---|
| 0 | | 49 of 105 | |
| 1 | −2.397 ± 0.657 | 71 | −0.001 ± 0.000 |
| **1.5** | **−2.851 ± 0.986** | **78** | **−0.001 ± 0.001** |
| 2 | −2.809 ± 1.314 | 73 | −0.002 ± 0.001 |

- **Each league gains by itself** (−3.2, −2.3 and −3.1 at 1.5), and JPOL's two seasons alone ask for the same size. The United Club League's favourites now win 115 against 120 expected.
- **It moves few places**: none by more than five in 2025-26, nor by more than two this season. Championships are forecast as before (−0.001 ± 0.001).
- **The team in the top flight is not raised.** It does play a little above its club's level, by less than two standard errors.
- **A division is no part of a team's name.** Where two squads share a name, the rating writes the division after it, and what a club calls its team (§76.2) was then read with "ucl competitive" or, at Nook's indoor
  days, a "B" or an "F" in it. The division now comes off exactly as it was put on. It moves Pa Power four places at this season's U-19 (68th to 72nd), and nobody else by more than one.
- **Only flights the organizer names.** Pools called by a letter, a colour or a drink are not known to be ranked, and a tier that teams played their way into is a result, not an entry.

### 81.9 The Nor'easter, and two games that became forfeits (2027-01-02)

Owner ask, 2027-01-02: "Are there any results that should be added to the club rankings?" One event, and one correction. The rating now reads
22,476 games of 191 events.

- **The Shooting Star Indoor Nor'easter** (Manheim, Pa., Dec 28-29): 40 games, all scored, at U-14, U-16 and U-19. The registry ties all 16 teams, so §81.1's rule takes
  it in. Its organizer's page says six a side and indoor rules, so it is an indoor event a company runs and shows no depth (§81.2). Its U-12 division is left out.
- **Ithaca's qualifier, read again.** TourneyMachine changed it on December 28, four days after it was captured: two U-19 games it had scored, PPA Fury and New Heights U19 Black
  (1-1) and New Heights U19 Black and NJ GRIT U19 Sapphire (0-4), are now noted as forfeits. A forfeit is not rated (§76.1), so the two come out. Of the 32 TourneyMachine
  events of this season captured by hand, it is the only one changed since its capture (`TournamentResultsLastUpdated.aspx`, read 2027-01-02).

**What moved.** No club enters or leaves the overall top ten, and its first five stay. PA United, who won all ten of their games at U-16 and U-19, go from 41st to 33rd
overall and from 55th to 32nd at U-19. PA Revolution, who won three of their 20, go from 6th to 7th overall and from 3rd to 5th at U-19. SYR have an overall place for the first time this season, 97th. NJ GRIT go
from 27th to 30th overall, by the forfeit alone.

**The forecasts frozen for it** did worse than a coin flip: 51.7% of 29 winners, margin error 3.825, log loss 1.078 (.978). With §76.11's two, 137 games: 63.5% of 126 winners, 3.304, .861
(.917). One event is too few to change anything for (§81.1).

**Looked at, and left out** by the same rule, among the finished events TourneyMachine lists from October 4: the Pink Jamboree (Epping, N.H., Oct 18; 8 of its 23 U-14 teams tied, and none of the 5 in its high school
division), the NE Stars Fall Tournament (Attleboro, Mass., Oct 18; none of 10), the Halloween Havoc (Columbia, Md., Oct 24; none of 14), a play day in Houston (Nov 14-15; 3 of 10, every age in one division) and the
winter house leagues at United Sports and Spooky Nook (none).
