# Weight budgets

`pnpm assert:budgets` (scripts/checks/assert-budgets.ts) holds a finished build to a weight a line: the HTML gzip of its
pages, the first-load JS of its routes, the snapshot, and the Worker. The limits are in scripts/checks/lib/budgets/, one
file a subject, each beside its current number. This page says how a limit is set, and keeps the measurement behind each.

## How a line works

- **Baselines.** tests/golden/page-weights-main.json holds the site's pages before the leagues were added, measured on
  `main`; its `_meta.method` says how. gzip is node:zlib level 9, and first-load JS is `firstLoadUncompressedJsBytes` from
  .next/diagnostics/route-bundle-stats.json. The baselines never change. A page kind that has none of its own is a multiple
  of the nearest that has: the tournaments' and the club season's pages, of `schedule`, the long list of games.
- **A multiple** is measured × 1.12 / baseline, rounded up to one decimal, which leaves about 12 % for what a season adds.
  A family of pages is held by its largest. This is what DESIGN calls §24.6's rule.
- **When a line moves.** One that is over, or within 5 % of, its limit is measured again and moved by the same rule, from
  its own measurement, never by a factor for all. Look first for what can be made smaller. Build at a fixed instant
  (`SCVAL_BUILD_AT`), and take the heavier of the sport's `next build` and its Worker prerender (the Worker's, by 2 to 5 %,
  in every case so far).
- **A live event's lines** come from the larger of two builds: its file as committed, and the same file with every game
  final and every placement side named.
- **First-load JS** may be 25 KB over the baseline page nearest in size, and 52 KB more on vinext, whose client runtime
  weighs that over Next's. It was 24 KB until 2026-12-29, when the "Updated" stamp became a script of 0.8 KB on every
  page and `/rankings`, 0.1 KB under its line, went over it. A config, the registry or zod reaching the browser is tens of
  KB, which is what the line is for.
- **The Worker's gzip** is the measured bytes plus about 10 %, rounded up to 100 KB over the baseline, a sport at a time.
  **Its start-up JS** has one line for every sport, 1600 KB.
- **Warning or failure.** A page's weight and the snapshot's grow with the season's data, so since 2026-12-01 one over its
  line is a warning on the run: a busy week of games never turns ci red (the soccer and basketball `/schedule` pages did,
  that day). First-load JS and the Worker's lines fail, as does a page that is not there. In the NCVA refresh's gate
  (scripts/refresh/ncva-gate.sh) none fails: a size never holds a league's results back.

After filling a bracket file (data/field-hockey/ccs-bracket-*.json, sds-brackets-*.json), measure `/playoffs` again in the
same change: the drawn brackets add about 8 KB.

## Every line

| Measure | Limit |
|---|---|
| the sport's snapshot.json, raw | SNAPSHOT_MAX_BYTES, 6.5 MB; a note over SNAPSHOT_WARN_BYTES, 5.5 MB (src/ingest/pipeline/steps/assemble-step.ts) |
| `/` HTML and RSC | each 4.4 × `index` |
| `/standings` | 1.5 × `standings` (volleyball 1.8 ×) |
| each `/standings/<league>` | 1.8 × `standings` |
| `/schedule` | 0.8 × `schedule` (volleyball 0.9 ×) |
| each `/schedule/<league>` | 2.0 × `schedule` |
| `/teams`; largest `/teams/<slug>` | 5.6 ×, 7.2 × `teams` |
| `/playoffs` | 5.1 × `playoffs` |
| `/leaders` | 2.7 × `standings` |
| the festival's hub, schedule, clubs; largest division, team (field hockey) | 0.5, 0.6, 0.4; 0.4, 0.3 × `schedule` |
| Shooting Star's, the same five | 0.8, 1.2, 0.5; 0.7, 0.3 × `schedule` |
| the Winter Escape's, the same five (DESIGN §54) | 0.5, 0.7, 0.4; 0.7, 0.3 × `schedule` |
| the NITQ's season hub; the largest of a site's five (DESIGN §49) | 0.4; 0.4, 0.4, 0.3, 0.4, 0.3 × `schedule` |
| `/tournaments`; largest archived edition, past division, ranking-only division (DESIGN §44, §58, §74) | 0.3; 0.3, 0.8, 0.7 × `schedule` |
| `/national-clubs`; largest club page (DESIGN §59, §74) | 0.4, 0.4 × `schedule` |
| `/clubs`; largest `/clubs/<club>` (field hockey, DESIGN §75) | 0.3, 0.4 × `schedule` |
| `/rankings`; `/college-rankings` (field hockey, DESIGN §78, §83) | 1.1, 1.2 × `schedule` |
| largest age group, round, day of play (volleyball, DESIGN §41) | 0.4, 0.7, 1.1 × `schedule` |
| `/club-season/your-teams`; largest club team season | 0.7, 0.3 × `schedule` |
| `/clubs`; largest `/clubs/<club>`; `/recruiting` (volleyball, DESIGN §17) | 0.3, 0.4, 3.2 × `schedule` |
| first-load JS of `/`; of `/schedule/<league>`; of `/teams` and `/teams/<slug>` | `index`, `schedule`, `teams` + 25 KB |
| first-load JS of `/standings/<league>`, `/leaders`, the `/tournaments` and `/national-clubs` routes, field hockey's `/clubs` routes, `/rankings`, `/college-rankings`, `/club-season` and the club season's | `standings` + 25 KB |
| first-load JS of `/schedule` (DESIGN §40) | `standings` + 25 KB where home is Scores, `index` + 25 KB where it is the club season |
| the script of the map on `/rankings` and `/college-rankings`, fetched after the page is drawn, uncompressed | 16 KB |
| Worker gzip: field hockey, soccer, basketball, volleyball, the VAL | baseline + 1300, + 1100, + 1500, + 1900, − 100 KB |
| JS the Worker loads at start, uncompressed | 1600 KB |

The rows of a live event name its pages by the event (`/festival/clubs`), wherever they are under `/tournaments`.

## Measurements, by line

Oldest first unless a section says otherwise. "The five-league tree" is commit 43807a3, the site before Southern
California joined; multiples and bytes are of the baselines above.

