# The rules of a run: what is fetched, what fails, what si.com may fill

The reference for [the pipeline](../pipeline.md). DATA-SOURCES §5.

## 5. Cron fetch plan

**Core sweep — 131 MaxPreps requests, run by `scripts/refresh/fetch-data.ts` (a thin CLI over
`src/ingest/pipeline/`) from `.github/workflows/update-data.yml`:** 1 bootstrap page + 14 league-metadata
assertions + 14 league standings + 102 per-team schedule pulls (one per registry team, so Prospect,
Patrick Henry and every other team a MaxPreps table omits is fetched anyway) = every game, including
non-league fixtures, because the schedule feed is per-team, not per-league. The formula is 1 + 2 ×
(divisions with a MaxPreps table) + fetchable teams: of the 16 divisions, the San Diego Section's
Valley has no MaxPreps table (`maxprepsLeagueId: null`), so its two requests are never made (no
`/leagues/null/v1`) and its cross-check is reported as skipped, and neither has the Southern Section
independents' group, which no MaxPreps table gathers (two of its five sit in MaxPreps' Sunset table, three
alone in their own leagues), so only its five schedules are read.

**Player stats — 102 rollup requests, plus one per-game table per team with stats and a box score per
final changed since the last run (and up to 300 that an older reader read), in a separate process:** the workflow then
runs `scripts/refresh/fetch-player-stats.ts` (one stats rollup per registry team, all nine leagues and the five independents, §1.1k) as a non-fatal step
(`continue-on-error`), so a stats outage never costs the day's scores, and commits
`data/field-hockey/player-stats.json` with the snapshot when its content changed. It is not part of the 131 below
and shares no abort scope with the pipeline.

### 5.0 Request budget per run

| Host | Requests | Notes |
|---|---|---|
| MaxPreps API | 131 | 1 bootstrap + 14 meta + 14 standings + 102 schedules; ≤3 concurrent, ≥500 ms spacing (about 30 s when it was 56 requests; the whole 2026-10-04 run of 64, every host, took about 46 s; the 2026-10-06 run's duration was not recorded) |
| scval.com | 3 | 2 schedule PDFs + the standings index |
| drive.google.com, pcalathletics.org, mcalsports.org | 5 | revision checks (BVAL ×2, PCAL, MCAL) + the MCAL `Schedir.htm` changes check |
| si.com | up to 15 + up to 30 + up to 8 | statewide scoreboards for dates in the trailing 14 days that have a game; league scoreboards only for a day the statewide page cut short (§1.2 caveat 10, newest day first, `SBLIVE_LEAGUE_SCOREBOARD_CAP`); targeted team-games pages only for backfill candidates the scoreboards did not cover (§5.2 rule 8) |
| VNN | 2 | the Palo Alto and Los Gatos calendars |
| cifccs.org + MaxPreps HTML | 2 | only from `CCS.pollFrom` (Oct 25) |
| cifsshome.org | ~45, growing through the season | every page of six Section listings (two in the winter builds), season start through the run's date (§1.2a); 1-2 runs a day, ≥500 ms spacing |

`--sblive-full` (all 102 si.com team pages) is a manual flag, never the cron default. The final
log line prints the counts per host, e.g. `requests maxpreps:131 sblive:… official:…`. The live run of
2026-10-04 made 64 MaxPreps, 20 si.com and 8 official-host requests, with no 403 or 429. The live
run of 2026-10-06 (99 teams) made 128 MaxPreps, 21 si.com and 8 official-host requests, and 163 of
its 165 source rows were ok. The live run of 2026-10-06 that added the independents (102 teams, the
committed snapshot, `fetchedAt` 2026-10-06T05:58Z) made 131 MaxPreps, 21 si.com and 8 official-host
requests, and 166 of its 168 source rows were ok (the other two are the CCS calendar and bracket
sources, skipped before Oct 25).

### 5.1 Order, aborts and freezes

Steps run in this order: window guard → bootstrap → league metadata ×14 → reported tables ×14 (the 15th
division, Valley, has no MaxPreps table and makes neither request, nor does the independents' group) → schedules ×102 → normalize (the MaxPreps claims) → official schedules → si.com → secondary (VNN, CCS, the San Diego bracket sheet) → classify →
guards → cifsshome.org cross-check (report only) → results → standings → assemble. Normalize, official, si.com,
secondary, classify, guards and results are the stages of the claims driver (§4.2): each reads its source, decides
over the games the stage before left, and the run resolves the fixtures through it. Failure has three scopes, so **one league never blocks the others**:

| Scope | Effect | Triggers |
|---|---|---|
| **Run abort** (exit 1, nothing written, previous snapshot and claims file stay) | the whole run is rejected | (1) the bootstrap's season ids differ from config; (2) the league/team config or registry fails its own invariants; (3) the assembled snapshot fails schema validation; (4) a systemic outage: published games under 80% of the previous snapshot, or 60% or more of the feeds attempted failed, or every league in the run ended frozen |
| **League freeze** (`state: frozen`) | that league's games between its own teams, and its unmatched official fixtures, come from the previous snapshot (the `guards` stage's `frozen` decision, a publication rule that reads the snapshot, not the claims: §4.2; its contests keep the MaxPreps claims the run started with, and a run given the claims file and no previous snapshot keeps the league as the claims give it, §4.2 caveat 5) and its table is recomputed from them, with the reasons published; other leagues publish fresh | (a) a division's metadata has the wrong season, year or section id; (b) 50% or more of the league's team feeds failed; (c) finals regression: 3 or more of a division's counted finals of the previous run are gone, whatever new ones it has (1-2 vanished finals publish, each named in a warning; a final entered again under another contest id has not vanished) unless the league is passed to `--accept-regression`; (d) the league is not in `--leagues` |
| **Source stale** (`status: stale`, `carriedFrom`) | that source's previous contribution is carried and the league becomes `partial` | a MaxPreps standings table failing (0 rows, HTTP 400, schema error, network); a team feed failing (that team's MaxPreps claims stay on their fixtures and its contests are carried, guarded: never an `sblive:` game, never a contest another feed reported Deleted this run, the earlier classification cleared so the game is matched and classified again, and the phantom dedupe re-run over fresh plus carried games with the fresh row always winning; each carried contest is folded from its fixture's stored claims and so publishes as the previous run published it, and an editor listing the last run published that touches the feed is carried the same way, §4.2 caveat 2); an SCVAL PDF failing or parsing empty (the division's stamps and unmatched rows come from the official claims); an official-revision or MCAL changes check seeing a new hash (fixtures still used); an si.com page not read this run (a failed page, an item past the team-page cap, `--no-sblive`, nothing to read, or every request failing): the earlier si.com fills its data covered are re-applied from the si.com claims where still eligible, and a failed page's row is `stale` when something was carried in its place |

