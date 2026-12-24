# Design: the postseason (§31, §32)

## 31. Postseason week and brackets (2026-10-29)

The last regular-season week and the postseason overlap: on Thu Oct 29 the Tournament of Champions final and two
of the SCVAL crossovers; Fri Oct 30 the MCAL final (4 PM at Tamalpais), the other two crossovers and the SCVAL
play-in; Sat Oct 31 the BVAL play-in (11 AM), the EAL Super Regional (listed at Pleasant Valley, Chico) and the San
Diego Section's seeding meeting (10 AM); Mon Nov 2 the CCS entries (noon) and seeding meeting (1 PM) and the San
Diego play-ins; the San Diego rounds Nov 3–12; the CCS quarterfinals Sat Nov 7, semifinals Wed Nov 11 and finals
Sat Nov 14, the day of the San Diego finals at La Jolla HS. This section records what the site does for that
fortnight, built 2026-10-29/30. It wins where §3.8, §7.11, §8, §22.4 and §24.4–§24.8 disagree; those sections
carry a dated pointer here. The facts and sources are in `docs/LEAGUE-RULES.md` and `docs/DATA-SOURCES.md` §1.4,
§5.5 and §5.6.

The product test is §0's parent on the turf: who plays whom, when, where, how to get there or watch, what the
result was, who goes on, and what it means for my team. Every rule of §15.8, §22.5 and §24.5 stands: no
"eliminat…", no seed word on an EAL, San Diego or Sunset surface (SEED_CLAIM; "seeding meeting" and bare numerals
pass), no CCS word outside the CCS surfaces, "EAL teams", whole sentences as single text nodes, every league fact
in `src/catalog/leagues/config/`, today from `getToday()`, `prefetch={false}` and `sx-action` on standalone links, server
components only.

### 31.1 "This week in the postseason", on `/playoffs` and the home page

One strip per region: on `/playoffs` `#this-week-norcal` after the CCS intro and `#this-week-socal` first in
`#socal`; on the home page `#this-week` and `#this-week-socal` above the latest results, each in a
`data-scope="none"` wrapper inside its region's `data-region-scope`, so a league switch never hides it
(`components/home/HomeThisWeek.tsx` (gone)). Kicker "This week in the postseason", meta the window's dates.

- **Window and rows** (`buildThisWeek`, pure, in `components/playoffs/this-week.ts` (gone)): from two days before today to
  seven after. A game row is any game with a postseason tag other than `other` and a registry side in the
  region; a final prints its score sentence with no time, an unplayed game `<time or "Time TBA"> · <away>
  <at|vs> <home>`. An event row comes from config when no game stands for it yet: NorCal's pairing MaxPreps does
  not list (the BVAL play-in, 11 AM), the EAL's listed day (`site`, with the stream times from `streams`), the
  CCS seeding meeting (1:00 PM PT) and a league tournament's round still ahead with no game; SoCal's seeding
  meeting (no time: 10 AM is in no config field) and every row of the San Diego `rounds` calendar. An event gives
  way to a game of its league on its day. Rows sort by day, then time (TBA last), then contest id, under one
  `h3` per day ("Today · Thu Oct 29", "Tomorrow · Fri Oct 30", "Sat Oct 31").