### The Southern California amendment (DESIGN §24), 2026-10-06

The 99-team, nine-league build crossed nine lines of the table (the Worker among them) and came within 1 % of a tenth
(`/playoffs`), so nine multipliers and the Worker allowance were raised, each from its own measurement, never by a
uniform factor. The tree after the amendment was built on the committed live snapshot
(data/field-hockey/snapshot.json, fetched 2026-10-06T03:19Z: 99 teams, 871 games) at a fixed instant:

```sh
SCVAL_BUILD_AT=2026-10-06T12:00:00Z pnpm build && pnpm assert:budgets
```

The tree before it (commit 43807a3, five leagues) was built at the same instant on its own snapshot (49 teams, 397
games, fetched 2026-10-05T21:22Z): the pre-amendment code cannot load the 99-team file, so "before" and "after" differ
in data as well as code, as on 2026-10-04. The golden baselines were not touched.

Every line that was over (or within 5 % of) its limit got ceil10(measured × 1.12 / baseline) / 10: the measured bytes
plus the usual ~12 % of headroom, rounded up to one decimal. For the per-league loops the measured number is the
loop's largest page (North County in both).

| Line | Multiple | Measured after | Before | Limit | Used |
|---|---|---|---|---|---|
| `/` HTML | 2.2 → 4.4 × | 99,016 B | 52,077 B | 112,429 B | 88 % |
| `/` RSC | 2.2 → 4.4 × | 61,010 B | 31,341 B | 69,494 B | 88 % |
| `/standings` | 1.0 → 1.2 × | 34,040 B | 22,643 B | 39,754 B | 86 % |
| each `/standings/<league>` | 1.25 → 1.8 × | 50,431 B (north-county) | | 59,630 B | 85 % |
| each `/schedule/<league>` | 1.25 → 2.0 × | 213,698 B (north-county) | | 240,888 B | 89 % |
| `/schedule` | 0.5 → 0.6 × | 62,263 B | 38,622 B | 72,266 B | 86 % |
| `/teams` | 3.0 → 5.2 × | 44,318 B | 28,165 B | 50,341 B | 88 % |
| `/playoffs` | 2.0 → 2.3 × | 37,375 B | 29,970 B | 43,224 B | 86 % |
| `/leaders` | 1.2 → 2.3 × | 66,035 B | 38,549 B | 76,194 B | 87 % |
| Worker gzip | baseline + 600 → + 1000 KB | 2,245,128 B | 1,916,727 B | 2,449,651 B | 92 % |

Unchanged: the team pages (largest Tamalpais, 49,311 B, 85 % of 6.0 ×: outside the 5 % band), the snapshot caps
(src/ingest/pipeline/steps/assemble-step.ts, raised by the pipeline work) and every first-load JS line (the region
switcher added no client module; the deltas are under "First-load JS"). The snapshot's caps moved from 1.6 / 1.2 MB to
3.2 / 2.4 MB. The same numbers are in DESIGN §24.6.

The design review's estimates (`/` 3.3–3.5 ×, `/teams` 6.5 ×, `/standings` 1.5 ×, `/schedule` 0.75 ×, `/leaders` 2.4
×) were estimates; the multipliers above are from the measurement.

### The snapshot

6.5 and 5.5 MB since 2026-12-31 (3.2 and 2.4 before), one pair for every sport, above a whole season of the largest.
That day's files: volleyball, its season over, 5,150,372 B; basketball 4,277,008; soccer 2,889,759; field hockey, its
season over, 2,490,738; the VAL 116,177.

### `/`

2.2 × since 2026-10-03 (it was 2.0 ×). The four-league home page reached 51.2 KB HTML gzip after that day's data
refresh, over the old 49.9 KB line. The savings came first: one .sx-monogram rule instead of eight utilities per tile,
and the pinned card's 43 views joined to the search index on slug instead of each carrying the team's name and colors
(−1.1 KB HTML, −1.0 KB RSC), which left 48.1 / 28.4 KB. 2.2 × (54.9 / 33.9 KB) leaves about 12 % for what the season
adds (postseason lines and cards), not room for a new section. Unchanged for the EAL (DESIGN §22.6): on 2026-10-04
(build instant 12:00 UTC) the five-league home page, its fifth panel and card and 49 pinned-card views, measured
52,466 / 31,908 B (93 % / 92 % of the line); the four-league tree before it, built the same day, 49,255 / 29,100 B.
4.4 × since 2026-10-06 (DESIGN §24.6): both regions render in the page (the region toggle only hides one, so a reader
without JavaScript gets both and the layout never shifts), with nine league panels and cards, two Find-your-team
grids, two Latest blocks and 99 pinned-card views. The five-league tree measured 52,077 / 31,341 B on its own snapshot
at the same build instant; this one 99,016 / 61,010 B (3.88 × / 3.86 ×), 88 % of the new lines (112,429 / 69,494 B).
In a build whose home is the club season (src/catalog/sports/home.ts; volleyball's since 2026-12-06, DESIGN §40) these
two lines weigh the club season's hub, far under them, and today's score view is held by `/schedule`'s lines below.

### `/standings` and `/standings/<league>`

1.2 × since 2026-10-06 (it was 1.0 ×): the overview holds both regions' nine tables, 34,040 B (22,643 before), 86 % of
39,754 B. 2026-12-14, by §24.6's rule (measured × 1.12 / baseline, rounded up to one decimal) on the heavier of each
sport's `next build` and Worker prerender (the Worker's, 2 to 5 % over, in every case), all at one instant: 1.5 × (it
was 1.2 ×) for every build but volleyball's, from basketball's 41,656 B (field hockey 40,213 B, both over the old
39,754 B line); 1.8 × for volleyball's ten leagues, 51,849 B (48.6 KB on Next).

1.8 × since 2026-10-06 (it was 1.25 ×): North County's three divisions (19 teams, one table each) make the largest
league page, 50,431 B, 85 % of 59,630 B. SCVAL is next at 43,365 B (39,466 on the five-league tree), then City at
38,571 B.

### `/schedule` and `/schedule/<league>`