The **CCS calendar and bracket** are not a league source (no league changes state) and carry per
part: a part not read this run (`--no-ccs`, no CCS league in `--leagues` such as an MCAL-only
refresh, the season gate before `CCS.pollFrom`, a corpus without it, or a failed request) keeps the
previous snapshot's value (the calendar its `ccsCalendar` and `keyDatesConfirmed`, the bracket its
`bracketPublished`), so a run that never queried CCS cannot unpublish a live bracket or drop a
confirmed calendar; their source rows stay `skipped`/`error` and the run log names the carry. With
no previous snapshot the bracket is unpublished and there is no calendar.

A frozen league with no previous data cannot be carried: not in `--leagues` or a wrong-season
meta publishes it with no games; failed feeds or a finals regression publish the fresh rows with
state `degraded` and the reason. Reasons are rendered verbatim on the league pages and `/about`.
**A partial run still publishes** — each failed request becomes a `SourceStatus {status:"error"}`
row.

**Retries:** 429/5xx only, 3 attempts, exponential backoff 1s→2s→4s ±20% jitter, honor
`Retry-After`. Never retry another 4xx. Per-request timeout 15s. A descriptive User-Agent
identifies the site and a contact address on every request.

**Backfill of MaxPreps itself:** because `schedule-calculated` returns a team's entire season in
one request, every run **re-ingests all 102 feeds in full** and upserts on `contestId` — coaches
enter results by hand with real lag, and MaxPreps corrections do happen, so nothing is ever treated
as immutable.

**Conditional extras:** the two SCVAL schedule PDFs; the `scval.com/standings/`
poll; the two VNN `.ics` feeds (start times/venues/JV); CCS calendar + MaxPreps tournament page
(on every run from Oct 25: there is no extra game-day run, §5.6). Game venue addresses are fetched lazily, one
request per game, only from a game-detail route — never in the sweep.

**Normalization rules:** dedupe on `contest.contestId`; drop `contestState === 1` before anything
else; a row whose opponent is TBA (null or all-zero team id) is split off and recorded in `dropped`
so one TBA row never rejects a whole feed; a contest with a ghost team or in the excluded list is
dropped (§5.4); a final whose result flags contradict its own score is marked (evidence for rule
4a below); a missing score renders `pending`, **never `0-0`** (a genuine 0-0 final is
distinguishable because both scores are `0` *and* both results are `"T"`); home/away from
`teams[].homeAwayType` only (never `contestType`, never `scoreboard-contests-by-ids`' `teams[0]`
ordering); league membership per §3.1; store both naive-local and UTC timestamps; opponent
identity by GUID, display name by the alias table.

### 5.2 MaxPreps vs SBLive reconciliation