- **Labels** (an `sx-badge` after the row's one `sx-action` link): `CCS quarterfinal` (by date window),
  `SCVAL crossover · #1 v #1`, `SCVAL play-in for the 7th CCS berth`, `BVAL play-in for the 4th CCS berth`,
  `MCAL final`, `EAL Super Regional semifinal` (the round from the row's location), else the game's chip
  (`Tournament of Champions`, `San Diego Section playoffs`). `#1 v #1` is a seat, not a seed claim.
- **Caps**: 12 rows a region on `/playoffs`, 8 on the home page (`HOME_THIS_WEEK_CAP`); past the cap the oldest
  results go first, and a last row `+N more on the schedule` links `/schedule`. An empty window renders nothing
  (§8: no empty strip). Both pages build their inputs in one place, `components/playoffs/this-week-inputs.ts` (gone),
  so the two strips cannot disagree; each page chooses only the cap. `/playoffs`'s sitemap date is the
  snapshot's `fetchedAt`, so the strip changes no content date.

### 31.2 The CCS ladder leagues: the crossover window, the play-ins and the dated card

- **The SCVAL crossover reads a two-day window** (`PairingConfig.window`, Oct 29–30): the schools moved #1 and #3
  to Thu Oct 29, so a De Anza–El Camino game dated inside the window is the crossover (`src/domain/games/classify.ts` rule 1),
  the pairing card prints the game's own date, and a seat two level teams spanned narrows to the team the league
  paired. The pairing purpose is `crossover (for CCS seeding, not qualification)` (historical: until 2026-10-29 "helps CCS ordering"):
  the card reads "For CCS seeding, not qualification." and the key-dates detail "Crossover (for CCS seeding, not
  qualification). Play-in for the SCVAL 7th automatic qualifier." CCS surfaces are outside SEED_CLAIM.
- **Who gets the crossover sentence.** Only a team whose ladder status is an automatic berth, the play-in or
  at-large consideration; SCVAL 6th and lower ('out') read "No automatic berth; at-large berths are the CCS
  committee’s call." (§32.4) (Cupertino, 7th, no longer reads that it plays a crossover).
- **Play-in and crossover results** (`src/domain/postseason/play-in-outcomes.ts ccsOutcomeFor`, from the pairing's matched,
  final game): the winner's label "Won the play-in" with "Won the 4th-place play-in: an automatic CCS qualifier."
  (SCVAL) or "Won the play-in: BVAL’s fourth automatic CCS berth."; the loser's "Lost the play-in" with "Lost the
  play-in; SCVAL submits the loser for at-large consideration." (Article VII §2) or "Lost the play-in; no
  automatic berth remains, and at-large berths are the CCS committee’s call." (BVAL; §32.4). A final crossover
  keeps the ladder label and appends "Archbishop Mitty beat St. Ignatius 2–0 in the #1 v #1 crossover on Thu Oct
  29; CCS uses it when it seeds." The pinned card shows the play-in label alone (no "Final place:" lead); the
  play-in card adds "Winner: <team> — <purpose>" under a final play-in for an automatic berth; the team line's
  caveat becomes "From the results as posted; CCS’s bracket is the official record." The wording is chosen from
  config (same-place seats, `autoBerths`, an `at-large` rung), never from a league id. The CCS rounds' own
  outcomes ("won a quarterfinal") are not built.
- **Out of the field.** From the seeding meeting's day a team in no division reads "Not in the CCS field", a play-in's
  loser too (`src/site/features/playoffs/ccs-field.ts`): the field is the seed file's, or, in a build that names no CCS
  division, every team of the published brackets once each block of `CCS.tournament` is read.
- **Hosting words.** `CCS.highSeedHostsThrough: 'quarterfinals'` (the 2026 CCS calendar: quarterfinals "at Home
  Sites", semifinals "at Neutral Sites", finals "at Neutral Site"); each round's detail quotes the calendar
  ("At the higher seed’s field (CCS calendar: “at Home Sites”)."), and `confirmKeyDates` checks the calendar's
  site words every run. No sentence promises a bracket "that evening": the games appear "after the next
  update" (§5.6 of DATA-SOURCES has the cadence). "— not yet posted" follows the official-bracket link only while
  the MaxPreps page says so.
- **Dated words.** The home CCS card's footer is "Berths are assigned by the CCS committee. Nothing here is
  official until the seeding meeting." through Mon Nov 2 and "Berths were assigned by the CCS committee on Mon
  Nov 2; results update twice a day." from the day after (`ccsOfficialSentence`: the Nov 2 runs start before the
  1 PM meeting, so "were assigned" would be false that day). The `/playoffs` league intros read "Ordered by
  league points; nothing here is official until Mon Nov 2." before the meeting and "Ordered by league points. CCS
  seeded the field on Mon Nov 2; results update twice a day." from it ("every status below is a written word" is
  dropped). The CCS phase lead links "Who is in" (`/playoffs#<league>`) before the quarterfinals and "Bracket"
  from them.

### 31.3 The CCS bracket: data path and bracket-model v2

- **Data.** A MaxPreps row whose `contest.tournamentId` is a real GUID gets `Game.bracket` (division name,
  published flag, tournament, matchup, canonical URL); rule 1c tags a game in the CCS championship `ccs` via
  `maxpreps-bracket`; MaxPreps' playoff flag makes a CCS game only from Nov 7; `playoffs.games` is derived
  (`src/store/postseason/ccs-bracket.ts`): tagged `ccs` and dated from the quarterfinals, or marked published. The MaxPreps
  tournament page is read per division and positively (`playoffs.divisionsPublished`); a page it does not
  recognise carries the previous state. DATA-SOURCES §1.4 has the fields, the 2025 evidence and the rules.