2.0 × since 2026-10-06 (it was 1.25 ×): North County's 19 teams play a double round robin in each division, so its
schedule holds the most games, 213,698 B, 89 % of 240,888 B. City is 151,813 B and SCVAL 146,131 B (143,078 on the
five-league tree).

0.6 × since 2026-10-06 (it was 0.5 ×): Recent and Next per region, 62,263 B (38,622 before), 86 % of 72,266 B. In a
build whose home is the club season it also carries the first-visit "Find your team" block and its search index, which
move with the score view (DESIGN §40). 2026-12-14, by the same rule on the same builds: 0.8 × (it was 0.6 ×) for every
build but volleyball's, from basketball's 84,241 B (79.2 KB on Next; soccer 73,837 B, field hockey 62.7 KB); 0.9 × for
volleyball's, 92,275 B.

### `/teams` and `/teams/<slug>`

49 teams on 2026-10-04: 27,546 B (2.85 ×, 95 % of the line), from 25,316 B for the 43 teams of the four-league tree
built the same day. 5.2 × since 2026-10-06 (it was 3.0 ×): 99 teams in two region lists, 44,318 B (4.58 ×; the
five-league tree measured 28,165 B, 97 % of the old line, on its own snapshot), 88 % of 50,341 B. 5.6 × since
2026-11-03 (it was 5.2 ×): 47,931 B, 95.2 % of the old line and 88 % of 54,214 B.

Every team page, all 49: the largest was ~39 KB gzip on 2026-10-03 (Tamalpais, 40,208 B: about 4.2 × the 9,681 B
baseline) with both the Roster and the Player stats section; 6.0 × leaves room for a busy week of games, not for a
table per player. On 2026-10-04 Tamalpais was still the largest (41,605 B, 4.3 ×) and the largest EAL page was Davis
(37,276 B). Unchanged on 2026-10-06 (DESIGN §24.6): all 99, the largest still Tamalpais (49,311 B, 5.1 ×, 85 % of the
line; 45,893 B on the five-league tree); the SoCal pages run from 27,900 (Southwest) to 45,382 B (Canyon Hills).
7.2 × since 2026-12-31 (it was 6.0 ×): volleyball's St. Ignatius, its season over, 61,779 B, and basketball's Saint
Francis were over the old line, 58,086 B; 89 % of 69,703 B.

### `/playoffs`

2.3 × since 2026-10-06 (it was 2.0 ×): the San Diego Section block with its City, North County and Metro cards (each
team's playoff division) and the Sunset card, 37,375 B (29,970 before), 99.4 % of the old line and 86 % of 43,224 B.
3.3 × since 2026-10-30 (it was 2.3 ×): the postseason's games listed in game rows (the two "This week" strips, the
Tournament of Champions, the SCVAL crossovers, the EAL results), 54,338 B, 126 % of the old line and 88 % of 62,017 B.
The drawn brackets add about 8 KB more (below). 4.0 × since 2026-11-03 (it was 3.3 ×): the postseason games
the data refreshes added since Oct 30, 66,694 B, 107.5 % of the old line and 89 % of 75,172 B. 5.1 × later that day:
the CCS seeds, the San Diego Section's three brackets and the MCAL tournament drawn, 83,957 B, 111.7 % of the 4.0 ×
line and 88 % of 95,844 B (below).

The postseason week (2026-10-30, DESIGN §24.6): the `/playoffs` line alone, by the same rule (measured × 1.12 /
baseline, rounded up to one decimal), 2.3 → 3.3 ×. The page now lists the postseason's games in the site's game rows
(the "This week" strip per region, the Tournament of Champions' seven games, the SCVAL crossovers, the EAL Super
Regional's results, the SDS round dates), each row the twin phone/desktop markup every list uses: built on the
committed snapshot (fetched 2026-10-29, "today" Oct 30) at 54,338 B against the 43,224 B line (126 %), so the line is
62,017 B (88 %). The two brackets add about 8 KB gzip when their owner files are filled (the 2025 CCS and SDS fixtures
render 3.8 and 4.2 KB): whoever commits a filled data/field-hockey/ccs-bracket-2026.json or
data/field-hockey/sds-brackets-2026.json re-measures this line in the same PR.

November (2026-11-03, DESIGN §24.6): by the same rule, the two lines that were over or within 5 % of their limit,
built on the committed snapshot of 2026-11-03 ("today" Nov 3, both bracket files still empty). `/playoffs` had grown
with the postseason games the data refreshes added since Oct 30 to 66,694 B, 107.5 % of the 62,017 B line, so 3.3 →
4.0 × (75,172 B, 89 %); `/teams` stood at 47,931 B, 95.2 % of 50,341 B, so 5.2 → 5.6 × (54,214 B, 88 %). Every other
line had more than 5 % left (`/standings` the closest, at 94.6 %); the first-load JS lines are not multipliers and
were not touched. The bracket note above stands: whoever fills a bracket file re-measures `/playoffs`.

The brackets (2026-11-03, later the same day): the `/playoffs` line alone, by the same rule, as the bracket note asks
of the PR that fills a bracket file. With the CCS seeds (data/field-hockey/ccs-bracket-2026.json, from the MaxPreps
tournament page) and the San Diego Section's three brackets (data/field-hockey/sds-brackets-2026.json, from the
Section's sheet) filled, and the MCAL tournament drawn in its `#mcal` section (its bracket and seeds table, as every
other league's postseason is drawn on the page), built on the committed snapshot of 2026-11-03: 83,957 B, 111.7 % of
the 75,172 B line, so 4.0 → 5.1 × (95,844 B, 88 %).

### `/leaders`

Six school boards of 10 places and four player boards of 25 (seven and five since DESIGN §27), 15 of them behind "Show
N more" (src/site/features/leaders/leaders-view.ts): ~28 KB on 2026-10-03. The player boards' places to 25th (DESIGN
§23) took it from 29,328 to 34,664 B on 2026-10-04 (51 more rows), over the 1.0 × line, which moved to 1.2 ×; listing
every tied row (no cap since §23) took it to 35,499 B the same day. The places are fixed but the rows sharing them are
not, so a long tie is how this page grows. 2.3 × since 2026-10-06 (it was 1.2 ×): every board twice, once per region
(DESIGN §24), 66,035 B against 38,549 B for the five-league tree on its own snapshot (97 % of the old line already),
87 % of 76,194 B. Ties still grow it. 2.7 × since 2026-10-15 (it was 2.3 ×): the Elo-adjusted goals and points boards
in each region (DESIGN §27), 79,350 B against 69,683 B without them on the same snapshot, over the old line; by
§24.6's rule (measured × 1.12 / baseline, rounded up) 89 % of 89,446 B.

