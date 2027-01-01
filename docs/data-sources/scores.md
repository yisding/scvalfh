# Data sources: games, scores and schedules (§1.1a-i, §1.1l, §1.2-§1.7, §1.14)

# Data sources — California girls varsity field hockey (season "26-27")

Condensed from the build-time research spec and amended for the nine-league site: in Northern
California SCVAL, BVAL and PCAL in the CIF Central Coast Section, MCAL in the North Coast Section and
EAL in the Northern Section; in Southern California the Sunset in the Southern Section, the City,
North County and Metro conferences in the San Diego Section, and the Southern Section's five
independents, Bonita, Chaminade, Glendora, Harvard-Westlake and Thousand Oaks, schools in no field hockey
league whose games against each other are the group's table (102 teams; DESIGN §24, §24.9, §24.10).
Confidence tags: **[V]** independently verified against a live response or document; **[U]**
claimed but not independently re-verified; **[L]** likely: read only in search snippets or a
secondary source, because the page itself was unreachable (added 2026-10-29); **[TODO]** open item.
Values below were captured/verified 2026-09-28 to 2026-10-04; the EAL's captures, and every EAL line
below, are 2026-10-04; the Southern California captures, and every Sunset and San Diego line below, are
2026-10-06 unless dated otherwise; the postseason lines of §1.4, §5.5 and §5.6 were re-read on 2026-10-29.

See also `docs/LEAGUE-RULES.md` (each league's points, tiebreak chain, postseason and the by-law
citations), `docs/BYLAWS-2026-27.md` (the verified SCVAL by-laws, which override anything below
that touches SCVAL ordering) and `src/catalog/leagues/config/` (every league constant as shipped; the season
ids are in `src/catalog/sports/field-hockey.ts`, exported through `src/catalog/sports/current-season.ts`).


## 1. Sources, ranked

### 1.1 PRIMARY — MaxPreps "ghost API" (`https://production.api.maxpreps.com`)

Unauthenticated, CORS-open JSON, no key/cookie/Referer required **[V]**.
`robots.txt` = `User-agent: *\nAllow: /` **[V]**. No Swagger/OpenAPI; routes were recovered by
grepping the Next.js asset bundle (module 176360) for `production.api` **[V]**.

**(a) League standings** — `GET /leagues/{leagueId}/standings/v1?sportseasonid={sportSeasonId}`.
Envelope `{status, message, cacheResult, data, warnings, errors}`. Per row: `schoolId` (primary
key, same GUID as `teamId` elsewhere), `schoolName`, `schoolNameAcronym`, `teamCanonicalUrl`,
`schoolColor1/2`, `conferenceWins/Losses/Ties`, `overallWins/Losses/Ties`,
`conferencePoints/PointsAgainst`, `points/pointsAgainst`, `conferenceStandingPlacement`,
`conferenceWinningPercentage`/`winningPercentage`, `streak`+`streakResult`, home/away/neutral
splits, `overallContestsPlayed`/`conferenceContestsPlayed`, `modifiedOn`. `b1`…`b30` are opaque
stat slots — ignored. **[V]**

`modifiedOn` is **null on a zero-game row**: Red Bluff's row in the EAL table (2026-10-04) is the one
schema violation in all seven EAL rows (`data.6.modifiedOn: null`); every other row, and every league
meta, schedule and contest-id response, parses with the repo's schemas. The schema now reads null as
`''` and the reported-table step skips an empty value when it picks a table's newest modification
date, so one such row no longer rejects a whole table. **[V]**

**(b) Team schedule + scores** — `GET /gatewayweb/react/schedule-calculated/v1?teamId={id}&sportSeasonId={ssid}`.
Envelope `{status, message, cacheResult, data}`; each row `{contest, calculatedFields, hudlInfo,
goFanUrl, nfhsStreamUrl}`. Key paths: `contest.contestId` (dedupe key), `contest.date` (naive
local `America/Los_Angeles`), `calculatedFields.contestDateInGMT` (UTC twin),
`calculatedFields.contestState` (see enum below), `calculatedFields.canonicalUrl` (null on
deleted rows), `calculatedFields.description` (ready-made recap prose, `""` on deleted rows),
`calculatedFields.overtimePeriodsPlayed`, `calculatedFields.bracketName/bracketGameIndex/
bracketIsPublished/tournamentName/tournamentCanonicalUrl` (all null in the regular season — this
is how CCS playoff games will arrive). `contest.teams[]` is always 2 entries: `.score` (null
before the game), `.result` (`W`/`L`/`T`, null before), `.homeAwayType`, `.contestType`,
`.isForfeit`/`.isTeamTBA`/`.dnp`/`.isDeleted`, `.teamId`, `.teamCanonicalUrl`. Display string
for a team's result comes from `calculatedFields.teamsCalculated[]` (`.resultString`, e.g.
`"L 2-1"`) — `contest.teams[].resultString` is usually null. **[V]**

*Box-score slots.* A schedule row's box-score fields are opaque `b1`…`b7` slots and the repo's
`ScheduleRow` schema does not parse them. Observed for field hockey on the EAL's 2026-09-28 Chico
1, Davis 1 game (`9afebd05-777b-4c8a-82d5-c41b556788bb`, result flags `W`/`L`, `resultString` `W 1-1`,
`overtimePeriodsPlayed` 0): `b1` and `b2` are the two halves, `b3`…`b6` overtime periods, and `b7`
the game page's "SO Win" column (Chico 2, Davis 1), which is a 1 v 1 tally. That mapping is
confirmed on one game only, so it is **not encoded**: no tally is stored and the site says it does
not show one (DESIGN §22.8). **[V] for that one game; [U] as a rule.**

**(c) Contest ids grouped by date** — `GET /gatewayweb/react/contest-ids-grouped-by-date-by-context/v2?context=league&id={leagueId}&genderSport=girls,fieldhockey&level=Varsity&excludeTbaDate=true&nationalTeamCount=25`.
Researched, not used: the pipeline never calls it (it reads each team's schedule feed instead).
`data.contestIdsByDate[]`,
`data.scoreboardCanonicalUrlToday`/`UrlTomorrow`/`UrlYesterday`. **[V]**

**(d) Scoreboard contests by ids** — `POST /gatewayweb/react/scoreboard-contests-by-ids/basic/v2`,
body a bare JSON array of contest ids. Batch score refresh, no auth. ⚠️ `teams[0]` is **not**
confirmed to be the home team — derive home/away only from `schedule-calculated`'s
`teams[].homeAwayType` **[U]**.

**(e) Team context** — `GET /gatewayweb/react/team-context/v1?teamId={id}&sportSeasonId={ssid}`
→ ~738 KB (carries the school's whole sport-season history — never parse it wholesale; use (f)
for standings). `data.teamData.leagueId/leagueName/sectionId/sectionName/allSeasonId/
sportSeasonId/year/season/level/stateCode`, plus freshness probes
`data.teamSettings.scheduleUpdatedOn`/`.standingsUpdatedOn`. **[V]**

**(f) League metadata & small helpers**
- `GET /leagues/{leagueId}/v1` → `{leagueId, name, sportSeasonId, sportSeasonName, year, season,
  sectionId, sectionName, canonicalUrl, ...}` — used to assert the season key still matches
  before trusting anything else.
- `GET /gatewayweb/react/team-standings/v1?teamId=&sportSeasonId=` → **rejected**, only a 3-row
  window (`data.maxCount === 3`), not the full table.
- `GET /gatewayweb/react/menus/league-links/v1?leagueid=`, `/gatewayweb/react/jsonld/team/v1`
  (string-encoded JSON, needs a second parse).

**(g) Enum meanings**

| Field | Value | Meaning | Confidence |
|---|---|---|---|
| `teams[].homeAwayType` | `0` | home | **[V]** |
| | `1` | away | **[V]** |
| | `2` | neutral (both sides `2`; `src/ingest/sources/maxpreps/games.ts` reads it as `site: 'neutral'`) | **[V]** observed 2026-10-29 on 2025 postseason rows: both rows of the 2025 EAL Super Regional (Nov 1 2025; a real capture, `tests/fixtures/maxpreps/postseason-2025/sched-davis-2025-super-regional.json`) and both sides of the 2025 CCS Division 1 final at Los Altos HS (`e6091e07`, Los Gatos's feed, transcribed; §1.4). Not seen on a regular-season row |
| `teams[].contestType` | `0` | league/conference game | **[V]** 21/21 agreement with prose |
| | `1` | non-conference | **[V]** |
| `calculatedFields.contestState` | `0` | unknown | **[U]** not observed |
| | `1` | **Deleted** — `canonicalUrl` null, may still carry a real score (observed: a scrimmage with a 0-4 score) — **must be dropped before constructing a `Game`** | **[V]** |
| | `2` | Pregame / scheduled | **[V]** |
| | `3` | ContestInProgress (live): observed on three Southern California contests dated 2026-10-05, read that evening (~17:05 PT) while they were being played or had just ended: Otay Ranch at Eastlake `601ffe30-7e13-4bac-92f0-d03c53bac7ea`, Chaparral at Temecula Valley `37865d67-1dd6-480f-b1ca-e36d2bb275e9`, University City at Point Loma `c65dd446-70ac-4df9-9859-b6c62a81b091`. `src/ingest/sources/maxpreps/games.ts` reads it as `live` | **[V]** 3 contests, 2026-10-05 |
| | `4` | Boxscore / final | **[V]** |
| | `5` | ScoreNotReported | **[V]** |
| `contest.dateCode` | `0` | date+time known | **[V]** |
| | nonzero | one of DateTBA/TimeTBA/DateTimeTBA, mapping unconfirmed — always trust `calculatedFields.isDateTba`/`.isTimeTba` instead | **[U]** |

**(h) Season-bootstrap recipe** (run once per season — `scripts/season/discover-season.ts`, never
hardcode): fetch `https://www.maxpreps.com/ca/field-hockey/`, extract `__NEXT_DATA__` (⚠️ the
tag has `crossorigin="anonymous"` **between** `id` and `type` — a naive regex assuming `type=`
follows `id=` immediately will fail); read `.query.ssid`/`.query.allSeasonId`/
`.query.gendersport`/`.query.teamLevel`. Resolve both leagueIds via `team-context/v1` on one
known team per division. Assert `leagues/{id}/v1.sportSeasonId` and `.year` match. Fallback team
enumeration: `https://www.maxpreps.com/ca/field-hockey/schools/` →
`__NEXT_DATA__.props.pageProps.groupings[]` (all-time list, not current-season). ⚠️ The year
segment of a MaxPreps league URL is cosmetic — `/25-26/league/...` still serves the current
26-27 table. A past season's *standings* come only from the leagues' own documents (scval.com
PDFs, BVAL's sheet); its *games* do come from the ghost API, by season id (see (l)).

**(i) HTML fallbacks** (only if the ghost API is withdrawn): league standings pages
(`props.pageProps.layoutProps.tableData[]`), team schedule pages (positional-array contest/team
tuples, schema recovered from webpack module `deserializeContestList` — pin behind an adapter
with loud assertions), rendered `table tbody tr` (stable selectors: `span.hat/.name/.result/.score`
— never styled-components class hashes), legacy scoreboard pages, individual game pages
(`application/ld+json`, `@type: SportsEvent` — the only source of a game's street address; fetch
lazily, one request per game, never in the scheduled run).

**(l) Last season's results** (the Elo rating's starting point, DESIGN §20.1) — `data/field-hockey/prior-season.json`
(`src/domain/history/prior-season-schema.ts`, loaded by `src/store/history/prior-season.ts`), built once a season by
`pnpm fetch-prior-season` (`scripts/season/fetch-prior-season.ts`). **[V] 2026-10-03.**
- The season id: `team-context/v1` (e) carries `data.schoolSportSeasonsData[]`, one entry per
  sport-season the school has played (625 for Leigh), each with `sportSeasonId`, `sport`, `gender`,
  `level`, `season` and `year`. Girls · Field Hockey · Varsity · `25-26` is
  `8ae4cbab-caa1-4889-87a8-547fdaca9516` (seventeen field hockey seasons are listed, back to 10-11).
  The key `teamSeasonPickerData` that earlier notes pointed at does not exist in this response.
  `data.lastYearStandingsData` also holds the team's 25-26 record, goals for and against, and
  league place (Leigh: 15-6-2, 57-19, 1st in Mount Hamilton), not used.
- The games: `schedule-calculated/v1` (b) with that `sportSeasonId` returns the team's whole
  2025-26 season, scores included, in the same shape as the current season's: 837 rows over the 43
  feeds (Leigh 25, including its CCS playoff game). Unlike a league URL's year segment, the API's
  season id is honoured: every row is dated Aug 25-Nov 12, 2025.
- Kept: one game per contest id, finals (contestState 4) between two registry teams, host from
  `homeAwayType` (2 on either side is neutral), forfeits left out. 2025-26: 368 games, every team
  9-25 of them; left out 39 deleted, 5 never final, 27 against schools outside the registry and 1
  forfeit; no contest's two feeds disagreed. The script writes nothing if one does, if any feed
  fails, or if any row is dated outside the season.
- Refetched **2026-10-04 for all 49 teams** (`fetchedAt` 2026-10-04T06:07:29.936Z): 412 games dated
  2025-08-25 to 2025-11-12, 44 more than the 368 above. Left out: 43 deleted, 7 never final, 23
  against schools outside the registry and 1 forfeit. Of the 412, 31 are between two EAL teams and 13
  between an EAL team and another registry team (Pleasant Valley 4, Chico 3, Bella Vista 3, Davis 3;
  Corning and Lassen have none). Red Bluff's 2025-26 games are outside the registry and left out. The
  EAL's 2025-11-01 tournament games carried `contestType` 5 on both rows, with the round in
  `contest.location`.
- **Duplicates named by hand** (`PRIOR_EXCLUDED_CONTEST_IDS` in `src/ingest/sources/maxpreps/prior-season.ts`, counted
  under `excluded.excludedByConfig`): a row is listed only when another source shows it repeats a game
  the feeds already carry, or when the two MaxPreps rows are the same one twice. Two so far, each counted in its own
  sport's file. Girls volleyball's `817ec1d2` (Mount Madonna 2-1 Priory, Sat 2025-09-27, 11:30 AM) was created three
  seconds after `4ffee3a0`, with the same start and the same three set scores. Field hockey's, checked 2026-10-07: at
  Helix's one-day tournament on Sat 2025-10-18, Patrick Henry played Helix twice. Patrick Henry's own 2025-26 schedule
  (`phpatriots.net/varsity/field-hockey/schedule-results`) lists 11:20 AM, L 0-3, and 4:10 PM, L 0-1,
  plus a home game against Mission Bay on Oct 17. MaxPreps holds both as `1bd0e53f` (3-0, entered with
  the 4:10 time) and `bb3d5c20` (1-0), each with a different save count for Patrick Henry's keeper (9
  and 3), and also a third row, `553a83bc` (3-0, Oct 17, no time, scored by the Section office's
  account), which matches Helix's site listing the event as "OCT 17 TBA". That third row is the
  duplicate. Fountain Valley's and El Capitan's games at the same event exist only as such Oct 17 rows,
  so they are kept under that date. No newspaper or tournament page reported any of these scores, and
  si.com repeats MaxPreps.
- **Level finals in a sport without ties** (`Sport.scoring.allowsTies` false: basketball and volleyball) are left out and
  counted under `excluded.unscored`: a volleyball match stored 1-1 had its score entered before the end, so it says who
  won no more than a blank one does. One so far, in volleyball's file.
- **Results MaxPreps lacks** (soccer and basketball, read 2026-12-24): `data/soccer/official/aaa-results-2025-26.json`
  holds 16 AAA girls soccer games of 2025-26 from cifsf.org and `data/basketball/official/aaa-results-2025-26.json` 2
  boys basketball games, which `scripts/season/lib/prior-season-official.ts` adds under `cifsf-<row id>`, unless MaxPreps
  has the game by then, as a final or as a forfeit. The page (`https://www.cifsf.org/schedules-and-scores/`) draws its rows from `POST
  /wp-json/sports/v1/schedules-and-scores` with `year=2025&level_id=1` and `sport_id=25` (girls soccer) or `sport_id=3` (boys basketball), which answers with HTML table rows
  and ignores `page`. It lists the visitor first and does not mark forfeits: two of its 3-0 soccer finals are forfeits on
  MaxPreps. In soccer the two sources agree on every other score but blowouts of five goals or more, which the rating's cap
  makes equal, and the City Championship (Feb 28), 0-0 there and on si.com and 5-3 on MaxPreps (its shootout, below). In
  basketball they agree on 121 of 133, with the same winner in the other 12.
- **Shootouts stored as wins** (`PRIOR_SHOOTOUTS` in `src/ingest/sources/maxpreps/prior-season.ts`, read 2026-12-24).
  MaxPreps keeps a shootout's tally in `b7` of each side, a field the feed carries and the schema does not name, beside a
  level score marked W and L. Some coaches enter the tally as the score instead, and San Diego's procedure adds one goal
  to the winner's. All 1,171 girls soccer and 953 field hockey finals in the 2025-26 feeds were read for a tally beside
  a score that is not level. Nine are listed, each with its evidence, and set to the score they were played to: in
  soccer Archbishop Mitty 4-3 Los Altos (CCS quarterfinal, Feb 21) and the AAA City Championship; in field hockey the
  MCAL final, Valley Christian–Los Altos (CCS semifinal) and five regular-season games. One is left as MaxPreps has it,
  because its tally may be an overtime goal: Mission Hills 1-0 Sage Creek, Oct 3, 2025. `pnpm fetch-prior-season` prints
  such a game when it is not on the list. No 2026-27 soccer final had a tally by 2026-12-24. The 2026 field hockey games
  are in the fixture ledger; five one-goal finals there have a tally of a single goal and nothing else that says shootout,
  and stand as MaxPreps has them.
- Cost: one `team-context/v1` read (about 0.55 MB) and 102 schedule reads (about 150 KB each; 99 before the independents joined, 43 when
  measured), through the primary client's budget, once a season. The 2024-25 season (`c388901e-…`, 354
  games) was read the same way to test the starting point and is not kept.