- **The seed file.** `data/field-hockey/ccs-bracket-2026.json` holds the sixteen seeds the owner copies from the published
  MaxPreps page after the Mon Nov 2 meeting: `{ "season", "retrievedOn", "source": { "label", "url" },
  "divisions": [ { "name": "Division 1", "seeds": [ { "seed": 1, "slug": "…" }, … 8 ] }, { "name": "Division 2", … } ]
  }`, each division numbered 1-8 as MaxPreps and CCS print them (the committee's 9-16 is Division 2's grouping,
  never a printed number). `src/domain/postseason/ccs-bracket-schema.ts` refuses anything else (eight seeds a division, 1..8 once
  each, CCS-league registry slugs, none twice, `retrievedOn` and `source` once filled). Until it is filled
  `getCcsSeeds()` is null and the bracket prints no seed. **Run `pnpm test` before committing a bracket file.**
- **The model** (`src/site/shared/brackets/bracket-model.ts buildBrackets(playoffs, seeds)`, rewritten 2026-10-30 and
  held to the 2025 championship rebuilt on 2026's dates, `tests/fixtures/ccs/bracket-2025.ts`):
  - a game's division is proven, never guessed: the feed's `bracket.name`, else the seed file holding a side, else
    the connected component it shares with a proven game; paths are one per proven division, `CCS Division 1` and
    `CCS Division 2` under their own `h3`; unproven games draw as before (`Bracket 1` / `Bracket 2`, or one `CCS
    bracket`), and two proven divisions in one component (feeds that disagree) draw one unproven path;
  - rounds are windows on the key dates (before Nov 7 'other', named by date; [QF, SF) quarterfinals; [SF, F)
    semifinals; from the final's date the final), so a quarterfinal moved to Mon Nov 9 stays a quarterfinal and its
    card prints "Mon Nov 9 · 4:00 PM PT";
  - with seeds the quarterfinals stand in the slot order 1v8, 4v5, 3v6, 2v7 (the pairing set the 2025 CCS and San
    Diego brackets confirm; the order is this model's, so the connectors are true) and the semifinal holding the
    lowest of 1, 8, 4, 5 comes first;
  - a slot with no game is a **pairing card**, never a blank box: both seeds and names for a quarterfinal from the
    seed file, "Winner of 1 v 8" for a later side until its feeder is final (then the winner), "TBD" when the
    feeder is itself undecided; the higher seed is the bottom line, as GameRow draws away over home. A pairing
    card links nothing; its screen-reader sentence is "Quarterfinal: 8 Palo Alto v 1 St. Ignatius. Not listed on
    MaxPreps yet."
  - an unplayed game card prints its date and time ("Sat Nov 7 · time TBA"), the location without its leading
    "@ ", and Tickets / NFHS stream pills from the row, outside the game link; a final keeps its status line, and
    the winner's line is 600 weight with the inset 2px `--sx-text` rule (§7.11).
- **The page.** `seeded = paths.length > 0` (a path to draw, not `bracketPublished`). The footnote with two proven
  divisions: "CCS numbers each division’s eight teams 1-8; CCS Division 2 holds the committee’s overall seeds
  9-16."; a division the page shows as posted with nothing to draw yet: "CCS has posted CCS Division 1; its games
  appear here after the next update."
- **Budget.** The postseason's game rows took `/playoffs` to 54,338 B gzip on 2026-10-30, over the 2.3 × line
  (43,224); by §24.6's rule the line moved to 3.3 × (62,017 B, 88%). Measured on the rendered page body (no
  layout), the full 2025-shaped bracket adds about 3.8 KB gzip and the San Diego bracket (§31.5) about 4.2 KB, so
  with both files filled `/playoffs` lands near the new line: the PR that fills a file re-measures
  (`scripts/checks/assert-budgets.ts`). On 2026-11-03 the line moved to 4.0 × (75,172 B), §24.6. Later that day, with the
  CCS seeds and the San Diego brackets filled and the MCAL tournament drawn in its `#mcal` section, the page measured
  83,957 B (111.7 %), so 5.1 × (95,844 B, 88%).

### 31.4 MCAL: the shootout, the venue and the results

- **Shootout and overtime.** A one-goal tournament result MaxPreps does not mark as overtime carries the shootout
  caveat (`mayHideShootout`), an overtime goal none, and a result the config sources in `resultNotes` prints that
  sentence instead (the Oct 28 Tamalpais 3–1 Marin Catholic semifinal: 0–0 after two overtimes, a 3–1 shootout,
  Marin IJ; and the Oct 30 final, Redwood 2–1, decided in regulation, Redwood Bark). The overtime citation is the Handbook §9; the title rule's is the General Rules, Pennants 1–3.
- **The final's venue.** `finalSite` holds Redwood High School, 395 Doherty Dr, Larkspur, CA 94939 (the final was
  moved there from Tamalpais, per the MCAL's playoffs page; the fixture ledger’s host (src/domain/corrections/) makes the game itself
  Tamalpais at Redwood, since MaxPreps still lists Tamalpais as host), and the
  admission line (adults $10; students, children and seniors $5; pre-sale on GoFan; no booster passes or student
  body cards; lifetime MCAL, NCS and CIF passes honored); the bracket prints the venue sentence, a Directions link
  (`mapsSearchHref`) and the admission under the Final, and a finalist's Next card gets the Directions pill.
- **Results-aware copy** (§24.13's paragraph has the engine): `/playoffs/mcal` gains a `#headline` block above the
  seeds, "Next" with the next round ("Final Fri Oct 30, 4 PM PT at Redwood: 1 Tamalpais at 3 Redwood") or
  "Champion" with the champion's sentence and the pennant sentence; the header meta, `generateMetadata` and the
  OG card follow it; the seeds table's Status column reads the outcome ("In the MCAL tournament final", "Lost in
  the semifinal") instead of the ladder label. The NCS note ("Not a section playoff", whose "North Coast
  Section" the copy gate requires) stays above the bracket.
  The connector is "at" when a slot's settled team is the final's site team (the game page's words), "vs" only at
  a fixed site neither finalist hosts. A decided game's winner gets the 600-weight line with the inset rule, and its
  screen-reader sentence adds "Redwood won and advances to the final." / "Tamalpais wins the MCAL tournament."
  The team page's Next card says "The MCAL league season ended Thu Oct 22 and the MCAL tournament started Mon Oct
  26." in the right tense for the day (the optional play-in is never the start) and, once the tournament is
  seeded, "The bracket and results are on the MCAL tournament page."

### 31.5 San Diego: round dates, "Placed by the Section" and the published bracket

- **Round dates and links** (config `rounds`, the San Diego Field Hockey Officials Association's calendar;
  since 2026-11-03 the Section's own bracket sheet, which swaps Divisions I and II before the finals and is
  linked as `bracketSheetUrl`, `docs/LEAGUE-RULES.md`):
  `#sds-round-dates` lists the eleven rows (play-ins Mon Nov 2 to the finals Sat Nov 14 at La Jolla HS) with
  links to that calendar, to the Section's field hockey page (`bracketsPageUrl`, where the brackets are posted)
  and, once the owner pastes it, to the Section's sheet (`bracketSheetUrl`). The block's sentence is dated: before
  the Sat Oct 31 meeting "The Section places teams at its Sat Oct 31 seeding meeting and posts its brackets on its
  field hockey page afterwards; …", after it "The Section posts its brackets on its field hockey page after its Sat
  Oct 31 seeding meeting; …", with the sheet linked "The Section has published its brackets; …", and with a
  drawn bracket "The Section has published its brackets; the brackets below are the Section’s, with results as
  MaxPreps posts them." (`sectionBracketSentence(ps, seedingDate, today, drawn)`; never the word "seeds").
- **The ladder's second rung is "Placed by the Section"** (badge "By selection", phrase "placed by the Section from
  its power rankings"), in place of the historical "No league route" / "Selection only" (until 2026-10-29; §24.1, §24.4). The 60-word footnote
  prints once under the three conference cards, not in each.
- **The bracket file** `data/field-hockey/sds-brackets-2026.json` (placeholder `{ "season": "2026-27", "retrievedOn": null,
  "source": null, "divisions": [] }`) is what the owner fills after the meeting from the Section's sheet (about 20
  minutes): per division `{ "id": "open" | "division-1" | "division-2", "label", "size": 8 | 12, "rounds": [ {
  "name", "date", "time"?, "site"? } ], "seeds": [ { "seed": n, "slug" } ], "playIn"?: { "date", "forSeed": 11 |
  12, "home", "away" } }` plus `retrievedOn` and `source { label, url }`. The round dates live in the file (they
  default to the officials' calendar; in 2025 the Division II play-in was Mon Nov 3 and its first round Thu Nov 5).
  `src/domain/postseason/sds-brackets-schema.ts` refuses a field size the config does not give, a place out of order, a school
  outside the San Diego registry or in two places, a play-in on an 8-team field, rounds out of order or outside
  Nov 2–14, and an Open Division school that the Divisions sheet does not put in Division I. **Run `pnpm test`
  before committing a bracket file.** The "seed" in the file's keys is never printed.
- **The builder** (`buildSdsBrackets`, `src/domain/postseason/sds-bracket.ts`; `getSdsBrackets()` null on the
  placeholder): the Section's fixed template (12 teams: 8v9, 5v12, 6v11, 7v10, then 1, 4, 3 and 2 against those winners;
  8 teams: 1v8, 4v5, 3v6, 2v7), each card joined to the `section-playoffs` game between the teams that can stand in its
  two places, dated from the day before its round to the day before the next (the Section moves single games by a day),
  winners flowing on; a later round's game proves who came through an unposted earlier card. Not-yet-known places read
  "Winner of 8 v 9", "Winner of the play-in".
- **The drawing** (`#sds-bracket`, between the round dates and the cards, outside every conference card): one
  sentence, "The Section’s published brackets, from its 2026 Championship Brackets sheet (retrieved <date>);
  results as MaxPreps posts them.", and the sheet link; then Open Division, Division I and Division II under `h3`s
  ("8 teams", "12 teams"). Cards print bare numerals ("Bishop’s (2) beat Mission Bay (7) 4–1.", "Torrey Pines (1)
  plays Canyon Crest Academy (8), Thu Nov 5."), "no score was posted" for an inferred winner, never "seed", never
  "eliminat…", never a champion's name. A joined card is one link to its game page.
- **One drawer for both brackets.** `BracketView` (`src/site/shared/brackets/BracketView.tsx`) draws a shared
  `BracketDivisionView` (`src/site/shared/brackets/bracket-division-view.ts`: TBD sides, winner or none, score or none,
  status, time, site, href); `/history/2025-26` maps its archive into it and renders byte-identically, and the live San
  Diego bracket maps `LiveBracketDivision` into it (`src/site/shared/brackets/sds-bracket-view.ts`).
- **The projection caveat** prints only where something is projected (`TeamPostseasonLine.caveat`): a CCS ladder,
  an MCAL picture still read from the table; none for the EAL, a San Diego league or the Sunset.

### 31.6 EAL: the listed site, the streams and the results

The Super Regional card and lines name the NFHS Network's listing (Pleasant Valley High School, Chico, Sat Oct
31; streams 8:30 AM and 1:30 PM PT; config `site`, `streams`), with the Guidelines' free admission, and the card
has a "How to watch" row. Under it, the results list (`src/site/features/playoffs/UnbracketedResults.tsx` over
`buildUnbracketedResults`): the league's `league-postseason` games by day (`#eal-results-<date>`), each day
headed by the rounds its rows' locations name ("Semifinals and final", since 2025's were on one day;
`src/domain/postseason/round-from-venue.ts roundFromLocation`), each game a `GameList` row with its chips, directions, stream and
tickets. With no game yet, from the first tournament day: "No Super Regional game is on MaxPreps yet; in 2025 the
results were entered the day after." A game page's kicker reads "EAL Super Regional semifinal" when the row's
location names the round. No pairing, bracket or seed is drawn (§22.4, §22.8).

### 31.7 `/scores/<date>`: a postseason game is never a league game

A league's group counts its two kinds apart: "MCAL · 1 postseason game", "SCVAL · 2 league games · 1 postseason
game", the league clause dropped at zero. A postseason game no league owns (a San Diego playoff game across
conferences, a CCS game across leagues, a Tournament of Champions game) is filed in an event group named by its
chip, after the league groups and before Non-league, in the order CCS, San Diego Section playoffs, Tournament of
Champions (`src/site/features/schedule/day-summary.ts`; ids `postseason-<slug>`, `-socal` in the SoCal block).