### The club season's home (2026-12-06, DESIGN §40)

Two first-load JS rows, no multiplier moved. `/` renders the club season's hub in the volleyball build
(src/catalog/sports/home.ts), so the `/` lines weigh the hub there and today's score view is held where it lives:
`/schedule` gains a first-load JS row in every build (`standings` + 24 KB where home is Scores, `index` + 24 KB where
it is the club season), and `/club-season` one (`standings` + 24 KB) in the build that has the page.
app/schedule/page.tsx imports the first-visit block (src/site/features/home/ScheduleFindYourTeam, the server module
over the client FindYourTeam) with `await import()` only inside a branch the bundler folds on the literal
`process.env.SCVAL_SPORT === 'volleyball'`: Next counts a client module a route's server modules import statically as
that route's, rendered or not, and a static import put the block's script (+9,517 B in field hockey) on every build's
`/schedule`. That import is held by tests/site/prefs/home-switch.test.ts ("/schedule's first-visit block"), not by the
`/schedule` row, whose line is above the leaked weight (field hockey's `/schedule` with the static import, 493,145 B,
against `standings` + 24 KB, 494,463 B); the row still catches a config, registry or zod leak. Measured on builds of
this tree at SCVAL_BUILD_AT=2026-12-06T12:00:00Z, against the field hockey and volleyball builds of 660f7a2 made for
the design (before → after):

- field hockey `/schedule` first-load JS 483,414 → 483,628 B (`/about` + 1,180 B, as before; `/about` grew 214 B on
  every route), no "Find your team" block in it
- volleyball `/schedule` first-load JS 482,627 → 492,358 B, HTML 493,302 → 524,967 B (the block and its search index;
  43.9 KB gzip of the 70.6 KB line)
- volleyball `/` first-load JS 492,144 → 481,661 B, `/club-season`'s; HTML gzip 44.2 → 20.7 KB (the hub). app/page.tsx
  imports the score view only inside a branch folded on the literal `process.env.SCVAL_HOME` (both build configs
  inline SPORT_HOME); with a static import it was 492,358 B, the first-visit block it never renders.
  tests/site/prefs/home-switch.test.ts holds it.
- volleyball `/club-season` first-load JS 481,661 B, of the 494,463 B line

### The tournaments (field hockey)

The National Hockey Festival (DESIGN §35.8), field hockey's build only. Its pages have no baseline on `main`, so each
line is a multiple of the nearest page kind that has one: `schedule`, the long game list, which is what the festival's
schedule, hub, division and club pages mostly are (295 games, 118 hidden follow cards on the hub). The lines were set
on 2026-11-26 by §24.6's rule (measured × 1.12 / baseline, rounded up to one decimal) from the larger of two builds of
this tree: the committed file (24 of 295 games final) and the same file with every game final and every placement side
named, the event's end state. The schedule page grows most with results (50.8 → 55.8 KB, a score on every row); the
hub shrinks (its "Up next" empties).

Shooting Star Thanksgiving (DESIGN §37): 730 games and 296 hidden follow cards, so about twice the festival's. Set on
2026-11-28 by the same rule from the committed file (338 of 730 games final), with 5% more for the end state the
festival's schedule page showed (a score on every row): hub 91,545 B, schedule 122,563, clubs 43,660, largest division
(U19) 66,621, club (NorthEast Elite) 45,397, team 27,644.

The National Indoor Tournament Qualifier's pages (/nitq, DESIGN §49.6), each a multiple of the baseline `schedule`
page's HTML gzip, by §24.6's rule (measured × 1.12 / baseline, rounded up to one decimal) from the larger of two
builds: the committed file (no game played) and the same file with every game final and every crossover side named.
Measured 2026-12-18 (next 16.4.6), baseline `schedule` 117.6 KB: hub 27.3 / 28.9 KB, schedule 24.5 / 25.7, clubs 20.0
/ 20.2, largest division 27.2 / 29.2 (u16), club 26.9 / 28.4 (pinnacle-field-hockey), team 18.5 / 18.8. The hub
re-measured 2026-12-20 with every game final, once it gained "Qualified for the NIT" and "Last weekend" (DESIGN
§49.7): 36.5 KB, so 0.4 (36.5 × 1.12 / 117.6 = 0.35, rounded up); the other pages stay under their lines (largest
division 31.2 KB, club 28.9, team 18.9).

Since DESIGN §49.8 each line holds the largest page of its kind across every posted site (/nitq/<site>/…). Re-measured
2026-12-20 with four sites (Ithaca 88 of 96 games final, the largest of each kind but the club page): hub 32.8 KB
(0.4), schedule 27.7 (0.3), clubs 22.5 (0.21 → 0.3), division 31.9 (ithaca/u16: 0.30 → 0.4), club 28.8 (0.3), team
18.8 (0.2).

The team line, 2026-12-31: Fitchburg's schedule is posted, none of its 192 games played, and its largest team page
(u16-nee-red) is 25,831 B on the Worker, over 0.2 × (24,089 B), so 0.3 (71 % of 36,133 B), which leaves room for its
scores.

The season hub, /nitq (DESIGN §49.8), which grows with every team qualified. Built 2026-12-20 with 68 of 324 NIT
places decided: 25.9 KB. The same page rendered over a full season (Brighton's results copied to all fourteen sites,
every place decided) adds 5.8 KB of gzip to the page's own markup, so about 31.7 KB built: 31.7 × 1.12 / 117.6 = 0.30,
rounded up to 0.4.

