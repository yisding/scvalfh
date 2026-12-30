# Data sources: rosters, clubs, commitments, stats and the registry (§1.1j-§1.1m)

**(j) Team rosters** — `GET https://www.maxpreps.com/<teamCanonicalUrl path>/roster/` (HTML; captured
and verified 2026-10-02). There is **no ghost-API roster endpoint**: `gatewayweb/react/team-roster/v1`,
`roster/v1` and `team-roster/v2` all 404 **[V]**. The page's `__NEXT_DATA__` → `props.pageProps` (since MaxPreps moved
the page to the Next.js App Router, found 2026-12-12, there is no `__NEXT_DATA__`; the same object is the `pageProps` prop
of the page wrapper's element in the flight stream, `self.__next_f`, read by `flightRosterNextData`) carries
`countData {teamId, sportSeasonId, athleteCount, staffCount}`, `schoolId`, `canonicalUrl` and
`athleteData`: an array of **38-element positional arrays** (37 until MaxPreps added `isClaimed`, between
2026-11-10 and 2026-11-12), one per athlete — the same tuple encoding
as the schedule page (1.1i), so it is pinned behind an adapter with loud assertions
(`src/ingest/sources/maxpreps/roster.ts`, written by `scripts/refresh/fetch-rosters.ts` to `data/field-hockey/rosters.json`).

**Scope: every registry team, all nine leagues and the five independents (102).** The roster page is the same page for a team
of any league, so `scripts/refresh/fetch-rosters.ts` walks the whole registry (`TEAMS`), and
`data/field-hockey/rosters.json` (`src/domain/players/roster-capture-schema.ts`) holds exactly one entry per team, in registry order,
each carrying its registry id and division. Everything below that says "captured 2026-10-02" was
verified on the 15 SCVAL pages, the only ones captured then. All 43 pages of the four earlier
leagues were then read live on 2026-10-03 with the same adapter, unchanged: 37 teams ok (745
players), 6 empty (Del Mar, Silver Creek, Sobrato, Monterey, Santa Catalina, Marin Academy:
MaxPreps' own athleteCount is 0), 0 failed, and SCVAL's rows were identical to the 2026-10-02 ones.
The six EAL pages were read on 2026-10-04 (`fetchedAt` 2026-10-04T06:07:08.874Z) with the adapter
unchanged: 5 teams ok (95 players: Bella Vista 19, Chico 20, Davis 19, Lassen 15, Pleasant Valley
22), 1 empty (Corning: `athleteCount` 0, `staffCount` 2), 0 failed, and 7 soft-deleted rows dropped
(Davis 2, Lassen 4, Pleasant Valley 1). The file then held 49 teams and 840 players (538 with a
grade, 47 captains). Seven of the 28 new pages are kept as fixtures
(`tests/fixtures/maxpreps/{roster-leigh,roster-greenfield,roster-del-mar,roster-stevenson,roster-monterey,roster-university-sf,roster-marin-catholic}.html`, tested by `tests/domain/players/rosters-other-leagues.test.ts`). The adapter throws
on any positional drift (a failed team keeps its previous rows or is `error`, never a guessed row).
A team's `status` says what its `players[]` are: `ok` (read this run), `empty` (page read, MaxPreps
lists nobody), `carried-forward` (this run failed; the previous file's rows, with their own
`fetchedAt`), `error` (failed, nothing to carry) or `pending` (no run has covered the team: nothing
fetched, nothing claimed). `pending` is the honest placeholder the file was seeded with for BVAL,
PCAL and MCAL (and what `--leagues` leaves for a team the file has no row for) until a run read
them; the team page says "has not been collected yet" for it.

`pnpm fetch-rosters --leagues bval,mcal` was run again on 2026-10-07 (21 teams, 0 failed): Marin Academy, empty on
2026-10-03, now lists 18 players with grades (they agree with the school's own first-name-and-initial list; the overlay
note says how); Westmont added Kaylee True, Lexi True and Savannah Murdoch; Tamalpais dropped Layla Goldstein, renamed
Margaret "maggie" Maher to Maggie Maher and swapped Tashi Perkins' and Lauren Townsend's numbers (11 and 20). Nothing
else changed in either league. The 21 added rows were swept the same day for school sources, recruiting profiles, clubs
and commitments (see the overlay's, `data/field-hockey/clubs.json`'s and `data/field-hockey/commits.json`'s (gone; now
`data/commitments.json`) notes): two NCSA profiles (Kaylee and Lexi True), one club tie (Kaylee True to Fly FHC), no
commitment, and a grade conflict for Julia Foulke, whom MaxPreps' 2026-27 roster calls a senior while the school's list
and MaxPreps' own earlier rosters put her in the class of 2028 (MaxPreps kept at first, as the overlay rule says; the
school's class is shown since 2026-12-24, marked `preferred`). A read of the
other leagues the same day (not written) found no player added, removed or changed. The file holds 1,702 players on 88
of the 102 teams.

The previous file is salvaged row by row (`readPreviousFile` in `src/ingest/team-files/team-scope.ts`): each row is
held to the team schema on its own, and a row that no longer validates (a slug gone from the
registry, a changed id or division, a broken status, or two rows claiming one team) is dropped and
named in the log. That team alone has nothing to keep: it is `pending` if the run does not cover it
(its league line says so, and the run exits 1) and `error` if the run covers it and the fetch
fails. A previous file from another season is ignored as if absent: last season's rows are never
kept or carried forward. A previous file that is not JSON (or has no `teams[]`) stops the run: exit
1, nothing written. A file with fewer teams than the registry (the 15-team file this one grew from)
still counts; the teams it lacks are pending.

Failures are scoped to the team, and `--leagues scval,bval` scopes a run to leagues as
`fetch-data --leagues` does: a league outside the run keeps the previous file's valid rows as they
were, and one league's pages failing never stops another's from being read and written. The exit
code is 1 when a team the run covered failed, or when a team outside the run lost its previous row
(it is pending now), so a scheduler notices either; the file is written regardless.
`--capture <dir>` saves every page read as `<dir>/roster-<slug>.html`, the fixture layout
`--fixtures` and `tests/fixtures/maxpreps` use.

The column names are MaxPreps' own **[V]**: the roster page component does
`deserializeArray(GSSP_ROSTER_SERIALIZE_KEYS, athleteData)` with `obj[KEYS[i]] = row[i]`. KEYS, verbatim, as
recovered 2026-11-13 from build `9db88398-95010d6e` (`asset.maxpreps.io/_next/static/chunks/0fl_-9l0zjx0n.js`, one
of the scripts the roster page loads; `_buildManifest.js` → `/team/roster` names only a loader stub now):

```
 0 linkedAthlete       8 jersey            16 isCaptain          24 hasPhoto           32 canonicalUrl
 1 linkedParents       9 heightInches      17 isDeleted          25 rosterId           33 formattedPositions
 2 canStartChat       10 heightFeet        18 photoUrl           26 schoolId           34 formattedName
 3 accountInformation 11 weight            19 secondaryPhotoUrl  27 sportSeasonId      35 formattedHeight
 4 athleteId          12 position1         20 weightClass        28 sportSeasonName    36 calculatedHeight
 5 firstName          13 position2         21 isPlayerOfTheGame  29 careerProfileId    37 formattedClassYear
 6 lastName           14 position3         22 isFemale           30 isClaimed
 7 classYear          15 hasStats          23 bio                31 createdOn
```

**`isClaimed` (index 30) is new.** Build `77480dfe-046b5bf4` (chunk `1x2mehrsrg-g8.js`, recovered 2026-10-02)
had the other 37 keys in the same order; every capture in `tests/fixtures/maxpreps` is in that layout. By
2026-11-12 every roster read failed the row-length check, as designed, until the new list was recovered. A
claimed row renders a "Claimed profile" badge after the player's name (an icon and a visually hidden
`<span> Claimed profile</span>` inside the name link), which the table reader cuts from the name and
holds to `isClaimed`. The adapter reads a row with the list of its own length (`ROSTER_LAYOUTS`: 38, or the
2026-10 37) and throws on any other, or on a page mixing them; in the 38 layout `isClaimed` must be a
boolean, which pins the shift. `tests/fixtures/maxpreps/roster-layout-2026-11-st-ignatius.html` is a capture in
the current layout (St. Ignatius field hockey, 23 players, read 2026-11-13).

Gotchas, all **[V]** on the 2026-10-02 captures (342 rows, 16 teams):
- `isDeleted` rows are soft-deleted: the public table hides them (`useRosterAthletes` →
  `.filter(a => !a.isDeleted)`) and `athleteCount` excludes them. **Drop them first.** One exists
  (Santa Clara: 17 rows, 16 shown).