### 31.8 Not built

- No projected San Diego places and no power-ranking replication: the San Diego bracket is drawn only from the
  Section's published sheet, transcribed into the file (§24.8's reversal covers that case alone).
- No merged CCS 1-16 order, no skeleton bracket, no percentages, no new `/playoffs/<x>` route.
- No parser for the published MaxPreps page or the Section's sheet; the two owner files are the switches.
- No "GoFan only" ticket sentence for the CCS (unverified, DATA-SOURCES §1.4 [L]); no extra cron runs.
- From the plan, not built in this round: the San Diego team line's own division's round dates and a link to the
  sheet; the EAL team line's result sentence; muting past rows in the date lists; the CCS rounds' outcome labels
  ("Won a quarterfinal", "In the CCS field").

## 32. One shape for every league's postseason (2026-10-31)

A review of every postseason surface (three passes: the page's architecture, the components and words, and a
parent's tasks on a 390px phone) found the same facts in up to five places on `/playoffs`, the CCS bracket at the
very bottom whatever the phase, MCAL and the EAL as grey boxes under "This week" while their chips promised
sections, two words for one status ("No automatic path" in SCVAL, "No automatic-berth route" in BVAL and PCAL),
the SCVAL play-in called a "crossover" on its game page and chips, and a team page telling Willow Glen "No more
games… we will list a playoff game as soon as CCS publishes the bracket" the day before its play-in. This section
records the fix. Every rule of §15.8 (as amended below), §22.5, §24.5 and §31 stands.

### 32.1 The principle

Every league's postseason is told the same way, in the same order, in the same words: what the postseason is, where
the league stands, what is next, then the detail. The phase decides what leads: before a bracket exists the deciding
games and the tables; once it exists the bracket.

### 32.2 `/playoffs`: the board and one section per league

- **"Where every league stands"** (`#board-norcal`, `#board-socal`; `components/playoffs/board-view.ts` (gone),
  `PostseasonBoard.tsx`) is each region's first block: one row per league, in the order its sections follow. A row
  is the league's name (a link to its section), its postseason in a phrase from config (`CCS championship · 7 of 16
  berths`, `MCAL tournament · 6 teams`, `Super Regional, Oct 30–31 · the top six qualify`, `San Diego Section
  playoffs, Nov 2–14 · placed by the Section`, `Tournament of Champions, Oct 22–29 · eight teams`, one row for the
  Sunset and the LA independents, linking `#toc`) and its next dated item, or the
  tournament's champion once it is decided (§32.3). Next is read from the same rows as "This week" (each row now carries its
  `leagueIds`; the CCS seeding meeting is scoped to the CCS leagues, the San Diego calendar to the three San Diego
  leagues), so the board never names a game or date the strip does not. No phrase carries a CCS word outside the CCS
  rows or a seed word anywhere.