The NFHCA Winter Escape Showcase's pages (/winterescape, DESIGN §54.6), set the same way from the same two builds (the
committed file, no game played; the same file with all 340 games final and every placement side named). Measured
2026-12-20 (next 16.4.6), baseline `schedule` 117.6 KB: hub 49.1 / 51.5 KB, schedule 60.2 / 66.1, clubs 34.9 / 35.5,
largest division 62.1 / 66.1 (open), club 33.3 / 35.7 (key-biscayne-field-hockey), team 22.9 / 23.3.

The tournaments index and the archive's pages (DESIGN §44, §58), each a multiple of the baseline `schedule` page's
HTML gzip by §24.6's rule (measured × 1.12 / baseline, rounded up to one decimal). The /club-results lines were set on
2026-12-13: the hub 34,297 B → 0.4 ×; the largest edition page (the Cal Cup, 14 divisions) 26,027 B → 0.3 ×; the
largest division page (the NIT's U-14 Wave 2: 142 teams, 355 games) 64,895 B → 0.7 ×. Since DESIGN §58 the index holds
what the hub did and the ranking-only editions' list, the edition pages carry a tab row and Other years, and the
ranking-only editions have pages of their own. Re-measured on 2026-12-21 (next 16.4.6, baseline `schedule` 117.6 KB):
the index 40.7 KB (0.39, so 0.4); the largest archived edition, still the Cal Cup, 27.3 KB (0.26, so 0.3); the largest
past division, still the NIT's U-14 Wave 2, 64.0 KB (0.61, so 0.7); the largest ranking-only division, the 2025 NIT's
U-14 Wave 2, 57.7 KB (0.55, so 0.6).

The national clubs (DESIGN §59), set on the build of 2026-12-21, 221 club pages: the index 29,933 B (× 1.12 = 0.28) →
0.3 ×; the largest club page, WC Eagles (28 editions, 185 teams), 27,141 B (× 1.12 = 0.25) → 0.3 ×.

One page per club and the results redesign (DESIGN §74), 2026-12-24 (next 16.4.6, baseline `schedule` 117.6 KB). An
event's club pages are gone, and with them their lines. Every other page of a live event was measured again and holds its
line but two: Shooting Star's hub, 73.7 KB now that its results lead and its list of clubs is the Clubs tab's (0.70, so
0.8 from 0.9), and the largest NITQ site's schedule, Fitchburg's, posted since the line was set, 36.3 KB (0.35, so 0.4
from 0.3). The index is 24.9 KB from 40.7 (0.24, so 0.3). A division page prints a game under what it decided and again
in each team's folded run: the largest past division, still the NIT's U14 Wave 2, is 82.0 KB from 64.0 (0.78, so 0.8),
the largest ranking-only one, the 2025 NIT's U14 Wave 1, 70.2 KB (0.67, so 0.7). An edition of one division is that
division's page, and weighed with them. The index of clubs is 30.7 KB (0.3); the largest club page, WC Eagles, 34.3 KB
with its games ahead (0.33, so 0.4).

California's clubs listed once (DESIGN §75), the same day and baseline: one of this site's clubs has its tournaments on
its page at `/clubs`, so both routes have a line in field hockey's build. The list is 19.6 KB (0.19, so 0.2) and the
largest club page, SF Hawks, 34.9 KB (0.33, so 0.4), beside `/national-clubs`' 30.8 and 34.8.

`/rankings` (DESIGN §78), 2026-12-25 (`SCVAL_BUILD_AT=2026-12-25T06:00:00Z`): 102,591 B on Next and 105,438 B on the
Worker, 0.88 × `schedule`, so 1.0 (120,444 B). It is one page of 193 clubs, each with its open part, which the page
holds twice, as markup and as the data React reads. A club's row is some 530 B, so the line has room for about 28
more; the 51 clubs ranked last season alone are there already, and a club that plays its first event changes its row
and adds none. The state outlines are a file of their own (`public/maps/us-states.svg`, 89,338 B, 32,288 B gzip),
fetched once and cached.

With Canada's clubs (DESIGN §79), the same day and build instant: 106,476 B on Next, so room for about 26 clubs more
there, for seven clubs, the nine provinces and `main`'s own changes since. The outlines are 105,008 B, 38,606 B gzip.

With the clubs' logos (DESIGN §80), 2026-12-28 (`SCVAL_BUILD_AT=2026-12-28T06:00:00Z`), on the Worker, four pages were over
their line or within 5 % of it. A square's markup is some 15 B of gzip a club, and a page holds it twice:

- `/national-clubs`, 225 clubs: 39,409 B, 3,437 of them the squares' (0.37, so 0.4 from 0.3);
- `/rankings`: 115,915 B, 2,746 the logos' (1.08, so 1.1 from 1.0);
- `/clubs`: 23,223 B, 723 the squares' (0.22, so 0.3 from 0.2);
- the festival's Clubs tab, its games all played: 34,714 B, 866 the squares' (0.32, so 0.4 from 0.3).

The logos themselves are not in these lines: a list's square is 0.6 KB, or 1.6 KB on a 2x screen, fetched as it comes near.

`/college-rankings` (DESIGN §83), 2027-01-02 (`SCVAL_BUILD_AT=2027-01-02T06:00:00Z`), on the Worker: 120,585 B, 280 teams
with their open parts, 1.00 × `schedule`, so 1.2. It changes once a year, with the season built. `/rankings`, the same
build: 123,308 B, 93 % of its line.

### The club season (volleyball)

The NCVA league's pages (DESIGN §41), volleyball's build only. No baseline on `main`, so each line is a multiple of
`schedule`, the long match list, as the festival's are. Set on 2026-12-12 by §24.6's rule (measured × 1.12 / baseline,
rounded up to one decimal) on the archived 2026 Power League (event 2136, every round public and played), at level 9:
the largest age group page (14s: its standings and its rounds' links) 36,080 B → 0.4 ×; the largest round page (14s
League 2) 65,099 B → 0.7 × (0.61); the largest team page 20,436 B → 0.2 × (DESIGN §41.6). One page per age group
holding every round would be 0.4 MB of gzip for the 14s, 3.7 × schedule, past every line of this table: the reason the
rounds are pages of their own (DESIGN §41.2).

The largest day page (Sat May 9, 2026: 535 of the day's 593 matches, those of local clubs' teams; each followed-team
card hidden in the markup) is 95,594 B at level 9 (1,856,027 B before compression), 0.9 × `schedule`'s 120,444 B =
108,400 B: it is 88 % of its line (§24.6: 95,594 × 1.12 / 120,444 = 0.889, rounded up), so the headroom is 12 %, thin:
a heavier season's day (more local teams, or a second event the same day) will need the line looked at, and the day
page cannot be cut without dropping matches a family looks for (DESIGN §41.7). 1.1 × since 2026-12-31: the same day is
113,428 B on the Worker, over that line; 86 % of 132,488 B.

The followed teams' page: a hidden card for each of the 422 teams, 46,052 B at level 9 (626,454 B raw) → 0.5 × (46,052
× 1.12 / 120,444 = 0.43, rounded up to a tenth), 58.8 KB; the hub that carried the cards weighed 56.8 KB (DESIGN
§41.9). The season in every follow value and the stale line's rules (DESIGN §41.8) came after: about 49,300 B expected,
not yet built. 0.7 × since 2026-12-31: 66,361 B on the Worker, over 60,222 B; 79 % of 84,311 B.