- **Stat-entry placeholders** (girls volleyball, 2026-10; `src/domain/names/placeholder-name.ts`): when a stat
  keeper enters a match for a number not on the roster, MaxPreps creates an athlete for it on the spot —
  `firstName` null, `lastName` `"Player #4"`, no grade or position, a career page of its own
  (`/athletes/player-4/`) — and it shows on the roster. MaxPreps builds `formattedName` as
  `${firstName} ${lastName}`, so it and the table both print **`"null Player #4"`**. The cross-check runs
  on that spelling; then `parseRosterPage` drops the "null", keeps the row as `"Player #4"` and names it
  in a warning, and its stat lines join to it as any row's do. Where another source ties a name to the
  number, `data/field-hockey/rosters-enrichment.json` fills it (`name`), as it fills any blank; an unnamed one never
  becomes a registry player (the number may be anyone's). Seven teams had them on
  2026-11-14 (Mitty, Milpitas, Gilroy, St. Ignatius, King's Academy, Castilleja, Priory: 27 rows).
  A search that day (school sites, MaxPreps' JV, freshman and earlier rosters and box scores, Hudl, news)
  named two: Gilroy's #11 Anjelica Llamas and #12 Grace Gnagne, from the team's own Hudl roster (overlay
  kind `hudl`). The others stay "Player #N"; each team's overlay `notes` say what was looked at and which
  candidates were left out (a JV player with the same number is not evidence she played varsity, and
  St. Ignatius' #20 is very likely a rostered player's old number). The stats read API shows a found name
  on the stat lines and box scores too. `tests/fixtures/maxpreps/roster-volleyball-2026-11-mitty.html` is
  Mitty's page with five.
- `classYear` is the grade (9–12 here; 5–8 exist for middle school), `formattedClassYear` its label
  (`Fr.`/`So.`/`Jr.`/`Sr.`, `""` when blank; the table prints `-`). `jersey` is a **string** (`"00"`,
  `"21/88"` occur). Position is `position1..3` joined with `", "` = `formattedPositions` (e.g. `F, M`).
  Height is `heightFeet`'`heightInches`" (table: `5'7"`; `formattedHeight` has a space: `5' 7"`;
  `calculatedHeight` is total inches). `isCaptain` renders the Captain badge. `createdOn` is when the
  row was created — there is no modified stamp. `isFemale` is `false` on every girls' row: meaningless.
- Ids: `athleteId` and `rosterId` are **per-season**; `careerProfileId` is the stable person id, and
  the `?careerid=` in `canonicalUrl` is its short form. `schoolId` == `countData.teamId` == the
  team GUID. `sportSeasonId` is the season assertion.
- The server-rendered `<table>` (`#`, `Player`, `Grade`, `Position`, `Height`; the Player cell is an
  `a.name` link to `canonicalUrl`) is the human-facing rendering of the same rows and is the
  cross-check: `parseRosterPage` throws on any disagreement. **Match rows by career link, not
  order** — the table sorts by jersey with blanks first, so its order differs from `athleteData`'s
  on some teams (Mitty).
- Coverage is whatever the coach entered. 2026-10-02: 5 programs publish grade + position + number
  (St. Ignatius, Saint Francis, Fremont, Mitty, Palo Alto), 3 publish grade + number only (Valley
  Christian, Presentation, Monta Vista), 7 publish names only (Cupertino, Homestead, Los Altos, Los
  Gatos — 58 names, likely the whole program — Lynbrook, Santa Clara, Saratoga), Wilcox published
  nothing (`athleteCount 0`, no table) and has since been dropped from the registry as not fielding
  a team. Only Saint Francis (25) and one Palo Alto row carry a height.
  `staffCount` is non-zero on most pages but the coaches are **not** in `pageProps` (they load
  client-side on `/team/staff`; untested).
- Budget: one 180–340 KB page per team, 102 requests (99 before the independents joined; 49 before the Southern California leagues joined; 43 before the EAL; 15 for SCVAL alone,
  `--leagues scval`), at
  the primary client's courtesy ceiling (≤3 concurrent, ≥500 ms between starts). Not in the
  twice-daily cron — rosters change a few times a season; run `pnpm fetch-rosters` by hand or
  weekly.

**si.com rosters (`.../teams/{id}-{slug}/players`, react class `teamPlayers/Index`)** were captured
alongside and **rejected as a source**: `query.team.teamPlayers.nodes[]` carries names only (no
jersey/position/class on any node for any SCVAL team), is paginated 24 at a time with a client-side
"load more" that the `?page=`/`?after=` query forms do not drive, 404s for Valley Christian, and on
several teams lists a **different set of names** from MaxPreps: the paginated lists for St.
Ignatius, Fremont, Palo Alto and Wilcox include male-typical names (0/24, 0/24, 3/24 overlap), and
Saint Francis's 24 names are exactly the school's **2025-26** roster. Useful only as a name
cross-check (17/17 for Los Altos, 13/13 for Cupertino).

**Beyond MaxPreps — school athletics sites (`data/field-hockey/rosters-enrichment.json`).** The overlay has one
entry per registry team (102); a record joins its row on `slug + athleteId` under the row's `fullName`, else the row
its `playerId`'s person is on (`src/ingest/player-registry/overlay-join.ts`, since 2026-12-05); its rules below hold for every league.
SCVAL was swept on 2026-10-02 and BVAL, PCAL and MCAL on 2026-10-03 (the second sweep's tables
follow the SCVAL one). The six EAL entries, added 2026-10-04, hold **recruiting profiles only** (the
"Players' own recruiting pages" sweep below, run the same day): no coaches or sources, and each
team's note says the school-athletics roster sweep has still not been done. They fill no MaxPreps
field, and a team page says nothing about other sources (`otherRosters` is absent, "not checked").
The 53 Southern California entries, swept 2026-10-06, are the same: recruiting profiles only. On the 2026-10-04 MaxPreps rows alone, the EAL's 95 players have 95 grades and
95 numbers, 56 positions and 7 heights. What a team page with no MaxPreps players says about other sources is
recorded per team, not inferred: `otherRosters` (validated in `src/store/players/rosters.ts`) is `none` (looked,
no current roster anywhere: Del Mar, Sobrato and, since 2026-12-22, San Pasqual, Chaparral and El
Capitan), `partial` (a source lists current players in a form that cannot be joined, or only a few of them, with a
link: Marin Academy's school page, 18 players as first name, last initial and class year; since 2026-12-22 Silver
Creek's three on the league's all-league list), `listed` (a source publishes the whole
current varsity list with full names, transcribed as written into `players`, each `{firstName, lastName,
position}` with the source's own position text or null) or, when absent, not checked.
Only `none` lets the page say "no other public source we checked has a current roster". A `listed`
list is shown, in the source's order and under its `summary` and link, only while MaxPreps lists nobody
for the team; it has no athleteId, so it joins no club, commitment, profile or stat, and it is not in
`data/players.json`. Two since 2026-11-26, both **[V]** that day, each read twice: Marina
(https://www.marinavikingsathletics.org/varsity/field-hockey/roster, the school's athletics site with
the year on 2026-27 and level Varsity: 20 names, no number, grade or position; the 2025-26 view is empty)
and Newport Harbor (http://newportharborfieldhockey.com/?page_id=193, the team's site the school's
athletics page links, http only: "2026 Varsity Team", 20 names as "Last, First", two marked GK; posted
2026-08-01 as the preseason list). The same day's search found nothing current outside MaxPreps for the
other ten empty field hockey teams (school sites, Hudl, league all-league lists, local and school papers),
and school-paper game stories naming 14 Fountain Valley and 3 Bonita Vista players, too few to stand for a
roster and not recorded; those ten entries were unchanged that day. Since 2026-12-22 five of the ten have a list this
site put together (`assembledHere`): Fountain Valley 14, Bonita Vista 11, Fallbrook 10, Monterey 8, Santa Catalina 6 (the bullet "Partial
lists for field hockey" below). A `listed` player may carry `profiles` (the same
PlayerProfileSchema, at most one per platform and sport, never a MaxPreps page). With no grade to check a class
year against, a page is linked only when it names the player and the school; the 2026-11-26 sweep linked 15 for
13 of the 40 (rosters-enrichment.json, its last file note). A listed player's club tie is a membership like any
other (§1.1j2, "Listed players' ties"): Anna Schwab and Kate Shepherd, both VCRD. Since 2026-12-05 a `listed` list is
the team's roster while MaxPreps lists nobody (its *list of record*: [The rosters the pages read](../people/rosters.md#rosters)), each
player an ordinary roster row, and a listed player may carry the number, grade, height and captain's mark her list
gives. A person may also name the school's list as a team's list of record while MaxPreps does list the team
(`listOfRecord`, with its `basis`), where MaxPreps' roster is the worse one; no field hockey team has it ([The rosters the pages read](../people/rosters.md#rosters), names the
four in the other builds). The
coaches and sources found for such a team still show under its empty state. Where a coach left
MaxPreps blank, the school's own public roster often is not. A one-off sweep on 2026-10-02 (16
teams; official athletics sites, one roster PDF, two school papers, MaxPreps career and JV pages)
found these for SCVAL, all **[V]** against the page on that date:

| School | Source | Publishes |
|---|---|---|
| St. Ignatius | `siwildcats.com/sports/field-hockey/roster` (Sidearm) | grade, **height**, number; no position; +1 manager |
| Saint Francis | `sfhsathletics.com/sports/field-hockey/roster` (Sidearm) | grade, position (`M/D`-style), height, number — agrees with MaxPreps 25/25 |
| Valley Christian | `gowarriors.net/sports/field-hockey/roster` (Sidearm) | number only (29 of MaxPreps' 30) |
| Cupertino | `chs.fuhsd.org/student-life/athletics/fall-sports/field-hockey` (Finalsite) | varsity **and** JV lists with grade; no number/position |
| Los Gatos | `losgatosathletics.org/sport/field%20hockey/girls/?tab=roster` (VNN; JV via `/sport/RefreshRosterAthleteStyle2ViewComponent/{teamId}?schoolYear=`) | varsity 27 + JV 33 with grade — proves MaxPreps' 58-name "varsity" page is the whole program |
| Presentation | `presentationhs.org/…/26-27_Rosters/2026-27_Field_Hockey_Roster.pdf` | number + graduation year (→ grade); no position |
| Santa Clara | `schsathletics.com/varsity/field-hockey/roster` (Home Campus) | grade; no number/position |
| Saratoga | `shs-athletics.com/varsity/field-hockey/roster` + `/player/<slug>/` (Home Campus) | names; grade only on the per-player profile ("Grade N", **not season-dated** — one was stale) |
| Lynbrook | `lynbrookvikings.com/varsity/field-hockey/roster/` + `/player/<slug>/` (Home Campus) | names; grade on the profile; a profile-level position for 4 |
| Monta Vista | `matadorathletics.org/varsity/field-hockey/roster` + `/player/<slug>/` (Home Campus) | names; grade (agrees with MaxPreps 16/16); a number that **differs from MaxPreps for 6 of 16** |
| Los Altos | `lahs.mvla.net/field-hockey` | coaches only — no roster anywhere; `lahstalon.org` previews name 4 seniors |
| Homestead | `homesteadmustangs.com/sport/girls-field-hockey/roster?team=…&year=2026-2027` (PlayOn) | "No roster" for both levels; MaxPreps' JV page carries one varsity player's grade |
| Palo Alto | `palyathletics.com/sport/field%20hockey/girls/?tab=roster` (VNN) | names only; `palyvoice.com` preview names the captain |
| Fremont, Mitty | not sought | MaxPreps already complete bar height |
| Wilcox | `wilcox.santaclarausd.org/athletics` | field hockey absent from the fall sports list; no roster anywhere (not fielding a team; since dropped from the registry and both roster files) |

**BVAL, PCAL and MCAL, swept 2026-10-03** (official athletics sites, school and local papers, MaxPreps team,
career and JV pages; each filled value was re-checked against its cited page, see the spot-check
below). Fills and links by team, measured from the file; "MP rows" is MaxPreps' 2026-27 player count:

| Team | MP rows | Grades filled | Positions filled | Profiles | Conflicts | What the sources were |
|---|---|---|---|---|---|---|
| Branham | 17 | 0 | 0 | 0 | 0 | School Google Doc roster (17 names + grade) agrees with MaxPreps on all 17; coaches |
| Christopher | 20 | 0 | 0 | 4 SR | 0 | Coach only; no school roster |
| Gilroy | 17 | 0 | 0 | 2 NCSA | 0 | Coach only; no school roster |
| Leigh | 20 | 0 | 0 | 3 (2 NCSA, 1 SR) | 0 | School page is stale (not used) |
| Leland | 20 | 18 | 0 | 0 | 4 | `lelandathletics.com` per-player pages ("Grade N"); two grades left blank where sources disagree |
| Willow Glen | 27 | 0 | 1 | 2 SR | 0 | `willowglenathletics.com` roster (Home Campus) agrees with MaxPreps on all 27 numbers and grades; one goalkeeper position |
| Live Oak | 14 | 4 | 0 | 0 | 0 | Grades derived from other-sport class years on MaxPreps career pages |
| Prospect | 21 | 0 | 0 | 0 | 0 | Coach only |
| Westmont | 17 | 0 | 0 | 1 SR | 0 | Official VNN roster is empty for 2026-27 |
| Del Mar, Silver Creek, Sobrato | 0 | 0 | 0 | 0 | 0 | No MaxPreps players, no school roster (Sobrato's page is 2024-25) |
| Carmel | 19 | 0 | 0 | 0 | 0 | Head coach from the school directory |
| Greenfield | 12 | 0 | 0 | 0 | 0 | No public source beyond MaxPreps |
| Hollister | 16 | 0 | 3 | 1 NCSA | 1 | BenitoLink 2026-09-25: three captains' positions; one grade disagreement kept as MaxPreps |
| Salinas | 21 | 17 | 0 | 0 | 6 | `salinascowboys.com` per-player pages; four grades left blank where sources disagree |
| Stevenson | 14 | 0 | 0 | 2 Hudl | 0 | Coach; Hudl links |
| Monterey, Santa Catalina | 0 | 0 | 0 | 0 | 0 | MaxPreps rosters empty; no school roster found |
| Archie Williams | 20 | 6 | 0 | 2 NCSA | 0 | The Pitch (2024, 2025) class years, MaxPreps career pages |
| Redwood | 19 | 14 | 0 | 0 | 5 | Redwood Bark (Sept 2026), MaxPreps 2025-26 and 2024-25 rosters; two grades left blank where sources disagree |
| Tamalpais | 21 | 0 | 0 | 4 (2 SR, 2 NCSA) | 0 | Team Google Sites page did not load |
| Berkeley | 15 | 13 | 1 | 0 | 2 | MaxPreps JV and career pages; Berkeley High Jacket 2026-09-25; one grade left blank where sources disagree |
| Lick-Wilmerding | 18 | 0 | 0 | 2 (1 SR, 1 NCSA) | 1 | `m.lwhs.org` roster (15 names, graduating year, hometown) agrees except one grade |
| University | 18 | 0 | 0 | 5 (4 SR, 1 NCSA) | 0 | School athletics site returned HTTP 500 |
| Marin Catholic | 20 | 10 | 0 | 0 | 0 | `marincatholic.org` team page (graduating year → grade) |
| Convent | 18 | 0 | 0 | 1 SR | 0 | MaxPreps already complete |
| Marin Academy | 0 | 0 | 0 | 0 | 0 | School list (18 players) is first name, last initial and class year only; MaxPreps had no rows to join (its 18, which agree with the school list but for Julia Foulke's class year, appeared on 2026-10-07 and were swept that day: nothing found) |

Where nothing could be filled, the entry still records the coaches found and a note saying what
was looked at. Grades that two sources disagree on are left blank rather than guessed (Leland 2,
Salinas 4, Redwood 2, Berkeley 1), and the disagreement is recorded in one place, the player's
`conflicts`, one entry per disagreeing source with `kept: null` (Leland 4, Salinas 6, Redwood 5,
Berkeley 2). The one blank grade with no second source, Salinas' Teagan Dickison Elias (her school
page merges two profiles, grades 11 and 10), is explained in the team's notes. A source that
disagrees with a value MaxPreps has is a conflict too, with MaxPreps' value kept (Hollister 1,
Lick-Wilmerding 1), so these three leagues carry 19 conflicts. **Prior-season positions are not filled**:
MaxPreps' `/25-26/roster/` pages for BVAL and PCAL teams exist (unlike the SCVAL sweep, where
they were empty) and list positions for 33 returning players (Christopher 5, Leland 8, Westmont 9,
Hollister 3, Salinas 8), but positions change between seasons (Carmel's Hayden Murillo was M,
now F), so none was written. `m.lwhs.org`'s certificate does not cover the host: its URL is
stored as `http`.

Spot-check, 2026-10-03: before the BVAL, PCAL and MCAL records were merged, 25 of them were
re-fetched against their cited URLs (Leland and Salinas player pages; Marin Catholic's team page; Willow
Glen's roster; BenitoLink, the Berkeley High Jacket, the Redwood Bark and the Archie Williams Pitch
articles; MaxPreps career, 2025-26 and JV roster pages for Live Oak, Berkeley and Christopher (the last for a position that was then dropped);
Lick-Wilmerding's roster; SportsRecruits, NCSA and Hudl profiles). All held: no record was dropped
for being wrong. The only thing removed was the 33 low-confidence prior-season positions described above.

Rules of the overlay, enforced by `src/domain/players/roster-overlay-schema.ts` and applied when `pnpm build-players` builds the
rosters the pages read (`src/ingest/player-registry/team-rosters/`, since 2026-12-05; what the overlay says that the lists
no longer support is published as roster drift, never thrown): it joins on `slug + athleteId`, or by its `playerId` when MaxPreps has reissued or respelled that row (MaxPreps rows only — a
school-only name is counted, never added, unless the school's list is the team's list of record); it fills a field
**only where the list is null**, unless a person marked the conflict `preferred` (any field, with a note; the page's
value is then shown and the list's printed as the disagreement, while MaxPreps still shows the value it was marked
against); where a source disagrees
with MaxPreps (SCVAL: 9 numbers, 1 position, 1 grade; BVAL, PCAL and MCAL: 2 grades) MaxPreps stays and the disagreement is stored under
`conflicts`, which also hold, with `kept: null`, the sources of a grade left blank because they
disagree with each other (17 entries for 8 BVAL, PCAL and MCAL players), and, since 2026-11-21, a grade conflict
marked `rosterBehind` where a page shows MaxPreps' roster still carries last season's grade (§1.15);
every filled value carries `kind`, `source` URL and `confidence` (`high` = an official
2026-27 school roster or MaxPreps' own data for the same career; `medium` = a profile field that is
not season-dated, a school-paper statement, or a grade **derived** from a dated MaxPreps class year
plus the years elapsed, flagged `derived: true`; `low` = a profile field not tied to the season).
Net on 2026-10-02 for SCVAL: 133 grades, 9 positions, 23 heights and the Los Gatos varsity/JV split added to
the 341 MaxPreps rows → 303 with a grade, 108 with a position, 49 with a height. Net on 2026-10-03
for the other leagues (MaxPreps alone → with the overlay): BVAL 173 players, grades 139 → 161,
positions 63 → 64; PCAL 82 players, grades 49 → 66, positions 32 → 35; MCAL 149 players, grades 85 →
128, positions 62 → 63; no height or jersey in any of them (three grades first filled on 2026-10-03
were blanked when their sources were found to disagree: Leland's Michaela Reichmuth, Redwood's
Audrey Dickerman and Eloise Tonderys). All four leagues together (2026-10-03): 745 players, 443 → 658 with a
grade, 256 → 270 with a position, 26 → 49 with a height, 424 with a number (unchanged). Position coverage
is the real gap: **no current-season public source lists positions** for 8 of the 16 SCVAL programs
and for most BVAL, PCAL and MCAL programs.
MaxPreps' per-level pages (`/jv/roster/`, `/freshman/roster/`) and prior-season pages
(`/25-26/roster/`) were empty for every SCVAL team checked in the 2026-10-02 sweep except Homestead
JV (25), Palo Alto JV (25), Monta Vista JV (12) and Los Gatos JV (2). That does not hold for the
other leagues. 2026-27 JV pages list players for Leigh (18), Tamalpais (22), Greenfield (3) and
Salinas (1: Lillian Isbell, who is also on varsity), all read 2026-10-03; one Leigh career
(`k2kl80co8kck4`) is varsity "Adriana Yam" #43 G and JV "Ayva Garcia" #44 G, and the varsity row is
the one used. 2025-26 roster pages exist for BVAL, PCAL and MCAL teams and are where most derived
grades come from (Leland, Redwood, Berkeley); Carmel's lists 8 of its 19 current players, every
grade agreeing a year on (MaxPreps already has all 19, so nothing is filled). The labels on the
page name such a page by its URL ("MaxPreps 2025-26 roster"), although the overlay files it under
the `maxpreps-career` or `maxpreps-jv` kind. This sweep is not a script: re-running it is research.

The rule: a page is linked only when it names the player (or the school's spelling, `sourceName`)
and a sport, and either names this school or shows the class year the roster shows plus a
California hometown (for a profile in another sport, a hometown in the school's half of the state).
A stated class year must agree with the row's grade; `src/store/players/rosters.ts` refuses the file at load
otherwise. Social media and news stories are not linked. Until 2026-10-12 only field hockey profiles
were; since then a profile in any other sport is linked too, with its `sport` (a field hockey
profile has none), and the roster names that sport in the link ("SportsRecruits lacrosse
profile"). A player has at most one profile per platform in each sport.

*JV players' profiles* (since 2026-11-06; in `data/field-hockey/jv-profiles.json` (gone) until 2026-11-26, filed by person in
`data/player-accounts.json` since, with this round's record in its `jvResearch`) are shown by `src/store/levels/jv-profiles.ts`, by the
same rule, joined on team slug + the name the team page's JV list gives (§1.7) and checked at load: the player
is on that list and not on the varsity roster, a stated class year agrees with the list's grade, no page is
linked twice or also to a varsity row, and a player with a varsity-file row the overlay marks JV (Los Gatos')
keeps her profiles in the overlay, which the JV roster shows (Beatrix Monk's, Casey Moorehouse's and Colette
von Klemperer's SportsRecruits pages, linked since 2026-10-02, had been shown nowhere).

**(j2) Clubs and club affiliations** — `data/field-hockey/clubs.json` (`src/domain/clubs/clubs-schema.ts`, read by
`src/store/clubs/clubs.ts`; shown on `/clubs`, `/clubs/[slug]` and in a club line on each team page's roster,
DESIGN §17). Research on 2026-10-03, with an EAL sweep on 2026-10-04 and a re-read of the linked
recruiting profiles on 2026-10-05, and a Southern California sweep on 2026-10-06, not a script: nothing fetches or refreshes it. It holds 28 youth field hockey clubs (13 from 2026-10-03, 3 from
2026-10-04, 12 from 2026-10-06) and 171 affiliations (72 from 2026-10-03, 8 from 2026-10-04, 14 from 2026-10-05, 76 from 2026-10-06, 1 from 2026-10-07), each a tie between a player on the 102 tracked varsity rosters and a club, joined to `data/field-hockey/rosters.json` on team slug + MaxPreps athleteId as the overlay
is. A club record has the club's name and display name, city, region, website, founding year, one
factual sentence, its teams and programs (each with a short detail and the page it was read from;
the detail says so when the club has posted nothing newer: "Winter 2025-26, the latest posted",
"no season after 2022 is posted", "no dates posted"), its own public roster pages and its sources,
each source with the short name the club page prints as its link ("Program overview", "NCFHA youth
club directory"), dated when the page is old ("Club news (latest item Dec 2021)"); it names no
individual: no coaches, no directors. An affiliation has the club team, a `status` with the date
or season the source gives (`asOf`), a `confidence`, and its sources (URL, kind, a verbatim quote
of at most 300 characters, with several quotes from one page joined by " … ", and the school, class
year and date the page states); every source names the player or is the player's own profile, and
`basis` says what the match rests on. The quotes and bases are for maintainers and are never
rendered: they can name people who are not on the rosters (teammates, a club's director), and
`scripts/checks/assert-copy.ts` fails the build on any page that shows one (`affiliationLeaks` in
`scripts/checks/lib/copy/private-quotes.ts`). Aliases (`aliases[]`, e.g. San Jose Fly for Fly FHC) are kept for
matching and not shown, since they mix team names into club names.

*Sources.* The clubs were found in the NCFHA youth club directory (`ncfha.org/youth`) and BAFHA's
youth hockey page (`bafha.org/schedule/youth-hockey/`), plus any club a rostered player's page
named; each record was then read from the club's own site (91 club source entries, on 86 distinct
URLs; the three 2026-10-04 records were read from their own sites that day). The ties rest on 229
source entries on 105 distinct URLs (237 on 108 with the eight 2026-10-04 ties: five more `event`
entries on the two watchlist URLs already counted, one `ncsa` entry on a new URL and two
`maxpreps-career` entries on two new URLs; 106 pages): an entry is one page backing one
tie, so a club roster, a watchlist or a news story that names several players is one page and
several entries. The 14 ties of 2026-10-05 add 14 entries (10 `sportsrecruits`, 4 `ncsa`) on 10 new
URLs, for 251 entries on 118 URLs (116 pages). The counts are of URLs as the file spells them, and two pages are cited under two
URLs each, so the 2026-10-03 sweep's ties rest on 103 pages (116 with the later ties): Stick Together's 2025 all-league page, with its trailing
slash (`news` for five players, `other` for two) and without it (`news` for Olivia Taylor), and
Gabrielle Moll's MaxPreps career page, under the name slugs `gabby-moll` and `gabrielle-moll` (one
`careerid`). That one URL filed under two kinds is why the table's per-kind URL counts (the
2026-10-03 sweep's) add up to 106, and to 119 with the later ties.

| Kind | Entries | URLs | What it is |
|---|---|---|---|
| `sportsrecruits` | 57 | 36 | SportsRecruits athlete pages (`nfhca.sportsrecruits.com/athlete/<slug>`: class year, hometown or school, club) and organization pages (`/organization/<club>`, which list a club's teams and their athletes by class year) |
| `club-site` | 49 | 11 | The clubs' own pages: SF Hawks' current-players and player-accomplishments pages (24 entries on 2 pages), NorCal Impact's per-player profiles, player directory and two blog posts on its players' high school honors (23 on 7), Lightning's per-season rosters (2 on 2) |
| `news` | 34 | 6 | Stick Together (`sticktogetherfh.com`, 26 entries on 5 URLs, 4 pages): mostly its July 2026 rosters of NorCal teams at national events, with each player's school and class year, plus its 2025 all-league lists and season newsletters; the Gilroy Dispatch (`gilroydispatch.com`, 8 entries on 1 page): Infinity's 2025 California Cup lineup |
| `event` | 26 | 3 | The NFHCA's 2026 and 2025 high school watchlists (`nfhca.org`, 25 entries on 2 pages): coach-nominated tables of Institution, Club, First, Last, Class and Position, so one row names the player, the school, the club and the class; and MAX Field Hockey's Class of 2028 invitational list (1) |
| `ncsa` | 24 | 21 | NCSA recruiting profiles, which list club seasons by year |
| `other` | 19 | 9 | MAX Field Hockey (`maxfh.longstreth.com`, 11 entries on 6 pages): its club pages list a club's players with class year, position and high school, and its high school and athlete pages show the same rows from the school's and the player's side; plus pages that support the school: the SCVAL 2025-26 all-league PDF, Stick Together's 2025 all-league lists, the NFHCA academic squad |
| `maxpreps-career` | 17 | 17 | The club-teams block (`careerClubTeamsData`) of a MaxPreps career `/bio/` page: the club teams a player or parent entered (club, team, sport, city, year joined, last modified), or the page's class year and team where another page names the club |
| `school-site` | 2 | 2 | A MaxPreps all-time school roster, and Saint Francis's own athletics roster |
| `hudl` | 1 | 1 | A Hudl profile |

With the 2026-10-04 ties: `event` 31 on 3, `ncsa` 25 on 22, `maxpreps-career` 19 on 19. With the
2026-10-05 ties: `sportsrecruits` 67 on 43, `ncsa` 29 on 25.

The MaxPreps club-teams block was mined for all 716 varsity rows: 13 of the 17 entries (10 players)
quote a field hockey club from it, and the other 4 give only the page's class year and team. Every
tie it names was also found by another source except Yoyo Cai's Fly FHC tie, which rests on her
MaxPreps page alone. On 2026-10-04 the block was read for the 95 EAL rows too (190 pages: each row's
career home and `/bio/` page; Corning's roster has no rows). It names a club for two players only,
Lilah Letcher and Kate Panighetti of Pleasant Valley (Chico Hotshots), and those two ties, like
Yoyo Cai's, rest on the MaxPreps page alone. MAX Field Hockey's pages render their tables through an embedded database view,
so they were read by calling the embedded page directly. USA Field Hockey lists were searched too.
The club pages show each source as a link labelled by its kind and host, never by anything in its
URL path.

*The rule* is the recruiting-profile rule above, applied to clubs: a public page must name the
player and a field hockey club, and either name the player's high school, or give a class year
that agrees with the roster grade together with a location in the school's half of the state (for
the NorCal schools, the player's hometown or a club or team based in Northern California; for the
Southern California schools, the same in Southern California; "CA", or a hometown with no state, is
not enough). A name alone never makes a match, and a
class year that disagrees with the roster grade rules one out (`src/store/clubs/clubs.ts` refuses the file at
load otherwise: MaxPreps' grade, else the overlay's, or since 2026-11-21 the grade above it on a row marked
`rosterBehind`, §1.15; Riya Mehrotra and Gabrielle Moll have no grade
anywhere, so theirs is not checked). A page may use a nickname or another form of the first name
(Abby for Abigail, Samantha for Sami) when it otherwise meets the rule and the match is backed by
something beyond the name: a second page naming the same player, club and class year, the player's
own page (her MaxPreps career page) naming the same club, or a club she is already tied to here. Such
a match is `medium` unless a page names the school. (The owner's revision of 2026-10-06; until then a
nickname counted only on a page that named the school. The same rule holds for commitments.)
Lacrosse, soccer and ice hockey clubs do not count, and neither do social-media posts: no source or
website may be on Instagram, Facebook, TikTok, X (Twitter), Threads, YouTube, Snapchat or LinkedIn,
or their short links (`BANNED_HOSTS`, shared with §1.1j3). Only players
already on the tracked rosters are named, varsity rows only (no affiliation is on one of Los Gatos'
29 JV rows); a club's own roster names many more players, and the club page links it instead.

*Two passes.* Every affiliation of the 2026-10-03 sweep was checked twice on that day. A checker
re-opened each source and applied the rule; then an independent refuter re-opened the sources and
tried to break the match: another person of the same name, a quote not on the page, a misidentified
club, a class year that disagrees, a stale listing. Only ties that survived both are in that sweep.
The eight ties of the 2026-10-04 EAL sweep were each confirmed by two independent checks that
re-opened their sources (for the three D-City and two Chico Hotshots ties, two verifiers working
apart, after the verifier of the D-City record and the MaxPreps sweep had found them).

*When a roster refetch breaks it.* The join is checked at load against the merged rosters. If
`pnpm fetch-rosters` drops or respells a tied player's row, or the overlay marks it JV, the tie is roster
drift (`src/domain/players/roster-drift.ts`): `src/store/clubs/clubs.ts` leaves it out of the site and reports
`clubs: <team> / <player> (<club>): <what>` (`pnpm roster-drift`; a warning on the refresh's run page; a CI
failure only on a pull request that added or edited the record). A season rollover that moves
`data/field-hockey/rosters.json` to a season `data/field-hockey/clubs.json` is not for still throws at import.
Re-check a drifting affiliation's sources and edit or drop it by hand (on a rollover, redo the research for the
new season). It is never pruned automatically.

*Ties by person (since 2026-11-26).* The file holds every tie as a `membership`: the person's registry id
(`playerId`, `data/players.json`) and her official name, then the club and the rest of what an affiliation was. It
names no roster row. `data/field-hockey/team-rosters.json` (written by `pnpm build-players`) names every row of
this season's squads by its person, and `src/store/clubs/clubs.ts` serves each membership as the tie of her row: an
`affiliation` on her row of her team's varsity squad (whichever list that squad is read from), else a
`jvAffiliation` on her row of its JV squad, named as the row is. A person on no field hockey row this season keeps her ties, shown nowhere (not
drift); a season rollover re-keys nothing. Before, the three lists named a row (team slug and MaxPreps' per-season
athleteId, or the listed name), and a new season's rows lost them. The pages are as they were: current and earlier
clubs are both shown.

*Listed players' ties.* Players on a team's `listed` roster (`rosters-enrichment.json` otherRosters: a team MaxPreps
lists nobody for, whose own site lists its varsity) are registry people since 2026-11-26 (a `school-roster`
sighting per name), so their ties are memberships like any other. Since 2026-12-05 her row of the school's list is
an ordinary varsity row, keyed by her person, and `src/store/clubs/clubs.ts` serves her tie with `affiliations` as it
does anyone's: the club pages and counts list her, and her row shows the club line. Once
MaxPreps lists the team, her MaxPreps row is her (joined by name) and the tie moves with her. Two: Marina's Anna
Schwab and Newport Harbor's Kate Shepherd, both VCRD, each from her own SportsRecruits page, re-opened by an
independent refuter (2026-11-26).

*JV ties.* `jvAffiliations` (served from the memberships of people whose row this season is a JV one) holds ties
for players on JV rows, kept apart from `affiliations`, which list varsity rows only and are all the club pages, the
club counts and the roster's club lines show. They are the same records under the same rules, on a row the overlay
marks JV or a row of the team's MaxPreps JV roster; `getJvClubAffiliations()` serves them. They were
recorded on 2026-10-05 from the recruiting-profile re-read (a SportsRecruits page's CLUB and TEAMS
blocks, read in a browser because they are rendered by script): four ties for three Los Gatos JV
players, Casey Moorehouse (NorCal Impact and SF Hawks), Beatrix Monk (NorCal Impact U16) and Colette
Von Klemperer (NorCal Impact), each on her own profile with a class year that agrees with the roster
grade, and each current under the live-profile rule. Only the profiles the overlay links were read,
so other JV players may have club ties no page here records. Beatrix Monk's tie moved to `affiliations` on
2026-11-16 with her row (below), leaving three ties for two players.

**(j3) College commitments** — `data/commitments.json` since 2026-11-26, one file for every build, each
commitment under the person's registry id (field hockey's research was `data/field-hockey/commits.json` (gone), kept as its
round in `rounds`; `src/domain/players/commits-schema.ts`, read by `src/store/players/commits.ts`; shown on `/commits` and in a
commitment line on each committed player's team page roster, DESIGN §21). A build shows the commitments of the
people on its varsity rows this season (`data/<sport>/player-index.json`), so a two-sport player's is on both
builds' pages from one record (Katarina Smith's, kept twice until then), and a graduate's stays in the file, shown
nowhere. Research on 2026-10-03 (field hockey) and 2026-10-04 (every sport, and a second
field hockey pass; and, for the six EAL teams' schools, a field hockey sweep and then the every-sport
round; and, on 2026-10-06, the every-sport round for the 53 Southern California teams' schools; and, on
2026-10-12, a round over every row with each player's other sports, partial: see below; and, on
2026-10-22, 2026-11-03, 2026-11-06, 2026-11-13 and 2026-11-22, another round over every row each: see below), not
a script: nothing fetches or refreshes it. It holds 39 commitments (23 in field hockey, 12 in lacrosse,
2 in soccer, 1 in basketball, 1 in softball; one, Phoebe Miller's, `signed`) and the 30 colleges they are to, with 33 programs (UC Davis, Cal and
Harvard hold two each: field hockey and lacrosse), each commitment a player on the tracked varsity
rosters (43 teams in both NorCal rounds; 49 with the EAL; 102 with Southern California), joined to `data/field-hockey/rosters.json` on team slug + MaxPreps
athleteId as the clubs are. A commitment has the college, the `sport` (field hockey, or any other:
`COMMIT_SPORTS`), a `status` (`committed`, or `signed` only where a source says so), an `asOf` (the
earliest date a kept source gives: a day, a month or a year), a `confidence`, and its sources (URL,
kind, a verbatim quote of at most 300 characters, the school, class year and date the page states);
`basis` says what the match rests on. A college record has its official name and display name, city
and state, one `programs` entry per sport a player here committed to it in (that team's division and
conference, which can differ from the college's other teams, and its page on the college's athletics
site), and the pages each fact came from. Quotes and bases are for maintainers and never rendered
(`commitmentLeaks` in `scripts/checks/lib/copy/private-quotes.ts`, run by `scripts/checks/assert-copy.ts`): a commitment list
or a news story names teammates and other recruits who are not on the rosters.

*The rule* is the clubs' rule (§1.1j2) applied to colleges: a public page must name the player and
the college in the context of one sport (field hockey, or any other since 2026-10-04: many players
here also play lacrosse, soccer or basketball), and either name the player's high school, or give a class
year that agrees with the roster grade together with a location in the school's half of the state
(the player's hometown, or a club or team based in Northern California for a NorCal school, in
Southern California for a SoCal one; "CA" alone is not enough). A class year
that disagrees with the roster grade rules a match out (since 2026-11-21, one a grade above a roster grade marked
`rosterBehind` agrees: §1.15), and `src/store/players/commits.ts` refuses the file at load otherwise
(for a row with no grade, the stated class years must agree with each other and be a class
a high school roster of the season can hold). Not a commitment: MaxPreps' "College Interests"
(`careerCollegeInterestsData` on a career `/bio/` page, which was empty for every in-scope player
anyway), offers, visits, camps, watchlists, all-league lists, and a place on a college's club team
(club lacrosse, for one). A page drawn by a script (SportsRecruits' `/committed/<club>` pages and its
profiles' TEAMS blocks and "Committed to … on M/D/YYYY" tooltips, MAX Field Hockey's search) may be cited
since 2026-11-13 (owner decision), quoting what it shows once rendered, when two separate rendered reads
agree, and the basis says so; until then such pages were leads only and every quote had to be in the page's
own HTML. The club ties (§1.1j2) have been read that way since 2026-10-05. Social media only from an official account (since 2026-10-12):
`BANNED_HOSTS` (shared with §1.1j2) refuses Instagram, Facebook, TikTok, X, Threads, YouTube,
Snapchat, LinkedIn and their short links everywhere in the file except as an `official-social`
source, a post by the `account` it names: a college's athletics or team account, the player's high
school's (its athletics department's or a team's), or a club's, never a person's. The account
records its platform, handle, owner (`college`, `school` or `club`), the owner's name (the link
label: "Valley Christian athletics on X") and `proof`, a page that is not social media showing the
account is the owner's (its website linking it, most often); the schema checks the URL is a post by
that handle (`isPostBy`; an Instagram post is cited at its `/<handle>/p/<code>/` address). A
player's own post is a lead, never a source. X posts can be read without a login
(`publish.twitter.com/oembed`); Instagram, Facebook and TikTok cannot be read from the research
environment, so a post there is checked by hand before it is cited.

*When a roster refetch breaks it.* As for §1.1j2: a commitment whose player's row is dropped, respelled or
marked JV is roster drift, left out of the site and reported as `commits: <team> / <player> (<college>): <what>`;
`data/field-hockey/rosters.json` moving to another season still throws at import. Re-check the commitment and
edit or drop it by hand; on a rollover, redo the research (the seniors will have graduated).

**(k) Player stats** —
`GET /gatewayweb/react/team-season-player-stats/rollup/v1?teamId=&sportSeasonId=` on the ghost API
(JSON; captured and verified 2026-10-02 on the 15 SCVAL teams, and 2026-10-03 on a sample of the
other three leagues; the rest of those were read live by the script, and the six EAL teams on
2026-10-04). Like the rosters it joins to, it covers every registry team, all nine leagues and the five independents (102): one
call per team,
and `data/field-hockey/player-stats.json` (`src/domain/players/player-stats-schema.ts`) holds exactly one entry per team in
registry order. The same adapter reads every league and throws on any drift. A team's `status` is
`ok`, `none` (MaxPreps answers "No data was found": the coach entered nothing), `carried-forward`,
`error`, or `pending` (no run has covered the team; nothing fetched, nothing claimed — the
placeholder BVAL, PCAL and MCAL were seeded with until a run read them). A team is read on its
roster's page id, or on its registry id when the roster has none (the registry id is MaxPreps' team
GUID, and the response's own `teamId` is checked against it). `--leagues` and per-team failure
scoping, the row-by-row salvage of the previous file and the exit code work exactly as for rosters
(§1.1j). `--capture <dir>` saves each response body as received, before it is decoded or validated,
as `<dir>/stats-<slug>.json`, so a drifted or non-JSON answer is captured too and replays
(`--fixtures`) into the same failure. This is the call the team's `/stats/`
page makes from the browser (page `/team/stats`, function `eM` in that build); the page itself
server-renders only a top-3 `playerStatLeadersData` card, and the legacy print view
(`/print/team_stats.aspx?schoolid=&ssid=`) has the full table but **no career links**. Siblings in
the same chunk: `team-season-game-stats/rollup/v1` (the team's stats game by game, read for every
team with stats: it says which games a box score is read for, and keeps its totals for a team a
game note credits; see "Box scores" and "Stats in the game note" below), and, not used,
`team-season-stats/rollup/v1` and `team-leaderboard-leaders/v2`; a `leagueId=` parameter limits the
rollup to league games.
`src/ingest/sources/maxpreps/`, written by `scripts/refresh/fetch-player-stats.ts` to
`data/field-hockey/player-stats.json`.

**Box scores [V] 2026-10-24.** `GET /gatewayweb/react/team-contest-player-stats/v1?teamId=&contestId=`
(no `rollup/` segment; that path is a 404) answers one team's player stats for one game in the
season rollup's shape below, with no GamesPlayed column, each column's `overallValue` the team's
total for the game, and only the players the coach entered something for; a game with nothing
entered answers the same 400 "No data was found" envelope. `src/ingest/sources/maxpreps/box-score.ts` reads
it with `parsePlayerStats`, unchanged. `scripts/refresh/fetch-player-stats.ts` reads it for each final of
the team's in the snapshot whose row in the per-game table has a count above zero, and stores a
digest of that row (`rowKey`) with it, so the next run reads the box score again only when the row
changes, or when the reader has (`reader`; [Player stats](../people/player-stats.md)). There were 846 box scores on
2026-10-24, read in about seven minutes; a later run reads the changed
ones. The game page's Game stats section shows them (`src/site/features/game/game-stats-view.ts`).

Shape **[V]**: `data.groups[]` = "Field Stats" and "Goaltending Stats" (soccer's is "Goaltending"), each with `subgroups[]` (a
second "… (2)" subgroup carries the overflow columns), each a table: `stats.columns[]`
`{name, header, displayName, overallValue, columnType}` and `stats.rows[].columns[i]`
`{value, href, caption}` lined up with `stats.columns[i]`. The `Name` cell's `href` is the athlete's
career URL — its `?careerid=` joins to `data/field-hockey/rosters.json` (121/121 rows on 2026-10-02) — and its
`caption` is the class (`(Sr)`). Column names (MaxPreps' own): field `Jersey, Name, GamesPlayed,
FieldMinutesPlayed, Goals, GoalsPerGame, Assists, AssistsPerGame, Points, PointsPerGame, Steals` and
`Shots, ShotsPerGame, ShotsOnGoal, ShotsOnGoalPerGame, ShotsOnGoalPercentage, GameWinningGoal`;
goalkeeping `GamesPlayed, MinutesPlayed, OvertimeMinutesPlayed, OpponentShotsOnGoal, GoalsAgainst,
Saves, SavesPerGame, SavePercentage, GoalsAgainstAverage` and `ShutOuts, Win, Loss, Tie`.
Soccer's field group adds `CornerKicks, PenaltyKicksMade, PenaltyKicksAttempted, YellowCards, RedCards` and its goalkeeping
group `OpponentPenaltyKickSaves, OpponentPenaltyKickAttempts`, none of which the site keeps, nor soccer's `Steals`.
`data.lastUpdated.timeStamp` is when the coach last entered stats (naive local time).

Gotchas, all **[V]**:
- A team whose coach has entered nothing answers **HTTP 400** `{status: 400, message: "No data was
  found for this request.", data: null}`. On 2026-10-02 that is Cupertino, Los Altos, Los Gatos,
  Lynbrook and Saratoga — exactly the five whose roster pages flag no athlete `hasStats` (roster
  column 15). It means "no stats", not a failure.
- Every cell is a string, `"0"` included, whether or not the coach tracks that stat (`Min` is `"0"`
  for every player on most teams). So a stat is **tracked** when the team's `overallValue` is above
  zero, and only then are its cells read: a tracked 0 is a real zero, an untracked stat is null.
  A total can be blank, or `"0"`, above a column whose cells hold numbers, on one read of a game and not on the
  next (seen 2026-12-24 in all four sports, on box scores and season sheets): the rows then give it, their sum, or for games
  and sets played the largest.
  A team that tracks a stat but has a team total of 0 (no assists all season) reads as untracked.
  So does a stat whose team total is above 0 while **no player** holds any of it (Hollister's
  minutes: team 60, every player 0; Marin Catholic's shots faced: team 40, the goalkeeper 0; Fremont's
  goalkeeper games): those per-player zeros are not real, so the stat is dropped for the team with a
  warning rather than shown as zeros (`reconcileTotals`). The opposite gap is kept and flagged: where
  the rows add up to more than the team total (Hollister goals 10 vs 7, Archie Williams 3 vs 1) both
  are as MaxPreps serves them, and the team's `warnings` says so.
- Points are MaxPreps' 2 per goal + 1 per assist, on every row of every team.
- A player can be in one subgroup and not the other (Palo Alto lists two players in the overflow
  table only): their stats from the missing table are null, shown as a dash.
- `Goals` and `GamesPlayed` appear in both field subgroups and always agree; the parser throws if
  they ever do not. It compares them record by record: a career's row in the overflow table joins
  the record of that career whose `GamesPlayed` and `Goals` it agrees with, since the two tables need
  not list a career's records in the same order (Huntington Beach's do not).
- One player can have two athlete records under one career id **[V]** (Huntington Beach's Valentina
  D'Angelo, a second record created 2026-10-01: 24 games played on one, 2 on the other; the roster
  lists both). Before 2026-11-03 the parser read them as one row disagreeing with itself, threw, and
  every refresh carried Huntington Beach's rows of 2026-10-13 forward. Now each record is read on its
  own and the two are merged into one line (`mergeDuplicateRecords`): the counts are added, as
  MaxPreps' team totals add them, and games played is the larger of the two, since the records' games
  can overlap (Huntington Beach had played 25 games, and 24 + 2 is 26). The team's `warnings` names
  the merge. Rows with no career link are never merged: a name and jersey could be two players.
- Coverage on 2026-10-03, all four leagues: 28 of the 43 teams, 312 players, 41 goalkeepers (SCVAL 10
  of 15 teams / 122 players / 13 goalkeepers, BVAL 8 of 12 / 67 / 12, PCAL 3 of 7 / 29 / 4, MCAL 7
  of 9 / 94 / 12); the other 15 are `none` (MaxPreps: "No data was found"). The SCVAL fixture build
  of 2026-10-02 holds 121 players: the committed file's 122 is a later read (Mitty has 16 rows, the
  capture 15). Every team with stats tracks games, goals and points; 23 of the 28 track assists;
  shots on goal 10, shots and game-winning goals 8 each, minutes and steals 4 each. Goalkeeping: 21 of
  the 28 track at least one goalie stat and 7 track none (Fremont, Homestead, Presentation,
  Christopher, Prospect, Archie Williams, Lick-Wilmerding). All 21 track games and 18 track saves;
  the narrowest are two columns (games and saves on five teams, games and losses on Hollister), Leigh
  tracks games, minutes, shutouts and wins but no saves, Santa Clara six columns without saves, and
  Valley Christian and Stevenson all ten. Some teams stop entering: Presentation's last update was
  Sep 10, Monta Vista's Sep 12.
- Goalkeeping is shown as entered, and the entries do not always agree with each other. On
  2026-10-03, 11 goalie lines on four teams (Leland 1, Tamalpais 2, University 3, Convent 5) have
  fewer opponent shots on goal than saves plus goals against (Leland: 10 shots on goal, 36 saves, 9
  against). The team page labels the stat "Opp. shots on goal" (not "shots faced"), prints those
  cards' figures with a note that they cannot all be right, and works out no Save % for them; Save %
  (saves over saves plus goals against) is the one goalkeeping figure the site computes, and the
  page says so. MaxPreps also lists field players in the goalie group with the team's full game
  count (University's leading scorer, 16 games and 2 saves), so cards are ordered by minutes in
  goal, then decisions, saves and goals against, and games last.
- Not found anywhere else: the Home Campus school sites (Saratoga, Lynbrook) have no stats pages,
  Los Gatos' VNN site has no stats tab, and si.com's team stats page carries no player stats.
- **Stats in the game note.** Some coaches type stats into the contest's 50-character `location`
  note (§1.1, `splitLocation`) instead of the stats sheet. On 2026-10-06 that is Homestead alone,
  out of 46 notes in the snapshot (and every note in its git history and the corpus captures):
  "Lacey played 3Q had 7 saves. Noa played last…" (Sep 28 at Saint Francis; MaxPreps cut it at 50
  characters), "goals scored Gabby Molly, Emry Borges" (Sep 30 vs Fremont) and "tied in OT 1:1  goal
  scored by Emery Borges" (Oct 5 vs Cupertino). `src/domain/players/note-stats.ts` reads such notes on **every**
  team's finals and adds what they credit to the MaxPreps numbers the team page and /leaders read:
  - **What it reads:** goals, assists and saves, in the forms coaches write them: a list after a
    lead-in ("goals scored (by) A, B", "goals: A (2), B", "scorers: …", "assists: …", a goal with its
    assist as "A from B" or "A (assist B)"), a statement per comma-separated piece ("A scored twice",
    "A 2 goals", "A had an assist", "A hat trick", "hat trick for A"), and saves ("Lacey … 7 saves",
    "7 saves by Lacey"). A piece that mentions goals, assists, saves or scoring but fits none of
    these is reported in the team's warnings, never guessed at.
  - **Names:** credited only when the name fits exactly one player on exactly one of the two
    rosters: the full name; a curated alias (`src/domain/names/name-aliases.ts`: Emery Borges = Emry Borges,
    confirmed by the site owner); a full name whose first name is a common nickname of the roster's
    (Gabby = Gabrielle), or whose first or last name is one letter off (Emery/Emry, Molly/Moll; 4+
    letters only), or whose last name is part of a longer one (Lacey Carattini = Lacey Sebastian
    Carattini); or a lone first or last name only one roster player has (Lacey).
  - **Not counting twice:** MaxPreps' game pages carry no box score, but the sibling
    `team-season-game-stats/rollup/v1` (same parameters) gives the TEAM's stats game by game **[V]**
    2026-10-06: Homestead's four sheet goals are entered on Lynbrook (3) and Los Altos (1, in a game
    Homestead lost 0-1), and Sep 28, Sep 30 and Oct 5 have 0 goals and 0 saves.
    `scripts/refresh/fetch-player-stats.ts` reads it (`src/ingest/sources/maxpreps/game-stats.ts`) for every team
    with stats, for the box scores, and keeps its totals in the team's `gameTotals` for each team a
    note credits (one, Homestead, on 2026-10-06), and a noted game whose
    goals, assists or saves the coach also entered adds none of that stat. A note never credits more
    goals or assists in a game than the team scored, and no noted goal is added where MaxPreps' goals
    plus the noted ones would pass the team's goals scored. A noted game whose entries cannot be
    checked (the per-game call failed, or does not list the game) adds nothing until a read
    succeeds; the previous run's totals are not carried forward for it, since the coach may have
    entered the game since. A team with no MaxPreps stats at all (status `none`) entered nothing,
    so its notes all count.
  - The team page marks each changed row and card and lists every noted game with its note. A
    keeper whose saves include a note's gets no Save % (team page or /leaders) and no
    shots-on-goal check: the note's game is not in the goals against and shots the coach entered.
  - The game page's Game stats section adds the same credits, the ones kept after every guard
    above, to that game's box score (or to lines of their own when the team has none for the game),
    marks each changed row and quotes the note (`src/site/features/game/game-stats-view.ts`).
  - **Overtime.** A final MaxPreps records with 0 overtime periods counts as one period of
    overtime (two for "double OT" / "2OT") when its note says so: "OT" in capitals as a word of
    its own, or "overtime", never right after "no", "not", "without" or "never" (`overtimeFromNote` in `src/ingest/sources/maxpreps/coach-note.ts`, the same
    place the "reschedul…" note already marks a postponement). Only a level score or a one-goal
    margin can come out of sudden victory, so a note on any other score is reported, not read. The
    game keeps the note in `provenance.overtimeNote`, and its page says the OT is the note's.
    Homestead–Cupertino, Oct 5, 1-1: MaxPreps 0 periods, the note "tied in OT 1:1", so decider
    OT (a tie scores 1 point either way, Article IV: no table moves).
  - Not read: who played the last quarter in goal on Sep 28, which the note's cut-off leaves
    without a number.
- Coverage on 2026-10-04 with the six EAL teams (`fetchedAt` 2026-10-04T13:04:10.832Z): 33 of the
  49 teams, 404 players, 63 goalkeepers. EAL: Pleasant Valley 21 players, Chico 19, Davis 19, Bella
  Vista 19, Lassen 10; Corning answered HTTP 400 "No data was found" (status `none`, the same
  "no stats" case as the five teams above), and 0 teams failed.
- Budget: 102 calls of 0.2–35 KB (one per registry team; 99, 49 and 43 at earlier measurements, 43 at about 25 s), at
  the primary client's courtesy ceiling (≤3 concurrent, ≥500 ms between starts), twice a day in season:
  `.github/workflows/update-data-sport.yml` runs `pnpm fetch-player-stats` right after the core sweep
  (non-fatal) and commits `data/field-hockey/player-stats.json` with the snapshot when its content changed; the
  script leaves the file untouched when only its `fetchedAt` stamps would move.
  Each team a game note credits costs one more call, the per-game totals (above): one on 2026-10-06.

**(l2) Last season's players** — `data/field-hockey/prior-players.json` (`src/ingest/player-registry/prior-players-schema.ts`; one copy
per sport), built once a season by `pnpm fetch-prior-players` (`scripts/season/fetch-prior-players.ts`) and read only
by the player registry (m). No page reads it. **[V] 2026-11-14.**
- The source is the stat-sheet rollup of (k), asked for with LAST season's varsity `sportSeasonId` (the one
  `data/field-hockey/prior-season.json` was built from): `team-season-player-stats/rollup/v1?teamId=&sportSeasonId=`
  honours the season id, as the schedule read of (l) does. It is read for who is on it, not for the numbers
  (`src/ingest/sources/maxpreps/stats-names.ts`): every table of every group has a `Name` column whose cell holds the
  short name ("S. Lewis"), the career link (`…/athletes/storey-lewis/?careerid=…`) and the class as a caption
  ("(Jr)"; 77 of 2,265 cells in the 2026-11-14 captures were blank), and most have `Jersey`.
- **It is not a roster.** A sheet lists the players a coach entered a line for. A team with no stats that
  season answers the 400 "No data was found" envelope and is status `none`, which says nothing about who
  played. The full name is rebuilt from the career link's words and the sheet's own last name
  (`nameFrom: career-url`), which loses a capital or an apostrophe inside a first name; the registry prefers
  any other source's spelling.
- **Why not the roster pages.** MaxPreps does serve a past season's roster at `<team URL>/25-26/roster/`
  (the overlay cites several), but no such page was ever captured, and MaxPreps' web pages answer the
  research sandbox with its WAF's 403 (§1.4 "Access from the research sandbox"); the API is not behind it.
  Reading those pages from a network that can (the Actions runner) would give the real 2025-26 rosters,
  positions and heights included; nothing here does that yet.
- **The edge refuses some calls.** On 2026-11-14 about half the rollup reads came back as an empty 403
  (`retry-after: 0`), the same teams on most passes, whatever the pace (600 ms to 8 s apart, one at a time).
  The MaxPreps client does not retry a 403, so the script keeps what an earlier run read, marks the rest
  `error` and exits 1; a later run asks only for those, and a run that reads nothing writes nothing. After five passes: field hockey 733 players on 54
  sheets, 35 teams with no stats, 13 unread (Cupertino, Monta Vista, Sobrato, Westmont, Monterey, Huntington
  Beach, Marina, Canyon Crest Academy, Fallbrook, Rancho Buena Vista, San Dieguito Academy, San Pasqual,
  Hilltop); girls soccer 423 on 31, 7 with none, 3 unread (Cupertino, Westmont, Mt. Pleasant); boys basketball
  245 on 20, 19 with none, 2 unread (Leigh, Lincoln). The committed files were built from those captures with
  `--fixtures`.

**(m) The player registry** — `data/players.json` (`src/ingest/player-registry/registry-schema.ts`), built by
`pnpm build-players` (`scripts/refresh/build-players.ts`; the rules are `src/ingest/player-registry/build/`, the reading
of each file `src/ingest/player-registry/registry-sources.ts`). One record per person across every sport that lists players and
every season the repository holds. **Internal: no page reads it**, nothing under `app/` or `src/site/` may import
it (`tests/architecture/registry-internal.test.ts`), and it is read from disk, never bundled. (The `playerId` values in the roster
overlays, the files filed by person and each sport's player index do travel in the server bundle; no page prints
one, and the 2026-11-14 build's HTML and RSC payloads contain none.)
- **It names people the repository did not name before.** The 2025-26 stat sheets (l2) add about 770 players
  who appear in no other file here, most of them last year's seniors, each with a MaxPreps career link, a
  number and a class; the registry adds a graduation year and ties a person's seasons, squads and sports
  together. None of it is rendered, but it is in the repository.
- **Three layers.** A *player* has an id this repository mints (`p` + ten hex digits of the SHA-256 of the
  first identifier) and never changes, an official name, every other spelling any source uses with what it
  is (below), a graduation year
  (`classOf`) and the keys other sources know the player by (`identifiers`: MaxPreps career ids, or a name on
  one team's lists). A *stint* is that player on one team in one season of one sport at one level (varsity,
  JV or, for the girls soccer and boys basketball programs that field one, the freshman team, from MaxPreps'
  freshman roster pages and the schools' own freshman lists since 2026-12-15): number, position, height and captaincy live there, so a varsity 9 and a JV 10 in one autumn are two stints, not a
  disagreement. An *observation* is what one source said about a stint, kept as it said it; a stint's fields
  are the first observation's to state them (MaxPreps' roster page for that level, then the overlay, the
  school's JV list, the stat sheet, the all-league list), and every other statement is listed under
  `conflicts`. Nobody types a conflict in. A grade is read against `classOf`, so a source that says grade 10
  in 25-26 and one that says grade 12 in 26-27 disagree and `classOfConflicts` says so. `classOf` is the year
  most sources imply, each (season, source) counting once, and a tie goes to the latest season's best
  source: Los Gatos' and Santa Clara's 26-27 boys basketball rosters, created 2026-11-13, still carry last
  year's grades, and are outvoted by the 25-26 stat sheet and all-league list. A stat sheet's class is not
  always right either (Convent's 25-26 sheet reads a year low for 8 of 12 returning players); for a player
  only that sheet lists, it is all there is.
- **What it reads**, per sport: `rosters.json`, `jv-rosters.json`, `freshman-rosters.json` (girls soccer and boys
  basketball), `rosters-enrichment.json` (each filled
  field an observation naming its source, each recorded conflict a `rejected` one that decides nothing, each
  recruiting profile a class-year statement, `sourceName` another spelling, `name` the name of a MaxPreps
  "Player #N" stand-in, `level` the squad; an unnamed stand-in is no sighting at all),
  `player-stats.json`, `jv-rosters-school-sites.json`, `freshman-rosters-school-sites.json`, a `listed` otherRosters' names (`school-roster`: a school's
  own varsity list, while MaxPreps lists nobody for the team, since 2026-11-26); `data/player-accounts.json` (each
  page's class year, on its person's latest stint); and for a past season
  `prior-players.json` (l2) and `history-<season>.json`'s all-league lists. Game notes and box-score lines are
  not read: they carry no more identity than the stat sheet.
- **Who is who.** (1) One MaxPreps career id is one player, in any season, sport, school or level, as long as
  the names it is listed under could be one person's. **A career id is not always a person**: a coach who
  retypes this year's players over last year's rows leaves one id under two people (Piedmont Hills boys
  basketball: `8or0ehjm6ab33` is Nicolas Finuliar, #21, a junior on the 25-26 sheet and Andrew Duong, #21, a
  senior on the 26-27 roster, while Finuliar is now #24 under `aco59i9pqajcc`, which was Bodi Anderson's;
  a third id there, and one each at Bishop's and Vista field hockey: five in all. Leigh's is the same
  thing inside one season, settled by hand in `rowSplits`). Such an id stays with the name it carries
  latest, the other rows are known by name, it is listed for review, and the registry id each person had
  stays with that person, never with the career id. (2) Two careers on one team that
  share a name are one player when their class years do not contradict (MaxPreps keeps some players under
  two career records: 23 pairs, 7 of them at Hollister). (3) A row with no id (a school's JV list, an
  all-league row) joins the one player of its own team and sport with that exact name, when the class years
  do not contradict; otherwise it is a player known by name. (4) Nothing is joined on a nickname or a near
  spelling: those are only suggested. A name is compared letters-only (`nameKey`), and never across teams or
  sports. The result does not depend on the order the rows are read in.
- **`review`** lists what the rules would not decide alone, and **`data/player-identity.json`** is where a
  person answers (`sameAs`, `rowSplits`, `distinct`, `notSame`; each entry says why, and what a person
  decided is not second-guessed by any rule). The registry itself is never edited by hand. The first build
  listed 115 items: 23 `same-name-two-careers` (all joined by the rule), 5 `career-two-names` (all split by
  the rule), 80 `possible-match` (every pair of players of one team whose names look like one person's and
  whose class years do not contradict, unless one list names both under different numbers) and 7
  `same-name-other-sport` (one name at one school in two sports with no career id in common).
- **The 87 look-alike and cross-sport items were answered on 2026-11-14**: 85 are one player each (84
  `sameAs` entries, the three Borello records at Valley Christian being one) and 2 are two people
  (`notSame`: Mission Vista's Jarenuvi and Jaili Benitez, Mt. Carmel's Audrey and Abigail Teuben; in each
  the first graduated in 2026 and the second plays in fall 2026). Each entry's `basis` gives what it rests
  on. Most rest on the repository's own rows: one distinctive surname at one school, the same class, and
  either the same number in both seasons (14), last season's stat-sheet career against this season's new
  one (33), an all-league list's spelling, or a school's JV list that matches MaxPreps' name for name
  apart from this one (Monta Vista, Sage Creek, Scripps Ranch, La Jolla). The 20 that did not were read
  against public pages: MaxPreps' own rosters and career pages, which answered (a career page lists every
  sport, which settles the cross-sport names: Sora Pham, Hailey Cutler, Mia Jones), the schools' rosters
  (Valley Christian's gowarriors.net for Giuliana / Gigi Borello #6; Branham's JV field hockey roster for
  Annalise Clayton and Kathryn Wehrmaker), NCSA (Hailey Moncada, Oliver Evans), the Los Gatan, BVAL's
  all-league documents and a league track result ("Bintu Deen", the better-supported of two spellings).
  **The weakest**: Mia Jones at Los Altos (a common name, MaxPreps' linkage alone), Hana Terrell / Tyrrell
  at Mission Hills (a varsity row created on a tournament day, no page listing both spellings), Skye /
  Skylar Bohannon at Sage Creek (same class and position; a twin cannot be excluded), and the MacDonald
  boys basketball pairs, where the 26-27 rows were typed afresh (Jhaylen Richards / Roy-Richard, Mic
  Borgonia / Bergonia, Jhayde Domingo with the names in each other's fields). Undo a join by deleting its
  `sameAs` entry: the next build that reads the season from its files splits the record and gives each half
  back the id it had. **After a rollover that no longer works**: a season the registry only carries forward
  is kept as it was, joins included, so deleting the entry leaves the record whole. To undo one then, take
  `data/players.json` back to the commit before the join (`git log -S '<the entry's name>' --
  data/player-identity.json` finds it; `git checkout <that commit>~1 -- data/players.json`), delete the
  entry, and run `pnpm build-players`: the two records come back under their own ids, and everything since
  is rebuilt or carried from that file (`tests/ingest/player-registry/players-registry.test.ts` holds this). It costs whatever the
  registry learned about past seasons in between, so settle doubts about these joins before the rollover.
  Deleting a `notSame` entry only puts the pair back on the review list.
- **28 items remain**, all already acted on by a rule and listed to be checked: the 23 joined careers and
  the 5 split ones.
- **Names, nicknames and previous names** (2026-11-16; `src/domain/names/official-name.ts`). A player's `name` is
  her official name and `aliases` file every other spelling under a kind: `nickname` (Maddie for
  Madeleine, a name in parentheses or quotes, a nickname written in as a middle word), `short-form` (a
  middle name or a second last name left out), `spelling` (a letter or two apart), `variant` (words in
  another order, a source's "(GK) 10") and `previous` (a name she no longer goes by: only a person says so).
  The official name is the fullest form, never a nickname or a part of another of her spellings; then a
  clean spelling over an annotated, uncapitalised or decorated one; then the spelling more sources give
  (each source once a season, MaxPreps' pages as one); then accents, apostrophes and hyphens kept; then the
  more official source: the school's own list, the overlay's cited pages, MaxPreps' rosters, a recruiting
  profile, the all-league list, a stat sheet. The all-league lists rank low on spelling only: of the
  one-against-one spelling ties between an all-league list and a MaxPreps roster, the list held the slip in
  nearly every one ("Mitchelle", "Caityln", "Neibuhr", "Maletec"); their full names still win through the
  first rule. Before the volleyball answers below, the rule changed 55 players' names (Nathan for Nate
  Crawford, Madeleine Grimsley, Breanna Plancarte Medina, Erika Toledano without "(GK)"); after them, 167
  players carry another spelling: 74 nicknames, 11 short forms, 53 spellings and 33 variants. A
  stint still shows what its own best source says. **`names`** in `data/player-identity.json` settles what
  the rule cannot: `official` (any spelling, a source's or not, when the basis says where it is from) and
  `previous`. Two entries so far: Jhayde Domingo (MaxPreps' 26-27 row has the names in each other's
  fields) and Megumi Pugel (Fremont volleyball's school list spells her "Magumi").
- **`pnpm build-players --review`** (`src/ingest/player-registry/review-report.ts`) prints three sections: the questions,
  grouped by pattern, most likely one player first (two lists of one season, each giving one spelling; a
  returning player under a new MaxPreps career; a name on last season's list and a career this season;
  neither; listed in one season at two levels, which is usually sisters), each side with its class year,
  numbers, MaxPreps career link and the pages its sources were read on; what a rule decided, to check; and
  the official names that came down to source order because the spellings' support was even.
  `--drafts <file>` writes a draft `sameAs`, `notSame` or `names` entry for each, its basis prefilled from
  the evidence and starting "DRAFT", which `data/player-identity.json` refuses until a person rewrites it.
- **The 27 volleyball look-alikes were answered on 2026-11-16** from the repository's copies of the lists
  (the live pages were not re-read): 23 are one player (`sameAs`) and 4 two people (`notSame`). Eleven
  were two lists of one 26-27 JV team each giving one spelling, where the lists otherwise agree almost
  name for name (Palo Alto 12 of 13, Branham 13 of 14, Monta Vista 15 of 16; at Fremont and Saratoga the
  school-only names are exactly the MaxPreps-only ones a letter off): Alvendia / Alvendina, Popok /
  Popek, Lyer / Iyer and the like. Seven were returning players under a new MaxPreps career (Caylee Chin /
  Chinn, Maddie / Madelyn Luceno), five a name on the 25-26 all-league list and a career in 26-27
  (Emmeline / Emme Liao, Kailaya / Kai Estrada). The two people: Christopher's Maia and Maja Ysabel
  Handog and Sacred Heart Cathedral's Caylee and Chelsie Chinn (varsity and JV in one season, different
  classes and numbers), Yerba Buena's Jenny and Jaylene Nguyen, and MacDonald's Maya and Nayla Castro (each
  a freshman, a year apart). **The weakest**: Pioneer's Mary / Marianggy Gonzalez (#8 then #7, a common
  last name; same class, one career ending as the other begins), and Saratoga's three, whose school list
  gives no grade.
- **62 more joins on 2026-11-22**, after the site's owner pointed out that Los Altos soccer's Kat Smith is
  field hockey's Katarina Smith: a pair no rule lists, because look-alike names are only compared inside
  one sport's team and a name in two sports only when it is spelled the same. A one-off scan of every
  school's players for like names (a shared or one-letter-off surname with a first name that is the same,
  a short form, or shares an initial; class years not contradicting) found the rest. **13 across sports**
  under two MaxPreps careers or a career and a list (Kat / Katarina Smith and Katie / Kaitlyn Byon at Los
  Altos, Jess / Jessica Lashgari, Maddie / Madison McDougall and Giuliana Borello's soccer row at Valley
  Christian, Leighton Osawa / Ozawa, Mj / Maryjane Meza); **3 inside one sport** the look-alike rule
  missed because both words differ (Abigail Volker / Abby Voelker, Luciana Lulu Gorse / Lulu Gorshe,
  and Liliana Klingler, whose soccer roster row drops a letter); **the 22 `possible-match` questions** left
  from the basketball and later builds; **the 11 `same-name-other-sport` questions** (Lizzie Moorehouse's
  NCSA profile is addressed mary-elizabeth-moorehouse; Mitty's two Lilly Jones careers carry one Hudl
  profile); and **13 players MaxPreps lists twice on one roster** under two careers, which the look-alike
  rule reads as two people when the rows do not share a number (four at Hollister, each a numberless row
  on both rosters and a numbered varsity row spelled another way; Santa Clara's Yaozeng / "Aaron (Yaozeng)"
  Huang). Three were read on the live pages (2026-11-22): Tyler Tsui (the all-league list's "Tsai";
  MaxPreps' 25-26 JV roster has Tsui and no Tsai), Nick / Nicholas Mego (Branham's 26-27 roster is last
  season's entered again, so the merged record's class of 2027 is a stale grade: he is class of 2026) and
  Gabe / Gabriel Andrade (the new row's "Fr." is wrong; Hudl has him class of 2029). The rest rest on the
  repository's copies of the lists. **The weakest**: Hollister's Gabriella / Gabby Sanchez, Homestead's
  Darren / Daren Lee and Milpitas's Matt / Matthew Johnson (common names), Saratoga's Tessie / Theresa
  Berger, and Riordan's Isabella / Izzy Saavedra. **Left apart, not established**: Eastside's Ally Ruiz
  (25-26 soccer all-league) and Ally Ruiz-Oxlaj (volleyball), Homestead's Grace Brunner (JV soccer) and
  Grace (Lizzie) Brunner (JV field hockey), and Wilcox's Yareli and Arely Hernandez; MaxPreps' career
  pages tie none of them. **`sameAs` cannot reach a record no source lists any more**: MacDonald's second
  Dewyond Williams (#13), Yerba Buena's Uriyah Pacual and Monta Vista's Hanna Mohammed are rows their
  coaches have since replaced (by #0 Dewyond Williams, Uriyah Pascsual and Hanaa Mohamed), and stay in the
  registry as separate records marked `gone`. (Since 2026-11-24 an entry whose career or name no source lists any
  more is curation drift: the build leaves it out with a warning instead of failing, and `pnpm roster-drift
  --identity` lists it; CI fails only a pull request that added or edited such an entry.) Two `names` entries keep an official name the joins would
  have changed (Giuliana Borello, Theresa Berger). After the build: 6,843 players (6,275 with a MaxPreps
  career, 568 known by name alone), 86 in more than one sport, and no question left on the review list.
- **22 more joins and two pairs kept apart on 2026-12-24.** Three players were on one MaxPreps varsity roster twice: a
  stat import had made a row for each number a player wore (Oakwood volleyball, two players), or one under the formal
  first name (Los Altos soccer). The rest are one student spelled two ways on two of a school's lists, twelve of them in
  two sports, which the look-alike rule does not compare. `distinct` holds its first two entries: two pairs of rows on
  Silver Creek's volleyball JV whose first names were ID numbers, which the read drops, so that only one last name was
  left on both and the one-name rule had joined them. Seven `names` entries go with these, four of them for basketball
  names MaxPreps mistypes. **A name with two letters turned round is settled here, not in
  `src/domain/names/confirmed-spellings.ts`**: a row respelled at the read could not be the player the registry had under
  the old spelling (`couldBe`, `src/ingest/player-registry/build/assign-ids.ts`), and would be given a new id. A player whose
  id was made from the career the row is still under gets the same id back, so a respelling at the read is safe there: three
  basketball names have one since 2026-12-24 (Santa Clara, Salinas JV and MacDonald), with the committed copies respelled too.
- **2026-11-16 build**: 5,475 players (4,955 with a MaxPreps career, 520 known by name alone), 6,766 stints,
  11,153 observations, 984 in more than one season, 36 in more than one sport, 59 conflicts inside a stint
  and 60 class-year conflicts. The review list holds only what a rule decided: 44 joined careers and 9
  split ones.
- **2026-11-14 build, after those answers**: 3,946 players (3,488 with a MaxPreps career, 458 known by name
  alone), 4,834 stints, 7,638 observations, 631 players in more than one season, 22 in more than one sport,
  50 conflicts inside a stint and 57 class-year conflicts. Before them it was 4,030 players.
- **Seasons.** `built` names the (sport, season) pairs a build read. A season whose files are gone is
  carried forward from the previous `data/players.json` as it was, which is how the registry outlives the
  rollover that overwrites `rosters.json`: **run `pnpm build-players` before the rollover**. A past season
  the registry saw live is only topped up from its later files (its all-league lists), never rebuilt from
  them. Inside a season being rebuilt, a stint or a player no source lists any more (a row a coach deleted)
  is kept as the earlier build left it and marked `gone`. A join made in a season no longer rebuilt stays
  made.
- **Ids.** A rebuild keeps every id. A player known by name keeps hers when a career id arrives; when two
  records become one, the one with more stints keeps its id and the other becomes a `formerId`; a record
  split back out takes back the id it was founded under.
- **Filed by person (since 2026-11-26).** A person's recruiting pages (`data/player-accounts.json`), club ties
  (each sport's `clubs.json` `memberships`) and college commitment (`data/commitments.json`) are filed under her
  registry id, not under a roster row, so nothing needs re-keying at a rollover or when she changes school, squad
  or sport. `pnpm build-players` writes two files per sport with the registry. `data/<sport>/team-rosters.json`
  (since 2026-12-05) is the rosters the pages read: each team's varsity and JV squad, read from a list of record
  (MaxPreps where it lists anyone, else the school's list; for JV the fuller list; or the one a person names in the
  overlay's `listOfRecord`), every row named by its person, with the other sources' fills and disagreements
  ([The rosters the pages read](../people/rosters.md#rosters)). `data/<sport>/player-index.json` is what the pages show of those people's
  recruiting pages, and the people something is filed under whom no roster lists any more. The loaders find people
  through them, and both are held to be what a build writes (`tests/ingest/player-registry/players-registry.test.ts`). The build also keeps
  the person-filed files keyed: an id it retires (two records found to be one person) is rewritten to the one
  that stayed, and every `name` to the official one. A page's class year is a statement about its person, added
  to her latest stint (in the page's sport where she has one there), so it still counts in `classOf`.
- **`playerId` in the roster overlay.** A record of `data/<sport>/rosters-enrichment.json` is about a person. It
  joins the row its `athleteId` names while that row still has the record's `fullName`, and `pnpm build-players`
  writes that row's player beside the key as `playerId` (never a `gone` stint's). Since 2026-12-05 a record whose
  row MaxPreps reissued or respelled follows its `playerId` to the row the registry reads her from
  (`src/ingest/player-registry/overlay-join.ts`): to the row she owns, or, while a refresh is read and the registry has not seen
  the new rows, to the one unowned row with her career or name; never to a row that is another person's. The build
  then rewrites the record's `athleteId` and `fullName` to that row and keeps the `playerId`; a record that joins
  no row is left as it is, under her current id. The build runs again on its own result when that changes which
  rows the records join, so one run settles. The site does not read `playerId`. A file is rewritten only when a
  key in it changes.
- **Changing schools (since 2026-11-26).** A name is never joined across schools by rule. `possible-transfer`
  lists one name at two schools never in the same season, with class years that do not contradict and that each
  school's seasons can hold (a graduate, or a player in eighth grade the other season, is two people). A person
  answers with `sameAs` (a name to a career at another school, or with `isTeam`/`isSport` to a name there) or
  `notSame` with `otherTeam`/`otherSport`. The first build listed seven: Kiley McGibben (Sacred Heart Prep to
  Menlo, volleyball, #4 both seasons), Thais Ross (Los Altos to Mountain View, volleyball, #12 both seasons) and
  Ella Claveran (Presentation to Mitty, soccer) were joined on 2026-11-26; Josiah Olmos (Cupertino, Capuchino),
  Derrick Jones (Overfelt, Hollister), Esha Singh (Fremont, Cupertino) and Reagan Connors (Kings Academy, Willow
  Glen) are left: common names, or grades that do not follow on. No page shows a player's previous school.
- **It may lag.** The winter refreshes refetch rosters weekly and do not run `pnpm build-players`, so a new
  row can be missing here until someone does. The tests hold what the file says to be true and its ids
  stable, not the file complete; `pnpm build-players --check` says whether a build would change anything.