- **Every league has a section headed `<SHORT> — <name>`**, MCAL's (`#mcal`: the tournament's champion or next
  round, that the North Coast Section holds no championship, and `MCAL tournament: bracket and seeds →`) and the
  EAL's (`#eal`, a `<section>` now, its rule, streams, results and Guidelines unchanged) included. Every league chip
  and jump link lands on its section (`#mcal` too, with a down arrow). `scripts/checks/assert-copy.ts` holds `#mcal` to the
  non-CCS bans.

### 32.3 Order, and what was cut

NorCal: board → This week → CCS playoffs (intro) → Bracket → SCVAL, BVAL, PCAL → At-large berths → Key dates → MCAL
→ EAL. SoCal: board → This week → San Diego Section playoffs → Sunset → LA independents.

- **The board is a status list, not a second "This week"**: each row is one line on a desktop and two or three on a
  phone (about 450px for NorCal's five at 390px): the names, the path and one dated Next, never "Today" (the page is
  a snapshot read on later days): `Sat Oct 31 · 11 AM PT · BVAL play-in`, or `Fri Oct 30 · 2 games` linking the
  league's section when the day holds several rows; a decided tournament reads `Result:` and its champion. The San
  Diego Section's three leagues share one row (`City · North · Metro`, linking `#sds-playoffs`). Results stay in the
  strip under it.