A team's season page: 0.3 × since 2026-12-14 (it was 0.2 ×), by the rule: the largest, academy-volleyball's 2025-26
g17acdvp1nc, 28,432 B on the Worker (26.0 KB on Next), over the old 24,089 B line.

The club pages with the club's league teams (DESIGN §17.7), volleyball's build only: the
other builds' /clubs pages have no line (DESIGN §17.6). Each line is a multiple of `schedule`, as the league pages'
are, set on 2026-12-12 by §24.6's rule (measured × 1.12 / baseline, rounded up to one decimal) at level 9 on the
archived 2026 Power League and main's clubs.json of 805 memberships: /clubs 20,695 B with the teams (0.17 → 0.2 ×);
the largest club page 33,696 B (MVVC: its 21 teams, its players by name under them, the rest in full rows; 0.28 ×, ×
1.12 = 0.313 → 0.4 ×). Before the teams, on the 736 memberships of the day before: /clubs 19,559 B, the largest club
page 36,382 B (Vision, every player in a full row). The 2026-27 file adds a season's section to each club page from
January, so these are the lines that will move first.

`/clubs`: 0.3 × since 2026-12-14 (it was 0.2 ×), by the rule: 24,776 B on the Worker (22.6 KB on Next), over the old
line.

/recruiting, which has a row per tied player and, since item 7 (DESIGN §17.4), a team link on 502 of its 828 rows: it
had no line. §24.6's rule on 2026-12-12 at level 9: 151,595 B before item 7, 172,265 B after (1.43 × schedule's
120,444 B); measured × 1.12 / baseline, rounded up to one decimal, is 1.7 × (204,755 B; 84%). 2.8 × since 2026-12-14
(it was 1.7 ×), by the rule: 298,831 B on the Worker (285.4 KB on Next): the ties grew. 3.2 × since 2026-12-31: they
grew again, to 339,761 B; 88 % of 385,421 B.

### First-load JS

The EAL moved these by at most 49 B on 2026-10-04 (no config reached a client bundle). The Southern California
amendment (2026-10-06, DESIGN §24.6), against the five-league tree built at the same instant: `/` 504,471 → 506,818
(+2,347), /schedule/[league] 489,050 → 491,294 (+2,244), /teams 486,099 → 488,494 (+2,395), /teams/[slug] 476,240 →
477,272 (+1,032), /standings/[league] 477,128 → 479,372 (+2,244), /leaders 474,664 → 479,372 (+4,708; it gained the
region switcher and region-scoped tabs). That is the region switcher's state in the existing LeagueSwitcher and
use-league modules; no new client module and no config, so the "+ 20 KB" rule stands. The tightest is still /teams:
488,494 of 490,367 B (1,873 B left), so the next client-side addition on /teams will cross it.

The dependency update of 2026-11-10 (next 16.3.6 → 16.4.6, react 19.2.8 → 19.3.1), both trees built at the same
instant on the same snapshot, no app code changed: `/` 509,407 → 510,463 (+1,056), /schedule/[league] 494,374 →
495,823 (+1,449), /teams 490,219 → 491,581 (+1,362), /teams/[slug] 479,434 → 481,115 (+1,681), /standings/[league] and
/leaders 481,227 → 482,809 (+1,582). That is the framework's own runtime growing on every route, and /teams had 148 B
left before it, so the allowance went from 20 KB to 24 KB on every line: /teams is now 491,581 of 494,463 B (2,882 B
left). A config, registry or zod leak is tens of KB, so the line still catches what it is for.

vinext 1.4.5 → 1.4.9 (2026-12-28) grew its client runtime by 19.4 KB on every route alike, about 5 KB of gzip: the VAL's
pages, built with each version (`/` 512.6 → 532.0 KB, /teams 510.4 → 529.8, /standings/[league] 501.3 → 520.7). It is
in the App Router's client and nothing of ours is in it, so what vinext weighs over Next went from 33 to 52 KB, and each
route keeps the headroom it had. The measurement it is added to:

What vinext's client runtime weighs over Next's, on every route alike. Measured on 2026-12-14
(next 16.4.6, vinext 1.4.5) by building each of the five sports both ways at one instant and taking, route by route,
the page's first-load JS (scripts/checks/lib/vinext-first-load.ts) less Next's firstLoadUncompressedJsBytes for the
route: from 32,339 B (volleyball's /teams/[slug]) to 33,074 B (field hockey's /festival/clubs/[club]), 32.9 KB on most
routes. So the Next lines are kept, each raised by 33 KB, and a route has about the headroom here it has on Next. A
vinext upgrade that grows its runtime moves this number, measured the same way, as the dependency update of 2026-11-10
moved the Next lines' allowance.

