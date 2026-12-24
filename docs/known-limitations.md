# Known limitations and open risks

## Known limitations

- **Some schools are not covered.** Wilcox is not fielding a team this season: the official SCVAL
  De Anza grid still lists it, but it is not in the team registry, its 14 grid fixtures are
  dropped when the PDF is parsed, and De Anza is shown as 7 teams. York plays JV field hockey only
  (PCAL's grid slot `CAT/YOR` is Santa Catalina), so it has no varsity results. Both are in the
  `withdrawnNames` of their league in `src/catalog/leagues/config/` (`scval.ts`, `pcal.ts`), and the team search says so. Red Bluff is not
  fielding a varsity team in 2026 either (MaxPreps' EAL table still lists it as a 0-0-0 row; a JV
  game of its own exists, so the site says only "not fielding a varsity team in 2026").
  In Southern California, Madison, Santana, Castle Park, Chula Vista, Montgomery and Sweetwater have a
  2026-27 MaxPreps team but no varsity game there or in the San Diego Section's power rankings; Mayfair
  has no game and is not on the Southern Section's list of participating schools. Elsewhere in
  California, River Valley (Yuba City, Sac-Joaquin Section), North Salinas and Notre Dame (Salinas)
  have no 2026 varsity game on MaxPreps either (each team's schedule returned no game on 2026-10-06),
  so none has a page. The team search prints a sentence for each. Harvard-Westlake, Thousand Oaks and
  Glendora, each the only field hockey team in its all-sports league, are covered as the Southern
  Section independents: they have team pages and count in the Elo fit and the SoCal boards, and their
  table is this site's count of their games against each other, with no ladder (DESIGN §24.9, §24.10).
- **MaxPreps is wrong or incomplete for some leagues.** MaxPreps' PCAL data is missing some
  official league games and dates others differently; it orders MCAL and the EAL by winning percentage and,
  after Oct 22, counts MCAL tournament games in league records; two EAL league games had no score on
  MaxPreps on 2026-10-04, and the site lists them as missing results rather than guess. MaxPreps also
  records 1 v 1 results inconsistently in the EAL: a level score with win and loss flags (counted as a
  win), and a 1-0 score with three overtime periods that the EAL's one overtime period cannot
  produce and that may be a 1 v 1 win entered as a goal (shown as MaxPreps has it, with a note). The site computes those tables
  from the league's official schedule (the EAL has none: from MaxPreps' league flag) and says what
  differs, per league, on `/about#health`.
- **MaxPreps' Southern California league assignments are missing for several teams.** Its 2026-27
  Sunset table holds three of the eight (Great Oak, Temecula Valley, Chaparral), with Bonita and
  Chaminade, which this site lists with the independents, and gives the five Orange County schools no
  league at all. In San Diego it has no Valley table, its City
  Eastern table leaves out Patrick Henry and lists Madison, its Avocado table leaves out Mt. Carmel and
  Rancho Bernardo, its "Metro- South Bay" table holds the Metro Mesa teams, and its "Grossmont" table
  holds El Capitan, Granite Hills and Santana while Hilltop and Southwest have no league. Its league
  flag misses many San Diego division games, which is why membership decides there. Every Southern
  California MaxPreps record is shown as informational, with the known cause.
- **No Southern California league publishes a schedule, standings or tiebreaks that we could find.**
  The San Diego division games are inferred from MaxPreps' schedules and the Section's alignment, so a
  meeting MaxPreps does not list is invisible: on 2026-10-06 Metro Mesa shows 19 of its 20 meetings
  (Bonita Vista and Helix meet once), and no league schedule says whether the second is missing or was
  never scheduled. The Sunset has no schedule at all, so its teams play different numbers of league
  games. San Diego tiebreaks are in the Section's preseason minutes, which are not published in a form
  we could read, so teams level on points share a place; the Sunset publishes none either. Both orders
  are this site's own 3-1-0 points.
- **The San Diego brackets are typed in by hand from the Section's Google Sheet.** The Section posts its
  brackets on its field hockey page after the Sat Oct 31 seeding meeting (in 2025 a link-shared Google
  Sheet, readable as CSV without a login). The owner pasted 2026's sheet into `SDS_BRACKET_SHEET_URL`
  (`src/catalog/leagues/config/sections.ts`, which `bracketSheetUrl` in `sdsPostseason`, `src/catalog/leagues/config/field-hockey/sds.ts`, reads)
  and transcribed the placed teams and round dates into `data/field-hockey/sds-brackets-2026.json` on 2026-11-03, from which the
  site draws the Section's brackets (see [Postseason bracket files](operations/curated-files.md#postseason-bracket-files)). Nothing reads the sheet itself
  (docs.google.com has never been read from Actions), so the drawing is only
  as current as the file: a later change to the sheet does not show until the file is edited, and the schema
  cannot tell two teams typed into each other's places. Results come from MaxPreps, so a game it lacks leaves its
  card without a score (four of 2025's 30 bracket games never reached MaxPreps).
- **The San Diego playoff divisions can go stale.** Each team's Division I or II on `/playoffs` and its
  team page comes from the Section's 2026 Divisions sheet (dated 2025-12-23), kept in config; nothing
  re-checks it, so a re-sheet before the Oct 31 seeding meeting would not show until someone edits
  `src/catalog/leagues/config/field-hockey/{city,north-county,metro}.ts`. Once `data/field-hockey/sds-brackets-2026.json` is filled, the drawn bracket shows the Section's own
  placement, but the conference cards and team pages still read `playoffDivisionOf`, and the file's schema refuses
  an Open Division school that config does not put in Division I, so a re-sheet means editing both.
- **MaxPreps' manual entry lags.** Coaches enter scores by hand; at times only a fraction of
  played games carry a score days after the fact, and MaxPreps occasionally corrects a
  previously-entered result. The fetch script re-ingests every team's entire season on every run
  (not just a trailing window) specifically so corrections and backfills are never missed.
- **SBLive's league buckets are wrong for SCVAL and the Sunset.** Its "De Anza" and "El Camino" pages
  misfile several SCVAL schools between divisions and omit Santa Clara entirely; its Sunset table
  lists six of the eight, Bonita and Chaminade (the independents here) and two 0-0 rows, and files
  Chaparral and Temecula Valley under "Southwestern". Statewide name collisions are common (University, Los Altos, Santa Clara, Davis,
  Westview, Del Norte, Marina, San Marcos, Mission Vista, Granite Hills and Southwest), and si.com
  sometimes puts one of our teams' games on a namesake's page (Westview v Sage Creek on West Los
  Angeles' Westview; Del Norte's Oct 16 games on Crescent City's), where they do not join.
- **si.com's statewide scoreboard is read only as far as its first page.** It server-renders the
  first 24 games of a day and loads the rest in the browser through an API the pipeline does not call,
  so on a busy day some si.com rows are not read. The parser warns ("si.com scoreboard lists N of M
  games"), and a row it did not read is never treated as an absent game. si.com is a cross-check and,
  under the narrow backfill rules above, a source of scores MaxPreps lacks or has plainly wrong;
  division membership, league records and standings order are **never** taken from it, and a team is
  matched only by si.com's own ids.
- **The CCS playoff bracket's seeds are typed in by hand.** Before entries closed on Nov 2, `/playoffs`
  showed a projection built from the by-laws' auto-qualifier rules and the standings as they stood. From Oct 25 every run reads the CCS calendar and MaxPreps' tournament page, division
  by division (a page it does not recognise, such as a WAF block, carries the previous state). The bracket's games
  come from the team feeds: MaxPreps' bracket fields (`bracketName`, `bracketIsPublished`, the tournament id) were
  verified on Los Gatos's 2025 CCS rows, read 2026-10-29 through WebFetch and kept as a transcribed fixture, and the
  bracket model and component are tested on the whole 2025 championship (its 14 games and 16 seeds) moved to
  2026's dates (`tests/fixtures/ccs/bracket-2025.ts`), not yet on a live 2026 bracket. Games between CCS teams from
  Nov 7 are tagged by that date window even without the bracket fields (cross-league rounds included). No feed
  carries a seed and no published MaxPreps bracket page has been captured to parse, so the seeds come only from
  `data/field-hockey/ccs-bracket-2026.json`, which the owner filled on 2026-11-03 from MaxPreps' tournament page (see
  [Postseason bracket files](operations/curated-files.md#postseason-bracket-files)); a later change to that page shows only once the file is edited. Without the file
  the bracket draws the games MaxPreps lists, unseeded, and a division the feed does not name is drawn without a
  division label. The
  page never promises a same-evening bracket: the data refresh runs twice a day, observed 3-6 hours late, so it
  says the games appear "after the next update". Where a round is played comes from the CCS calendar's own words
  (quarterfinals at home sites, semifinals and finals at neutral sites), which `confirmKeyDates` checks against the
  config every run. That CCS playoff tickets are GoFan-only is known only from search snippets (cifccs.org is
  blocked from the research sandbox), so the site does not say it.
- **Roster detail depends on the coach.** As of 2026-10-02 (SCVAL) five programs publish grade, position
  and number on MaxPreps, three publish grade and number only, seven publish names only (Los
  Gatos' 58 names are the whole program, varsity and JV).
  The MaxPreps file stores exactly that — a blank is `null`, never a guess. The schools' own
  sites and papers fill part of the gaps, measured from the files on 2026-10-03 (MaxPreps alone →
  with the overlay, of the players each league lists):

  | League | Players | Grade | Position | Height | Number |
  |---|---|---|---|---|---|
  | SCVAL | 341 | 170 → 303 | 99 → 108 | 26 → 49 | 167 → 167 |
  | BVAL | 173 | 139 → 161 | 63 → 64 | 0 → 0 | 138 → 138 |
  | PCAL | 82 | 49 → 66 | 32 → 35 | 0 → 0 | 55 → 55 |
  | MCAL | 149 | 85 → 128 | 62 → 63 | 0 → 0 | 64 → 64 |

  On 2026-10-04 the EAL's 95 players (MaxPreps alone; there is no overlay for them yet) have 95
  grades, 56 positions, 7 heights and 95 numbers.

  On 2026-10-12 MaxPreps' own career pages and its 2025-26 and 2024-25 field hockey rosters filled
  136 more grades (127 of them for Southern California teams, whose MaxPreps rosters mostly carry
  none), and a second pass over the schools' own athletics sites, school papers and local news filled
  113 (95 from school sites, 18 from papers; 100 in Southern California). Where sources disagree the
  grade stays blank with each one recorded (six rows that day), and 164 varsity rows still have no
  established grade.

  The overlay filled 215 grades, 14 positions and 23 heights (all heights are SCVAL's: no BVAL, PCAL
  or MCAL roster source publishes one, and the NCSA profiles that list a height are only linked,
  never used to fill a field; the overlay filled no jersey number in any league). Grades whose
  sources disagree are left blank: 9 in BVAL, PCAL and MCAL, each with its sources under conflicts
  except one whose single page contradicts itself. **Positions are the
  real gap**: no current-season public source lists them for most programs in any league. A
  position MaxPreps lists only for the 2025-26 roster is deliberately not filled, since positions
  change between seasons. Fourteen teams have no players on MaxPreps, so there is nothing to join to:
  Del Mar, Silver Creek, Sobrato, Monterey, Santa Catalina and Corning, and in Southern California
  Chaparral, Fountain Valley, Marina, Newport Harbor, Fallbrook, San Pasqual, Bonita Vista and El Capitan (since
  2026-11-26 Marina's and Newport Harbor's pages show their own sites' 20-name varsity lists instead, joined to
  nothing: `otherRosters` `listed`; since 2026-12-22 Fountain Valley's, Bonita Vista's, Fallbrook's, Monterey's and Santa Catalina's show
  partial lists this site put together, and Silver Creek's names three all-league players: "Partial lists for field
  hockey" under "Rosters"). Of the ten empty that day, San Pasqual, Del Mar, Chaparral and El Capitan
  still list nobody. Marin Academy had none either until its 18
  appeared on 2026-10-07; they agree with the school's own list (first names, last initials and class
  years) and were swept on 2026-10-07 (no profile, club or commitment found for any of them). Los Altos and Homestead publish no roster anywhere, and
  si.com's rosters were rejected as a source (names only, and often a different list of names).
- **Player stats exist only where a coach enters them.** Rosters and stats cover all 102 teams. The
  53 Southern California teams were read live on 2026-10-06 (with them, 1,682 players on 87 of the 102
  teams, and stats for 63; 1,702 on 88 after the 2026-10-07 BVAL and MCAL re-read); their overlay entries hold recruiting profiles only (swept 2026-10-06), so
  their pages say we have not checked other public sources. For the NorCal teams, the
  43 teams of the four earlier leagues were read live on 2026-10-03 (all 43 pages parse; SCVAL's rows
  matched the 2026-10-02 captures exactly; 6 BVAL/PCAL/MCAL teams had an empty roster on MaxPreps, 5 since Marin Academy's appeared on 2026-10-07, and
  10 of the 28 have no stats) and the six EAL teams on 2026-10-04 (Corning has no roster and no stats
  on MaxPreps), and the school-site and recruiting-page overlay covers the four earlier leagues
  (SCVAL swept 2026-10-02, the others 2026-10-03; recall is partial in each, and a team's page names
  what was and was not found); the EAL's six overlay entries hold only recruiting profiles (swept
  2026-10-04), so an EAL team's page says it has not checked other public sources. As of 2026-10-02, 10 of the 15 SCVAL teams publish stats on MaxPreps
  (Cupertino, Los Altos, Los Gatos, Lynbrook and Saratoga publish none, and no school site or si.com
  page has them either), what each tracks varies by coach, and some stop entering mid-season
  (Presentation's last update was Sep 10). The team page says so rather than showing a short table
  as if it were complete.
- **Club recall is partial.** A player is tied to a club only when a public page meets the linking
  rule, so on 2026-10-07 149 of the 1,673 varsity rows have a club line, and 54 of the 102 schools have
  none (14 of them list no players on MaxPreps at all). The Los Angeles, Orange County and Ventura clubs
  publish no player rosters, so schools there are nearly blank. A player with no club line may still play for a club. The ties
  were researched once, on 2026-10-03 (the six EAL teams' schools on 2026-10-04, which added ties at Davis and
  Pleasant Valley, and three club records; on 2026-10-05 a re-read of the linked recruiting profiles;
  the 53 Southern California teams' schools on 2026-10-06; the rows MaxPreps added to Marin Academy and
  Westmont on 2026-10-07), and nothing
  refreshes them. See `docs/DATA-SOURCES.md` §1.1j2.
- **Commitment recall is partial, and the list does not update itself.** A commitment is listed
  only when a public page meets the linking rule, and social media counts only from an official account, so on 2026-11-13 38 of
  the 1,673 varsity rows have a commitment line (in any sport) and 79 of the 102 schools have none; a player with no
  line may still have committed. It was researched on 2026-10-03 and 2026-10-04 (the six EAL teams'
  schools on 2026-10-04, for field hockey and then every sport, with none found, though without
  SportsRecruits' athlete search or web searches for freshmen and sophomores): a later signing,
  decommitment or new commitment (the class of 2027's signing period is in November) is not shown
  until someone redoes it by hand. The 53 Southern California teams' schools were swept on 2026-10-06,
  in every sport, with at least one web search for 840 of the 842 rows (the other two are players whose
  commitments were already found) but without SportsRecruits' athlete search. The latest round, on
  2026-10-22, gave each of the 1,375 class-of-2027, class-of-2028 and ungraded rows not already in the
  file an extended web search, and none to the 267 rows the roster grades as sophomores or freshmen
  (Southern California's had theirs on 2026-10-06). The round of 2026-11-03 re-read the SportsRecruits
  feed and lists and searched school by school, without a name search for every row; the round of
  2026-11-06 re-read the lists and news (not the SportsRecruits feed) and matched the JV players too; the round
  of 2026-11-13 read the colleges' signing-day releases and found the first signing. See
  `docs/DATA-SOURCES.md` §1.1j3.
- JV tables are unofficial and computed: no league publishes JV standings in season, a JV league game
  is identified by its varsity counterpart, and a table is shown only once 60% of its division's played
  JV league games have a score (on 2026-10-05: El Camino, MCAL and the EAL). There are no JV leaders or
  ratings. JV scores
  are thin where coaches do not enter them (on 2026-10-05 MaxPreps had no score for any past BVAL or
  PCAL JV league game; si.com fills part of PCAL's), JV rosters are on MaxPreps for 11 schools and JV
  stats for 4, neither of which the site shows, and nothing says authoritatively which schools field a
  JV team (York, PCAL's JV-only member, appears only as an opponent). See [JV games](jv-and-freshman.md#jv-games).
- **The header wordmark is NorCal again, and its 2026-10-04 measurements apply.** The site name,
  wordmark, home h1 and manifest stay NorCal (owner decision, 2026-10-06; DESIGN §24.1), so the widths
  measured in Chromium on 2026-10-04 and recorded in `src/site/shell/SiteHeader.tsx` stand ("NorCal HS FH" 115 px with its padding below 1280 px, the full wordmark 193 px from
  1280 px). The home row with the region switcher was measured at 320, 360 and 390 px (DESIGN §24.3):
  it costs one 48 px row, and the §15.6 fold targets are missed.
- **axe-core is pinned to the 4.13 line in CI.** axe-core 4.14.0 (published 2026-10-05) widened its
  `label-content-name-mismatch` rule: it now compares the visible text of `aria-hidden` descendants
  and keeps the soft hyphens of the team-picker tiles, so it flags three patterns that predate this
  change and whose accessible names are deliberate sentences: the home pin tiles (`src/site/words/pin-label.ts`),
  the "Who we haven't beaten" rows and the pinned card's last-game link. With 4.13 the pass is clean
  (176 page loads, 0 serious or critical). Reworking those three names for 4.14 is a follow-up.
- MaxPreps' season-year URL segment is cosmetic (it always serves the current
  season, never a prior one); and a handful of MaxPreps/school-calendar start-time disagreements
  and si.com-only games that no official schedule lists are surfaced as warnings rather than
  silently resolved. See `docs/DATA-SOURCES.md` §7 for the full list of open risks.

## 7. Known open risks (carried into README "Known limitations")

- **The Tournament of Champions is read from a date window, not from a source.** Nothing publishes its
  bracket; a game between two Southern Section teams dated Oct 22–29 is taken to be a tournament game
  (§1.8). A non-tournament game between two of those teams in that week would be mis-tagged, and the
  third-place game is listed only if MaxPreps adds it.

- MaxPreps' own De Anza standings arithmetic looked internally inconsistent at capture time
  (e.g. two teams reporting zero league goals scored *and* against across a full slate) — this
  project recomputes independently from game rows and prefers the computed values; `reported` is
  kept only for cross-check.
- The bundled BVAL, PCAL and MCAL fixture files are a **hand transcription** of documents their
  leagues can revise (BVAL's two documents were already revised once, 9/20 and 9/22). The hash
  check only tells us a document changed; a person must re-transcribe (§1.3a).
- MaxPreps' coverage of PCAL and Santa Teresa is incomplete (§2), so those tables depend on the
  official schedule and on si.com backfills; a si.com page change or outage degrades them to
  "missing result" lines, never to guesses.
- `dateCode` nonzero semantics and `contestState` 0 were never observed — treat any future occurrence
  as unverified territory. (`contestState` 3 was observed on 2026-10-05, and `homeAwayType` 2 (neutral)
  on both sides of 2025's EAL Super Regional rows and CCS Division 1 final, read 2026-10-29; §1.1(g).)
- **The CCS seeds and the San Diego brackets are typed in by hand.** `data/field-hockey/ccs-bracket-2026.json` (after the
  Mon Nov 2 seeding meeting, from the MaxPreps tournament page) and `data/field-hockey/sds-brackets-2026.json` (after the Sat
  Oct 31 meeting, from the Section's sheet) are transcriptions: the schemas refuse a wrong count, a repeated or
  out-of-league school, an impossible play-in or a round outside the playoffs' dates, but not a team typed into
  the wrong numbered place. Run `pnpm test` before committing either. No parser exists for the published MaxPreps
  page (never captured); the Section's sheet is parsed for results only, not for the placed teams (§1.4).
- **The San Diego bracket sheet's layout is the Section's to change.** The parser reads the 2025 and 2026 layout
  (§1.4); a new wording or a moved cell leaves that column unread with a run-log warning, so results stop arriving
  from it rather than arriving wrong, and the previous run's stay published.
- **The CCS bracket path is proven on 2025's rows, not on a live 2026 bracket.** The feed fields were read from
  Los Gatos's 2025 rows through WebFetch (a transcription, §5.5), and the tag and model tests run on 2025's games
  moved to 2026's dates. If MaxPreps names the 2026 divisions differently, a game whose division neither
  `bracketName` nor the seed file proves is drawn without a division name (`Bracket 1` / `Bracket 2`, or one
  `CCS bracket`) rather than guessed.
- **CCS tickets: GoFan-only is unverified.** The CCS pages that say so are unreachable from the research sandbox,
  so the site does not say it (§1.4, [L]).
- **Stream and ticket links are checked by hand.** `data/broken-links.json` holds what the pages said on 2026-12-24
  (§1.19). An event a school deletes later stays linked until someone opens it or MaxPreps drops it.
- `scoreboard-contests-by-ids`' `teams[0]`-is-home assumption is unverified — never relied on.
- CCS CloudFront PDF hashes change on every re-upload — always re-derive at fetch time, never
  hardcode.
- MCAL's handbook (§8b) says the top four qualify for its tournament; the 2026 play-off sheet and
  the 2025 tournament use six. The site follows the 2026 sheet and says so.
- **EAL: MaxPreps' `modifiedOn` is null on a zero-game row** (Red Bluff's, 2026-10-04). It is
  handled (§1.1a), but any other null field in a standings row would reject that table, and the
  league would publish `partial` with the reason.
- **EAL: no official source.** The league's games are whatever MaxPreps marks as league games, and the
  only cross-check, the umpires' grid, is not official and is read by hand (§1.3a). A game MaxPreps
  mislabels, or a score it lacks (two on 2026-10-04), has no document to correct it, so the site
  lists such a game as a missing result rather than guessing. The Guidelines' Super Regional
  seeding text is ambiguous (four steps or five), and the coaches set the criteria, so it is quoted
  and never applied.
- **EAL: MaxPreps records 1 v 1 results inconsistently.** The 2026-09-28 Chico–Davis game is a level
  score with `W`/`L` flags (counted as a win), while the 2026-09-02 Pleasant Valley at Chico game is
  a 1-0 score with three overtime periods, which the Guidelines' one overtime period cannot produce
  and which may be a 1 v 1 win entered as a goal (a reading that rests on one newspaper report). The
  site shows each as MaxPreps has it, with a note, stores no tally (§1.1b) and cannot tell whether
  another level game that MaxPreps lacks flags for was a tie or a 1 v 1 result: it stays a tie and is
  logged.
- **EAL: the Elo fit is connected to the rest by 13 games.** Last season's finals link the EAL to
  other leagues only through Pleasant Valley (4), Chico (3), Bella Vista (3) and Davis (3); Corning
  and Lassen have none (§1.1l), so their ratings rest on their EAL games and the starting point
  alone.
- **EAL: no 2025-26 history.** The league published no final standings (§1.3), so
  `/history/2025-26` marks the EAL `unavailable` with the sources checked.
- No by-law ranks a team across leagues, and the CCS committee seeds by criteria we cannot compute,
  so the site shows no merged 1-16 order before CCS seeds.
- JV tables (§1.7) are computed, never copied: there is no in-season JV standings source and MaxPreps'
  JV league flag is unreliable, so a JV league game is identified by its varsity counterpart (or an
  unmatched official fixture), ordered on points with level teams sharing a place, and a table is shown
  only once 60% of its played league games have a score. JV scores are thin where coaches do not enter
  them (no MaxPreps score for any past BVAL or PCAL JV league game on 2026-10-05), si.com only partly
  fills that, and nothing says authoritatively which schools field a JV team. A day page exists only
  for a date with a varsity game, so a JV-only date is on the team pages alone.
- A JV score equal to its varsity game's is judged by how common the score is
  ([JV and freshman games](jv-and-freshman.md)), so a copied 1-0 or 2-0 with no second source is shown. MaxPreps' period
  scores could tell more games apart, but the JV file does not store them: read by hand on 2026-12-24, two girls soccer
  JV games whose score is si.com's (North Monterey County at Everett Alvarez, Dec 7; Del Mar at Milpitas, Dec 18) have
  halves on MaxPreps' JV row that are not the varsity game's, so MaxPreps' score may be the right one there.
- A JV or freshman game keeps the host MaxPreps lists where only its varsity game is at the other school, or where its
  ticket and its stream name different schools ([JV and freshman games](jv-and-freshman.md#jv-standings), "The host").
- Rosters and player stats cover all 102 teams (§1.1j, §1.1k): the 43 teams of the four earlier leagues
  were read live on 2026-10-03 and the six EAL teams on 2026-10-04 (every page parsed, no team failed;
  Corning has no roster and no stats at MaxPreps), and all 99 again on 2026-10-05 Pacific (`fetchedAt`
  2026-10-06T02:26Z, `counts.errors` 0), the first read of the 50 SoCal teams (Bonita and Chaminade among them,
  then Sunset teams; independents since later that day, DESIGN §24.10); Glendora, Harvard-Westlake and
  Thousand Oaks were first read on 2026-10-06 (`--leagues independents`: Glendora 19 players, Harvard-Westlake
  25 and 18 with stats, Thousand Oaks 21; Glendora and Thousand Oaks publish no stats). The school-site and
  recruiting-page overlay covers the four earlier leagues (SCVAL 2026-10-02; BVAL, PCAL, MCAL
  2026-10-03, recall partial in each), with only recruiting profiles for the EAL (2026-10-04). The 53
  Sunset, City, North County, Metro and independent teams' overlay entries hold recruiting profiles only
  (2026-10-06): no school-athletics sweep was made for them (`data/field-hockey/rosters-enrichment.json` notes). A team's page that does
  not parse fails that team (carried forward, or `error`), never writes a wrong value; a team no run
  has covered is `pending`. No current-season public source lists positions for most programs, no
  BVAL, PCAL or MCAL roster source (school site, paper, MaxPreps JV or earlier-season page)
  publishes a height or a 2026-27 number MaxPreps lacks (some players' NCSA recruiting profiles do
  list a height, but a profile is only linked from the row and never fills a field), and 14 teams (Del
  Mar, Silver Creek, Sobrato, Monterey, Santa Catalina, Corning and eight Southern California teams)
  have no MaxPreps players at all (Marin Academy had none until 2026-10-07).
  How much a coach enters varies by program in every league.
- College commitments (§1.1j3), in any sport, were researched on 2026-10-03 and 2026-10-04 (the six
  EAL teams' schools on 2026-10-04, for field hockey and then every sport, with none found, though
  without SportsRecruits' athlete search or web searches for freshmen and sophomores) and, for the 53
  Southern California teams' schools, on 2026-10-06 (twelve found, one under the revised nickname rule;
  web searches for 840 of the 842 rows, no SportsRecruits athlete search), and nothing refreshes them:
  recall is partial (39 of the 1,775 varsity rows, at 23 of the 102 schools, on 2026-11-22; social
  media, where most are announced, counts only from an official account), a signing or decommitment after that date is not
  shown (one signing, Phoebe Miller's, was found by 2026-11-22), and a roster refetch that drops or respells a committed row fails the build until it is
  re-checked by hand.
- Club ties (§1.1j2) were researched on 2026-10-03 (the six EAL teams' schools on 2026-10-04, adding
  eight ties for five players at Davis and Pleasant Valley, and three club records), re-read from the
  linked recruiting profiles on 2026-10-05 (14 more ties), and swept for the 53 Southern California
  teams' schools on 2026-10-06 (twelve club records and 76 ties), with one more tie from the 2026-10-07
  sweep of the rows MaxPreps added, and nothing refreshes them: recall is
  partial (on 2026-10-07, 149 of the 1,673 varsity rows, at 48 of the 102 schools; the Los Angeles,
  Orange County and Ventura clubs publish no rosters), a `current` tie ages, and a roster refetch that
  drops or respells a tied row fails the build until the tie is re-checked by hand.
- Prior-season (2025-26) final standings exist in the repo for SCVAL and BVAL only (see §2 "2025-26
  history, by league"); PCAL, MCAL, the EAL and the four SoCal leagues are marked `unavailable` in
  `data/field-hockey/history-2025-26.json` (the CCS and San Diego Section 2025 playoff brackets are in
  `data/field-hockey/history-brackets-2025-26.json`),
  since a MaxPreps league URL's year segment is cosmetic. Last season's *games* are on MaxPreps for
  all nine leagues (§1.1 (l)) and seed the Elo rating, but they are coaches' entries like this
  season's, and nothing on the site prints them as a record or a standings table.