- **The bracket sits under the CCS intro in every phase**: before seeding it is the one "Not seeded yet:" sentence
  (moved there from the intro, so it is said once), after seeding the drawn bracket.
- **Inside a CCS league the deciding games come first** (`#<league>-pairings`: the crossover and play-in cards), then
  the division tables, then "How to read the projection". The pairings' meta gives their full span (`Thu Oct 29 –
  Fri Oct 30`). "Pairings follow the current league tables, so they move with every result" prints only while the
  league is in its regular phase.
- **"The field" and its three berth meters are gone**: the CCS header's meta (`SCVAL 7, BVAL 4, PCAL 2, 3
  at-large`) and each league's intro (`SCVAL holds 7 of the 16 CCS berths`) already said it.
- **At-large berths** sits under the tables whose "At-large consideration" it explains; Key dates, the full
  calendar, follows (this week's dates are in the board and the strip).
- **The two region blocks are labelled regions** ("Northern California", "Southern California"), so a screen reader
  tells the two "Where every league stands" apart when both render (no JavaScript).
- **Every link to a pairing lands on its cards**: the BVAL play-in's row in "This week" and on the board goes to
  `#bval-pairings`, as the team pages' postseason link does.
- **`/playoffs/mcal`**: the header's description no longer repeats the live line (the metadata description keeps
  it); "Not a section playoff" moves under the bracket; once the tournament is seeded or under way the play-in and
  bracket come before the seeds (`LeagueTournament`: seeds first only while `status === 'projected'`); the
  data-health note stays first either way.