**Owner decision D2: MaxPreps is the primary source; si.com may backfill it, under rules that are
mechanical so the site never guesses.** This replaces the earlier rule that si.com
scores were only recorded and never published, everywhere. The rules are implemented as pure
functions in `src/ingest/crosscheck/backfill.ts`; match games across sources on `(date, unordered pair of teams)`.
**Every rule needs both teams resolved by si.com id (§5.3), a si.com status of Final with integer
scores, and a si.com game that is not a junk row (rule 7).**

1. **MaxPreps is primary.** A MaxPreps final with a score is published as MaxPreps publishes it,
   unless rule 4 applies.
2. **No MaxPreps contest for an official fixture.** An official league fixture (any league,
   SCVAL included) dated before today, for which no non-deleted MaxPreps contest of the same
   pair exists within ±14 days of the fixture date (any type, status or postseason tag) that is
   not already matched to a different official fixture (the pair's other leg counts for its own
   fixture and does not block this one), and si.com has that pair as Final within ±1 day of the
   fixture date: **publish si.com's score** as a
   new game with `contestId: 'sblive:<si.com game id>'`, `provenance.scores: 'sblive'`, no MaxPreps
   URL, the si.com URL, counted in the league table exactly like a MaxPreps final, with home/away
   and `official` taken from the fixture. A league fixture that the fixture ledger links to a fixture of its own
   (`sources.official` in `src/domain/corrections/`: a league game that another source, cited in the entry, shows was played on
   another date and maybe at the other school) is searched on the ledger's date instead, for both windows, and
   published with the ledger's host; `official.scheduledDate` keeps the league's date and the entry's source sentence
   is added to the backfill note. The ledger has had no such link since 2026-11-15. Its one, from 2026-10-22, moved SCVAL's Sep 9
   Homestead at Cupertino to Oct 13 at Homestead (si.com's Homestead 3-0 and an NFHS Network stream); MaxPreps then
   listed the pair's first meeting on Oct 29, a 5-5 tie, and Homestead's athletic director's weekly update has it
   on Fri Sep 11 "(OT)" and Oct 13 as a third meeting, "Played" with no varsity score and a 1-0 JV win MaxPreps
   files as non-league. The tie is one fixture in the ledger, dated Sep 11 (its `date` citation) and recorded as one
   period of overtime (its `result`). Oct 13 is another, listed as a non-league game (a `listing`, `nonLeague: true`), Homestead 3-0,
   from Homestead varsity's Instagram post of Oct 14 ("3-0 W v Cupertino!!", goals to Hailey and Gabby; the owner
   has two to #7, Gabrielle Moll, and one to #8, Hailey Cutler) and si.com's same 3-0. A si.com row that is the same game as an existing
   MaxPreps contest (same date, same pair: the cross-check's join) is never used to fill. If two
   or more candidates remain with different scores, nothing is filled and a warning is logged. (If MaxPreps *does* have the game but it is not
   counted, for example an MCAL league game it moved to Oct 23 or typed as a tournament game, the
   game is recorded as si.com-only with the reason and is **not** filled.) The UI marks the row's
   source ("score via si.com").
3. **MaxPreps has the contest but no score** (`score-pending`, contestState 5, dated before today,
   both teams registry teams) and si.com has the same game within ±1 day as Final: **publish
   si.com's score on that contest** (contest id kept, `provenance.scores: 'sblive'`, status
   becomes final, counted). If MaxPreps later posts a score, rules 1, 4 and 5 apply on that run.
   **No level fill in a 1 v 1 league:** when both sides are members of a league whose varsity
   games are decided on 1 v 1s (the EAL) and si.com's score is level, rules 3, 4a and 4b do not
   write it, because si.com does not say who won the 1 v 1s. Rule 3 records a skipped row with the
   note "si.com has a level score, but a varsity EAL game is decided on 1 v 1s and si.com does not say
   who won them, so it is not used." A decisive si.com score is used as for any league.
4. **"Clearly wrong" MaxPreps final** — only these three mechanically detectable cases, each logged
   with a note; si.com's score is published and the MaxPreps value and the reason are recorded in
   `provenance.scoreConflict`:
   - **4a contradictory result:** the two team rows' win/loss flags contradict the row's own score
     (the side with more goals is marked L), or the two rows disagree on the score. A level score
     flagged `W` for one EAL team and `L` for the other is not a contradiction: it is a 1 v 1 win
     (§4).
   - **4b off-schedule date:** the contest matched its official fixture only by the rescheduled
     pass more than 7 days from the official date, while si.com has the same pair as Final within
     ±1 day of the **official** date. The game keeps MaxPreps' date; the note names both.
   - **4c phantom tie:** a MaxPreps "final" 0-0 with both results T, si.com has a decided Final the
     same date for the same pair, **and the league plays no overtime in league play** (PCAL and
     MCAL only; in SCVAL and BVAL a 0-0 tie can be real after the sudden-victory period, so it falls
     to rule 5; the EAL decides a level game on 1 v 1s, so it is never a phantom tie there).
5. **Plain disagreement** (both sources have a score and no rule-4 condition holds): MaxPreps
   stays; the conflict is published on the game page and `/about`, never averaged or silently
   overwritten.
6. **Never from si.com:** division or league membership, `leagueRecord`, `gameTypeLabel`, standings
   order.
7. **Junk-row guards:** si.com rows whose `webPath` does not start with
   `/california/field-hockey/games/` are ignored; duplicates collapse on the si.com game id, then on
   (date, unordered pair) keeping the scored row; rows whose sides do not both resolve by id are
   ignored; rows with a side in the ignored team ids (York, Tamalpais JV, Wilcox, Red Bluff, Red Bluff
   JV, the Educational Outreach Academy placeholder) or a withdrawn name are dropped; statewide name
   collisions (`STATEWIDE_AMBIGUOUS`, §5.3: University, Los Altos, Santa Clara, Davis and seven SoCal
   names) never resolve by name.
8. **Budget:** the statewide daily scoreboard stays the cron default; si.com **team-games pages**
   are fetched only for teams with an eligible item (a past official fixture with no MaxPreps
   contest, a past score-pending contest between two registry teams, or a clearly-wrong final, per
   `eligibleItems`) that the scoreboard did not cover, as a greedy set cover capped at 8 per run;
   items past the cap wait for the next run and are logged.
9. **Transparency:** `/about` lists every si.com-sourced or si.com-overridden score with both
   values and the rule that applied (`#backfills`); the game page shows the source line ("Score
   via High School on SI (si.com)", with both links); a † on the standings row counts it;
   `SourceStatus` rows name each si.com page read.
10. **Supersede and carry-forward:** a MaxPreps contest that later matches a filled fixture wins;
    no `sblive:` game is emitted for it, a score difference becomes an ordinary conflict, and the
    fill's page is the MaxPreps game's from then on: it takes over the fill's slug, and the fill's old id URL
    is one of its aliases, a permanent (308) redirect (`supersededGames`, carried for the rest of the season). A contest new to the claims joins the fixture the fill was published on, so the game keeps its fixture (§4.2). An earlier si.com fill is decided again only by the si.com data that
    covers it (a scoreboard row of the pair near the date, or a team page of either side). Whenever
    this run did not read that data — its page failed (a partial failure is enough), the item was
    past the team-page cap or not planned, `--no-sblive`, nothing was read, or every request failed —
    the si.com claim of it (the game or the override as the last publication showed it) is re-applied
    where still eligible, and each failed page's source row is `stale` (rather than an error) when
    something was carried in its place. When no si.com page was read at all, the previous cross-check is carried
    too, keeping only the rows still true of this run's games (`carryCrossCheck` in `src/ingest/crosscheck/sblive-crosscheck.ts`): a
    conflict whose game is gone or whose MaxPreps score has since changed, an si.com-only row whose
    game is now published or has changed status, and a fill that is no longer eligible all drop out.
    Separately, the step-06 team-feed carry never carries an `sblive:` game, so a fill always goes
    through this rule and is never counted twice.

The never-0-0 rule still holds for every non-final game. On the 2026-10-02 corpus the rules fill
exactly three games, all in PCAL (rule 2: Greenfield at Santa Catalina Sep 4 and Hollister at
Greenfield Sep 30; rule 3: Carmel at Stevenson Sep 29). The regenerated 2026-10-04 snapshot also
has 3 backfilled games, all PCAL, none in the EAL; its two score-pending EAL league games stay
unfilled and are listed as missing results (§1.3a); with `--no-sblive` the PCAL table is level
on points differently (see `docs/LEAGUE-RULES.md`).

### 5.3 si.com identity: id first

si.com team names are not safe keys (statewide collisions, JV teams, renamed schools). The resolver
in `src/ingest/sources/sblive/` identifies each side in this order:

1. the si.com **team id** is in the ignored list → refused (`ignored-team`);
2. the team id equals a registry team's `sbliveTeamId` → that team (`team-id`);
3. the **school id** (from a school-logo URL) equals a registry team's `sbliveSchoolId` → that team
   (`school-id`);
4. the normalized name is `university`, `losaltos`, `santaclara`, `davis`, `westview`, `delnorte`,
   `marina`, `sanmarcos`, `missionvista`, `granitehills` or `southwest` (names shared with other
   schools statewide: §1.2 caveat 9; `STATEWIDE_AMBIGUOUS` in `src/ingest/sources/sblive/identity.ts`) → refused
   (`ambiguous-name`). The last seven come from si.com's team search for the 50 Southern California
   names on 2026-10-06 **[V]**: Westview (ours 458949, San Diego; 464882 is West Los Angeles's, which
   si.com shows playing Sage Creek); Del Norte (ours 458937, San Diego; 458609 is Crescent City's, the
   MaxPreps ghost in `DATA_QUALITY.ghostTeamIds`); Marina (ours 458748, Huntington Beach; 500865 is
   Marina's own, Monterey County, no games); San Marcos (ours 459066; 459073 is Santa Barbara's);
   Mission Vista (ours 464852, Oceanside; 480754 is a second entry whose games page serves si.com's
   index); Granite Hills (ours 458713, El Cajon; 554634 Porterville and 458466 Apple Valley); Southwest
   (583246 is El Centro's, no games; si.com names ours "Southwest SD", 459138, which still resolves
   by name). Every other name returned one team of that name;
5. a name match whose recorded id contradicts an id that **is** present → refused
   (`id-contradicts-name`);
6. a name match → the team (`name`) — usable for the cross-check display only, **never for a
   backfill**;
7. otherwise unknown.

The team id comes from `/teams/{id}-…` on a web path, else a raw id, else the `/uploads/production/
team/{id}-v…/` image path. League slugs used to harvest team pages are never used for membership.

### 5.4 What is dropped on purpose

All three lists are config (`DATA_QUALITY` in `src/catalog/leagues/config/data-quality.ts`, the fixture ledger in `src/domain/corrections/`
and each league's `withdrawnNames`) and everything dropped is published in the snapshot's `dropped` list and on `/about#dropped`.

- **Ghost teams** (`ghostTeamIds`): a MaxPreps team that is not a real team. Del Norte (Crescent
  City) `8396a0d3-8021-458d-b592-a5cb2c4a366d` has no league and team size 0; every contest with
  it is dropped.
- **Excluded contests** (the fixture ledger, §4.1: a fixture's `sources.maxprepsDuplicates`, a second MaxPreps row
  for a game that has one, dropped only while MaxPreps lists that one; the ledger's `rejected` rows, which are no game, and its `standIns`, rows against MaxPreps'
  unnamed opponent): contests named by id with the reason. Two MCAL —
  `5b9ff911-a640-4947-b9fd-8a629e775b33` (Tamalpais vs the Crescent City ghost; duplicates
  Tamalpais vs Del Norte of San Diego) and `5cf5e3df-6e72-4f44-9b8d-e69da30b85c5` (Archie Williams
  at Marin Academy, Aug 18: not on the official schedule; a spurious unscored row); two Palomar
  duplicates, `c7dbdbcc-5f41-4192-b8b2-eb79cca2523a` (Poway vs Fallbrook, Oct 9) and
  `9c027452-e21e-4e47-9eac-d2e800bfb42c` (Mission Vista vs Fallbrook, Oct 30); and two Tournament of
  Champions rows, `0017b5bb-5319-4742-84df-e6585dcb7056` (a second row of Harvard-Westlake 6-0 Temecula
  Valley, Oct 23) and `3702e126-9414-4c0b-a13c-61e78ead2ed9` (Newport Harbor at Glendora's unscored
  Oct 22 row; the game was played Oct 24). Two volleyball tournament matches MaxPreps lists twice, rows created seconds
  apart: `030db3d8-cf56-47ac-afad-122c35db544d` (Balboa vs Sacred Heart Cathedral, Sep 26, never scored) and
  `2423c119-7295-4e4f-886e-791f8e820a63` (The King's Academy vs American, Oct 10). Three games entered a second time
  against another school of the name: field hockey's `e421585f-3ac7-4d82-bb2b-d7d32fda699c` (San Pasqual's Aug 22 draw
  with Bonita of La Verne, under Bonita Vista), and volleyball's `fa4f493b-8bed-426f-a776-6ce07227925f` (Leigh and Mercy
  of Burlingame, Sep 12, under Mercy of San Francisco) and `b60c83d7-aeae-4964-bc06-2fc592106c95` (Gonzales at King
  City, Sep 25, under King City of Missouri). Eight volleyball rows that are no match of the schools they name: five
  scrimmages of Aug 24 and 25 by MaxPreps' own notes, before the first day for matches (`8915986f-ff7f-4f3f-a8e5-16a0c2a64ef0`,
  `26bd5c34-28e4-4f80-8725-31bfa008a5e8`, `2c1b909d-07e2-4e3c-a998-9c92656f4f08`, `bcc209ca-473e-40ab-9693-78e06aa8be34`
  and `22bde033-350a-487b-89ac-866e907d484c`); `ef9fa0ae-dd53-48a1-b660-37e60bd9c8de` (Santa Catalina at St. Francis,
  Sep 12, a slot never played); `9829ee6a-f5cd-4515-ac97-618088b6ee82` (Midland at Oak Grove, Sep 16: the match was Oak
  Grove of Ojai's); and `c6bdaaa6-6275-4cb5-a9eb-6cbfb5984484` (Monta Vista vs Mercy Burlingame, Sep 12, which the
  ledger lists instead as Mercy Burlingame's match with Monte Vista Christian, a reported result).
  Two older field hockey ones: `5c14da41-b4c8-412f-aff3-34c8b454af35` (Presentation at Willow Glen, Aug 31, a
  scrimmage) and `e767ad95-30ad-4777-b1bb-0dac58d9db3f` (Southwest at El Capitan, Oct 30, a third row for a pair that
  played twice). Two boys basketball stand-ins (read 2026-12-24), out while MaxPreps names no opponent:
  `c9979302-9b5f-40c0-afd7-e61bde6c56f0` ("Varsity Opponent" at Silicon Valley International, stored as Jan 1, 1900) and
  `48be38b3-81d2-48b4-876c-6dbf95538a47` (Jefferson's Feb 5 game with South San Francisco, which the ledger lists from
  the PAL's schedule until then). Eight boys basketball rows (read 2026-12-24): three from before the CCS calendar's first game,
  `509d0eeb-c532-415b-9e40-140e72a224c1` (El Camino at Woodside, Nov 18, noted a scrimmage),
  `ed0d0a77-5a73-459d-bc42-5623eb2781d1` and `0a84edba-5bc4-43bb-a330-df45f945f00b` (Los Altos at Woodside and at Gunn, Nov
  16 and 17); `9b16c1f0-4d4e-44f4-8876-df3b173737eb` (Lincoln at Mission, Jan 29, where the AAA has Wallenberg at
  Mission at that hour); and June Jordan's four rows after its two forfeits, `93b2526f-0c39-42fe-bc64-b7d31cf7d171`,
  `f83713ae-95e0-481b-883f-240edbd3406a`, `1c63347a-9ab2-47b4-9658-082b768a1354` and
  `33bd1e7c-8f9d-4262-b302-e7cd034403b8` (Jan 7 to Feb 8), which the AAA's schedule marks as off. An excluded id
  that no longer appears is logged once ("exclusion no longer needed").
- **Phantom duplicates:** two contests for the same pair on the same day inside one division keep
  the better one (final with a score over score-pending over scheduled, then contestType 0, then the
  later MaxPreps modification). Non-league doubleheaders are never touched. Two schools of one division can also meet
  twice at one tournament: two finals typed 2 on both sides, at different start times and with different set scores, are
  two matches, and both are kept (Rancho San Juan and Soledad at Gonzales' volleyball tournament, Sep 19, 2026, both
  2-1 to Soledad). With no set scores on one of the two, or the same ones on both, they are one match.
- **Ignored si.com team ids** (`sbliveIgnoredTeamIds`): `456851` York (PCAL, JV only), `512156`
  Tamalpais JV, `485528` Wilcox (SCVAL, not fielding a team), `490259` Red Bluff (EAL, not fielding
  a varsity team in 2026), `490260` Red Bluff JV, and `635037` Educational Outreach Academy (a
  si.com placeholder carrying Red Bluff's original 2026 EAL fixtures, which si.com marks CANC, all
  without a score; §1.2 caveat 8).
- **Known non-member MaxPreps standings rows** (`maxprepsExtraRows`, per division, `{}` where there
  are none): the EAL's Red Bluff row `4d3da788-bbe2-4ab9-b854-d95aa9786cda`, a 0-0-0 row with no
  games; the Sunset's Bonita and Chaminade rows (listed with the LA independents here); City Eastern's
  Madison row; and Metro South Bay's Santana row. The reported-table step skips each without the
  "unknown school" warning, and a division's count rule is `maxprepsTeamCount +
  maxprepsMissing.length − extra rows = expectedTeams` (EAL 7 + 0 − 1 = 6; Sunset 5 + 5 − 2 = 8).
- **Ignored MaxPreps league id:** `6e1f97d4-5211-4d98-bf59-282cd754bc5c` (the 0-team PCAL sibling
  table, §2).
- **Withdrawn names** (never members): SCVAL — Wilcox and its variants; PCAL — York and its
  variants; EAL — Red Bluff and its variants (Red Bluff High School, Spartans, Union High School); City — Madison
  and its variants; Metro — Santana and its variants. Their fixtures are dropped silently when an official schedule is parsed.

### 5.5 Corpus and `--capture`

Tests and offline runs read a recorded **corpus**: a directory with a `manifest.json` (id,
`fetchedAt`, leagues, and a map from each logical resource such as `maxpreps/schedule/leigh`,
`sblive/scores/2026-09-30` or `scval/pdf-text/de-anza` to a file, or to an HTTP status number that
is served as that error) plus the files. `tests/fixtures/corpus/all-2026-10-02/` is a full run of
the four leagues of that date (SCVAL's schedules and PDF texts are the 2026-09-29 captures,
everything else 2026-10-02) and was **not extended**: under it the EAL is "not fetched in this
run" (frozen, no data), as BVAL, PCAL and MCAL are under the `scval` corpus. `tests/fixtures/corpus/eal-2026-10-04/`
is the EAL's own corpus, captured live with `--capture` (`--leagues eal`, si.com on, CCS, VNN and
the official sources off; `fetchedAt` 2026-10-04T07:19:05.777Z): 19 files for 9 MaxPreps and 9
si.com requests (1 bootstrap, 1 league meta, 1 standings, 6 schedules; 7 si.com scoreboards, for
2026-09-22, 09-24, 09-28, 09-29, 10-01, 10-02 and 10-03; and 2 si.com team-games pages), in which
75 schedule rows become 40 contests and 40 games, 30 of them league games. A replay over it asks for
nothing the capture lacks (no `FixtureMissing`). The pipeline asks only for scoreboard dates on which
MaxPreps or a fixture has a game, so the corpus has no 2026-09-30 scoreboard. It drives
`tests/ingest/pipeline/eal.test.ts`, the EAL view tests and a second copy-honesty pass, and
`tests/support/helpers.ts` exports its name as `EAL_CORPUS`. `tests/fixtures/maxpreps/manifest.json` is the
older SCVAL-only corpus; and `tests/fixtures/corpus/variants/` holds overlays for failure cases
(`pcal-standings-empty`, `bval-meta-wrong-season`, `leland-feed-503`, `mcal-postseason`,
`bval-revised`, `finals-regression`). The `finals-regression` overlay's `previous-snapshot.json` is
**frozen**: it stays a four-league version-2 file, so it keeps exercising the "league added" upgrade
a snapshot written before the EAL went through on load (DESIGN §22.7).

```bash
pnpm fetch-data --fixtures tests/fixtures/corpus/all-2026-10-02 --out /tmp/snap.json
pnpm fetch-data --fixtures tests/fixtures/corpus/all-2026-10-02 --variant tests/fixtures/corpus/variants/leland-feed-503 --dry-run
pnpm fetch-data --capture tests/fixtures/corpus/<new-name>     # live: also records every response
```

`--capture` is a normal live run (the full request budget, all the politeness limits) that wraps
the live transport in a recorder; it is the only way to make a new corpus, and the only reason to
run a live fetch by hand. Tests that assert league-specific values build their snapshot from the
corpus with `corpusSnapshotPath('all-2026-10-02')` (`tests/support/helpers.ts`); tests over the bundled
`data/field-hockey/snapshot.json` assert invariants only, since that file changes every run. An offline run
never touches the network. It writes the snapshot, its meta file and the claims file (§4.2) beside `--out`:
`/tmp/snap.json`, `/tmp/snap.meta.json` and `/tmp/snap.claims.json` for the first command above.

Two fixture directories are provenance, not test input. `tests/fixtures/maxpreps/ghosts/` holds
the two MaxPreps schedule captures (Del Norte of Crescent City and Del Norte of San Diego) behind the
Del Norte (Crescent City) entries in `DATA_QUALITY.ghostTeamIds` (`src/catalog/leagues/config/data-quality.ts`) and among the fixture ledger's duplicate
rows (`src/domain/corrections/field-hockey.ts`): the ghost's one contest, `5b9ff911`, duplicates Tamalpais vs Del Norte (San
Diego), `a05bedf5`. `tests/fixtures/sblive/pcal-1002/` is the research record for the PCAL si.com
fills of 2026-10-02: `fill-candidates.json` (how the pages were captured, the si.com team ids, the
fills, the rows dropped and the cross-check against MaxPreps) and `games-verified.json` (what each
game page shows), with the team and game pages they cite. No test, script or manifest reads these
files except `team-456851-york-falcons.html`, which `tests/ingest/crosscheck/backfill/` parses (York is JV
only, `DATA_QUALITY.sbliveIgnoredTeamIds`). Keep them when fixtures are refreshed.

**Postseason fixtures (2026-10-29/30).** No real 2026 bracket exists yet, so the CCS and San Diego bracket code is
held to 2025's:
- `tests/fixtures/ccs/tournament-2026-10-29-unpublished.html` (111,799 B, the live MaxPreps tournament page captured
  2026-10-29 21:41Z, both divisions `not-published`) and `tests/fixtures/ccs/tournament-403.html` (6,967 B, the WAF
  body the sandbox got on a later request): `tests/ingest/sources/ccs.test.ts` and `tests/ingest/pipeline/ccs-carry.test.ts` read them.
- `tests/fixtures/maxpreps/postseason-2025/sched-los-gatos-2025-ccs.json`: Los Gatos's three 2025 CCS rows
  (`0de6848f` quarterfinal, `84992c1e` semifinal, `e6091e07` final), **transcribed, not captured** (values quoted
  through WebFetch on 2026-10-29; the envelope and row shape copied from the real Davis capture; its `_note` lists
  every transcribed and every nulled field). `sched-davis-2025-super-regional.json` beside it is the two real
  2025-11-01 Super Regional rows of Davis's feed, bytes unchanged. They live in the `postseason-2025/`
  subfolder because `tests/support/helpers.ts allScheduleRows()` sweeps every `sched-*.json` directly under
  `tests/fixtures/maxpreps/` into the SCVAL corpus (293 rows from 15 feeds, pinned).
- `tests/fixtures/ccs/bracket-2025.ts`: the 14 CCS games of `data/field-hockey/prior-season.json` rebuilt with the `game()`
  builder on Nov 7/11/14 2026, with `bracket` and the `ccs` tag, the sixteen 2025 seeds from
  `data/field-hockey/history-brackets-2025-26.json` (`seedsFromHistory`), the Stevenson–Willow Glen 1-1 (`4e75d107`) given Willow
  Glen's W as the history file records, and the finals' venue text from the history sites (`@ Los Altos HS`, `@
  Gilroy HS`). `tests/site/shared/brackets/bracket-model.test.ts`, `tests/site/shared/brackets/playoff-bracket.test.ts` and `tests/site/features/playoffs/playoffs-page.test.ts`
  use it.
- `tests/fixtures/sds/brackets-2025.ts`: the 2025 San Diego brackets as an owner file (`seedsFromHistory('sds')`,
  window Nov 2–15 2025), the 26 SDS playoff rows of `data/field-hockey/prior-season.json` rebuilt with `game()` and tagged
  `section-playoffs` (three level rows given the W/L the sheet's winners imply) and a synthetic Helix 2-1 Granite
  Hills play-in (not on MaxPreps). 26 of the 30 bracket games have a MaxPreps row, so the join is asserted only
  where one exists. `tests/domain/postseason/sds-bracket.test.ts` and `tests/site/shared/brackets/sds-bracket.test.ts` use it.

### 5.6 Playoff polling from Oct 25

Before the CCS poll window, the postseason sections render from the by-laws-derived dates and each
league's ladder, with no polling. From `CCS.pollFrom` (Oct 25, before BVAL's last league games on
Oct 30, its Oct 31 play-in and the Nov 2 entries deadline) every run fetches the CCS `?print=ical`
calendar (match the `"CCS Semfinals"` typo; `confirmKeyDates` also compares each round's site words with
the config) and reads the MaxPreps tournament page division by division (`readTournamentPage`, §1.4: an
unrecognised page is not read and the previous bracket state is carried), and the team
`schedule-calculated` calls read the bracket fields into `Game.bracket` (verified on 2025 rows read
2026-10-29, §1.4; `bracketGameIndex` is 0 and unused). Re-derive the CCS CloudFront PDF URLs each time;
never poll the CCS bracket page itself expecting data.

**Cadence (observed 2026-10-29).** There is no extra run on game days: the two crons (`0 14 * 8-11 *` and
`0 5 * 8-11 *`, 7 AM and 10 PM Pacific during PDT, 6 AM and 9 PM after Nov 1) are the only schedule, and
GitHub started them late every day of Oct 21–29 (the git log of `data/field-hockey/snapshot.meta.json`: the 05:00 UTC run
4.2–6.2 h late, the 14:00 UTC run 3.2–5.7 h late). In PST that is about 1–3 AM and 9–11:45 AM Pacific, so
nothing lands between about noon and 1 AM: a game played in the afternoon or evening is first on the site
the next night or morning, the Nov 2 1 PM seeding is first detectable on the early Nov 3 run, and fan copy
says "after the next update", never "that evening". Extra Nov 2–15 runs are an owner decision, not made
(`tests/operations/workflows/` does not pin the cron).

**MCAL has no section playoff**: its tournament (play-in Fri Oct 23 if needed, quarterfinals Mon Oct 26,
semifinals Wed Oct 28, final Fri Oct 30 at Tamalpais) is read from MaxPreps games dated on or after Oct 23
between MCAL teams. **The EAL's Super Regional (Oct 30-31) is not polled either**: no source is read for it
and the site draws no bracket (§1.4). A game between two EAL teams on or after 2026-10-30, or typed
`contestType` 4 between them, is tagged `league-postseason` and never counts in the league table. 2025's two
Super Regional rows (Nov 1 2025, `contestType` 5 and `homeAwayType` 2 on both sides, the round in
`contest.location`, the all-zero tournament id, entered the day after; a real capture in
`tests/fixtures/maxpreps/postseason-2025/`) are what the window and the `/playoffs#eal` results list are
tested against. **The San Diego Section's brackets are not polled**: the owner transcribes the published sheet
into `data/field-hockey/sds-brackets-2026.json` (§1.4), and the Section's playoff games arrive in the team feeds like any
other, tagged `section-playoffs` from Nov 2. The sheet's RESULTS are read every run from Nov 2 (three CSV tabs,
§1.4 "as a results source"), for the games MaxPreps lacks or has no score for.
