# TM2Sign captures (NCVA events, 2026-12-06 and 2026-12-12)

Eighteen answers of TM2Sign's public API (`https://tm2sign.com/api/public/`), the input of
`tests/ingest/sources/tm2sign/normalize.test.ts` (DATA-SOURCES §1.18); the two made-up files at the end are
`tests/scripts/fetch-club-rosters-ncva.test.ts`'s. Each address was read once, on 2026-12-06 between 13:18 and 13:19
UTC, one request at a time with starts 1.2 s apart, under a generic client name, through
`src/ingest/sources/tm2sign/requests.ts`'s own addresses and `tm2signJson`. The events are the 2026 Power League (2136), the
2026 Premier League (2164) and the 2027 Power League (2585, not yet played). Each file is named for its call, its
ids and the minute (UTC) it was read, and holds the answer re-serialized on one line, trimmed by deleting whole
rows: every kept row is as received, but for the keys removed below.

- `event-2136-2026-12-06T1318Z.json`: `events/2136`, whole. Its `schedulerEventProfile.is_result_lookup_public_view_enabled`
  is true.
- `event-2585-2026-12-06T1318Z.json`: `events/2585`, whole. The flag is false (the 2027 league, not yet played).
- `events-11-p2-2026-12-06T1318Z.json`: `events?filter[company_id]=11&limit=100&page=2`, an envelope (page 2 of 2,
  122 events, 100 to a page); 2 of its 22 rows kept, 2585 and 2587. A list row has no `schedulerEventProfile`
  key at all, and carries `venues` (with each site's city), which `events/<id>` does not.
- `event-divisions-2136-2026-12-06T1318Z.json`: `event-divisions?filter[event_id]=2136`, a bare array, whole
  (9 age groups).
- `scheduler-rounds-10252-2026-12-06T1318Z.json`: `scheduler-rounds?filter[event_division_id]=10252`, a bare
  array, whole (the 16s' 8 rounds; 20924, 21180 and 21181 are standings rounds).
- `scheduler-groups-2136-p1-2026-12-06T1318Z.json`: `scheduler-groups?filter[event_id]=2136&page=1`, an envelope
  (page 1 of 17, 322 groups, 20 to a page); its first 3 rows kept.
- `scheduler-pool-brackets-2136-10258-2026-12-06T1318Z.json`:
  `scheduler-pool-brackets?filter[event_id]=2136&filter[event_division_id]=10258`, no `page`: a bare array of
  every row (100, the 11s'); 3 kept: pool `11R1G1P1` (176504), pool `11R2G1P1` (176516) and bracket `11R1G1B1`
  (178075).
- `scheduler-pool-brackets-2136-10258-p1-2026-12-06T1319Z.json`: the same with `&page=1`, an envelope (page 1 of
  5, 100 rows, 20 to a page); its first 2 rows kept.
- `scheduler-matches-2136-p1-2026-12-06T1319Z.json`: `scheduler-matches?filter[event_id]=2136&page=1`, an
  envelope (page 1 of 89, 8,896 matches, 100 to a page); 7 of its 100 rows kept: the three of pool 176504
  (801258-801260), the two of bracket 178075 on the page (807146, 2-1 in three sets, and 807147), 801294 (a
  second-round pool match whose seats carry tracking labels) and 801295 (25-0, 25-4).
- `scheduler-matches-2136-date-p5-2026-12-06T1319Z.json`:
  `scheduler-matches?filter[event_id]=2136&filter[date]=2026-01-31&page=5`, an envelope (page 5 of 5, 412
  matches, `next_page_url` null); 2 of its 12 rows kept.
- `scheduler-matches-2136-date-p6-2026-12-06T1319Z.json`: the same with `&page=6`, a page past the last, whole:
  `data` is empty, `last_page` and `total` as on page 5.
- `scheduler-matches-2164-p1-2026-12-06T1319Z.json`: `scheduler-matches?filter[event_id]=2164&page=1`, an
  envelope (page 1 of 30, 2,911 matches); 2 of its 100 rows kept: 817998 (2-1 in three sets) and 818038 (a
  bracket match not played: no winner, loser, set counts or points).
- `scheduler-matches-2164-824778-2026-12-06T1319Z.json`:
  `scheduler-matches?filter[event_id]=2164&filter[id]=824778&page=1`, an envelope of the one row (`filter[id]`
  narrows the list): 824778, 3-0 in three sets all played (`scheduler_scoring_method_id` 2), its seats'
  tracking labels the string `Unavailable`, which `normalize` reads as no label. The module builds no `filter[id]` address (no call of the plan's
  needs one); the capture put the filter in before the page.
- `scheduler-courts-2136-p2-2026-12-06T1319Z.json`: `scheduler-courts?filter[event_id]=2136&page=2`, an envelope
  (page 2 of 12, 236 courts, 20 to a page); 3 of its 20 rows kept: 32892 and 32893 (the kept 2136 matches'
  courts, at the San Mateo Event Center) and 33161, of another site (Cal Expo).
- `scheduler-teams-2136-2026-12-06T1319Z.json`: `scheduler-teams?filter[event_id]=2136`, no `page` (the roster
  fetch's own call): a bare array of every row (889); 10 kept: the seven teams of the kept 2136 matches (both
  seats and the work teams), one USAV code on two rows (`G17805EL1NC`: 246343 in 17 Championship and 254773 in
  18/17 League) and one row with no code (256808).
- `scheduler-teams-2136-p1-2026-12-06T1319Z.json`: the same with `&page=1`, an envelope (page 1 of 45, 889
  teams, 20 to a page); its first 2 rows kept.
- `scheduler-teams-2164-p22-2026-12-06T1319Z.json`: `scheduler-teams?filter[event_id]=2164&page=22`, an envelope
  (page 22 of 22, 427 teams); 2 of its 7 rows kept, 271806 and 271807, neither with a code, a region, a state, a
  `club_team_id` or an `event_registration_id`.
- `league-standings-10252-2026-12-06T1319Z.json`: `event-divisions/10252/league-standings`, a bare array (the
  16s' 128 teams); 3 kept: 246390 (place 1, 1341.75, a round of 441.75), 248400 (place 2) and 246624 (place 30,
  with no entry for round 21480).

Removed before anything was written: the four officials' slots of every match (`officials_position_one_id`,
`officials_position_one_user_id`, `officials_position_two_id`, `officials_position_two_user_id`) and each
event's `stripe_account_id`, deleted from the answer in memory wherever they occurred. No other key of these
answers names an official, a staff member, a phone number, a user id or a person's name
(`tests/ingest/sources/tm2sign/normalize.test.ts` scans every key). No roster was captured: a roster names players and staff, so its
reader is tested on one made up in the test. Only team rows with no free-text note (`general_note`,
`final_finish_note`) were kept. An envelope keeps its own `current_page`, `last_page`, `per_page`, `total`,
`from`, `to` and addresses as received, so its `data` is shorter than they say.

The shapes they cover: a first-round pool, a later-round pool and the bracket between them, with the tracking
labels a bracket is drawn from (on bracket matches and on a later-round pool match); a 0 that is a score; a 2-0,
a 2-1 and a 3-0 of three sets all played; an unplayed match; one USAV code on two rows; a team with no code; a
fractional league score and a round a team did not play; a last page and the page past it; the public flag on
and off; the envelope's `next_page_url`, `first_page_url` and `path`, which drop the filters. No capture holds a
fourth set: no match of events 2136, 2147 or 2164 has one (`filter[not_null]=position_one_score_four` counts 0
in each, DATA-SOURCES §1.18), so sets four and five are tested on an edited copy.

## The roster fetch's answers (made up)

`roster-fetch-upstream.json` and `roster-fetch-expected.json` are not captures: no team, club or person in them
is real. `tests/scripts/fetch-club-rosters-ncva.test.ts` drives `scripts/refresh/fetch-club-rosters-ncva.mjs` with them and
holds it to the bytes it wrote before it moved onto `src/ingest/sources/http.ts`'s `HttpClient` (2026-12-06), as changed
on 2026-12-13, when the fetch began to keep the 2026 league's 18s for their teams' pages (below), and again that
day, when those 18s began to be compared on the classes of 2027 and 2028, the players who played up on them.

- `roster-fetch-upstream.json`: `clock` (the time the run is stamped with), `previous` (the file the run starts
  from: its `clubSlugs`, which are carried over) and `responses` (an address → the body TM2Sign would answer).
  Nine addresses, in the source's shapes: the unpaged team list of 2136, ten rows in the real key set and out of
  id order (three kept NC teams, 9001, 9003 and 9009; 9002 with no region, of a club that has NC teams, kept;
  9007, a second row of 9001's `club_team_id`, read once; 9004 of another region; 9005 an 18s of the 2026
  league, kept since 2026-12-13, on the classes of 2027 and 2028; 9006 with no code; 9008 with an empty region, of a club with no NC
  team; 9010 a boys' code); those five teams' rosters (a name with spaces to trim, a blank row, a null first name, a `staff` entry, an empty
  roster and one of staff only, its `players` an empty list; the old script was run while that answer had no
  `players` key, which it read as an empty team, and the moved fetch refuses such an answer as not a roster); the
  unpaged list of 2585 (9101 a 14s, 9102 an 18s, 9103 a 13s) and
  its two kept teams' rosters.
- `roster-fetch-expected.json`: what the script wrote from those answers as it stood before the move (last
  changed in 660f7a2; run with plain node and its own `fetch` loop): `fetch` answered each address from
  `responses` (404 elsewhere), the clock was held at `clock`, and a file holding `previous` stood where it
  writes. It asked for the eight addresses in the order the test lists, and its file passed
  `ClubRostersFileSchema`: 6 teams, 5 players, 3 empty teams. Since 2026-12-13 the file is that one as the fetch
  writes it now, from the same answers and 9005's roster (two made-up players and a staff entry): the 18s team
  added with `classYears: []`, two notes reworded, the 2136 line's and the file's counts one team and two players
  higher (7 teams, 7 players, 3 empty teams), and nothing else changed.

## The event fetch's whole read (2026-12-12)

`whole-read-2136-2026-12-12T0615Z.json` is the first whole read of the 2026 Power League (2136), in the shape of
`scripts/refresh/fetch-ncva.ts`'s `--capture` file and cut down: `readAt` (the instant the read began) and `answers`, each
an address and the body as `tm2signJson` parsed it, in the order asked. The read was the fetch's own reader
(`src/ingest/ncva/ncva-read.ts`), one request a second under the project's own client name (252 requests, 06:15 to
06:19 UTC); `tests/scripts/fetch-ncva.test.ts`,
`tests/domain/club-season/ncva-schema.test.ts` and `tests/support/ncva-fixture.ts` replay it. 25 answers are kept, of five age groups: the
14s (10254), 18 Championship (10251) and 18/17 League (11649), with their matches; the 13s (10255), which the
archive entry keeps since 2026-12-12, and the 12s (10257), which it does not, whose rounds, standings, pools and
matches are answered empty, so the 13s' team rows are read with no match of theirs and a test that widens the
ages to the 12s reads them without a request. Trimmed by deleting whole rows, as above:

- `events/2136` whole; `event-divisions` the five age groups named.
- The kept age groups' rounds whole (3, 8 and 6); their standings the rows of the kept teams (3, 20, 3).
- Pools and brackets of the kept matches (9) and the groups of every kept round (63); the 10 courts the kept
  matches are played on.
- 19 matches: every match of pools 182043, 182017, 182571, 191601 and 180228, plus 907100 (a 14s bracket match
  never played: seated, no score), 908167 (its work team, 249271, a 13s row), 826383 (a forfeit, recorded as
  25-0, 25-0) and 836825 (one set, scoring method 4).
- 32 team rows: those the kept matches and standings name, and the four shapes of one code on two rows of one
  age group: `G18MANGO1NC` (254662 and 265229 in 18 Championship, the first with no `club_team_id`, and 254790
  in 18/17 League: one team), `G14TUCVBNC` (257024 and 257026, two different `club_team_id`s: two teams),
  `G12VVIBE3NC` (256845 and 256846, one `club_team_id`, two names: one team) and Danville's 13s (258001
  `G13DANVB1NC` and 258110 `G13DANVC1NC`, two codes on one `club_team_id`: two teams); 256808 has no code.

Unlike the captures above, every envelope here is rewritten to the rows kept: `total` and `to` are the kept
count and `last_page` is 1 (`per_page` and the `links` as received), so the reader sees one whole page. The
officials' slots and `stripe_account_id` are removed as above, no kept team row carries a free-text note, and
no roster was read.