### 32.4 One vocabulary, one matchup order

- **Statuses** (amends §15.8): a place off the ladder reads **"No automatic berth"** in all three CCS leagues (the
  badge `No AQ`); the divider after the automatic places reads **"Automatic-berth line"**. Kept: "Automatic
  qualifier", "At-large consideration", "Play-in game Oct 30", "Hosts the play-in Oct 31", "Play-in host",
  "Tournament line". Never "eliminat…".
- **A crossover-day game is named by its pairing** (`src/store/season/postseason-round-label.ts pairingRoundOf`): the SCVAL #4 v
  #4 game is "SCVAL play-in" on its game page, its chip, `/scores` and the home card; the others "SCVAL crossover".
- **A matchup card reads as its game** once MaxPreps lists it: visitor first, then `at` the home side (`vs` at a
  neutral site), so the card, its screen-reader sentence and its own link agree ("Santa Clara at Los Altos"); "(host)"
  stays only on a config host seat the game also has at home (`LeaguePairings.tsx asListed`). Before that, a host
  seat is read "visitor at host" and a pairing with no host keeps the config's seat order and `vs`.
- **"Pairings follow the current league tables"** prints only while a league game of the league is still to play
  (read from the games, not the phase window, which a late non-league game stretches).
- **The /standings legend** reads `the heavier line under 3rd marks the automatic-berth line` (the full table draws
  the line as a border with no label).

### 32.5 A team's Next, and the links in

- **An unlisted pairing is a team's Next** (`team-schedule.ts pendingPairingFor`): a team holding a crossover or play-in
  seat alone, with no league game left, sees it on its page's Next card (date, time, purpose, opponent or seat words,
  host, and that the pairing follows today's tables while it can still change) and on the pinned home card
  (`pairingNext`, composed on the server so the client card only prints strings), each linking
  `/playoffs#<league>-pairings`.
- **The empty state's heading is one sentence on both surfaces**: "No more games on <name>’s published schedule.";
  the team page follows it with the seeding meeting's day ("CCS seeds the field on Mon Nov 2; we list each CCS game
  as MaxPreps posts it.", "seeded" from that day), which the pinned card has no room for. The crossover window is
  told as "is" before its first day, "runs" while it is under way and "was" after; a team's own played crossover or
  play-in in the past tense.
- **A pairing comes before a later game**: when the team also has a game or fixture listed after its unlisted
  play-in, both surfaces show the play-in.
- **The team page's postseason link** goes to `#<league>-pairings` while the team's pairing is still to play, else
  `#<league>`.

### 32.6 Not built

- No per-team "your postseason" strip on `/playoffs` (the pinned home card and the team page carry it); no sticky
  in-page nav; no folding of the CCS tables into `<details>` after seeding (the content would still weigh the same).
- The SoCal chips' order (Sunset, LA, then the San Diego leagues) still differs from the sections' (San Diego, then
  Sunset and LA); one play-in purpose phrasing ("for SCVAL's 7th automatic CCS berth") across the strip, the card and
  the team page.
- One time format site-wide ("11 AM PT" from `leagueClockPT` beside "4:00 PM PT" from `timeOfDayPT`) and one
  matchup component for the MCAL, CCS and San Diego brackets are left for a later pass.