`/rankings` (DESIGN §78) has a line of two parts since 2026-12-25. Its first-load JS is 494,413 B on Next, 50 B under
`standings` + 24 KB (494,463 B) as it then was, and 513.9 KB of 515.9 on vinext: the list, the search and the switch are one client
module, `src/site/features/tournaments/rankings/rankings-list.ts`. The next line of code there has to go behind the
`import()` with the map's, or take another's place. The map's script, `rankings-map.ts` with what it imports, comes by
that `import()` after the page is drawn, so neither first-load number counts it: 14,655 B on Next and 14,491 B on
vinext, held to 15 KB by `scripts/checks/lib/budgets/late-js.ts`, which also fails if the page loads it with its first
scripts. With Canada's clubs (DESIGN §79) they are 494,426 B, 37 B under the line, and 15,017 B on Next: what the
provinces needed went into the data, which is why a Canadian club has "Canada" among its `find` names.

With what Back goes back to (DESIGN §78.13), the same day, the list needed 430 B more than the line had. What only the map
uses of it went behind the `import()`, as above: following the scroll, and reading which rows are on the screen. The first load
is 494,337 B on Next, 126 B under the line. The map's script is 15,720 B there and 15,607 B on vinext, over its 15 KB, so
that line is 16 KB (96 % used): less than the 1.12 × of the rule above, since nothing in it grows with the data.

Drawing the map less often in a fast scroll (DESIGN §78.14, 2026-12-30) is all in that script: 16,065 B on Next, 98 % of its
line. The first load does not change.

With the list and the map shared by `/college-rankings` (DESIGN §83, 2027-01-02), the first load is 483.4 KB on Next, of
483.9, and 534.5 on vinext, of 535.9; `/college-rankings` has about 1 KB less. The map's script is one file for both pages:
15.9 KB and 15.8 of 16.

With the nearest name first in a search and a state that has no team in a division (DESIGN §83.5), the same day, the first load is
495,472 B on Next, 15 B under the line, and 482.8 KB on `/college-rankings`. Most of what they needed was made up for: one sort of the list
in place of three, and the search's label read off the page. The map's script is 16.0 KB on Next, at its line: the next line of code
in either has to take another's place.

The shell's client modules (the nav links, the More sheet, the theme button) are in that first load as in every page's, so
a line added to one of them counts here first. On 2026-12-28 it is 494,426 B on Next, 37 B under the line.

### The Worker

Newest first. Two lines moved on 2026-12-31, from ci's own builds of that day, by the rule above: field hockey, 2,370.8 KB
and 99.1 % of its line, + 1000 → + 1300 KB (88.1 % used); volleyball, 2,915.3 KB and 97.4 %, + 1600 → + 1900 KB (88.6 %).
What the other three used: basketball 92.6 %, soccer 91.5 %, the VAL 86.2 %.

Field hockey measured 2,383,230 B on 2026-12-25, 97 % of the line it then had, and its start-up JS 1,296.6 of 1600 KB.
`/rankings` adds its code and none of its data, which is read when the site is built.

The older notes that say a cut "is not done yet" mean the one of 2026-12-15.

vinext 1.4.9 (2026-12-28) added 22.1 KB to the VAL's Worker, 1,088.8 → 1,110.9 KB, over a line it had filled to 99.7 %.
By the rule of every move below its line goes from - 300 to - 100 KB (86 % used). The other four had the room.

The corrections, off-campus and JV tables, and the data files every sport shares, reach a Worker with its own sport's part
only (scripts/bundler/fold-by-sport.ts, own-sport-data.ts). `pnpm build:cloudflare` at SCVAL_BUILD_AT=2026-12-24T23:00:00Z
measured, with every sport's → with its own: soccer 2,208.1 → 2,181.6 KB (99.5 % of its line), basketball 2,575.1 → 2,551.3
KB (98.4 %), volleyball 2,851.6 → 2,828.4 KB (94.5 %), the VAL's 1,073.9 → 1,041.4 KB (95.4 %). Soccer and basketball are
in season and their data alone would have reached those lines, so the two moved by the rule of every move below: soccer
+ 800 → + 1100 KB (2,181.6 KB, 87.5 % used), basketball + 1200 → + 1500 KB (2,551.3 KB, 88.2 %).

