# Data sources: verified constants, and which games count (§2, §3)

## 2. Verified constants for 2026-27

```ts
SEASON_YEAR        = "26-27"
SEASON_LABEL        = "Girls Varsity Field Hockey Fall 26-27"
SPORT_SEASON_ID      = "e302eb3e-1a32-4f2d-934b-6f9d454f721e"
ALL_SEASON_ID       = "bfacc9ec-145e-4659-ba7e-0824d163d5fc"
GENDER_SPORT       = "girls,fieldhockey"
TEAM_LEVEL         = "Varsity"
```

Defined once in `src/catalog/sports/field-hockey.ts` (`FIELD_HOCKEY_GIRLS_SEASON`) and re-exported under these
names by `src/catalog/sports/current-season.ts`; re-asserted on every fetch run (§5), never hardcoded elsewhere (bar the
values `tests/catalog/sports/sports.test.ts` pins). Everything that differs by league lives in `src/catalog/leagues/config/`.

**Sections** (MaxPreps section ids, asserted against every league's metadata):

| Section | MaxPreps section id | Field hockey championship |
|---|---|---|
| `ccs` Central Coast Section | `d9a9ef9c-db12-4669-888b-40ac8462a575` | yes, 16 teams (SCVAL 7, BVAL 4, PCAL 2, 3 at-large) |
| `ncs` North Coast Section | `89ae2e0f-e108-4054-9df3-329f0579f86d` | none: the NCS and CIF hold no field hockey championship; MCAL's own six-team tournament is its postseason |
| `ns` Northern Section | `6249819d-12de-4bff-b0ab-38156006b001` | a Section-sanctioned, league-run Super Regional (top six EAL/SRL schools, Oct 30–31, site to be announced); no NorCal/State path |
| `ss` Southern Section | `8e11e7d4-d3fa-4e6f-827f-652c29439d27` | none: the CIF Southern Section holds no field hockey playoffs (Blue Book 2026-27 Bylaw 2011.1 and 3500.2) and CIF holds no state championship; last allowable contest Sat Oct 31 |
| `sds` San Diego Section | `bab8c451-e991-413d-93ac-ee77067952a3` | yes: Open 8, Division I 12, Division II 12, placed by the Section from its power rankings (Green Book 2026-27, Bylaw 2000.1), Nov 2–14, finals Nov 14 at La Jolla HS (round dates from the San Diego Field Hockey Officials Association's calendar) |

**The MaxPreps league tables** (one per division where MaxPreps has one; the id is what the cron
requests). Seven NorCal tables, then the eight SoCal divisions, seven of which have a table:

| League | Division | MaxPreps league id | MaxPreps table | Teams on MaxPreps / ours | Games a team | League play | What MaxPreps' table is trusted for |
|---|---|---|---|---|---|---|---|
| SCVAL | De Anza | `ea062dfe-9fb9-45c7-9839-0801993d6ac6` | Santa Clara Valley - De Anza | 7 / 7 | 12 | Sep 9 – Oct 28 | full cross-check |
| SCVAL | El Camino | `7bdfb2a7-8dde-4a21-88c9-832f1593554d` | Santa Clara Valley - El Camino | 8 / 8 | 14 | Sep 9 – Oct 28 | full cross-check |
| BVAL | Mt. Hamilton | `8ec791a6-463e-4313-86de-1bd02671054a` | Blossom Valley - Mount Hamilton | 6 / 6 | 10 | Sep 17 – Oct 30 | full cross-check |
| BVAL | Santa Teresa | `7c899b2d-07fa-4664-976c-a4f57d12eeec` | Blossom Valley - Santa Teresa | **5** / 6 | 10 | Sep 18 – Oct 30 | records only (Prospect is missing) |
| PCAL | PCAL (one division) | `50ac53cd-e46f-4df9-824b-5a954c583b95` | Pacific Coast - Gabilan (MaxPreps' internal table name) | 7 / 7 | 12 | Sep 2 – Oct 29 | informational only |
| MCAL | MCAL (one division) | `c15255d5-c2ad-49f5-9afb-cf4ba289875c` | Marin County | 9 / 9 | 16 | Aug 24 – Oct 22 | records only (MaxPreps orders by win pct) |
| EAL | EAL (one division) | `60959b47-b0cf-4d7d-b054-d8ea140870ef` | Eastern Athletic | **7** / 6 (the extra row is Red Bluff) | 10 | Aug 24 – Oct 28 | records only (MaxPreps orders by win pct) |
| Sunset | Sunset (one division) | `aa46adc4-c188-4e3b-b5fd-857064176297` | Sunset | **5** / 8 (the five Orange County schools are missing; Bonita and Chaminade are extra rows) | no fixed number in config (7: one league game a pair) | Sep 15 – Oct 31 | informational only |
| City | City Western | `35dc98fe-887a-475b-992c-0edfe7fc4c58` | City - Western | 6 / 6 | 10 | Sep 1 – Oct 30 | informational only |
| City | City Eastern | `6f9a29a0-78af-4d30-a087-cfa9feb91b89` | City - Eastern | 6 / 6 (Patrick Henry missing, Madison an extra 0-game row) | 10 | Sep 15 – Oct 30 | informational only |
| North County | Avocado | `75ed156b-09c9-4a0c-ac58-11a371443815` | Avocado | **4** / 6 (Mt. Carmel and Rancho Bernardo missing) | 10 | Sep 28 – Oct 30 | informational only |
| North County | Palomar | `e4a7e9c3-986b-446f-8547-8348be95e282` | Palomar | 7 / 7 | 12 | Sep 9 – Oct 30 | informational only |
| North County | Valley | none | MaxPreps publishes no table: its six schools have league id `0000…` | — / 6 | 10 | Sep 28 – Oct 30 | nothing: no table, so the cross-check is skipped |
| Metro | Metro Mesa | `6dfe5a12-b82f-45d7-b103-71a5c13c0093` | **Metro- South Bay** (MaxPreps' name, spelled so) | 5 / 5 | 8 | Sep 28 – Oct 30 | informational only |
| Metro | Metro South Bay | `ca8e2856-b13d-4aa7-8c15-37cb50a55c60` | **Grossmont** | **3** / 4 (Hilltop and Southwest missing, Santana an extra 0-game row) | 6 | Oct 7 – Oct 30 | informational only |

PCAL is one division on this site. MaxPreps' name for its table (the `Gabilan` in the row above)
is its own internal label, kept as data only; it is never shown anywhere on the site, which says
"PCAL". MaxPreps' other table in that league, "Pacific Coast - Mission"
(`6e1f97d4-5211-4d98-bf59-282cd754bc5c`), has no teams and answers its standings request with
HTTP 400; it is never configured and never requested.

The SoCal table names are MaxPreps' and are kept as data only. Two of them name the wrong thing:
MaxPreps' "Metro- South Bay" table holds the five Metro Mesa teams, and its "Grossmont" table holds
the Metro South Bay teams it lists (El Capitan, Granite Hills, and Santana, which has no varsity game).
The site says Metro Mesa and Metro South Bay, from the Section's 2026-27 League Alignment. For every
SoCal table the rule `maxprepsTeamCount + missing − extra = expectedTeams` holds (City Eastern
6 + 1 − 1, Metro South Bay 3 + 2 − 1, Sunset 5 + 5 − 2). The San Diego "Games a team" are a double
round robin, (teams − 1) × 2 [V: MaxPreps' schedules, 2026-10-06], with one pair short (§3.1); the
Sunset publishes no league schedule, so it has no fixed number in config (its teams play one league game a pair, seven each: docs/LEAGUE-RULES.md). Valley has no table, so it
makes no league-meta or standings request (never `/leagues/null/v1`) and its health says the
cross-check is skipped because "MaxPreps publishes no table for this division".

"Trusted for" is `reportedTrust` in the config and decides which MaxPreps columns the cross-check
compares: `full` = league record, overall record, league goals for and against, place and win pct;
`records-only` = league record, overall record, goals for and against; `informational` = league
record only. A division with a `knownCause` (below) shows the cause beside any difference instead
of an alarm.

**Known data gaps by league** (all published on `/about#health`):
- **SCVAL:** none beyond Wilcox (§3.2). MaxPreps' De Anza table lists 7 teams where the official
  grid lists 8; that is real.
- **BVAL:** MaxPreps' Santa Teresa table **leaves out Prospect** and counts four of Prospect's
  official league games as non-league, so its records differ from ours. The table here is computed
  from BVAL's official schedule.
- **PCAL:** MaxPreps is **missing some official league games** (on 2026-10-02, 8 of 42 fixtures
  have no MaxPreps contest) and dates others differently, so its PCAL records differ from ours.
  Some of those are the games si.com backfills (§5.2).
- **MCAL:** MaxPreps **orders the table by winning percentage** where MCAL orders by points, and
  after Oct 22 counts MCAL tournament games in its league records; ours never do.
- **EAL:** MaxPreps **orders the table by winning percentage** where the EAL decides its title on
  points and publishes no standings, so its places can differ from ours; its records and goals match ours
  (on 2026-10-04 every team's league W-L-T equals ours). The table also lists **Red Bluff**, a
  0-0-0 row with no games and a null `modifiedOn` (§3.2), which is the config's
  `maxprepsExtraRows`: 7 rows + 0 missing − 1 extra = 6 teams. Two league games had no score at
  MaxPreps on 2026-10-04 (§1.3a), and the Section's Sport Dates sheet disagrees with the Guidelines
  on the last contest (§1.4).
- **Sunset:** MaxPreps' Sunset table **lists three of the eight teams** (Great Oak, Temecula Valley,
  Chaparral), with Bonita and Chaminade (`maxprepsExtraRows`: the site lists them with the Southern
  Section independents, DESIGN §24.10), and orders them by winning percentage; the five Orange County
  schools (Edison, Fountain Valley, Huntington Beach, Marina, Newport Harbor) have no MaxPreps league for
  2026-27. si.com marks more games as league games than MaxPreps does, so its Sunset records differ
  from ours, and MaxPreps' league flag on Great Oak's Aug 27 win over Bonita counts for neither table
  here. No Sunset schedule, standings or rules document was found **[U]**; the eight members are eight
  of the ten in MaxPreps' 2024-25 and 2025-26 Sunset tables.
- **City:** MaxPreps counts Mission Bay's five games against City Eastern teams as league games (which
  is why MaxPreps shows Mission Bay 3-5-0 in its table on 2026-10-06); the alignment puts Mission Bay in City Western, so they count in neither
  table here. MaxPreps' City Eastern table leaves out Patrick Henry, marks none of its league games as
  league games, and lists Madison, which has no varsity game.
- **North County:** MaxPreps' Avocado table leaves out Mt. Carmel and Rancho Bernardo, and MaxPreps'
  league flag misses many North County league games (Mt. Carmel 4 of 10 flagged; in Valley, San
  Pasqual 3, Vista 4, Escondido 5). Valley has no MaxPreps table. The alignment sheet also lists Rancho
  Buena Vista under Valley; its league games are against Palomar teams. Two duplicate Palomar rows
  are excluded (the fixture ledger’s rejected and duplicate rows, `src/domain/corrections/`: Poway–Fallbrook `c7dbdbcc…`, Mission Vista–Fallbrook
  `9c027452…`).
- **Metro:** MaxPreps files the five Metro Mesa teams under "Metro- South Bay", and El Capitan and
  Granite Hills under "Grossmont" with Santana; it lists no league for Hilltop or Southwest (Southwest:
  2 of 6 league games flagged). On 2026-10-05 (Pacific) Bonita Vista and Helix meet once, not twice (§3.1).
- **All four SoCal leagues:** no league publishes a schedule, standings or a points rule, so every
  SoCal division's cross-check is informational (league record only) and the order is this site's own
  3-1-0 points (`orderScope: 'site'`).

### 2.1 The 102 teams

Team identity is the MaxPreps GUID (`schoolId`/`teamId`), re-read from the live responses. Colors,
mascots and cities also come from MaxPreps; **slugs and abbreviations are ours** (kebab-case short
names, unique across all 102). The registry is
`src/catalog/teams/registry/field-hockey/{scval,bval,pcal,mcal,eal,sunset,city,north-county,metro,independents}.ts`, assembled by
`src/catalog/teams/teams.ts` in league order (the 49 NorCal teams first, unchanged, then the 48 SoCal league teams,
then the five independents), and a
test pins the 15 SCVAL slugs, abbreviations and GUIDs.

Each school has **one full name and one short name**, and every page prints one of the two. The
full name (`name`) is the school's name without "High School" or "College Preparatory" (so
"St. Ignatius", not MaxPreps' "St. Ignatius College Preparatory"). The short name (`shortName`,
at most 16 characters, for narrow rows and tiles) is the name the school goes by, as its league's
own documents write it: the full name itself, whole words of it, or one of the school's aliases,
never an abbreviation made up for width. Four differ from the full name: Archbishop Mitty → Mitty,
Ann Sobrato → Sobrato (the BVAL sheet), San Francisco University → SF University (an alias; MCAL's
bare "University" reads as a college outside an MCAL table) and Convent of the Sacred Heart →
Convent. In Southern California five more differ, each as the CIF San Diego Section's 2026-27 League
Alignment writes the school: Cathedral Catholic → Cathedral (whole words; deliberately not an alias,
since Cathedral of Los Angeles and Cathedral City are statewide namesakes), La Jolla Country Day →
LJCD and Rancho Buena Vista → RBV (both aliases), Canyon Crest Academy → Canyon Crest and San
Dieguito Academy → San Dieguito (whole words, and aliases). Local nicknames the leagues do not print (Paly, Tam, Lick, SI, Pres) are not used.
`src/catalog/teams/teams.ts` fails at load on any other short name, and the short name is display only: matching
keys on the name and the aliases, never on it, so bare "University" (also Irvine's on si.com) stays
out of the index. Source spellings ("ST. IGNATIUS",
"MItty", "Presentation HS", "St. Francis") are aliases for matching; the 2025-26 archive stores
them verbatim but prints the registry name. The si.com ids
are the numeric id on a team page URL (`/teams/{id}-{slug}`) and, where observed, the school id on
a school-logo URL; "—" means not observed and is never guessed.

Per division: De Anza 7, El Camino 8, Mt. Hamilton 6, Santa Teresa 6, PCAL 7, MCAL 9, EAL 6 = 49
in NorCal; Sunset 8, City Western 6, City Eastern 6, Avocado 6, Palomar 7, Valley 6, Metro Mesa 5,
Metro South Bay 4, independents 5 = 53 in SoCal; 102 in all.

| slug | abbr | league | division | MaxPreps team id (GUID) | name | si.com team id | si.com school id |
|---|---|---|---|---|---|---|---|
| st-ignatius | SI | scval | de-anza | `1dc4836b-4daf-4573-b525-27b474bd5366` | St. Ignatius | 456831 | — |
| saint-francis | SF | scval | de-anza | `de6d3780-e8f6-4a2a-93f2-b5d89499f9b0` | Saint Francis | 457982 | — |
| los-altos | LA | scval | de-anza | `0279f2de-d5ce-484d-b210-2286ded42058` | Los Altos | 458850 | 12174 |
| valley-christian | VC | scval | de-anza | `8a8c04d2-5606-44cf-9993-34db55474240` | Valley Christian | 480709 | 319 |
| fremont | FR | scval | de-anza | `a97c219c-2fbe-4fa4-9a0c-cc18502a8d24` | Fremont | 496836 | 11003 |
| cupertino | CU | scval | de-anza | `97ffffbe-54ba-4c25-86bb-41332627f64e` | Cupertino | 458665 | 11002 |
| homestead | HM | scval | de-anza | `738a2432-7acb-4ad6-b041-115ec0f331c2` | Homestead | 458667 | 11004 |
| mitty | MI | scval | el-camino | `0f63870a-34f3-4d5b-9dbf-653c8410f969` | Archbishop Mitty | 464806 | — |
| los-gatos | LG | scval | el-camino | `bdb0b593-ef7f-4c69-8c2a-e0a48c934ca7` | Los Gatos | 458802 | — |
| palo-alto | PA | scval | el-camino | `a38a628c-c65f-487f-a65e-7264b6804ce0` | Palo Alto | 480707 | — |
| presentation | PR | scval | el-camino | `e1db3a4f-3bcf-4281-a574-d313212296a1` | Presentation | 457986 | — |
| santa-clara | SC | scval | el-camino | `17fad4fb-c82b-4b5a-8a31-3ce13c0ede13` | Santa Clara | 496839 | 13089 |
| saratoga | SG | scval | el-camino | `12a470ab-e17d-4e5a-b74b-055d1f46d46b` | Saratoga | 458805 | — |
| lynbrook | LY | scval | el-camino | `d7c7f7a1-06be-44fb-a4a2-64599519aa4c` | Lynbrook | 458669 | — |
| monta-vista | MV | scval | el-camino | `405614ad-a015-4270-b527-18e899c90824` | Monta Vista | 458672 | — |
| branham | BR | bval | mt-hamilton | `c81780c9-d396-45a1-a7f9-0aae05905a97` | Branham | 458510 | — |
| christopher | CH | bval | mt-hamilton | `773e862d-e186-44aa-b268-461b4064ce52` | Christopher | 458687 | — |
| gilroy | GI | bval | mt-hamilton | `fa72c6cc-34dc-4bb4-a184-9c4efaa643d3` | Gilroy | 458690 | — |
| leigh | LE | bval | mt-hamilton | `bd6662e8-a2ee-45ca-b0e8-dd03dec005c9` | Leigh | 458515 | — |
| leland | LD | bval | mt-hamilton | `cb6e2cbf-71b1-4ef0-9c63-feef33010bf2` | Leland | 459053 | — |
| willow-glen | WG | bval | mt-hamilton | `e0d5f596-a80c-4142-9c2a-e2bee576fdc9` | Willow Glen | 459057 | — |
| del-mar | DM | bval | santa-teresa | `8c56113f-9229-43a2-a56e-4f8443494857` | Del Mar | 458513 | — |
| live-oak | LO | bval | santa-teresa | `a52c60ac-fbe9-438f-b052-c1eba43afacd` | Live Oak | 458848 | — |
| prospect | PS | bval | santa-teresa | `24d74484-a18f-450e-9f4a-ccbd5299bf1f` | Prospect | 458517 | — |
| silver-creek | SK | bval | santa-teresa | `30d65e43-1478-45b5-90de-fd69689344f8` | Silver Creek | 547018 | — |
| sobrato | SO | bval | santa-teresa | `01bf9fda-9b10-4f04-9eef-3195d7d501dc` | Ann Sobrato | 458846 | — |
| westmont | WM | bval | santa-teresa | `1959d651-408f-4764-94a5-144cea89c499` | Westmont | 458520 | — |
| carmel | CA | pcal | pcal | `91994f1e-57af-4fda-9fe0-45c923078af6` | Carmel | 458529 | 10223 |
| greenfield | GR | pcal | pcal | `0bb5dbd8-6792-415b-8118-196ee0132b56` | Greenfield | 458776 | 11486 |
| hollister | HO | pcal | pcal | `3f8f38fb-88f9-44ee-9af1-c1203fce437b` | Hollister | 459010 | 12876 |
| monterey | MO | pcal | pcal | `1ddbdf6d-84fd-4dfa-942f-f833193e2626` | Monterey | 458839 | — |
| salinas | SA | pcal | pcal | `1f152b3b-38dc-4d34-b260-9663dc3006a4` | Salinas | 459009 | 12870 |
| santa-catalina | CT | pcal | pcal | `c3f83b47-6bab-4e25-ba49-9c3ffda74be8` | Santa Catalina | 458109 | — |
| stevenson | ST | pcal | pcal | `e9a4a782-76c5-4b15-8dd6-f03b87464aa4` | Stevenson | 456854 | — |
| archie-williams | AW | mcal | marin-county | `5cbb07ea-6b9c-4286-81f6-2708253e1add` | Archie Williams | 487100 | — |
| redwood | RW | mcal | marin-county | `12616b84-157c-48d3-b353-434576d9df8d` | Redwood | 459143 | — |
| tamalpais | TM | mcal | marin-county | `7298608f-2310-4399-aa07-d6bc50df3f4e` | Tamalpais | 486964 | 13445 |
| berkeley | BK | mcal | marin-county | `6c68b5d2-1cab-449d-9140-bd7c8adb2791` | Berkeley | 458485 | — |
| lick-wilmerding | LW | mcal | marin-county | `527c7df0-94c7-4aa2-991c-ef86f4235d4e` | Lick-Wilmerding | 487098 | 263 |
| university-sf | UN | mcal | marin-county | `7ad2b4f5-955e-4a92-ac1f-a1acced4df4b` | San Francisco University | 456869 | 259 |
| marin-catholic | MC | mcal | marin-county | `69e24861-fa93-42a2-acb5-be60e01ee555` | Marin Catholic | 456834 | 163 |
| convent-sacred-heart | CS | mcal | marin-county | `d15d09d0-f8a6-463e-86d4-d998dbee7751` | Convent of the Sacred Heart | 512325 | 6922 |
| marin-academy | MA | mcal | marin-county | `9f489fa8-a23a-4924-a2a0-5c5cff3c0fdc` | Marin Academy | 575124 | 257 |
| bella-vista | BV | eal | eal | `204d6632-16ce-41fc-a733-dd11ec3af582` | Bella Vista | 459060 | 12991 |
| chico | CI | eal | eal | `041ef7b7-089b-4e7d-9c9c-9ff1f833f829` | Chico | 458564 | 10335 |
| corning | CR | eal | eal | `8f1a8024-2d40-4cab-bcba-3b9b367c6873` | Corning | 458585 | 10501 |
| davis | DV | eal | eal | `288ca10d-8448-41e9-b26e-463df226b8c8` | Davis (MaxPreps: Davis Sr.) | 458605 | 10575 |
| lassen | LS | eal | eal | `b4268b1c-b3df-4dd5-b52c-5355d8a48e42` | Lassen | 458783 | 11554 |
| pleasant-valley | PV | eal | eal | `8e01c2fa-4888-483f-8d26-6a45518c1bd8` | Pleasant Valley | 458566 | 10337 |
| chaparral | CP | sunset | sunset | `d9fa2972-0bc2-4d7b-baa4-aaa7d69c119e` | Chaparral | 459144 | 13456 |
| edison | ED | sunset | sunset | `c5a36b71-74a5-431f-94a3-8337d66dfbbb` | Edison | 458743 | 11313 |
| fountain-valley | FV | sunset | sunset | `79582922-a3b0-44a5-b210-8e51f3cfb731` | Fountain Valley | 458744 | 11314 |
| great-oak | GO | sunset | sunset | `a36c1c30-9183-4514-8cd6-26824a6d7c50` | Great Oak | 459145 | 13457 |
| huntington-beach | HB | sunset | sunset | `f60cf593-eddc-4900-b1c9-b6362f852856` | Huntington Beach | 458746 | 11316 |
| marina | MR | sunset | sunset | `96f0228e-b1db-4993-ad1e-5427b5592bcf` | Marina | 458748 | 11317 |
| newport-harbor | NH | sunset | sunset | `86009247-6ae1-40e1-acfa-58c200528743` | Newport Harbor | 458870 | 12274 |
| temecula-valley | TV | sunset | sunset | `8f350275-199e-4549-b574-2257e718069f` | Temecula Valley | 459147 | 13461 |
| bishops | BI | city | city-western | `9d14d198-9976-4ed2-872d-047b9f317035` | Bishop's | 456843 | 201 |
| canyon-hills | CN | city | city-western | `5bcd4caa-2727-404f-8ea0-627dc9d0b1b1` | Canyon Hills | 459034 | 12931 |
| cathedral-catholic | CC | city | city-western | `15c34e49-1a29-4298-8a84-00a2ec6ae36b` | Cathedral Catholic | 458202 | 6107 |
| la-jolla | LJ | city | city-western | `582fa2b1-19ed-467d-85af-fc6971dd5a71` | La Jolla | 459019 | 12915 |
| mission-bay | MB | city | city-western | `f2ec9dd0-0f24-4161-a2c3-2a9df393f220` | Mission Bay | 459025 | 12919 |
| scripps-ranch | SR | city | city-western | `7a80ea9f-8ed1-4b25-99cf-ad1b0fcd41a5` | Scripps Ranch | 459032 | 12930 |
| clairemont | CL | city | city-eastern | `50ebec25-d857-4178-9f5a-1a6241c43b85` | Clairemont | 459017 | 12896 |
| la-jolla-country-day | CD | city | city-eastern | `c24601db-aee8-4989-ba5d-bfbf0a91b927` | La Jolla Country Day | 456865 | 256 |
| mira-mesa | MM | city | city-eastern | `e551f0f0-28a3-4c13-8ade-1b9909ffa28c` | Mira Mesa | 459023 | 12918 |
| patrick-henry | PH | city | city-eastern | `e71f479e-b2c8-48da-a8b4-4f270c3afb92` | Patrick Henry | 464779 | 30661 |
| point-loma | PL | city | city-eastern | `91a74b43-700f-4e74-819e-d62b6dba12f7` | Point Loma | 459029 | 12921 |
| university-city | UC | city | city-eastern | `32f08693-bcfd-4a62-a463-77b91360f53b` | University City | 459037 | 12934 |
| canyon-crest-academy | CY | north-county | avocado | `91a207da-721f-4acf-a69c-cd7fa50a1f7a` | Canyon Crest Academy | 459041 | 12935 |
| la-costa-canyon | LC | north-county | avocado | `78ad824a-61a0-462b-aa6f-1d5f6fb1bd5f` | La Costa Canyon | 459043 | 12936 |
| mt-carmel | MT | north-county | avocado | `688ec7f8-2985-4e7e-900a-4d78f845b197` | Mt. Carmel | 458939 | 12670 |
| rancho-bernardo | RN | north-county | avocado | `132d806e-7fa4-4bce-b92a-9db38786cf7b` | Rancho Bernardo | 458945 | 12672 |
| san-marcos | SM | north-county | avocado | `ff3dcd2f-cdea-46e6-accf-fd929c0a4374` | San Marcos | 459066 | 13021 |
| torrey-pines | TP | north-county | avocado | `ad43e80f-2296-4b96-a0a9-44e6a8ea76f2` | Torrey Pines | 459049 | 12940 |
| del-norte | DN | north-county | palomar | `ddf384b8-3189-4276-8703-71106d47a4d5` | Del Norte | 458937 | 12669 |
| fallbrook | FB | north-county | palomar | `7453dc74-befb-4c36-92ec-35bf99c3c718` | Fallbrook | 458653 | 10923 |
| mission-vista | MS | north-county | palomar | `e9446588-3714-4a57-905e-cd9a097a48b0` | Mission Vista | 464852 | 31920 |
| poway | PW | north-county | palomar | `9adef103-5c38-4dc2-a6c4-b36ea4f5400c` | Poway | 458942 | 12671 |
| rancho-buena-vista | RV | north-county | palomar | `f1f0e644-5c98-4d70-bd3c-ae7fb8992410` | Rancho Buena Vista | 459174 | 13718 |
| san-dieguito-academy | SD | north-county | palomar | `a7064567-f2fe-442d-8200-34a28326d1b9` | San Dieguito Academy | 459047 | 12938 |
| valley-center | VE | north-county | palomar | `673c037d-ae98-4fa1-a388-b127758ac382` | Valley Center | 459167 | 13667 |
| escondido | ES | north-county | valley | `226ea389-d063-46bb-8ccb-ede6f10c2ca6` | Escondido | 458641 | 10872 |
| mission-hills | MH | north-county | valley | `643a8f19-47aa-42a2-b5a4-0f52421f80b9` | Mission Hills | 459063 | 13020 |
| sage-creek | SE | north-county | valley | `475c3bcb-9d28-457f-87b8-d979f9ff070f` | Sage Creek | 464866 | 31992 |
| san-pasqual | SP | north-county | valley | `a1109c06-7436-4b72-a30e-459eb6d00925` | San Pasqual | 458644 | 10874 |
| vista | VI | north-county | valley | `1f57d89b-3a6d-444a-9de1-2fba3f0017b6` | Vista | 464777 | 30660 |
| westview | WV | north-county | valley | `9ef67997-7f5d-4899-b500-2d0b5c758105` | Westview | 458949 | 12673 |
| bonita-vista | BT | metro | metro-mesa | `7f4d50f0-8690-493c-b4bc-262b512e8851` | Bonita Vista | 459119 | 13407 |
| eastlake | EL | metro | metro-mesa | `6aa8e46b-7aa9-4df3-9512-89a9d4827f7f` | Eastlake | 459128 | 13412 |
| helix | HX | metro | metro-mesa | `186dcece-fefd-4b67-b4c7-877b3e12beb2` | Helix | 458715 | 11156 |
| olympian | OL | metro | metro-mesa | `0465e8ea-3eb0-4619-a74a-183e70c697e2` | Olympian | 480708 | 13417 |
| otay-ranch | OR | metro | metro-mesa | `77e5b6a4-a166-4a88-b114-a38a9b28ccc4` | Otay Ranch | 459134 | 13419 |
| el-capitan | EC | metro | metro-south-bay | `15d5e874-4af2-4d24-8e6b-be895937cb8c` | El Capitan | 458711 | 11149 |
| granite-hills | GH | metro | metro-south-bay | `aa2f89a2-0150-4223-89b4-ac73cbf343e9` | Granite Hills | 458713 | 11152 |
| hilltop | HT | metro | metro-south-bay | `ec21ffde-b216-47cc-9923-6308e239e9e0` | Hilltop | 459131 | 13413 |
| southwest | SW | metro | metro-south-bay | `19409229-6768-4537-b8d7-4a7d2814aaad` | Southwest (MaxPreps: Southwest SD) | 459138 | 13422 |
| bonita | BN | independents | independents | `4c2dd7e8-2f3e-43aa-891b-9218932cdf9d` | Bonita | 458494 | 10097 |
| chaminade | CM | independents | independents | `742a32d0-2dc9-4aa8-ad92-8c4576f73a12` | Chaminade | 456824 | 141 |
| glendora | GL | independents | independents | `1228375e-e4c0-453e-aed4-d0b0693b3c52` | Glendora | 458698 | 11109 |
| harvard-westlake | HW | independents | independents | `9dc04c54-8c9d-4b30-a1d2-fcc167363342` | Harvard-Westlake | 458394 | 9623 |
| thousand-oaks | TO | independents | independents | `70a363e2-26b8-4ef5-8ad0-20979f66399a` | Thousand Oaks | 458583 | 10465 |

The EAL rows were read from MaxPreps' standings and team-context responses on 2026-10-04 (the team
GUID equals the standings row's `schoolId` for all seven rows; mascot and city come from team-context,
not standings) and are in alphabetical order. Chico and Corning share the acronym CHS and Lassen's LHS
joins an existing one, but BVHS, DSHS and PVHS are unique, so the expected acronym collisions are
unchanged. The EAL's six abbreviations collide with none of the other 43.

The 50 Southern California rows were read on 2026-10-06 from MaxPreps' team-context and standings
responses and si.com's league and team pages, and are transcribed by script from
`tests/fixtures/seeds/registry-seed-ss.json` (Sunset) and `registry-seed-sds.json` (City, North
County, Metro), which keep each value's provenance; they are alphabetical within each division.
Names are MaxPreps' `schoolName`, except Southwest, which MaxPreps and si.com call "Southwest SD"
(kept as an alias and in its MaxPreps path). Mascots are MaxPreps', except Mission Vista's
"Timberwolves", which neither MaxPreps nor si.com carries and which comes from the school's own site
(mvhs.vistausd.org, 2026-10-06); Canyon Hills' "Rattlers " is trimmed, and si.com's other mascots for
Clairemont (Chieftains) and Helix (Highlanders) are aliases. Colours come from the MaxPreps standings
row, or, for the 16 teams with no 2026-27 standings row (the five Orange County Sunset teams,
Mt. Carmel, Rancho Bernardo, Patrick Henry, Hilltop, Southwest and the Valley six), from
team-context's `schoolColor1`/`schoolColor2`, the same MaxPreps fields. Every si.com team id, slug
and school id was harvested (36 school ids from logo URLs, 14 from the team page's `school.id`),
never guessed; si.com's league buckets are stale and are never membership evidence.

The independents' rows were read on 2026-10-06 the same way and follow the Sunset's in
`tests/fixtures/seeds/registry-seed-ss.json` (transcribed by script into `src/catalog/teams/registry/field-hockey/independents.ts`).
Glendora, Harvard-Westlake and Thousand Oaks are each the only field hockey team in their MaxPreps league
for 2026-27 (Palomares; League B; Marmonte), and MaxPreps' 2025-26 standings for the same three leagues
list one row each; Bonita and Chaminade are rows of MaxPreps' Sunset table that the site lists with the
independents instead (owner decision, 2026-10-06; DESIGN §24.10), so the five are a group in no league,
with a table of their games against each other. Colours are the MaxPreps standings fields (Glendora and Harvard-Westlake CC0022/222222,
Thousand Oaks 00824B/FFFFFF); abbreviations GL, HW and TO collide with none of the other 99; si.com's
team search on 2026-10-06 found no second California team with any of the three names. Their si.com JV
pages are 481707 (Glendora), 482355 (Harvard-Westlake) and 482332 (Thousand Oaks).

Where the natural abbreviation was taken the SoCal seeds use MR (Marina; MA is Marin Academy), MT
(Mt. Carmel; MC is Marin Catholic), CN (Canyon Hills; CH is Christopher), CY (Canyon Crest Academy;
CC is Cathedral Catholic), VE (Valley Center; VC is Valley Christian), MS (Mission Vista; MV is Monta
Vista), BT (Bonita Vista; BV is Bella Vista), SE (Sage Creek), RN and RV (Rancho Bernardo and Rancho
Buena Vista; RB is held for Red Bluff) and CD (La Jolla Country Day). With 102 teams the shared
acronyms are BHS, BVHS, CHS, EHS, FHS, GHS, HHS, LHS, MCHS, MHS, MVHS, PHS, SCHS, SHS, VCHS and WHS.
Acronyms are display only and are indexed only while one school carries them, so seven NorCal
acronyms no longer resolve: BVHS (Bella Vista), FHS (Fremont), MCHS (Marin Catholic), MHS
(Monterey), MVHS (Monta Vista), VCHS (Valley Christian) and WHS (Westmont). No source this site reads
keys a team on an acronym, and each keeps its name, aliases, slug and GUID.

si.com's team search (§1.2 caveat 9), run on 2026-10-06 for the 50 names, found a second California
team named Westview (West Los Angeles, 464882), Del Norte (Crescent City, 458609), Marina (Marina,
500865), San Marcos (Santa Barbara, 459073), Mission Vista (480754, a second entry for "Vista, CA"),
Granite Hills (Porterville 554634 and Apple Valley 458466) and Southwest (El Centro, 583246; si.com
calls ours "Southwest SD"). Those seven names joined `STATEWIDE_AMBIGUOUS` (§5.3), so an si.com side
with one of them resolves to our team only by its si.com team or school id.

⚠️ **Do not use the Presentation HTML schedule page** — it 200s but serves Los Gatos data
(MaxPreps routing/canonical bug). This is the single strongest argument for keying everything on
the `teamId` GUID and the ghost API, never on slug URLs. (Santa Teresa is also a *division* id;
the school Santa Teresa High School fields no team. If it ever does, its slug must be
`santa-teresa-hs`.)

### 2.2 Schools that are not in the registry

| School | Why | Handling |
|---|---|---|
| Wilcox (SCVAL De Anza grid) | not fielding a team | in SCVAL's `withdrawnNames`; its 14 grid fixtures are dropped when the PDF is parsed; si.com id 485528 ignored |
| York (PCAL grid slot `CAT/YOR`) | plays JV field hockey only | in PCAL's `withdrawnNames`; the `CAT/YOR` token maps to Santa Catalina; si.com id 456851 ignored; team search answers "not covered". JV: PCAL's JV member in Santa Catalina's slot (the schedule's Note 1); matched by MaxPreps e9a91bc8 and si.com JV 456850 and shown in the PCAL JV table in Santa Catalina's place (`JV_OUTSIDE_TEAMS`, §1.7) |
| Red Bluff (EAL) `4d3da788-bbe2-4ab9-b854-d95aa9786cda` | not fielding a varsity team in 2026 (§3.2) | still a 0-0-0 row in MaxPreps' EAL table (`maxprepsExtraRows`, skipped silently); in the EAL's `withdrawnNames`; si.com ids 490259, 490260 and 635037 ignored; team search answers "not covered" |
| Del Norte (Crescent City) `8396a0d3-8021-458d-b592-a5cb2c4a366d` | a MaxPreps ghost team (no league, team size 0) | every contest with this side is dropped and listed in the snapshot's `dropped` list. si.com also has a Crescent City Del Norte (458609), which it shows playing Tamalpais and Davis on 2026-10-16, the games MaxPreps gives Del Norte of San Diego (a registry team since the SoCal amendment, §2.1); "Del Norte" is in `STATEWIDE_AMBIGUOUS`, so neither si.com row resolves by name |
| Irvington, Gunn, San Jose, North Monterey County, University Prep Academy | no 2026-27 varsity team | nothing to do |
| North Salinas, Notre Dame (Salinas) (Central Coast Section) | no 2026 varsity game on MaxPreps: each team's 2026-27 `schedule-calculated` read returned no game on 2026-10-06 | nothing to fetch; team search answers "not covered" (`DATA_QUALITY.notCovered`) |
| River Valley (Yuba City, Sac-Joaquin Section) | no 2026 varsity game on MaxPreps (its 2026-27 schedule read returned no game on 2026-10-06) | nothing to fetch; team search answers "not covered" |
| Marina (CCS) | no 2026-27 varsity team | nothing to do. si.com lists it (500865, no games); "Marina" now names the Sunset school, and is in `STATEWIDE_AMBIGUOUS` |
| Mayfair `988e6551-0eb6-440e-b231-99b2bcfb7a7c` (Southern Section) | no 2026 varsity game on MaxPreps, and not on the Southern Section's list of participating schools | nothing to fetch; team search answers "not covered" |
| Westlake, Los Alamitos (si.com's Sunset table) | 0-0 rows with no games on si.com; no 2026-27 MaxPreps team | nothing to do (si.com league buckets are never membership evidence) |
| Madison `fef1da70-bea2-4958-a60b-9962851f6a1d` (San Diego Section) | a 0-0-0 row in MaxPreps' City - Eastern table; no 2026 varsity game on MaxPreps or in the Section's power rankings, and not in the Section's 2026-27 field hockey alignment | City Eastern `maxprepsExtraRows` (skipped silently) and the City Conference's `withdrawnNames`; team search answers "not covered" |
| Santana `1125d6e8-e661-4190-a41d-5722364dee38` (San Diego Section) | a 0-0-0 row in MaxPreps' "Grossmont" table (Metro South Bay's El Capitan and Granite Hills); no 2026 varsity game on MaxPreps or in the Section's power rankings | Metro South Bay `maxprepsExtraRows` and the Metro Conference's `withdrawnNames`; team search answers "not covered" |
| Castle Park, Chula Vista, Montgomery, Sweetwater (San Diego Section) | no 2026 varsity game on MaxPreps or in the Section's power rankings | nothing to fetch; team search answers "not covered" |
| si.com's other Westview (West Los Angeles, 464882), San Marcos (Santa Barbara, 459073), Mission Vista (480754), Granite Hills (Porterville 554634, Apple Valley 458466) and Southwest (El Centro, 583246) | si.com teams that share a SoCal member's name (§2.1) | in `STATEWIDE_AMBIGUOUS`: never resolved by name, so their rows never join to ours |

Every other school that appears as an opponent (out-of-area, other sections) is a **non-member**:
its games are ordinary non-league games, modeled with `teamId: null` and a bare name, never given a
Team record, and shown as "Not one of the 102 teams this site follows" (the number is the registry's
size).

### 2.3 Name normalization

Every display name is an alias (MaxPreps `schoolName`, an official-schedule abbreviation or
ALL-CAPS grid name, prose, si.com name, ICS feed name) — the join key is always the MaxPreps GUID
(or, for si.com, the si.com team id, §5.3). The 2025-26 all-league PDF is inconsistent even within
itself (`St Ignatius` vs `Saint Ignatius`).

## 3. Division membership and which games count

### 3.1 Membership and classification, per league

Membership comes from each league's **official schedule**, never from MaxPreps' or si.com's
league buckets (both are wrong somewhere: §1.2, §2). The EAL has no official schedule (§1.3a): its
six teams are the ones MaxPreps lists in its EAL table, less Red Bluff, which is not fielding a
varsity team in 2026, and the two Sac-Joaquin Section schools among them (Davis, Bella Vista) are
members because they play the EAL schedule, whatever their CIF section. A game belongs to a division's table
(`Game.countsFor`) only when both teams are members of that same division **and** the league's
classification evidence says it is a league game. This is decided once, in the pipeline
(`src/domain/games/classify.ts`), and stored on the game.

| League | Evidence for "league game" | Excluded |
|---|---|---|
| SCVAL, EAL | MaxPreps `contestType === 0` (SCVAL: corroborated against the live PDF grid, any disagreement is logged; EAL: no official document exists to check against, and the umpire grid of §1.3a equalled it on 2026-10-04) | SCVAL: CCS section games only (postseason tag `ccs`). EAL: `contestType` 2, 4 and 5, and every game between two EAL teams on or after 2026-10-30 (postseason tag `league-postseason`, the Super Regional) |
| BVAL, PCAL, MCAL | the game matches a fixture on the league's **official schedule** for that division | `contestType` 2 and 4 (tournament / neutral), and every postseason game |
| Sunset | **membership** (`classification: 'membership'`, DESIGN §24.11): both sides are two of the eight Sunset teams and the game is dated Sep 15 to Oct 31, whatever MaxPreps' league flag says (the flag follows whichever scorekeeper entered the game); one league game a pair, seven a team | `contestType` 2 and 4 on either row, the earlier meeting of each of the seven pairs that met twice (`rules.nonLeagueGames`, by contest id: the later meeting is the one both schools list as a league game on cifsshome.org; docs/LEAGUE-RULES.md has the table), every game against a team outside the eight (Bonita at Great Oak, Aug 27, which MaxPreps flags), and every Tournament of Champions game (postseason tag `outside-tournament`: any game between two Southern Section teams dated Oct 22–29, §1.8) |
| City, North County, Metro | **membership** (`classification: 'membership'`): both sides are members of the division (the CIF-SDS 2026-27 League Alignment) and the game is dated inside its league play, whatever MaxPreps' league flag says | `contestType` 2 and 4 on either row, every San Diego Section playoff game (on or after Nov 2, or `contestType` 4), and every game outside the division's league-play dates |
| LA independents | **membership** (`classification: 'membership'`): both sides are two of the five independents (Bonita, Chaminade, Glendora, Harvard-Westlake, Thousand Oaks; this site's grouping, DESIGN §24.10) and the game is dated Sep 8 to Oct 31, whatever MaxPreps' league flag says (it flags only Bonita–Chaminade) | `contestType` 2 and 4 on either row, every game against a team outside the five (Bonita's Aug 27 game at Great Oak, which MaxPreps flags as a league game, counts for neither table), and every Tournament of Champions game (`outside-tournament`, §1.8) |

- The official-schedule matcher for BVAL, PCAL and MCAL runs three passes: same date and
  home/away order; same date, either order (records a host conflict); then **rescheduled** games
  (the same pair within ±14 days, the cap lifted when both sides are in the division), assigned
  globally by smallest date difference so an early unplayed fixture can never take a later moved
  leg. A same-division final that matches no fixture is published with the note "Not on the
  official <League> schedule; not counted." SCVAL keeps its own legacy matcher and its PDF grid.
- **MCAL postseason:** a game between two MCAL teams dated on or after **2026-10-23** is
  tournament play and never counts, unless its contest id is listed in
  `leagueGameOverrides` (a rescheduled league game). Under membership the same list also lifts the league-play dates and
  the excluded contest types: a PCAL or PSAL match the schools moved before or after league play counts by its contest id
  ([League rules](../LEAGUE-RULES.md)). A league fixture whose only candidate is dated
  after the cut-off is published as a league reason telling a maintainer to add the override.
- **Prospect** (Santa Teresa): four of its official league games are typed non-league (`contestType`
  1) by MaxPreps; they count because they are on BVAL's official schedule.
- **Degraded mode:** if a league's bundled official file fails validation at cron time, its
  divisions fall back to MaxPreps' league flag (never membership alone), the league is `degraded`
  and says why.
- **PCAL** games between PCAL teams also count only when official; non-league games against BVAL or
  SCVAL opponents appear in the schedule but never in a table.
- **San Diego membership.** No San Diego Section league publishes a schedule, and MaxPreps' league
  flag misses many of their games (Patrick Henry 0 of 10 flagged), so these seven divisions count every
  game between two members inside league play (`src/domain/games/classify.ts`). The divisions are scheduled as a
  double round robin, but not every pair is: on 2026-10-05 (Pacific) MaxPreps shows **Metro Mesa with 19 of its
  20 meetings**, Bonita Vista and Helix meeting once (Oct 23, `b9d43b5d-5000-4bdc-a50e-00c22f1544c4`)
  **[V]: the 2026-10-06 SoCal corpus**. Whether the second meeting is missing from MaxPreps or was never
  scheduled is **[U]**. Under 'contest-type' or 'membership', a league-flagged game between two
  divisions of one league (Mission Bay's five against City Eastern teams) counts in neither table.

### 3.2 Withdrawn and non-fielding schools

1. SCVAL's official grid lists **8** De Anza teams including **Wilcox**; MaxPreps returns **7**
   rows (Wilcox is absent, not 0-0-0; its schedule page returns a valid season with no contests;
   si.com has 1 scheduled game, 0 played). Wilcox is not fielding a team in 2026, so it is not in
   the registry and De Anza has 7 teams. El Camino is 8 in both.
2. A team that **is** fielded but has no results still renders with an explicit "no results
   reported" state, named, listed last and never ranked by merit — **never** as 0-0-0.
3. The league absorbs five WCAL/private programs (St. Ignatius, Saint Francis, Valley Christian,
   Archbishop Mitty, Presentation) because CCS has too few field-hockey programs for separate
   leagues.
4. **Red Bluff (EAL) is not fielding a varsity team in 2026.** MaxPreps' EAL table still lists it
   (0-0-0, `standingsId` all zeros, `modifiedOn` null). Its 2026-27 varsity schedule has `data: []`
   (team `4d3da788-bbe2-4ab9-b854-d95aa9786cda`), its roster has 0 players and `teamSize` 0, and no
   other team schedules it. si.com shows its 12 original league fixtures as CANC under a placeholder
   team (§1.2 caveat 8). The umpire sheet's change log of 2026-04-29 still had "vs RB". The Red Bluff
   Daily News of 2026-08-22 reports "a couple from the field hockey program, which will not field a
   team this fall"
   (`https://www.redbluffdailynews.com/2026/08/22/girls-flag-football-is-coming-to-red-bluff/`).
   A Red Bluff **JV** game at Chico on 2026-09-14 exists, so the site's wording is only "not fielding
   a varsity team in 2026", never that the school has no program.