### 1.2 SECONDARY — SBLive / Scorebook Live (now `si.com/high-school/stats`)

⚠️ All `scorebooklive.com` URLs now 301-redirect to `si.com` — target si.com directly (a
non-redirect-following fetch fails silently). ⚠️ The `data-react-props` payload's top-level keys
are `{query, variables, application}` — there is **no** top-level `props` key.

Extraction (uniform across pages): match `data-react-class="<CLASS>" ... data-react-props="([^"]*)"`,
decode HTML entities, `JSON.parse`.

| Purpose | URL form | React class | Path |
|---|---|---|---|
| Team schedule + results | `.../teams/{sbliveId}-{slug}/games` | `teams/Games` | `query.team.games.nodes[]`, `.standing` |
| League standings | `.../leagues/{id}-{slug}/standings` (SCVAL 4242 and 4243, BVAL 4175, PCAL 4231 and 4232, MCAL 4212, EAL 4190; Sunset 4249, City 4179 and 4178, North County 4170, 4171 and 4234, Metro 4214 and 4199; the independents' one-school leagues Palomares 4235, League B 4207 and Marmonte 4213, read for backfill only) | `organizations/Standings` | `query.organization.teamStandings[]` |
| Statewide daily scoreboard | `.../scores?date=YYYY-MM-DD` | `games/GenderSportIndex` | `query.scoreboardDate.games.nodes[]` (not `query.games.nodes[]`) |
| League-scoped scoreboard | `.../leagues/{id}-{slug}/scores` | `organizations/Scores` | `query.organization.scoreboardDate.games.nodes[]` |
| Single game detail | `.../games/{id}-{slug}` | `games/Show` | `query.game.{id,date,contest,gameTeams[]}` |

Game-node fields: `id`, `date` (ISO **with offset**, better than MaxPreps' naive local),
`featured.{locationDescriptor,isHome,result,scoreText,standing}`, `opponent.{scoreText,isHome,
team}`, `gameTypeLabel`, `statusId`/`shortStatusText` (`3`/`"F"` = final, `1` = upcoming).

**Caveats:**
1. ⚠️ **SBLive's league buckets are wrong.** For SCVAL its "De Anza" (4242) holds only 5 teams
   (Mitty and Los Gatos misfiled in — they're El Camino); its "El Camino" (4243) misfiles 5 De
   Anza schools and omits Los Gatos, Mitty and Santa Clara entirely. Santa Clara appears in
   **neither** standings page. **Never take division membership or `leagueRecord` from SBLive,
   for any league.**
2. `gameTypeLabel` is unreliable — league-vs-non-league comes from MaxPreps `contestType` and each
   league's official schedule (§3.1), never from this label.
3. Wilcox has 1 scheduled game, 0 played — effectively no coverage.
4. `variables.level` is hardcoded `VARSITY` on a varsity page, and the varsity pipeline reads no JV
   from this source; a few **JV teams have their own team id** (York, Tamalpais JV), which the varsity
   config ignores (§5.4). Every school's JV team page is read by `scripts/refresh/fetch-jv.ts` instead (§1.7).
5. Team slugs must be recovered from `teamStandings[].team.webPath` or `opponent.team.webPath` —
   never guessed.
6. Some rows are junk: a Salinas–Stevenson game appears twice, once under a `/new-york/` path.
   Only rows whose `webPath` starts `/california/field-hockey/games/` are read.
7. **The EAL bucket is harvest only.** `4190-eastern-athletic` lists 8 teams (checked 2026-10-04):
   Pleasant Valley, Davis, Chico, Yuba City 459232, River Valley 459231, Red Bluff 490259, Corning
   and Lassen, and **no Bella Vista**.
   `gameTypeLabel` is wrong on several EAL games. Its team ids are the varsity ones recorded in the
   registry (Bella Vista 459060, Chico 458564, Corning 458585, Davis 458605, Lassen 458783, Pleasant
   Valley 458566); the JV and freshman ids differ and are never seeded (JV: Chico 458563, Pleasant
   Valley 458565, Davis 458606, Bella Vista 459059, Lassen 490252, Corning 485808, Red Bluff 490260;
   freshman: Corning 554338, Lassen 554132). Pleasant Valley's school id 10337 comes from the page
   props' `school.id`, since its si.com logo is a team image.
8. **A placeholder team carries Red Bluff's original fixtures.** si.com team 635037 "Educational
   Outreach Academy" (Red Bluff, CA) holds 12 "League" rows against all six EAL teams, every one with
   `statusId` 3 (si.com's "final") and no score, labelled CANC. Ids 490259, 490260 and 635037 are in
   `DATA_QUALITY.sbliveIgnoredTeamIds` (§5.4), so no such row can reach a game or the cross-check.
9. **"Davis" is ambiguous statewide.** si.com's team search
   (`.../field-hockey/teams?name=davis`, 2026-10-04) lists two varsity teams named Davis: 458605
   (`/teams/458605-davis-blue-devils`, Davis, the EAL team) and 458828 (`/teams/458828-davis-spartans`,
   Davis, Modesto). The searches for Bella Vista, Corning, Lassen and Pleasant Valley each named one
   team of that name, and Chico's one team named Chico (458564; the search also returns fuzzy
   matches, Pleasant Valley, Chino, Chino Hills, Ayala and Don Lugo, which are other names). So only
   Davis joined the name-collision list (§5.3). The same search for the 50 Southern California names
   (2026-10-06) added seven more (§5.3 step 4; `STATEWIDE_AMBIGUOUS` in `src/ingest/sources/sblive/identity.ts`).
10. ⚠️ **The statewide scoreboard is truncated at 24 games a day.** `.../scores?date=` server-renders
   only the day's first 24 games; the browser loads the rest through si.com's own GraphQL client.
   On 2026-10-06 the page's `query.scoreboardDate.games` said `totalCount` 29 with
   `pageInfo: { endCursor: 'MjQ', hasNextPage: true }` and held 24 nodes. No URL parameter reaches
   the later games: `&after=`, `&page=2` and `&cursor=` all return the same first 24. With the
   Southern California teams a busy day passes 24, so `parseScoresPage` warns ("si.com scoreboard
   lists 24 of 29 games; the rest load in the browser and are not read") and the day is never taken
   for the whole day: a truncated scoreboard only lowers coverage (a game it does not list is planned
   for a team page or waits for a later run; `src/ingest/crosscheck/backfill/sblive-rows.ts` `scoreboardCoverage` is positive-only),
   never a conclusion. **[V]** 2026-10-06.

   A winter day statewide runs far past 24 (girls soccer 65-108, boys basketball ~280, 2026-11-17..20), so for a
   day the statewide page cut short the run also reads each league scoreboard of ours that played that day,
   `.../leagues/<slug>/scores?date=` (`LEAGUES[].sblive.leagueSlugs`; `parseLeagueScoresPage`). It is an
   `organizations/Scores` block whose `query.organization.scoreboardDate.games` hold the same nodes as the
   statewide page's, every game a member plays that day, league or not, with no cut (`hasNextPage` false). Two
   traps, both handled: a league with no game on the date asked for is served its nearest earlier day with
   games, with a 200 (3913-scval-el-camino asked for 2026-11-18 served 2026-02-25, last season), so a page whose
   own `scoreboardDate.date` is not the one asked for gives no rows; and si.com renumbers leagues
   (2579-scval-deanza now redirects to 3912-scval-de-anza), so a page for another slug, or one that names none,
   is refused. Only a league with a game that day the statewide rows did not give is read (a game against a school
   outside the registry always counts). A game both pages list is kept from both, and `cleanSbliveRows` keeps the
   better row (scored and final over not). At most `SBLIVE_LEAGUE_SCOREBOARD_CAP` (30) league pages a run, newest
   day first, and none after `SBLIVE_LEAGUE_SCOREBOARD_FAILURES` (3) fail; the rest are logged as waiting. A day is
   newest for two or three runs, so its pages are read then, and a game still missing a score after that is a
   team page's (§5.2 rule 8). On 2026-11-21 they added 32 boys
   basketball and 5 girls soccer games the statewide pages did not list. **[V]** 2026-11-21.

**Role in this project (owner decision D2, §5.2):** a cross-check, a same-day scoreboard with
timezone-correct timestamps and — under ten mechanical rules, for official league fixtures
MaxPreps lacks, for past MaxPreps contests between two of our teams that have no score, and for
three mechanically detected wrong finals — a **backfill**: its score may be published where MaxPreps
has no game, no score, or a plainly wrong row. MaxPreps remains the primary source. A team on si.com
is identified **by id** (§5.3), never by bare name.

### 1.2a CROSS-CHECK ONLY — cifsshome.org schedule-and-score widget

`https://www.cifsshome.org/widget/schedule-score?section_id=<n>&year=2026&sport_id=30&date_from=MM/DD/YYYY&date_to=MM/DD/YYYY&page=<n>`
is the CIF Southern Section's HomeCampus schedule-and-score widget, and it carries the other Sections'
games too. Server-rendered HTML, no login, `robots.txt` is `Disallow:` (empty) **[V]** 2026-10-07; the
polite User-Agent is accepted. Field hockey is `sport_id=30`; the school year is its fall calendar year.
Section ids: CCS 4, NCS 7, Northern 8, Sac-Joaquin 5 (Davis, Bella Vista), Southern 1, San Diego 3 **[V]**.
20 rows a page; the pagination links name the last page. `date_from`/`date_to` filter the rows
(MM/DD/YYYY, as the widget's own date pickers write them) **[V]**.

Each `<tr id="<row id>">` is one game: Sport, Home, Facility, Home Division, Home Score, Away, Away
Division, Away Score, Date, Time, Game Type (League, Non-League, Tournament, Playoffs, State/Regional,
Wildcard), Notes (an Event Notes modal; "N/A" when empty). A school from another Section carries
its Section in parentheses (`Christopher  (Central Coast Section)`), a school in none `(No Section)`;
a city after a slash disambiguates a few (`Edison/HB`, `San Marcos/San Marcos`, `El Capitan/Lakeside`).
Widget names that differ from MaxPreps' resolve through the registry aliases (`Convent and Stuart
Hall`, `Davis Sr`, `Stevenson School`, `Sobrato`).

**What it is, measured 2026-10-07:** schools enter their own schedules and scores, so coverage is
school by school. Of the 252 NorCal finals in that morning's snapshot, the widget scored 144 (SCVAL
62/92, MCAL 46/61, BVAL 23/46, EAL 8/21, PCAL 5/32); most of the gap is games with no row at all, and
some schools enter games without scores. Every one of the 141 NorCal games both sources scored agreed,
and the widget never had a NorCal score before MaxPreps. A game two schools both entered can carry two
different scores (15 such games season to date, 14 of them with one entry matching MaxPreps). A row
can outlive a reschedule (it stays on the first date) or a scrimmage: Valley Christian–Christopher,
Aug 25, is a 0-4 Non-League row there and a Deleted scrimmage on MaxPreps (§1.1, contestState 1). San
Diego Section rows record some level shootout games with the shootout goal added, as si.com does.

**Role in this project:** a score **cross-check only** (`src/ingest/sources/cifss.ts`,
`src/ingest/crosscheck/cifss-crosscheck.ts`, pipeline step 11b `src/ingest/pipeline/steps/cifss-step.ts`, `/about#cross-check`).
Nothing it says reaches a published score, record, classification or standings order by itself. **Owner decision,
2026-12-25:** where MaxPreps lists a game with no score and the widget has one, the widget's is published, by hand,
through the corrections ledger (`src/domain/corrections/`, `certainty: 'reported'`, `fillsOnly: true`: the entry does
nothing once MaxPreps has a score of its own). Every varsity game then without a
score was looked up: one had a widget score, Lincoln 58, MacDonald 56 (basketball, Dec 22). Field hockey's Helix 2, Bonita
Vista 1 had been recorded the same way. A game only the widget lists is still not published. Each run reads
every page of the listings its sport names (`Sport.cifss.sections`, below), season start through the run's date, and
compares only the widget's SCORED rows with at least one of our teams:

- identity is Section-scoped: a bare name resolves only to one of our teams in the listing's Section, a
  suffixed one only within the suffix's Section, a `(No Section)` one only through
  `CIFSS_NO_SECTION_TEAMS` (Stevenson), so the North Coast Section's own Del Norte is never San Diego's;
- the join is `(date, unordered pair)` as for si.com, then the pair's nearest unmatched game within
  three days;
- both scored: an agreement or a conflict row (MaxPreps' score stands); MaxPreps unscored: a
  `cifssOnlyScored` row; no MaxPreps contest within three days: a `notOnMaxPreps` row, only when both
  sides are our teams (an outside opponent's name often differs between the two sites, so a name-only
  side that finds no game proves nothing), and unless MaxPreps reported a contest of the pair Deleted this run, the pipeline dropped one (`Snapshot.dropped`), or the
  row's note says scrimmage;
- a game two schools entered differently agrees when either entry matches MaxPreps and is set aside
  (logged, not compared) otherwise.

The report is all or nothing: unless every Section the sport reads was read in full, the previous report is
carried, each kept widget score judged again against this run's games (now matching: an agreement;
still different: a conflict showing MaxPreps' current score; game gone: dropped), and a failed
Section's row is `stale`. A page with no "Home Score"/"Away Score" column heads (a challenge or error
page served with HTTP 200) is a failed read, as is a page the pagination named that lists no rows; a
real listing with no games keeps its heads.
`--no-cifss` skips it. Field hockey made about 45 requests a run in early October (SDS 23 pages, SS 8, CCS 6, NCS 6, NS 1,
SJS 1), counted under `other` (not in the summary line's `maxpreps/sblive/official` counts).

**Which Sections a sport reads** (`Sport.cifss.sections`). Field hockey has teams in all six and reads all six. The winter
builds and volleyball read two: the CCS, where their teams play, and the NCS, whose schools enter games against ours that
ours do not. The other four cost a winter run most of its time and gave it nothing. A page takes 4 to 5 seconds, and
these are the boys basketball games with a CCS side and a score, by the listing that had them:

| Listing | Dec 1 to 5, 2026: pages | games | Dec 18 to 20, 2026: pages | games |
|---|---:|---|---:|---|
| CCS | 3 | 24 | 2 | 8 |
| NCS | 9 | 10 the CCS listing lacks | not sampled | |
| Northern | 1 | none the CCS listing lacks | 1 | none |
| Sac-Joaquin | 6 | none | 3 | none |
| Southern | 52 | none | not sampled | |
| San Diego | 8 | none | 3 | none |

The Southern Section's listing is also cut at 60 pages, so in winter it holds the season's first days and never the
latest. Two listings at that cap are about ten minutes, inside the refresh's 15-minute limit on `fetch-data`; six are not.

### 1.2b BY HAND — Monterey Bay Prep Report (`mbaypreps.com`)

`http://www.mbaypreps.com/SchoolSport.aspx?T=<team>&Y=74&S=3` is a Monterey Bay sports site's page for one school's girls
volleyball season (`Y=74` is 2026-27), one line a match with sets won ("Tue Sep 1 | at Gonzales | L 1-3"). It serves no
`robots.txt` (404), over HTTP only. Read 2026-12-25 for seven PCAL and CCAL schools: it has the same score as MaxPreps on
all 70 matches both score. Five varsity matches MaxPreps still had no score for are recorded from it in
`src/domain/corrections/volleyball.ts`, as `reported` and `fillsOnly`: the two schools' pages of a match are one site's entry, not two sources.

### 1.3 OFFICIAL — SCVAL schedule PDFs (read live)

Domain is **scval.com** (`.org` does not resolve). `http://` 302s to `https://` — follow
redirects.

| Document | URL |
|---|---|
| 2026-27 De Anza schedule grid | `https://scval.com/fallSports/26-27%20SCVAL%20FH%20DA%20Final.pdf` |
| 2026-27 El Camino schedule grid | `https://scval.com/fallSports/26-27%20SCVAL%20FH%20EC%20Final.pdf` |
| Fall index (file discovery) | `https://scval.com/fallSports/Fall_index.html` |
| Standings index | `https://www.scval.com/standings/` |
| 2025-26 final standings (historical baseline) | `https://www.scval.com/standings/2025-26%20Field%20Hockey%20standings.pdf` |
| 2025-26 all-league awards | `https://www.scval.com/standings/SCVAL%202025-26%20Field%20Hockey%20all%20league.pdf` |
| BVAL 2025-26 final standings (history; sheet linked from `https://bval.org/standings/`) | `https://docs.google.com/spreadsheets/d/1lXPbU5WJsgr6cpo3sJZBIJBChMXjNC-_/export?format=csv` |
| BVAL 2025-26 all-league awards (history; index `https://bval.org/all-league/`) | Google Docs `1VWcZOzF2S_3SxvdfbphzmVSnKKiSWA7Q` (Mt. Hamilton), `198L-AgFIkPY1XX06I9tZjGv38g5fk_a3` (Santa Teresa), `/export?format=html` |
| 26-27 By-Laws (settles standings/points/tiebreaks) | `https://scval.com/fallSports/1%2026-27%20SCVAL%20Field%20Hockey%20By-Laws.pdf` — see `docs/BYLAWS-2026-27.md` |

`pdftotext -layout` recipes:
- **Schedule grids:** column-major, three date-columns per band (naive line reading interleaves
  three different dates). Header regex (global, up to 3 hits/line):
  `/(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY)[, ]+([A-Z]+)\s+(\d+)/g`. Matchup regex (verified
  56/56 rows), group 1 = **AWAY**, group 2 = **HOME**:
  `/([A-Z][A-Z. ]*?[A-Z.])\s{1,}@\s{1,}([A-Z][A-Z. ]*?[A-Z.])(?=\s{2,}|\s*$)/g`. ⚠️ Splitting on
  2+ spaces and re-pairing on `@` shatters cells like `ST. FRANCIS   @   FREMONT` — do not do
  that. ⚠️ Special-case the Oct 30 crossover row (`DE ANZA #4 VS EL CAMINO #4`, `#1 v. #1` — `VS`/
  `v.` as alternate separators). Grid names are UPPERCASE/abbreviated; the prose Teams line uses
  mixed case (`Saint Ignatius`) — a normalization map is required. Windows: DA Mon/Wed Sep 9 →
  Oct 26; EC Tue/Thu Sep 10 → Oct 27; plus the Fri Oct 30 crossover. ⚠️ The crossover's MaxPreps
  rows do not all sit on the grid's day: on 2026-10-29 MaxPreps had #1 v #1 (St. Ignatius at Mitty,
  contestType 5) and #3 v #3 (Palo Alto at Valley Christian, contestType 4, venue "SCVAL Crossover
  Game") on Thu Oct 29 and the other two on Fri Oct 30, so the pairings carry a `window` of Oct
  29–30 (`PairingConfig.window`, src/catalog/leagues/config/field-hockey/scval.ts) and the tagger reads the window, not the day.
- **Standings PDF:** 4 stacked blocks (DeAnza V, El Camino V, DeAnza JV, El Camino JV), row regex
  `/([A-Za-z .]+?)\s{2,}(\d+-\d+(?:-\d+)?)\s*$/`. ⚠️ The "Overall record" column is empty in the
  25-26 file. 2025-26 varsity final: DA — St. Ignatius 11-0-1, St. Francis 10-1-1, Los Altos
  6-4-2, Valley Christian 6-5-1, Homestead 2-9-1, Fremont 2-10, Cupertino 1-9-2 (**7 teams — no
  Wilcox**). EC — Los Gatos 14-0, Mitty 11-2-1, Palo Alto 8-5-1, Saratoga 7-5-2, Presentation
  7-6-1, Santa Clara 4-9-1, Lynbrook 1-13, Monta Vista 1-13.
- **2025-26 history, by league** (`data/field-hockey/history-2025-26.json`, built by `pnpm build-history`; one
  entry per league, `available` or `unavailable`; read 2026-10-03). Record-only everywhere: league
  W-L-T as published, no points or goals computed.
  - **SCVAL** — the two PDFs above: 15 teams (7 + 8 varsity rows, 6 + 6 JV rows), awards in all four
    blocks; `overallRecord` null (empty column).
  - **BVAL** — official sheet `https://docs.google.com/spreadsheets/d/1lXPbU5WJsgr6cpo3sJZBIJBChMXjNC-_/export?format=csv`
    (linked from `https://bval.org/standings/`, "Field Hockey" 2025-26; re-fetched and byte-identical
    to the research copy, `tests/fixtures/bval/standings-2025-26.csv`). 12 teams, 6 + 6 varsity rows,
    Overall and League Record as published, no points/goals. Mt. Hamilton: Leigh 8-1-1 (13-2-1),
    Gilroy 7-1-2 (13-3-5), Christopher 7-2-1 (12-4-2), Willow Glen 3-6-1 (6-7-1), Branham 2-7-1
    (4-12-2), Prospect 0-10-0 (3-13-1). Santa Teresa: Leland 8-1-1 (9-6-1), Westmont 8-2-0 (9-3-1),
    Live Oak 7-2-1 (7-3-1), Sobrato 4-6 (4-6), Silver Creek 1-8-1 (1-14-1), Del Mar 0-9-1 (0-9-1).
    ⚠️ Divisions are the sheet's, which differ from the registry's 2026-27 alignment for two teams:
    Leland (sheet Santa Teresa, registry mt-hamilton) and Prospect (sheet Mt. Hamilton, registry
    santa-teresa). History keeps the sheet's division; the registry is untouched and the page says both
    teams moved. ⚠️ Sobrato's "4 - 6" has no ties field: stored as `4-6` with `t: null`, not 0. JV is
    not stored (a JV Record column exists, but a JV Place for Leigh only). All-league awards: the two
    official documents on `https://bval.org/all-league/` (Fall 2025, Field Hockey: Mt. Hamilton
    `…/document/d/1VWcZOzF2S_3SxvdfbphzmVSnKKiSWA7Q`, Santa Teresa `…/198L-AgFIkPY1XX06I9tZjGv38g5fk_a3`),
    read through the Google Docs HTML export (the txt export drops empty cells): Mt. Hamilton 6
    special awards + 13 first + 13 second team; Santa Teresa 6 + 9 first + 8 second (9 placeholder
    rows naming only Sobrato, Silver Creek or Del Mar are skipped). Santa Teresa writes the year as a
    word ("Sophmore" sic → 10); a blank position is `null`; no honorable-mention table in either.
  - **PCAL** — `unavailable`. pcalathletics.org/field-hockey/ shows only the current 2026 schedules;
    the History pages stop at 2024-25; no 2025-26 standings page or document was found. MaxPreps
    snippets and third-party all-league lists exist but are not official and are not used.
  - **MCAL** — `unavailable`. mcalsports.org loads (a first request is sometimes answered with a
    Sucuri redirect, HTTP 307; the cron reads its `Schedir.htm`), but MCAL posts no standings of its
    own: both standings links on `FieldHockey.htm` point to MaxPreps' current-season (2026-27) league
    table, and `Playoffs/FieldHockeyPlayoffs_25.pdf` (the 2026 sheet's naming) and
    `FieldHockeyPlayoff_25.pdf` both return 404 (checked 2026-10-03). The league **does** publish an
    official 2025 all-league list: "2025 All-MCAL Field Hockey Team" at
    `https://www.mcalsports.org/FieldHockey.htm#FH25`. The MCAL card links it (`alsoPublished`) and
    does not ingest it, because the schema has no awards-only state. No champion is stated. In the
    2026 tournament `FieldHockey.htm` fills its bracket in with W/L marks and some scores (it marks
    "OT", never a shootout); the MCAL General Rules PDF
    (`https://www.mcalsports.org/Gen_rules/GeneralRules.pdf`, modified 2026-10-13, read 2026-10-29)
    is the source of the pennant rule (`citations.pennant`) and of playoff admission (Adults $10;
    students, children and seniors $5; pre-sale on GoFan); the final's street address as planned (700 Miller Ave, Mill
    Valley, CA 94941) came from the schools' HomeCampus calendars (`cifncshome.org/widget/calendar?school_id=…
    &ajax=1&start=…&end=…`, a JSON feed with facility, address, game type, ticket and streaming links; Tam
    1550, Redwood 1517; the NCS counterpart of the cifsshome.org widget of §1.2a, read 2026-10-29, not polled);
    `FieldHockey.htm`, read 2026-11-15, has the final "Moved to Redwood High School", which MaxPreps never
    reflected (it lists Tamalpais as host), so `finalSite` is Redwood and the fixture ledger’s host (src/domain/corrections/) swaps
    the contest's sides (src/domain/corrections/host-correction.ts);
    the Field Hockey Handbook §9 is the source of the
    no-regular-season-overtime rule and the tournament's two-overtimes-then-shootout format. MaxPreps
    records a tournament shootout as a regulation score with the tally as goals (Tamalpais 3-1 Marin
    Catholic, Oct 28, 2026, was 0-0 after two overtimes: Marin IJ), hence `resultNotes`.
  - **EAL** — `unavailable` (checked 2026-10-04). The EAL published no 2025-26 final standings of
    its own, and we found no EAL league website. The CIF Northern Section's field hockey page
    (`https://www.cifns.org/sports/fh/index`: guidelines and announcements; its standings panel is
    empty) and its Playoff Center (`https://www.cifns.org/guidelines-playoffs-Divisions-archives/playoff-center/index`:
    the 2025-26 points and brackets list no field hockey) post none, and the umpires' site
    (`https://fieldhockeyumpires.org/`) has schedules and assignments, no standings. MaxPreps' 2025-26
    EAL table exists (7 teams, league `7ed47346-7496-472a-b778-74f097b4d629`, and it ordered
    6-4 Pleasant Valley above 7-5 Bella Vista, i.e. by win percentage) but is not a league document, and the
    site does not show standings from newspapers or third-party sites. No `alsoPublished`.
  - To change an `unavailable` entry to `available`: add a source reader like `src/ingest/sources/bval-sheet.ts`, extend
    `src/ingest/history/field-hockey.ts`, and the schema (`src/domain/history/history-schema.ts`) already validates it
    against the league's own registry slugs and divisions (PCAL, MCAL and EAL are single-division).
- **2025 section playoff brackets** (`data/field-hockey/history-brackets-2025-26.json`, validated by
  `src/domain/history/history-brackets-schema.ts`, read by `src/store/history/history.ts`, shown at the top of /history/2025-26, before any
  league: `#ccs` in NorCal, `#sds` and `#toc` in SoCal; 2026-11-16). Transcribed by hand on 2026-10-07 (the
  Tournament of Champions on 2026-11-03); nothing refreshes it. Each entry's `notes` say exactly what was
  read:
  - **CCS** — the two official bracket pages linked from `https://www.cifccs.org/sports/fh/index`
    ("Brackets & Results"): `…/sports/fh/2025-26/2025_Field_Hockey_Division_{1,2}_Bracket`. They are
    PrestoSports shells that draw a MaxPreps bracket widget client-side (tournament
    `864e7271-f44e-4a88-acdb-11af2b2f0a37`), so they were read in headless Chromium. Both finals (Los
    Gatos 3-0 Saint Francis at Los Altos HS; Valley Christian 1-0 Willow Glen at Gilroy HS) match the
    CCS Field Hockey History PDF (`/ccs_sports/sport_history/CCS_Field_Hockey_History.pdf`, CloudFront
    indirection as §1.4), which gives the sites. Willow Glen v Stevenson (D2 semifinal) is 1-1 with a
    "(W)" for Willow Glen; the shootout, 2-1, is the box score the bracket links. The other D2 semifinal, Valley Christian
    2-1 Los Altos on the bracket, was 0-0 after two overtimes and won in a shootout, 4-2, by Los Altos' school paper
    (read 2026-12-24).
  - **San Diego Section** — the Section's "2025 Championship Brackets" Google Sheet (the same sheet the
    City, North County and Metro cards link): Open Division (8), Division I (12, seeds 1-4 with byes)
    and Division II (12, an 11th-seed play-in, Helix Charter 2-1 Granite Hills). Read through the xlsx
    export; two scores the spreadsheet turned into dates (4/1/2025, 2/1/2025) read 4-1 and 2-1 in the
    CSV export. The sheet names champions but posts no final scores; the Open (Bishop's 3-0 Canyon
    Hills) and Division I (Mt. Carmel 2-2 La Costa Canyon, 3-2 shootout) finals come from the
    Section's Record Book (Google Doc, linked from the same page). Its Division II table stops at
    2024, so Eastlake's final win over Del Norte has no score.
  - The NCS, the Northern Section and the Southern Section held no 2025 field hockey playoffs, so
    MCAL and the EAL have no bracket block.
  - **Tournament of Champions** (`tournaments.toc`, shown as `#toc`; added
    2026-11-03) — the Sunset's and the LA independents' postseason, which no CIF section runs (§1.8). No
    bracket, pairings or seeds were published, so the bracket is assembled from the games and its sides
    carry `seed: null`: Harvard-Westlake's three games from the Harvard-Westlake Chronicle (Nov 15, 2025:
    5-1 Fountain Valley in the first round Oct 21, 2-1 Edison in the semifinals Oct 23, 4-0 Newport Harbor
    in the final Oct 25 at Ted Slavin Field), the other five from MaxPreps' 2025-26 schedules as
    `data/field-hockey/prior-season.json` holds them (every game between two Southern Section registry teams dated Oct
    21-25, 2025, asserted in tests/store/history/history-brackets.test.ts). Bonita 1-1 Newport Harbor in round 1 is
    `decidedBy: 'tiebreak-unreported'`: MaxPreps marks it a Bonita loss and Newport Harbor played on, but no
    source gives a shootout (MaxPreps' game page returned 403 on 2026-11-03). Huntington Beach 1-0 Edison on
    Oct 25, the two beaten semifinalists, is stored as `thirdPlace` (the 2026 format names a third-place
    game; no 2025 source does), drawn as a card under the final, as /playoffs draws the 2026 event's
    (2026-11-16). Each card's top side is MaxPreps' home team.
- **2025-26 CCS and CIF State brackets in the soccer, basketball and volleyball builds**
  (`data/<sport>/history-brackets-2025-26.json` `published`, `PublishedBracketsSchema`; read 2026-11-16). MaxPreps'
  tournament pages, read whole by `src/ingest/sources/maxpreps/tournament.ts`: the 2025 Central Coast Section Girls
  Volleyball Championship, the CIF Central Coast Section 2026 Girls' Soccer Championships and the 2026 CIF Central
  Coast Section Boys' Basketball Championships (California), every division, and the CIF State divisions a team of
  ours played in. Found from last season's team schedules (a bracket game's `tournamentCanonicalUrl` under the prior
  `sportSeasonId`), each division read from its own page (`/tournament/<tournament>/<bracket>/….htm`, the two GUIDs
  in .NET byte order, base64url) one a minute: the site answers 403 to faster reads. The 2025 volleyball pages print
  no round headers; the round's name is its depth in the tree and its day the games' own dates (the `notes` list
  each round that borrowed another division's day). The boys basketball Open Division was pool play, not a bracket,
  and is not in the file.
- **No 2026-27 standings PDF exists yet** — poll the index for `/2026-27.*field hockey.*standings/i`
  rather than hardcoding a URL.

Rest of scval.com (legacy `fieldhockey_TR.html`, `schedules.html`, homepage ticker) is 9+ years
stale — dead weight, not used.

### 1.3a OFFICIAL — BVAL, PCAL and MCAL schedules (bundled, hash-checked)

BVAL, PCAL and MCAL publish their schedules as documents with no feed, so their league fixtures
were transcribed once (2026-10-02) and are **bundled** in `data/field-hockey/official/{bval,pcal,mcal}-2026.json`
(Zod-validated every time they load, in the cron and in tests). The files are written by
`pnpm build-official-fixtures` from the transcriptions in
`tests/fixtures/official/source/` and are never hand-edited. Each is a double round robin and is
checked as one: every ordered pair a@b exactly once (n·(n−1) fixtures), each team plays its
`gamesPerTeam`, no team twice on one date, every date inside the league-play window.

| League | Document (what the cron hashes) | Fixtures | Bundled sha256 (document bytes) | Revision marker |
|---|---|---|---|---|
| BVAL Mt. Hamilton | Google Doc `150BDI14JosnaB71NoTwYyLp1AFfXSVXb`, fetched as `drive.google.com/uc?export=download&id=…` | 30 | `2b0eb69347cdb0e6aa57da94213db50bd5eadeccfeed96370b5c8106ef2cb172` | Revised 9/20/26 |
| BVAL Santa Teresa | Google Doc `1CrK6oOd5_Lu91rHAfpIlMtqaxMhLxSwD`, same URL form | 30 | `5730fb6089f31d94abd2ebe7a3073114f3867eef731391c8dd113557b79d7303` | Revised 9/22/26 |
| PCAL | `pcalathletics.org/wp-content/pdf/PCAL-Field-Hockey.2026.FINAL_.pdf` | 42 | `6b99480a4a1b44b0eea2c352e81e93e14ca97e44cbcced0c131f188546b3d224` | none |
| MCAL | `mcalsports.org/Schedules/Fall/FieldHockey_26.pdf` | 72 | `aee4894e665be7aebbe37dcb9c14db37dcc5c177dfe7adca2586459eb4370319` | none |

- **BVAL:** 60 fixtures (30 per division, each team 10 games, 5 home). The Oct 31 CCS play-in line
  in the document is an *event* in the file, never a fixture. Default varsity start 5:00 PM with
  five override forms; `src/ingest/official/bval-text.ts` parses the two document texts and
  `tests/ingest/official/bval-text.test.ts` proves the parse reproduces the bundled file. `WG` = Willow Glen.
- **PCAL:** 42 fixtures; the grid uses codes (`STE CAR HOL MON SAL GRE CAT`; `CAT/YOR` and `SCAT`
  are Santa Catalina; York plays JV only). Start time 4:00 PM.
- **MCAL:** 72 fixtures using the dates after the league's two approved changes (Marin Catholic v
  Lick-Wilmerding moved Oct 12 → Oct 15; Lick-Wilmerding v Berkeley moved Sep 24 → Sep 29), the
  original date kept. Those approved changes are posted on `mcalsports.org/Schedir.htm`, **not** in
  the schedule PDF, so the cron also hashes that page's "Girls Field Hockey:" cell. Codes: `AW R T B
  LW U MC CSH/CVS MA`.

**Revision checks (every run).** For each bundled division the cron downloads the document and
hashes its bytes (1 request each: 2 BVAL, 1 PCAL, 1 MCAL, plus 1 for the MCAL changes page). A
different hash is published as a `SourceStatus` row `official-revision-check` with status `stale`,
the league gets a reason (`<League> revised the <Division> schedule after our copy…`), the run logs
one warning, the workflow opens one issue, and **the bundled fixtures are still used** (a BVAL revision is read instead:
below). A failed fetch is an `error` row and nothing else.

**BVAL revisions are applied automatically** (since 2026-12-05). A BVAL document is a Google Doc, so when its
hash differs the cron also reads its text (`/export?format=txt` of the division's `scheduleUrl`, resource
`official-text`; 1 more request per revised division) and parses it with the transcription's own parser
(`src/ingest/official/bval-live.ts`: field hockey `src/ingest/official/bval-text.ts`, the winter sports
`src/ingest/official/bval-winter-text.ts`), checked as a double round robin. When it reads, its fixtures replace the
division's bundled ones for that run, the revision-check row is `ok` and nothing is warned. Only when it does not
read (an unknown team, time note or shape) does the revision fall back to the stale row, reason, single warning
and issue above. Once a division has been published from its live document the bundled copy is known to be old: in a run
that cannot check or read the document, the division keeps the dates and stamps of the last run that did, and its
`official-schedule` row is `stale`. Re-transcribing (below) is still how the bundled copy catches up.

**Re-transcription runbook** (when a revision check fires, or at the start of a season):

1. Download the new document(s) from the URLs above and keep the files.
2. Update the transcription: for BVAL, convert both documents to text and run
   `pnpm build-official-fixtures --bval-text <MtHamilton.txt> <SantaTeresa.txt>`
   (the parser throws on any override form it does not know, so a surprise is loud); for PCAL and
   MCAL, edit `tests/fixtures/official/source/pcal-official-schedule-2026.json` or
   `mcal-fixtures-2026.json` to match the new document.
3. Run `pnpm build-official-fixtures` (add `--check` to only compare). It
   validates each division as a double round robin before writing anything.
4. **Review the diff** of `data/field-hockey/official/*.json` (`git diff`): only the fixtures that really moved
   may change.
5. Update `bundledSha256` and `revisedOn` for that division in its `src/catalog/leagues/config/<sport>/<league>.ts` (the sha256 of the
   new document's bytes: `sha256sum <file>`); for MCAL's changes cell update
   `officialChanges.sha256` to the hash of the cell text. Update the matching
   `official/revision/<division>.txt` (or `official/changes/mcal.txt`) in the test corpus so the
   "unchanged" case stays true.
6. `pnpm test`. Commit the data and config together.

SCVAL is the exception: its two schedule PDFs are read **live** every run (see §1.3) and parsed
with `pdftotext`; the carried-forward annotations (each contest's last stamp and the division's unmatched rows, from the
official claims, §4.2) keep a failed run from losing them.

**The EAL has no official schedule** (`official.mode: 'none'`; its league games are classified by
MaxPreps' league flag, as SCVAL's are; §3.1). The Section's Guidelines are its only document and
contain no schedule; the Section's field hockey page has empty Standings and Schedule widgets and
there is no league website. The one grid found is a Google Sheet linked only from the EAL/SRL
umpires' site (`https://fieldhockeyumpires.org/`, "Field Hockey Umpiring Info for Eastern Athletic
League/Sacramento River League / CIF-Northern Section Umpires"; sheet
`1afhaLmxcjKfwKJsX3gobKmqk_KS0E0IGR483YUpKL2g`). On 2026-10-04 its 30 league games equalled
MaxPreps' 30 (date, away team, home team, `contestType` 0). It is a **cross-check only**, never
called official: it is not an official league or Section document, its "Revised" cell (2025-04-29)
is stale while its change log runs 2026-04-29 to 2026-08-21, its times are JV start times, and its
export hash changes on every export, so it is never linked from a page or bundled. Chico at Bella
Vista on 2026-10-14 is the same date in the grid, both MaxPreps feeds and the umpire assignment
sheet.

Without fixtures, "a league result is missing" has its own definition (`missingOfficialResults`
in `src/domain/standings/missing.ts`, the single definition the pipeline and the pages share): a game MaxPreps
counts for the division, dated before today, that is `scheduled`, `live` or `score-pending` is
**missing**, and one that is `postponed` is listed as postponed. On 2026-10-04 there were two: the
2026-09-29 Pleasant Valley at Corning game (`a0350ae9-…`) and the 2026-10-01 Corning at Chico game
(`dcb840cb-…`), both ScoreNotReported at MaxPreps. The pipeline reports the count as
`missingLeaguePast` on the division's health row. A co-champion label waits for the regular phase
to end **and** no missing EAL result.

**League rules documents** (cited by the config; full text summarized in `docs/LEAGUE-RULES.md`):
the EAL's is the CIF Northern Section Field Hockey Guidelines 2026-28
(`https://www.cifns.org/guidelines-playoffs-Divisions-archives/26-28_Guidelines/Field_Hockey_Guidelines_26-28.pdf`,
an HTML viewer; the PDF bytes are at
`https://d2o2figo6ddd0g.cloudfront.net/l/b/9w43yw991y47ue/Field_Hockey_Guidelines_26-28.pdf`, sha256
`68e73674a1f29bb24d827e842e5ab2adc7f58364ff1a54cd4ea2789377646020`, PDF creation date 2026-06-10);
BVAL Field Hockey By-Laws (rev. 8/13/24, a Google Doc); PCAL Sports Rules — Field Hockey (Jan 2022)
and PCAL By-laws (rev. May 2025), both PDFs on pcalathletics.org; MCAL Field Hockey Handbook
(rev. 10/19/24), MCAL Tie-Breaking Criteria (rev. 3/26) and the 2026 play-off sheet, PDFs on
mcalsports.org; CCS Field Hockey Bylaws 2026-27 §4a (BVAL 4, PCAL 2, SCVAL 7, 3 at-large) and the
CCS Field Hockey Committee report of 2025-11-20 (PCAL reduced from 3 automatic berths to 2).

### 1.4 PLAYOFFS — CIF-CCS (cifccs.org, PrestoSports)

⚠️ **CloudFront indirection.** Every document path on cifccs.org returns 200/`text/html` (a ~31 KB
SPA shell), never the PDF directly. Fetch the cifccs.org page, regex
`https?://[a-z0-9]+\.cloudfront\.net/[^"'\s>)]*` out of the HTML, then fetch that — the CloudFront
path segments are content hashes that change on every re-upload; never hardcode them.

Human-facing paths: `https://www.cifccs.org/calendar/2026-27/2026-27_CCS_Playoff_Dates.pdf`,
`https://www.cifccs.org/sports/fh/field_hockey_bylaws_2026-27.pdf`.

**Verified playoff facts:** entries due Mon Nov 2 2026 noon; seeding meeting 1:00pm same day;
Quarterfinals Sat Nov 7; Semifinals Wed Nov 11; Finals Sat Nov 14; evaluation meeting Thu Nov 19
4:00pm. Single-elimination, two divisions of 8 (1-8 → D1, 9-16 → D2). Auto-qualifier allocation:
SCVAL 7, BVAL 4, PCAL 2, at-large 3 = 16 total. Sites per the 2026 CCS calendar: quarterfinals "at Home
Sites", semifinals "at Neutral Sites" [sic "Semfinals"], finals "at Neutral Site" (`CCS.highSeedHostsThrough:
'quarterfinals'`; in 2025 the semifinals were in fact at the higher seed's field, Los Gatos, St. Ignatius's
Fairmont Field in Pacifica and Los Altos, and the finals at Los Altos HS and Gilroy HS, so the site prints the
calendar's words and each game's own site, and `confirmKeyDates` logs a calendar whose site words disagree with
the config). (Selection
committee and at-large criteria are the **playoff** tiebreak, distinct from the league-standings
tiebreak in `docs/BYLAWS-2026-27.md`.)

**Machine-readable calendar:** `https://cifccs.org/calendar/Field_Hockey?print=ical` (⚠️ the
`?print=ical` query form is required — the bare `.ics` path 404s). Exactly 5 all-day VEVENTs
(Nov 2/7/11/14/19). ⚠️ Live typo: the semifinals SUMMARY reads **`"CCS Semfinals"`** — match on
the misspelling. RSS twin at `?print=rss`.

⚠️ **CCS bracket pages are not programmatically usable** — 0 `__NEXT_DATA__`, 0 ld+json, no API
URL; the page is rendered client-side by PrestoSports' RequireJS bundle. A headless browser would
be required. (Still true of cifccs.org on 2026-10-29; MaxPreps' tournament page, below, is the bracket
source, and its published form is server HTML.)

**The bracket source: MaxPreps' tournament page and the team feeds** (re-read 2026-10-29; this replaces
the untested plan the paragraph carried since the preseason).
- **The page.** `https://www.maxpreps.com/tournament/3jB4uWWtwk20vrdggAkzMA/field-hockey-26/2026-central-coast-section-field-hockey-championship.htm`
  (`CCS.bracketUrl`; tournament `b97830de-ad65-4dc2-b4be-b76080093330`, `CCS.tournament.id`), with one page per
  division: `…/3jB4uWWtwk20vrdggAkzMA/d4lAMGtGHkSsGhilz0g6pg/…division-1.htm` (bracket
  `30408977-466b-441e-ac1a-18a5cf483aa6`, `CCS.tournament.division1BracketId`) and
  `…/3jB4uWWtwk20vrdggAkzMA/h3nCud40WkG1mT2-yPHiPQ/…division-2.htm` (`b9c27987-34de-415a-b599-3dbec8f1e23d`,
  `division2BracketId`). A URL key is the base64url (no padding) of the GUID's sixteen bytes in .NET
  little-endian order; checked on the three 2026 ids and on the 2025 tournament (`864e7271-…` =
  `cXJOhk70iEqs2xGvKy8KNw`) **[V]**.
- **Unpublished today, read positively per division.** The page captured 2026-10-29 21:41Z (111,799 bytes,
  `tests/fixtures/ccs/tournament-2026-10-29-unpublished.html`) is one `<ul class="tournament-brackets">` holding
  TWO `<li id="bracket_<GUID>" data-size="8">` blocks, each an `<h2 class="bracket-name">` and a
  `<div class="not-published">` **[V]**. `readTournamentPage` (src/ingest/sources/ccs.ts) calls a division published
  when its own block carries no `not-published`; a block runs to the next bracket `<li id>` or to the `</ul>`
  that closes the list, because each block's header holds its own `<ul class="links">` ahead of the marker
  (cutting at the first `</ul>` would have called Division 1 published on the unpublished page; a test pins
  it). A body under 2,000 bytes, or one with neither configured id (a WAF 403 body, an interstitial, a
  redesign, MaxPreps' San Diego shell), is not recognised: the bracket part is NOT READ, and the previous
  snapshot's `bracketPublished` and `divisionsPublished` are carried (log: `ccs bracket: page not recognised
  (<reason>) — carried bracket state from the previous snapshot`). The old absence test, `readBracketPublished`
  ("published when the marker is gone"), read every one of those as published and is gone.
- **The published page** is server-rendered HTML: round headers with dates, each team's seed numbered 1-8
  within its division, the score, `?c=<contestId>` links and the champion (MaxPreps' renderer,
  `asset.maxpreps.io/includes/js/tournament_renderer.compressed.20191017.js`, and its live pages for other
  sports) **[V selectors]**. No published field hockey page has been captured, so nothing parses it: the
  seeds come from the owner file below, and a parser is a follow-up.
- **The team feeds** carry the games. The 2025 Los Gatos `schedule-calculated` rows, read 2026-10-29 (quoted
  through WebFetch, since the sandbox's own GET was a 403, so
  `tests/fixtures/maxpreps/postseason-2025/sched-los-gatos-2025-ccs.json` is a transcription), carry on every
  CCS round, quarterfinal to final: `contest.tournamentId` `864e7271-f44e-4a88-acdb-11af2b2f0a37` (the 2025
  championship), `contest.tournamentBracketId` (`ba9db9fb-…`, Division 1), `calculatedFields.bracketName`
  `'Division 1'`, `bracketIsPublished` true, `tournamentName` "2025 Central Coast Section Field Hockey
  Championship", `tournamentCanonicalUrl`, `bracketMatchupID` (read on the quarterfinal), `contest.location`
  "@ Los Gatos HS", `goFanUrl` on the home-site games and `nfhsStreamUrl` on the final
  (`https://www.nfhsnetwork.com/events/cifccs/gamd457a295b4`) **[V]**. `bracketGameIndex` is 0 on every row
  and says nothing about the slot. Every 2026 crossover, Tournament of Champions and EAL row carries the
  all-zero GUID as `tournamentId` **[V]**.
- **What the pipeline does with them** (since 2026-10-29). `src/ingest/sources/maxpreps/bracket-link.ts` sets `Game.bracket` only for a
  real `tournamentId` (`isRealGuid` refuses null and the all-zero id); when two feeds disagree on
  `bracketName` it warns and keeps the copy with `bracketIsPublished` true. `src/domain/games/classify.ts` rule 1c tags a
  game whose `bracket.tournamentId` is `CCS.tournament.id` (or whose tournament name says "Central Coast
  Section", in case MaxPreps re-creates the tournament) between CCS teams `{ kind: 'ccs', via:
  'maxpreps-bracket' }`. MaxPreps' contestType 4 makes a CCS game only from the quarterfinals' date (Nov 7):
  before it the flag proves nothing (MaxPreps typed the 2026 Valley Christian v Palo Alto crossover 4/4 and
  the 2025 SCVAL play-in 1). Rule 2b tags any two CCS-league teams from Nov 7 (`via: 'ccs-window'`), across
  leagues too, since 2025's rounds paired teams of two leagues. `playoffs.games` is derived, never kept by
  hand (`src/domain/postseason/ccs-bracket-games.ts ccsBracketGames`: tagged `ccs` and dated from the quarterfinals, or marked
  published by the feed, which is how the bracket's games show between the Nov 2 meeting and Nov 7).
- **Seeds** are in no feed field. After the Mon Nov 2 seeding meeting the owner copies the sixteen from the
  published MaxPreps page into `data/field-hockey/ccs-bracket-2026.json` (each division numbered 1-8; contract and
  rationale in `src/domain/postseason/ccs-bracket-schema.ts`; placeholder `{ "season": "2026-27", "retrievedOn": null, "source":
  null, "divisions": [] }`, so `getCcsSeeds()` is null and no seed is printed) and runs `pnpm test` before
  committing it: `tests/store/postseason/ccs-bracket.test.ts` refuses a wrong count, a repeated or non-CCS team, seeds
  9-16 or the divisions out of order.
- **Whole brackets, where the site names no CCS division of its own** (volleyball; read 2026-11-14). A
  published bracket block on a MaxPreps tournament page lists every matchup: each school's id, name and seed,
  each side's result, the contest's id, an unplayed game's start, and the ids of the matchup that feeds each
  side and of the one its winner goes to (the all-zero GUID is "none"); a bye is a matchup with one school.
  `src/ingest/sources/maxpreps/tournament.ts` reads all of it and the pipeline stores it as `playoffs.brackets`: the
  CCS divisions from the tournament page above, and each CIF State division a registry team plays in from the
  page its games' `bracket.url` names (a `maxpreps.com/tournament/….htm` URL, checked before it is requested;
  source rows `cif bracket Division …`). The CIF State pages draw two regionals side by side; the tree is read
  from the ids, never from a round's place on the page. A page that fails, or a block that does not parse whole,
  keeps the previous snapshot's bracket.
The poll opened on `CCS.pollFrom`, Oct 25, and runs on every cron run (§5.6). Fallback: CCS posts results as
plain text on X/Twitter.

**Tickets** **[L]**: "GoFan will be used exclusively for mobile ticketing for ALL playoff contests … No
physical tickets will be sold at playoff venues" (CCS Athletics News, `https://cifccs.org/landing/headlines-featured`,
2026-04-29; `https://cifccs.org/Playoffs/fall_playoff_brackets_-_info`) is known from search snippets only: both
pages returned a CloudFront 403 to the research sandbox on 2026-10-29, so the site prints no "GoFan only"
sentence (plan item final-13, skipped until a person reads the page). A game's own GoFan link (MaxPreps
`goFanUrl`) is still its Tickets chip. GoFan's robots.txt is `Disallow: /`, so it is linked, and no refresh or
script reads it; the events its ticket links open were read once, on 2026-12-24 (§1.19). Its
public JSON (`https://api.gofan.co/v2/events/search?schoolId=<id>`; MCAL `CA23031`, Tamalpais `CA68035`; no MCAL
field hockey final was listed at 2026-10-29T21:48Z) is recorded here and not polled.

**Streams**: the NFHS Network's association pages `https://www.nfhsnetwork.com/associations/cifccs/field-hockey`
and `https://www.nfhsnetwork.com/associations/cifsds/field-hockey` (read 2026-10-29; section-hosted games stream
under the association slug, as the 2025 CCS final did) are recorded as link targets, not read. A game's own
`nfhsStreamUrl` is what the site prints, unless §1.19's file says it does not open the game.

**Access from the research sandbox on 2026-10-29**: cifccs.org, cifns.org and cifsds.org returned CloudFront
403s; MaxPreps' web pages answered once and then 403 (its WAF; the API was unaffected); fieldhockeyumpires.org's
TLS certificate had expired. The Actions runner is not blocked: its 2026-10-29 19:25Z run read the CCS calendar
and the MaxPreps tournament page `ok`/200 (the snapshot's source rows `ccs-ical` and `maxpreps-html`).

**The San Diego Section's playoffs** (read 2026-10-29): the round calendar is the San Diego Field Hockey
Officials Association's (`https://sdfhoa.weebly.com/calendar.html`, config `rounds`; unchanged since the
preseason); the Section posts its brackets on `https://www.cifsds.org/sports/fh/index` (config `bracketsPageUrl`),
in 2025 the link-shared Google Sheet "2025 CIFSDS Field Hockey Championships" (tabs Open Division, Division I,
Division II; `export?format=csv&gid=` answers without a login). The 2025 sheet is
`https://docs.google.com/spreadsheets/d/1P9J_VFYljarF0IxnE4SP8zHey9T6y97IHz6NZZbaBWg/htmlview` (tabs Open Division
`gid=53658003`, Division I `1795050195`, Division II `742825713`) **[V, 2026-10-29]**; its template is the one the
Section's 2026 flag football brackets use (`https://docs.google.com/spreadsheets/d/1-DdMsDTXiLZF3NIy5sE9PucJmp0eW8VoDZey6wvEqJ4/htmlview`,
"2026 CIFSDS Flag Football Championship Brackets", read 2026-10-29) **[V]**. The 2026 sheet's id is unknown until
published and cifsds.org returns a CloudFront 403 from the research sandbox, so the owner pastes it into
`bracketSheetUrl` (null until then) and the site links it. Since 2026-10-30 the owner also transcribes the placed
teams and round dates into `data/field-hockey/sds-brackets-2026.json` (about 20 minutes; contract and rationale in
`src/domain/postseason/sds-brackets-schema.ts`, which checks every school against the registry and the field sizes, the play-in,
the rounds inside Nov 2–14 and every Open Division school against `playoffDivisionOf`) and runs `pnpm test` before
committing it; the site then draws that published bracket with MaxPreps' results joined to it (`src/domain/postseason/sds-bracket.ts`,
DESIGN §31). The placed teams stay hand-entered; the RESULTS are read from the sheet on every run since
2026-11-06 (see "The San Diego Section's bracket sheet as a results source" below). MaxPreps' 2026 SDS tournament page (`AkXf4_tRkUCSmOSRZxp7DQ` = `e3df4502-51fb-4091-9298-e491671a7b0d`,
Open `494a605b-…`, Division I `a4ab20c1-…`, Division II `826dea99-…`) is an empty shell with no `not-published`
marker, and the 2025 pages never went live, so it is not read (`readTournamentPage` reports it not recognised:
it carries no CCS bracket id). The 2026-27 power rankings are plain HTML at
`https://www.cifsdshome.org/widget/power-rankings?sort-points-desc=1&year_id=176&sport_id=30` (divisions
`783` Division 1, `784` Division 2, `789` Open, empty until seeding); the Division 1 and 2 lists match
`playoffDivisionOf` school for school. The HomeCampus schedule-score widget's `game_type_id=5` rows carry a playoff
game's facility and time. Playoff overtime differs from the regular season (all goals in a first 10-minute
period count, then sudden victory, then a shootout; the 2025 sheet writes "1-1 (2-1 SO)").

**The San Diego Section's bracket sheet as a results source** (2026-11-06). MaxPreps does not get every San
Diego playoff game. On 2026-11-06 it had no contest at all for three the Section had posted: Mission Bay 3-2 (OT)
La Jolla Country Day (Division I first round, Nov 3), San Pasqual 5-0 Mira Mesa (Division II first round, Nov 4)
and Torrey Pines 4-0 Del Norte (Open quarterfinal, Nov 5); nor for the Nov 6 quarterfinals Clairemont v Poway,
San Dieguito Academy v Rancho Bernardo and San Marcos v Mission Bay. In 2025 it lacked four of 30 (the Division II
play-in, Bonita Vista v Westview, Rancho Buena Vista v Helix and Rancho Buena Vista v Olympian). Where else:
si.com listed the three 2026 pairs with no score; cifsshome.org's San Diego listing (§1.2a) did not have them;
the Section asks schools to report scores to SCORES@CIFSDS.ORG and writes them into the bracket sheet, the one
place every result reached **[V, 2026-11-06]**. So the pipeline reads it (step 09, `src/ingest/pipeline/steps/sds-sheet-step.ts`):
- the 2026 sheet `https://docs.google.com/spreadsheets/d/1A8tsHqwGiRLD5EBSnCFoAAK5Qg13v6wQlen3HEGspeU/edit` has
  the 2025 sheet's tabs and `gid`s (Open Division `53658003`, Division I `1795050195`, Division II `742825713`;
  `SDS_BRACKET_SHEET_TABS`), each read as `export?format=csv&gid=<gid>` (public, ~1 KB, three requests a run from
  Nov 2 while a San Diego league is in the run) **[V, 2026-11-06]**;
- `src/ingest/sources/sds-bracket-sheet.ts` reads the grid: row 2 dates each round's column, a column lists its teams two
  to a game, the winner is written into the next column between the two with the score under it, winner's
  goals first ("3-1", "3-2(OT)", "1-0 (2OT)", "1-1 (2-1 SO)"); "Game Moved to Wednesday, November 4th", "Game
  Time: 5:30 PM" and "@ Vista High School" between the two teams date, time and place the game. Both sheets'
  results are test fixtures (`tests/fixtures/sds/sheet-2025/`, `sheet-2026/`): 2026's eleven posted results and
  2025's 27 (every game but the three finals, whose scores the 2025 sheet never posted; every winner matches the
  Record Book). A cell it cannot place makes its column unread, with a warning, rather than risk a wrong pair;
- `src/ingest/crosscheck/sds-sheet-results.ts` applies them with MaxPreps first: a MaxPreps final stands (a different
  score is a run-log warning); a MaxPreps contest with no score takes the sheet's (`provenance.sectionSheet.rule
  'score-pending'`); a game MaxPreps has no contest for within two days becomes `cifsds:<away>-at-<home>`
  (`'absent-game'`), the better-placed team hosting as "@ Higher Seed" says. Each carries `provenance.scores
  'cifsds-sheet'` and `urls.cifsds`, prints † "Score via the CIF San Diego Section", and says on its game page
  why. A tab not read keeps the results the previous publication showed from it for its division, read from the
  sheet's claims (§4.2); a `cifsds:` game MaxPreps posts
  later is superseded (`supersededGames`), and its page redirects to MaxPreps' game;
- the sheet's games with both teams known and no score yet ("fixtures": date, "Game Time", "@ <place>") give the
  times: a MaxPreps contest on the same date with no time takes the sheet's (`provenance.schedule
  'cifsds-sheet'`; one MaxPreps times keeps its own), and a game MaxPreps has not posted is listed as a scheduled
  `cifsds:` game (score pending once its day passes) that its result later turns final under the same id. On
  2026-11-06 that listed the Division I quarterfinals Clairemont v Poway (5 PM), San Dieguito Academy v Rancho
  Bernardo (5 PM) and San Marcos v Mission Bay (6 PM), and the Open semifinals.

**The EAL Super Regional's site and streams** (read 2026-10-29): the NFHS Network's CIFNS field hockey
page (`https://www.nfhsnetwork.com/associations/cifns/field-hockey`) lists two events at Pleasant Valley
High School, Chico, on Sat Oct 31: "2026 CIFNS Field Hockey Postseason Tournament - Part 1"
(`/events/pleasant-valley-high-school-chico-ca/gam320ba3745d`, 15:30Z = 8:30 AM PDT) and "- Part 2"
(`…/gamf48300713a`, 20:30Z = 1:30 PM PDT), both created 2026-10-27. Every cifns.org URL returned a
CloudFront 403 from the research sandbox, and fieldhockeyumpires.org's TLS certificate had expired, so
the site is attributed to the listing, not to the Section. The umpires' grid (cross-check only, §1.3a)
reads "Oct 31 Sat Super Regional — Top 6 teams only" and "Oct 30 Last day for games". si.com carries
placeholder "TBA" rows for Pleasant Valley (Oct 31) and Davis (Oct 30 and 31) at 23:59 that must never
become games. 2025's two MaxPreps rows (Davis 6-0 Bella Vista "Semi Final", Davis 2-1 Chico OT
"Championship Final", Nov 1 2025, contestType 5, homeAwayType 2, the all-zero tournament id, every bracket
field null) were entered the day after; they are a real capture in
`tests/fixtures/maxpreps/postseason-2025/sched-davis-2025-super-regional.json`. Since 2026-10-29 the
`/playoffs#eal` card lists the Super Regional's games by day once MaxPreps has them (the `league-postseason`
tag from the date window; the round word from `contest.location`, `src/domain/postseason/round-from-venue.ts roundFromLocation`).

**The North Coast Section (MCAL) is not part of any of this.** The NCS and CIF hold no field hockey
championship, so MCAL has no CCS poll, no bracket page and no berths. MCAL's own six-team
tournament is published on its play-off sheet
(`https://www.mcalsports.org/Playoffs/FieldHockeyPlayoffs_26.pdf`) and its games arrive in the
MaxPreps team feeds like any other, dated Oct 23 or later.

**The Northern Section (EAL) is not part of any of this either, and nothing is polled for it.** The
Section's Field Hockey Guidelines 2026-28 name a "Post Season Tournament – 'Super Regional' (Varsity
Only)" for which "the top six (6) EAL/SRL schools will compete" (§III.E.1, §IV), and its "Northern
Section Championship Playoff Calendar" lists "Field Hockey … Post Season Tourney TBA Oct. 30, 31,
2026" (`https://www.cifns.org/meetings-calendars/calendars/26-27_Playoff_Schedule.pdf`); the
Guidelines give the NSCIF Post Season Tournament as Oct 30-31, 2026 (Fri-Sat), "held at an
alternative site" (§III.E.1), and mark NorCal and State qualification "Not Applicable" (§V, §VI). It is Section-sanctioned and league-run;
the format is set at the preseason tournament meeting (§IV) and none is published. The seeding text
(§III.E.1) is quoted verbatim in the config and never applied. The Section's Sport Dates sheet gives
a last contest of 26-Oct, which conflicts with the Guidelines' Oct 29 and the last scheduled league
game (Oct 28); the site uses the schedule. In 2025 the EAL tournament's games carried `contestType` 5
on both rows, with the round in `contest.location`.

### 1.5 SCHEDULE TIMES — VNN / PlayOn "Mascot Media Bolt" `.ics`

`https://mmboltapi.azurewebsites.net/api/v2/events/calendar/{siteId}/0/calendar.ics` (the `0`
means whole-school; team-scoped variants return an empty calendar).

Known siteIds: Palo Alto `2635290`, Los Gatos `2634860`. Discover others via the school's
athletics `/calendar` page, grepping for `mmboltapi.azurewebsites.net/api/v2/events/calendar/[0-9]+/[0-9]+/calendar.ics`
(the site root does not carry the link).

Corrected SUMMARY regex (the naive `Junior Varsity` pattern misses `JV`-worded events, ~42% loss):
```
/^(Girls (Varsity|JV) Field Hockey) (vs|at) (.+)$/
```
`DTSTART`/`DTEND` are UTC Zulu. `LOCATION` holds the venue. `UID` = `<eventId>@mmboltapi.azurewebsites.net`
(stable upsert key). Requires standard RFC 5545 line-unfolding before parsing. ⚠️ **No scores** —
schedule/venue/time only. Opponent-name formatting differs per school — normalize.

It carries JV events too, but the JV games are read from MaxPreps and si.com (§1.7); these feeds
are not used for JV.

### 1.7 JV games — MaxPreps JV feeds, supplemented by si.com JV pages

Kept in `data/field-hockey/jv.json`.

Built by `pnpm fetch-jv` (`scripts/refresh/fetch-jv.ts`), twice a day in season after the player stats
(`update-data.yml`, allowed to fail). Listed on team pages (`#jv`) and day pages (`#jv`), **kept apart
from varsity**: no varsity table, record, leader board, rating or postseason picture reads them. JV
tables of their own are computed (`src/domain/levels/jv-standings.ts`, last bullet). Read 2026-10-05 **[V]**.

- **MaxPreps.** The JV season has its own id: `__NEXT_DATA__.query` of
  `https://www.maxpreps.com/ca/field-hockey/jv/` gives `ssid` `fae4fc22-6de6-47ae-972d-e290b0ec31ef`,
  `teamLevel` `JV`, `teamlevel` `c083cdee-7526-423c-a9c8-4e6da6d6f4e2`, `allSeasonId`
  `d5b0e954-d53f-40cc-a3aa-c45b3a536618` (not used); the `ssid` is `jvSportSeasonId` in
  `src/catalog/sports/field-hockey.ts`, exported as `JV_SPORT_SEASON_ID` by `src/catalog/sports/current-season.ts`. The team id is
  the school's own, so `schedule-calculated/v1?teamId=<registry id>&sportSeasonId=<JV ssid>` (§1.1b)
  is a school's JV schedule, same shape, each contest's `sportSeasonId` the JV one and its
  `teamCanonicalUrl` ending `/field-hockey/jv/`. All 49 answered 200: 260 non-deleted contests between
  Aug 18 and Oct 30, 91 final; Del Mar, Live Oak and Sobrato have no rows and Silver Creek only
  deleted ones. Every contest both registry feeds list agrees on score and state (246 of 246).
  Opponents outside the registry are names only (Stuart Hall 8 rows, York, Red Bluff, University
  Prep Academy). Rows go through `normalizeGames` with `level: 'jv'`, so a JV game is a `Game`, and
  `countsFor`/`postseason` stay null. `level: 'jv'` turns off one varsity rule: a level final MaxPreps
  flags W/L between two teams of a section with a shootout rule (Northern, San Diego) is never read as a
  shootout win, because both rules are varsity rules (the San Diego officials' procedures: "JV—No
  overtime"); the score stands as a tie and the flags are kept as a contradiction. No JV final had that
  shape on 2026-10-06 **[V]**.
- **MaxPreps' JV league flag is not usable.** Of 217 JV contests between two schools of one league,
  200 fall on the same day and pairing as a varsity game, and on 116 of those `contestType` disagrees
  with the varsity game's classification (every PCAL one). No JV game is tagged league or non-league.
- **No JV standings anywhere in season.** `leagues/{id}/standings/v1?sportseasonid=<JV ssid>`
  answers 200 with the **varsity** table, number for number (checked for De Anza, MCAL and PCAL):
  the parameter is ignored for JV. SCVAL publishes JV final standings and JV all-league awards only
  at season's end (§1.3; the 2025-26 ones are on `/history/2025-26`).
- **si.com.** Each varsity games page's level switcher (`level.name` "Junior Varsity", `webPath`)
  names the school's JV team page; the 48 NorCal paths are in `src/domain/levels/jv-teams.ts` (Marin Academy, which
  had no si.com page on 2026-10-05, has one since: JV 575146, varsity 575124, read 2026-11-03; its JV
  page's four finals all agree with MaxPreps, read live on 2026-11-03). The registry has the varsity ids
  since the same day (team 575124, school 257, `src/catalog/teams/registry/field-hockey/mcal.ts`): before, si.com's varsity Marin
  Academy rows resolved by name only (Marin Academy v Marin Catholic, Sep 8, `sbliveOnlyScored`). A JV side is one of ours only by those ids (`JV_SLUG_BY_SBLIVE_ID`), never by
  name or by the varsity resolver (which ignores Tamalpais JV and York on purpose). Kept: scored
  finals on `/california/field-hockey/games/` pages; the page must be the JV team asked for. On
  2026-10-05: 68 scored JV finals; no EAL JV page has a score. Matched against MaxPreps by pair and
  date, si.com agreed on 38 of 41 finals; the 3 disagreements include a reversed result
  (Los Altos–Homestead, Sep 14). A JV team si.com has a path but no page for is sent on to its front page, which gives
  its own address as canonical (read 2026-12-31 for eight soccer and basketball teams). That is read as a team with no
  games (`isSbliveFrontPage`), unless the file has some from the page: then the page went missing, and the read failed.
- **The merge** (`src/domain/levels/jv-merge.ts`, run at build time from the file): MaxPreps first. A si.com final
  of the same registry pair within ±1 day fills a MaxPreps game dated today or earlier that has no
  score (`provenance.scores: 'sblive'`, backfill rule `score-pending`, the †), and is recorded beside
  a MaxPreps final it disagrees with (`provenance.scoreConflict`; MaxPreps' score is shown). A si.com
  final of two registry schools with no MaxPreps JV contest of the pair within ±14 days becomes a
  `sblive:<id>` game (rule `absent-fixture`, host from si.com's `isHome`). Never used: a game two JV
  pages list with different scores, a row against a school outside the registry, two rows equally
  near one game, a row `JV_CORRECTIONS.excludedSbliveGameIds` names, and a basketball score where neither side has more
  than two points (si.com's Burton 0, Lowell 2 of Dec 7, 2026: it says only who won). On 2026-10-05: 7 filled, 12 added (8 involve PCAL schools), 3 differ.
- **Audit of 2026-11-03: what the merge left out, and why.**
  - si.com rows unused: Edison v Harvard-Westlake twice on Sep 3 (1-0 and 4-0; `ambiguous`) and Edison v
    Fountain Valley on Sep 11, Oct 1 and Oct 15 (`maxpreps-pair-nearby`) are Edison-entered copies of
    other games under new dates (the 4-0 is the Oct 1 game at Harvard-Westlake; 11-0 and 7-0 are the
    varsity scores of Oct 9 and Sep 16; Edison cannot have played at Harvard-Westlake and at home to
    Fountain Valley on Oct 1). Archie Williams v Marin Catholic on Sep 9 is the MCAL schedule's original
    date of the Sep 16 game MaxPreps has (same score). All correctly unused.
  - `opponent-not-registry`: Marin Academy (no si.com path then; with it, the live read of 2026-11-03
    resolves all four finals on both pages, and they agree with MaxPreps) and York (below).
  - Uncounted (`no-varsity-counterpart`, 13 on 2026-12-24): same-division games no varsity game within ±3 days goes
    with, mostly early-season or extra JV-only games (Edison v Newport Harbor Sep 24 and Oct 6, both
    "Non League" on si.com). Homestead at Los Altos Oct 26 (0-0) is a third meeting: the pair's two league games
    both count, Homestead's weekly update having the Oct 7 one as played.
  - Named league games (`leagueGames`): a JV game played days from its varsity game counts where a source shows the
    league date it was made for. MaxPreps gives each JV row's creation time, and its rows were first made in date
    order: Harvard-Westlake at Glendora Oct 19 was made for Oct 8, Los Gatos at Lynbrook Oct 26 for Oct 15, and Archie
    Williams at San Francisco University Oct 20 for Oct 16; Chaparral at Temecula Valley Oct 26 replaced the row of
    Oct 5. Monterey at Salinas Oct 9 is on PCAL's schedule; the varsities moved theirs to Oct 13.
  - MaxPreps rows naming the wrong school, a reschedule's leftover row, and a stale Palomar row: left out
    or corrected in `src/domain/levels/jv-corrections.ts` (each entry names its evidence). Every correction is by
    contest id and reported unused once MaxPreps changes the row.
  - MaxPreps rows with the two schools' sides the wrong way round (read 2026-12-24): 169 JV games and 1 freshman one, by
    the game's NFHS channel, the league's schedule or the school's ticket page ([The host](../jv-and-freshman.md#jv-standings),
    `src/domain/levels/level-host-fixes.ts`).
  - **York** (MaxPreps e9a91bc8, si.com JV 456850 "York Falcons Junior Varsity", Monterey, linking
    varsity 456851). PCAL's schedule PDF, Note 1: "Santa Catalina is Varsity only. York is JV only. They
    are paired together in this schedule as CAT/YOR. The V contest will take priority in event of time
    or site limitations." Its schools line: "Santa Catalina V only (SCAT) … York (YOR) - JV ONLY". So York
    is PCAL's JV member in Santa Catalina's slot: it holds the PCAL JV table row (`JV_OUTSIDE_TEAMS.jvFor`),
    the two MaxPreps rows (and si.com's Santa Catalina JV page, 458108, with the same two unscored Salinas
    games) filed under Santa Catalina are York's, and a York game takes Santa Catalina's varsity game of
    the day as its counterpart. York v Stevenson Sep 16 (the schedule's date; the varsity game moved to
    Sep 23) and Oct 30 (its Oct 16 home game is cancelled on si.com) are named league games
    (`leagueGames`). York's computed 4-0-1 is its si.com league record. York has no page of its own (it is
    not a registry school): since 2026-11-06 its JV games and JV table line are listed in Santa Catalina's
    JV section (`/teams/santa-catalina#jv`), each read from York's side, with its MaxPreps JV schedule
    (`/ca/monterey/york-falcons/field-hockey/jv/schedule/`) and si.com JV page linked, and its PCAL JV table
    row links there. Its MaxPreps JV roster page lists nobody and york.org's field hockey page is a
    schedule only (both read 2026-11-06), so it has no roster here.
    The pairing is field hockey's alone: the PCAL's girls soccer and volleyball schedules list Santa
    Catalina (`CAT`) and York (`YOR`) as two Santa Lucia members, soccer with "Back to Back: 4:00 JV/5:45 V
    for all" (read 2026-12-13), and MaxPreps keeps Santa Catalina's own soccer JV schedule. Soccer filed
    Santa Catalina's eight JV games as York's until 2026-12-13; those addresses redirect (`src/store/redirects/jv-games.ts`).
    Rosters read that day: neither school has a JV roster on MaxPreps in any sport; York's soccer and
    volleyball varsity rosters are empty there (basketball lists 11), Santa Catalina's soccer roster lists 20.
  - **Cancelled PCAL games.** Salinas' si.com JV page marks six league games "Cancelled" (each game
    page read 2026-11-03: Stevenson Sep 11 and Oct 12, Greenfield Sep 18 and Oct 16, Carmel Oct 21,
    Hollister Oct 27), and Monterey's one, Carmel at Monterey Oct 19 (read 2026-12-24); MaxPreps still lists them,
    unscored. They are left out, as a deleted MaxPreps row
    is. The JV si.com parser keeps scored finals only, so it does not read "Cancelled"; other schools'
    cancellations were not swept.
  - **Saratoga has no JV team** (varsity only): MaxPreps keeps two unscored JV rows against it (Lynbrook Sep 17, Palo
    Alto Sep 22) and si.com a 3-0 win at Mitty Sep 10 that is St. Ignatius', on its own JV schedule. All three are left
    out.
  - **Saint Francis' freshman games.** Saint Francis' own JV schedule (`sfhsathletics.com`, schedule 1182, read
    2026-12-24) reads 14-0 and lists none of six MaxPreps JV rows, which its freshman team played: Homestead Aug 31,
    Lynbrook Sep 17 and Oct 7, University Prep Sep 25, Monta Vista Sep 29, Palo Alto Oct 13. The University Prep row is
    left out; the other five stay in the opponents' JV games, against a "Non-JV team".
- **School athletics sites** (`src/domain/levels/jv-school-sites.ts`, transcribed 2026-11-03). A sweep of school,
  league and press sites for every past JV league game with no score found two that publish JV results:
  `sfhsathletics.com/sports/jv-field-hockey/schedule` (Saint Francis, Sidearm; also a text export at
  `/services/schedule_txt.ashx?schedule=1182`) and `siwildcats.com/sports/jv-field-hockey/schedule` (St.
  Ignatius, Sidearm, with forfeit and reschedule notes). Of their results MaxPreps or si.com also score,
  all agree but one (St. Ignatius at Homestead, Sep 21: 6-0 vs MaxPreps' 5-0); the two pages agree on
  both of their meetings. Schedules only, no results: Cupertino's PDF (chs.fuhsd.org), Mitty's Google
  Doc (from mitty.com), hbfieldhockey.com, mcalsports.org, BVAL's Google Docs, Leigh's site. Nothing
  found for BVAL, PCAL, the EAL or the San Diego and Southern Section schools (public-school
  Edlio/Finalsite calendars post schedules, not results); Valley Christian's Sidearm site
  (gowarriors.net) is the next one to try.
  Homestead's athletic director's weekly update (a Google Doc of the weekly emails, given by the owner on
  2026-11-15) is the third, read the same day: each issue lists the past week's varsity and JV results and the
  coming week's games with JV start times. Its JV scores agree with MaxPreps' on every game both score but Los
  Gatos at Homestead, Sep 2 (3-1 there, 3-2 on MaxPreps), and it adds two JV games no other source lists, at
  Leigh on Sep 15 and at Los Altos on Oct 7, both "Played" with no score: rows with `score: null`, listed as
  past games with no score and never used to fill or contradict one. Its "vs"/"@" on a JV result line is not
  reliable (the Oct 14 game at St. Ignatius reads "vs"), so each row's host and start are the issue's own
  schedule for that week. Left out: Aug 31 against "Saint Francis (Freshman)" (2-0; MaxPreps has a 1-0, filed
  against Saint Francis' JV and corrected, above), and results with no score (the Sep 21 loss to St. Ignatius, the Sep 25 win over Monta
  Vista). Its 2-1 JV loss to Cupertino on Fri Sep 11 moves MaxPreps' Sep 9 row there
  (`src/domain/levels/jv-corrections.ts` dateMoves).
  Fremont's athletics site (`fremonthsathletics.org/field-hockey#fhschedule`, given by the owner on 2026-11-15)
  is the fourth, read the same day: the page embeds a published Google Sheet ("FHS Field Hockey Schedule
  2026-2027") whose results column reads "Varsity / JV", winner's score first ("L 6-0 / L 4-0"). A second tab,
  the athletic office's own checklist (website, Facilitron, Arbiter, bussing), has no results and dates the
  last Homestead game Oct 26 where the results tab and MaxPreps have Oct 28. All 22 varsity scores match
  MaxPreps'; its "Playoffs, DA #4 or EC #4, Oct 30" line is the SCVAL play-in, which Los Altos played as De
  Anza #4. Its JV scores fill five MaxPreps rows with no score and add the Oct 2 game against Carmel. Two
  are left out because the opponent's page scores them differently: Sep 9 against Saint Francis (4-0 there, 5-0
  on sfhsathletics.com) and Sep 28 against St. Ignatius ("6-0" with no W/L there, 7-0 on siwildcats.com). With
  them its JV record reads 13-5-1 (league 4-5-1), the sheet's own totals, which count the two scrimmages.
  Santa Clara's athletics site (`schsathletics.com/lower/field-hockey-junior-varsity/schedule-results/`, Home
  Campus, given by the owner on 2026-11-16) is the fifth, read the same day. The list loads by script
  (`wp-admin/admin-ajax.php?action=load_schedule_results_full&level_id=10&sportID=30&school_id=905&year=2026-27`),
  so a plain fetch gets only the page shell. It scores all 13 JV games (0-12-1, league 0-9-1). MaxPreps agrees on
  11; on the other two si.com's game pages agree with Santa Clara's against MaxPreps: at Monta Vista Sep 10 (4-0;
  MaxPreps 3-0, si.com 6469093) and Los Gatos at Santa Clara Sep 15 (12-0 to Los Gatos; MaxPreps 7-2, si.com
  6469098). Those two MaxPreps rows are rescored in `src/domain/levels/jv-corrections.ts` (`scoreFixes`), only while MaxPreps
  still has the score the entry names.
- **Rosters** (shown since 2026-11-06, `src/store/levels/jv-rosters.ts`): MaxPreps' `/jv/roster/` pages, read for
  all 102 schools by `pnpm fetch-rosters --level jv` into `data/field-hockey/jv-rosters.json` (the varsity parser,
  with the JV sport season id), list 508 players for 34 schools on 2026-11-06 (11 on 2026-10-05). Several
  carry the whole program: Marin Academy's lists all 18 varsity players with their varsity numbers,
  Clairemont's 19 of its 20 and Harvard-Westlake's 22 of its 25, and all 13 of Huntington Beach's are on
  its varsity roster; Hollister has one player under two career records, one on each page. So a player on
  the varsity roster the page shows is not repeated on the JV list, which counts them (MaxPreps rows match
  by career id or name). The 2026-27 JV lists the schools' own sites publish (or a page the school
  links as its roster) are transcribed in `data/field-hockey/jv-rosters-school-sites.json` (read 2026-11-06, each with
  its evidence for the season; 28 schools, 482 players): Saint Francis and St. Ignatius (Sidearm
  `/sports/jv-field-hockey/roster`, season selector); Los Gatos, Palo Alto, Helix and Bonita (5 Star:
  `/sport/RefreshRosterAthleteStyle2ViewComponent/<JV team id>?schoolYear=2026-2027`, the id from the
  page's level selector, `2025-2026` returning a different list or none); University City, La Jolla,
  Scripps Ranch, Point Loma, Clairemont, Mission Bay, Canyon Hills, Sage Creek, Mt. Carmel, Cathedral
  Catholic, Glendora, Leland, Monta Vista and Santa Clara (homecampus: the JV level is
  `/lower/field-hockey-junior-varsity/roster/?selected_year=2026`, not `/jv/…`, with "2026-27" selected);
  Fremont (the JV sheet of the Google Sheet fremontathletics.org's "2026–27" roster page reads), Branham
  (a Google Doc headed "BRANHAM GIRLS JV FIELD HOCKEY 2026-2027 ROSTER"), Cupertino (chs.fuhsd.org's JV
  tab: no season named, its Varsity tab matches MaxPreps' 2026-27 roster 15 of 15), Bishop's (Finalsite:
  no season named, classes of 2028-30), Lick-Wilmerding and Marin Catholic (Blackbaud, "2026 - 2027"
  selected; Lick-Wilmerding's m.lwhs.org serves http only), Great Oak (SportsEngine, "Junior Varsity
  Field Hockey 2026") and Poway (powayfieldhockey.com, the program's site, "JUNIOR VARSITY 2026"). Left
  out: Marin Academy's own JV page (first names and last initials; MaxPreps lists the same 19 in full)
  and Convent & Stuart Hall's Ballfrog page (its numbered list is the 2025 roster; the 2026 one names
  four people). Where both sources list a school, the page shows the one with more JV players once
  the varsity players are out, the school's on a tie, and names the other. Checked with no 2026-27 JV
  list: Homestead, Valley Christian, Los Altos, Mitty, Presentation (its 2026-27 PDF is varsity only),
  the homecampus JV pages of Granite Hills, Lynbrook (16 players since, read 2026-12-23), Salinas, Willow Glen, Marina
  and Mira Mesa (empty for 2026-27), Southwest and Saratoga (varsity only), Thousand Oaks, Berkeley (newest JV list 2025),
  Torrey Pines (last season's list), Canyon Crest Academy (2025 only), York, and most other schools'
  sites, which publish none. Not reachable: hw.com and Valley Center's district site (bot challenge),
  edisonfieldhockey.com and Monterey's site (the proxy cannot reach them); Bonita Vista has no athletics
  site we found. `/jv/stats/` (leaders for 4 schools on 2026-10-05) is not read as season stats; its per-game
  tables are, for the JV game pages' box scores (below).
- **Official documents** list JV only as start times on the varsity fixtures (SCVAL "Varsity 4:00
  followed by JV"; BVAL a JV time per game; MCAL's change notes), and PCAL's `CAT/YOR` slot is York's
  JV in Santa Catalina's place. None is read for JV.
- **JV box scores [V] 2026-11-27.** The varsity stats calls (§1.1k) answer for the JV with the JV season id:
  `team-season-game-stats/rollup/v1?teamId=<registry id>&sportSeasonId=<JV ssid>` is the school's per-game JV
  table (the varsity shape; HTTP 400 "No data was found" when the coach entered none), and
  `team-contest-player-stats/v1?teamId=<registry id>&contestId=<JV contest>` its box score for one JV game, whose
  `sportSeasonId` is the JV one. On 2026-11-27 a JV table answered for 12 of the 102 field hockey schools (Monta
  Vista, Leland, Redwood, Bella Vista, Lassen, Davis, Temecula Valley, Canyon Hills, La Jolla, University City,
  Mission Hills, Harvard-Westlake; 120 box scores), 4 of 123 soccer schools, 5 of 133 basketball and 8 of 60
  volleyball; every game a table listed was a MaxPreps JV contest in the JV file. `pnpm fetch-jv` reads them
  (`src/ingest/team-files/box-scores.ts`, the varsity reader) into `teams[].boxScores` of the JV file; the JV game pages show
  them, with the box scores entered under the wrong game corrected as the varsity's are (`src/domain/corrections/box-scores.ts`).
  The season rollup (`team-season-player-stats`) also answers for the JV and is not read.
- **Cost:** 102 MaxPreps JSON calls through the MaxPreps client's gate and up to 102 si.com pages one at
  a time, 1 s apart (§1.2's client options); the 102 pages take at least 101 seconds of that spacing alone
  (about a minute in all when it was 49 calls and 48 pages). A failure is scoped to the school and the
  source: its previous rows are carried (`carried-forward`). The previous file is salvaged row by row,
  as fetch-rosters and fetch-player-stats salvage theirs: each team row, game and si.com row is held to
  its own schema, and one that fails costs only itself, named in the log. The whole-file schema fails
  whenever the registry grows, so before this a `--leagues` run over such a file sent every team
  outside the run to `pending`; now a team outside the run loses its games only when its own row is
  dropped (the run then exits 1).

- **JV standings** (`src/domain/levels/jv-standings.ts`, computed at build time from the file and the snapshot).
  A JV game takes its varsity counterpart's classification: the varsity game of the same pair within
  ±3 days, nearest (two equally near decide nothing; a varsity game goes with its nearest JV game only), counts it for its division when the varsity game
  counts (`countsFor`), makes it non-league when the varsity game is, and leaves it uncounted when the
  varsity game is a postseason game; failing that, an official fixture no varsity contest matched
  (`snapshot.officialFixtures`), same pair, ±3 days, counts it. A pair from different divisions or
  outside the registry is non-league; a same-division pair with no counterpart is uncounted and named
  on the page. Tables order on the league's points (3-1-0, SCVAL's own JV order in 2025-26), level
  teams share a place (no JV tiebreak is published), and a table is shown only when at least 60% of
  the division's played JV league games (final, or dated before the file's day and not postponed)
  have a score. On 2026-10-05: 197 league (195 by varsity game, 2 by fixture), 70 non-league, 5
  uncounted; shown: El Camino (12 of 18), MCAL (36 of 45), EAL (13 of 16); not shown: De Anza (8 of
  16), Mt. Hamilton (0 of 4), PCAL (7 of 15, all from si.com); Santa Teresa has no JV league game.

- **School athletics sites, the other sports** (2026-12-25, `src/domain/levels/school-sites/`). Pages that give JV or freshman
  results: Sidearm (`sfhsathletics.com`, `siwildcats.com`, `gowarriors.net`, `palmaathletics.org`, `bcpathletics.com`,
  `riordanathletics.com`, `shcathletics.com`), `menloschool.org`, `shschools.org`, Home Campus (`gunnathletics.com`), Everett
  Alvarez's site and Yerba Buena's student news (`ybsn.org`). Left out: Everett Alvarez's 3-0 JV volleyball win at Seaside
  (Oct 5), which is that day's varsity score the wrong way round; its freshman basketball game with Stevenson; Saint
  Francis' freshman game with Fremont, on a page a few points off MaxPreps elsewhere; Burton at Lowell on `cifsf.org`,
  whose 2-0 is a forfeit's or a placeholder; and Helix 7, El Capitan 1 (field hockey JV, Aug 20).

### 1.7a Freshman games — MaxPreps freshman feeds

Kept in `data/soccer/freshman.json`, `data/basketball/freshman.json`.

Built by `pnpm fetch-jv --level freshman` (`scripts/refresh/fetch-jv.ts`), twice a day in season after the JV games
(`update-data-soccer.yml`, `update-data-basketball.yml`, allowed to fail); added 2026-11-25 for girls soccer and boys
basketball. The same `schedule-calculated/v1` call as the JV feed, with the school's registry id and the freshman
season id **[V]** (read 2026-11-25 from Saint Francis' season list in its team-context answer and the `ssid` of its
freshman schedule page): girls soccer "Girls Soccer Freshman Winter 26-27" `bd80f68e-f984-4c54-92c2-1845a8572f85`,
boys basketball "Boys Basketball Freshman Winter 26-27" `fcf13999-aa10-47ab-a353-c5d0f888eb63`. The fall sports'
(field hockey `4150d924-08c4-47d0-a177-e5287a6fd7ff`, girls volleyball `6d93cc95-77a0-485b-b4af-7f6a6555a86c`) are
noted, not read, until their 2027 season.

- MaxPreps only: si.com was not checked for freshman pages, and no school site or league document was found
  scheduling the level. Kept apart from varsity and the JV, with **no freshman tables** (owner decision).
- MaxPreps' human-facing page is the varsity team URL with `freshman/` before the season segment
  (`/soccer/girls/freshman/winter/`, `/basketball/freshman/`), as `jv/` is for the JV (`maxprepsLevelTeamUrl`).
- Placeholders: "Non Freshman Opponent" `505c1a99-e49f-4daa-8ec8-355baf311697` (a side MaxPreps does not name; the
  game is listed, `src/domain/games/cross-level.ts`); "Freshman Opponent" `b51244ab-a965-47e5-addb-4f44f26c49ed` (an opponent not
  set; the game is not listed, `UNSET_OPPONENT_IDS` in `src/domain/levels/level-rows.ts`).
- 2026-11-25: 42 soccer games for 20 of 123 schools, one final (St. Ignatius 10-0 against "Non Freshman Opponent",
  Nov 19); 453 basketball games for 75 of 133 schools, seven finals. Woodside's JV feed has Terra Nova at Woodside on
  Dec 8 with the venue "Freshman Team", and the freshman feeds list the same pair that day as a freshman game: both are
  kept as MaxPreps files them until a school says which levels played.

### 1.14 PRIMARY (the VAL build only) — the league's own TeamSideline site (`valleyal.org`)

The `val-soccer` build (the Valley Athletic League's middle school girls soccer, `SCVAL_SPORT=val-soccer`) reads no
MaxPreps data: MaxPreps carries none of the league's eleven middle schools (a school page such as
`maxpreps.com/ca/cupertino/cupertino-bears/` answers 404, 2026-11-21). Its primary source (`src/catalog/sports/shape.ts`
`PrimarySourceId` 'teamsideline'; `src/ingest/pipeline/primary.ts`) is the league's own site, valleyal.org, which runs on
TeamSideline and publishes one schedule page a program and level:

- `https://valleyal.org/schedule/731407/0/1/7th8th-grade` — girls soccer 2026-27, 7th/8th grade: the site's tables,
  schedule and playoffs (`src/ingest/pipeline/steps/teamsideline-step.ts`, resource `teamsideline-schedule` level `main`).
- `https://valleyal.org/schedule/731408/0/1/6th7th-grade` — girls soccer 2026-27, 6th/7th grade: the second level, on
  the /jv pages (`scripts/refresh/fetch-jv.ts`, level `second`).

Each page is ASP.NET server HTML holding everything: the heading ("Girls' Soccer 26-27") and level ("7th/8th Grade"),
the league's standings grid (Place, Team, W, L, T, GB, GP, PCT, Streak, PTS), every regular-season game (day and month,
time, home and away team, each side's score once entered with the winner in bold, the field with a map link, and any
comment row such as "Moved to 1/13."), and the playoff schedule (Playoff Round 1-3, game labels G1-G5, seats such as
"4th" and "G1 Winner"). The grids are drawn twice, once for wide screens and once (`Mobile…`) for phones; the parser
(`src/ingest/sources/teamsideline/page.ts`) reads the wide copy only, by the grids' own control ids. robots.txt allows every path.

What 2026-27 holds (read 2026-11-21): each level is a single round robin of the eleven schools, 55 games, ten a team,
Mon Dec 14 to Thu Jan 28, 4:00 PM on the home school's field; the two levels play the same pairs on the same days, each
with the other school at home (55 of 55). The playoffs are six teams: G1 4th v 5th and G2 3rd v 6th Mon Feb 1, G3 1st v
the G1 winner and G4 2nd v the G2 winner Tue Feb 2, G5 the final Thu Feb 4, every field "TBD". The league's rules are its
Girls Soccer rules page (`valleyal.org/content/8308/Girls-Soccer`), cited in `src/catalog/leagues/config/val-soccer/val.ts`.

Budget: two requests a run (one a level), twice a day in season, with the site's polite User-Agent. A page that cannot
be read keeps the previous snapshot (the league freezes and, with one league, the run aborts); a page whose heading or
level is not the configured one is never read as it.

### 1.19 GAME LINKS — streams and tickets that do not open their game

A game's stream (NFHS Network) and tickets (GoFan) are the addresses MaxPreps gives (`nfhsStreamUrl`, `goFanUrl`), and
some open no game or another one: a school deletes and re-enters an event, or files one event under two games.
`data/broken-links.json`, one file for every build, lists them by sport. Each entry carries the day its page was read:

| List | Holds | What the site does |
|---|---|---|
| `dead` | event ids whose page is gone, streams and tickets apart | no game shows the link |
| `otherGame` | a contest, an event, and what the event's page is | that contest does not show the link; the event's own game does |
| `replacements` | a contest and its own event's address | shown where the contest has no working link of that kind |

The rule (`src/domain/links/broken-links.ts`) runs where each level's games are read (`src/store/season/snapshot.ts`,
`src/store/levels/jv.ts`, `src/store/levels/freshman.ts`), so every page takes a game's links after it, and the stored
files keep what MaxPreps said. It goes by the event's id, so a new address from MaxPreps shows on the next refresh with
nothing to edit. `pnpm fetch-data` logs each entry no stored game needs any more (`broken link no longer needed: …`), and
a person takes it out.

**What counts as what.** An event of another opponent, of another day with another opponent, or at another school for
another game is another game's. A tournament's own ticket on a game of that day is right. An event of the same two
schools on another day is the right event: the game's date is the question, not its link. A GoFan title can name the
wrong school (Carlmont's 7118658 says "Mills" and its record names Woodside), so the opponent in the event's own record
decides. A replacement must name both schools and the day; a past game takes only a stream its school's channel lists.

**As read on 2026-12-24**, at the site owner's request and by Claude Code, not by a script here, every stream and ticket
link of the site's varsity, JV and freshman games was opened: 252 streams and 63 tickets were dead, 30 links (26 tickets, 4 streams) opened another game, and four games got their own
event back.

**How to check them again.** A person opens the address:

- A stream works when `https://www.nfhsnetwork.com/events/<school>/<event>` stays on that address and names the game. It is
  dead when it redirects to `/schools/<school>`, or answers 403 with "Looks like this page is taking a timeout" while
  another event of the same school opens. The game's own event, if there is one, is on the school's page
  (`/schools/<school>/<Sport>`, "View all" for the upcoming and the on-demand lists).
- A ticket link works when `https://gofan.co/event/<number>` names an event. GoFan's generic page means the event was deleted or
  archived. The school's own GoFan page lists what it sells now.
- GoFan disallows every crawler (legal.md), so no script or refresh may read it.

### 1.6 Rejected sources (one line each)

- MaxPreps statewide/league legacy scoreboard (`?leagueid=` silently ignored; grouped by CIF
  section, not league) — the researched replacement is §1.1(c) `contest-ids-grouped-by-date-by-context/v2`.
  The pipeline uses neither and reads each team's schedule feed.
- `team-standings/v1` — only a 3-row window; use `leagues/{id}/standings/v1`.
- `/ca/field-hockey/standings/`, `/ca/field-hockey/leagues/`, `/_next/data/{buildId}/…` — 404.
- SBLive league-scoped scoreboard — inherits the wrong league membership.
- SCVAL DigitalSports site (`78929.digitalsports.com`) — populated with nothing, all AJAX
  endpoints return empty state; SCVAL never used it for field hockey.
- CCS bracket pages (cifccs.org) — client-rendered, no server-side data at all. The bracket is read
  from MaxPreps' tournament page and the team feeds instead (§1.4).
- ArbiterLive — real API, but no valid entity id exists for any SCVAL school; carries no scores
  anyway.
- rSchoolToday / Monta Vista, newer Los Altos PlayOn build, assorted one-off school sites
  (Squarespace/Elementor/Finalsite with no feed).
- palyathletics.com schedule table — results column always blank; the ICS is strictly better.
- Palo Alto Online, Paly Voice, Prep2Prep, USA Field Hockey — no field-hockey content, editorial
  colour only, or out of scope.
- scval.com legacy HTML pages — years stale.
- MaxPreps' second PCAL table (the 0-team "Mission" sibling) — standings HTTP 400, no teams.
- Parsing BVAL's Google Docs live — the documents are Google Docs with no stable text export; the
  bundled transcription plus a hash check is the honest equivalent (§1.3a).