Every line moved down on 2026-12-15 ([deployment](../deployment.md#what-the-worker-ships)): the build now puts a stub in
place of next/og once the prerender has drawn every image (scripts/bundler/worker-prerender-only.ts, about 950 KB of
gzip in every Worker), and folds `bySport` so each Worker holds its own sport's registry and league configs, not all
five (scripts/bundler/fold-by-sport.ts; the "not done yet" notes below are that). `pnpm build:cloudflare` at
SCVAL_BUILD_AT=2026-12-15T12:00:00Z measured, before (origin/main) → after: field hockey 3,073.4 → 2,102.3 KB, soccer
2,972.6 → 1,991.4 KB, basketball 3,295.6 → 2,310.2 KB, volleyball 3,700.2 → 2,707.6 KB, the VAL's 1,966.7 → 984.3 KB.
Each new line is the measured bytes plus about 10 %, rounded up to 100 KB over the baseline, the rule of every move
below: field hockey + 1000 KB (87.9 % used), soccer + 800 KB (90.8 %), basketball + 1200 KB (89.1 %), volleyball + 1600
KB (90.5 %), and the VAL's - 300 KB (90.1 %), under the baseline, which predates both the data the other Workers carry
and this cut. The older lines follow.

baseline + 2500 KB for volleyball since 2026-12-13 (it was + 1700 KB). The build took in the rest of the CCS and the AAA
(160 teams, from 60; [coverage](../coverage.md#the-rest-of-the-ccs-and-the-aaa-in-the-volleyball-build)), and every
bundled data file grew with the registry, none out of proportion. gzip -9, before (origin/main) and after: snapshot.json
249,166 → 474,441, player-stats.json 264,060 → 469,641, claims.json 203,346 → 394,457, team-rosters.json 155,711 →
324,074, rosters.json 123,365 → 267,026, jv.json 118,996 → 233,403, jv-rosters.json 60,799 → 135,096, prior-season.json
22,970 → 78,605, prior-players.json 25,504 → 50,005. `pnpm build:cloudflare` at SCVAL_BUILD_AT=2026-12-13T00:00:00Z
measured 3,669,357 B over 371 files, 502,906 B over the old line. The new allowance is the measured bytes plus about 10
%, rounded to 100 KB, the rule of every move below: baseline + 2500 KB = 3,985,651 B (92 % used). Keeping each sport's
Worker to its own data and configs would take growth like this back out; it is not done yet.

The volleyball build's own line (2026-12-12): baseline + 1700 KB,
checked by the volleyball job in ci after its `build:cloudflare`. Measured on this tree at
SCVAL_BUILD_AT=2026-12-12T12:00:00Z: 2,859,357 B over 347 files (13,263,472 B raw; 2,858,328 B before the registry's
per-slot ages). The allowance is the measured bytes plus about 10 %, rounded to 100 KB, the rule of every move below:
baseline + 1700 KB = 3,166,451 B (90 % used). Its NCVA event file (data/volleyball/ncva-power-league-2025-26.json, the
13s to 18s, 348,719 B gzip -9) is read with node:fs while the pages are prerendered and never imported
(src/store/club-season/ncva.ts), so it is not in the Worker; bundled it would come to about 3,208,076 B, over this
line. What keeps it out is tests/data/ncva-file.test.ts (no module imports an `ncva-*.json` file); this line would
catch it too, and holds the volleyball Worker's growth as the other line holds the others'.

baseline + 1900 KB since 2026-11-28 (it was + 1600 KB; DESIGN §37.7). Shooting Star Thanksgiving's pages
(/shootingstar) bundle its two data files (shootingstar.json, about 640 KB raw, and its clubs file) and about 400 more
prerendered paths: ci's cloudflare job measured 3,054,797 B (2983.2 KB) on the PR, against 2,989,466 B (2919.4 KB) on
main the same morning, 99.7 % of the old 3,064,051 B line. The new allowance is the measured bytes plus about 10 %,
rounded to 100 KB, the rule of every move below: baseline + 1900 KB = 3,371,251 B (91 % used). Keeping the event files
out of the Worker (every page is prerendered) would take the growth back out; it is not done yet.

baseline + 1600 KB from 2026-11-14 (it was + 1300 KB; owner decision). Three more builds were added after 2026-10-24
(soccer, basketball, volleyball), and every sport's Worker bundles every sport's league configs and registries, since
src/catalog/leagues/leagues.ts and src/catalog/teams/teams.ts import them all. Main measured 2,755,624 B over 269
files on 2026-11-14 (99.96 % of the old 2,756,851 B line), and the WCAL and WBAL volleyball configs added 1,783 B (the
`site` chunk 97,571 B → 99,219 B): 2,757,407 B, 556 B over. The new allowance is the measured bytes plus about 10 %,
rounded to 100 KB: baseline + 1600 KB = 3,064,051 B (90 % used). Keeping each sport's Worker to its own configs would
take that growth back out; it is not done yet.

baseline + 1300 KB from 2026-10-24 (it was + 1000 KB; DESIGN §24.6). The game pages' box scores (846 of them, 4,811
player lines, in data/field-hockey/player-stats.json `games`) are 57,945 B of gzip -9 JSON, and the player-stats chunk
of `pnpm build:cloudflare` (bundle/_next/static/ player-stats-view-*.js) measured 147,806 B with them. The Worker
measured 2,486,508 B over 246 files, over the old 2,449,651 B line, and without them it would have been about
2,428,000 B (99 %): ordinary data growth since 2026-10-06 (that chunk was 74,707 B of player stats then) had all but
used the old allowance. Before the line moved, the box scores were made smaller (no team totals, 8-hex-digit row
digests: 158,233 B → 147,806 B for the chunk). The new allowance is the measured bytes plus about 10 %, rounded to 100
KB: baseline + 1300 KB = 2,756,851 B (90 % used).

baseline + 1000 KB from 2026-10-06 (it was + 600 KB; DESIGN §24.6). `pnpm build:cloudflare` measured 2,245,128 B gzip
over 237 files (8,417,439 B raw), over the old 2,040,051 B line. The five-league tree (commit 43807a3) built the same
way the same day measured 1,916,727 B over 236 files (94 % of the old line; 1805.5 KB on 2026-10-04), so the amendment
added 328,401 B, and 323,888 B of that is the bundled data files, which doubled with the registry. gzip -9 of each on
2026-10-06 (before = commit 43807a3, five leagues): snapshot.json 193,388 (87,509), rosters.json 219,537 (114,672),
player-stats.json 74,707 (41,716), jv.json 97,139 (39,633), prior-season.json 37,399 (16,138), clubs.json 41,580
(unchanged), commits.json 12,416 (unchanged), history-2025-26.json 8,644 (7,800), rosters-enrichment.json 43,520
(42,978): 728,330 B against 404,442, +323,888 B. The new allowance is the measured bytes plus about 10 %, rounded to
100 KB: baseline + 1000 KB = 2,449,651 B (92 % used). Cloudflare's own limit
(developers.cloudflare.com/workers/platform/ limits/, read 2026-10-06) is 64 MiB UNCOMPRESSED on both the Free and the
Paid plan, and the page says there is no compressed size limit (gzip is shown for reference only), so this line is our
own guard against bundle growth, not the platform's: 8.0 MiB raw is 13 % of 64 MiB.

Soccer's, basketball's and the VAL's Workers have lines since 2026-12-14, when ci began building them (it had weighed
only field hockey's and volleyball's), each by the same rule (the measured bytes plus about 10 %, rounded up to 100 KB
over the baseline's 1,392.2 KB), measured that day: soccer 2,951.6 KB → + 1900 KB (89.6 % used), basketball 3,271.9 KB
→ + 2300 KB (88.6 %), the VAL's 1,972.1 KB → + 800 KB (90.0 %).

What the Worker loads before it can answer anything ([deployment](../deployment.md#start-up)). Cloudflare refuses an upload that takes more
than a second of CPU to start. At 9.6 MB, most of it the season's data, soccer's took over half a second on a test
machine, and its deploys were failing now and then (2026-12-22). A module that brings the data back in goes behind an
`import()`, as app/layout.tsx does.
