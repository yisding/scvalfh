/**
 * The weight budgets of SPEC §12.4, against the Stage-0 baselines measured on `main`
 * (tests/golden/page-weights-main.json; its `_meta.method` says how each number was taken, and this
 * script measures the same way: gzip is node:zlib level 9, first-load JS is
 * `firstLoadUncompressedJsBytes` from .next/diagnostics/route-bundle-stats.json).
 *
 *   pnpm build && pnpm assert:budgets                 # every Next budget, + the Worker when built
 *   pnpm build:cloudflare && pnpm exec tsx scripts/checks/assert-budgets.ts --worker-only
 *   pnpm build:cloudflare && pnpm assert:budgets --vinext   # every budget on the Worker's prerender, + the Worker
 *
 * `--vinext` reads the pages of the vinext prerender instead of the `next build` (scripts/checks/lib/built-pages.ts): CI
 * checks the sport builds other than field hockey that way, since they ship only as Workers. The HTML and RSC lines
 * are measured the same way on those pages. vinext writes no route-bundle-stats.json, so first-load JS is measured
 * from the page (scripts/checks/lib/vinext-first-load.ts: the scripts it loads and their static imports, uncompressed), on
 * the largest page of each route, against the same line plus VINEXT_RUNTIME, the bytes vinext's client runtime weighs
 * over Next's (see its comment).
 *
 * | Measure                                                        | Limit                              |
 * |----------------------------------------------------------------|------------------------------------|
 * | data/field-hockey/snapshot.json raw                                         | ≤ SNAPSHOT_MAX_BYTES (warn > SNAPSHOT_WARN_BYTES), src/ingest/pipeline/steps/assemble-step.ts: 3.2 MB (warn 2.4 MB) |
 * | `/` HTML gzip and RSC gzip                                     | each ≤ 4.4 × baseline `index`      |
 * | first-load JS of `/`, `/schedule/<league>`, `/teams`, `/teams/<slug>`, `/standings/<league>`, `/leaders` | ≤ baseline + 24 KB |
 * | first-load JS of `/schedule` (DESIGN §40)                      | ≤ baseline `standings` + 24 KB where home is Scores, `index` + 24 KB where it is the club season |
 * | first-load JS of `/club-season` (the volleyball build, DESIGN §40)                | ≤ baseline `standings` + 24 KB |
 * | `/standings` (overview) HTML gzip                              | ≤ 1.5 × baseline `standings` (volleyball 1.8 ×) |
 * | each `/standings/<league>` HTML gzip                           | ≤ 1.8 × baseline `standings`       |
 * | each `/schedule/<league>` HTML gzip                            | ≤ 2.0 × baseline `schedule`        |
 * | `/schedule` (index) HTML gzip                                  | ≤ 0.8 × baseline `schedule` (volleyball 0.9 ×) |
 * | `/teams` HTML gzip                                             | ≤ 5.6 × baseline `teams`           |
 * | `/playoffs` HTML gzip                                          | ≤ 5.1 × baseline `playoffs`        |
 * | each `/teams/<slug>` HTML gzip (Roster + Player stats sections)  | ≤ 6.0 × baseline `teams`           |
 * | `/leaders` HTML gzip                                           | ≤ 2.7 × baseline `standings`       |
 * The tournament pages are at /tournaments/<series>/<edition> since DESIGN §57 (the festival's
 * /tournaments/festival/2026, Shooting Star's /tournaments/shootingstar/2026, the Winter Escape's
 * /tournaments/winter-escape/2027, the NITQ season hub /tournaments/nitq/2026-27, each NITQ site's
 * /tournaments/nitq-<site>/2027); each row below names an edition's page by what it was before (`/festival` is the
 * festival's hub), with the same line.
 *
 * | `/festival`, `/festival/schedule`, `/festival/clubs` HTML gzip (field hockey) | ≤ 0.5 ×, 0.6 ×, 0.3 × baseline `schedule` |
 * | largest `/festival/<division>`, `/festival/clubs/<club>`, `/festival/teams/<team>` HTML gzip | ≤ 0.4 ×, 0.4 ×, 0.3 × baseline `schedule` |
 * | `/shootingstar`, `/shootingstar/schedule`, `/shootingstar/clubs` HTML gzip (field hockey) | ≤ 0.9 ×, 1.2 ×, 0.5 × baseline `schedule` |
 * | largest `/shootingstar/<division>`, `/shootingstar/clubs/<club>`, `/shootingstar/teams/<team>` HTML gzip | ≤ 0.7 ×, 0.5 ×, 0.3 × baseline `schedule` |
 * | `/nitq` HTML gzip (field hockey, the NITQ season hub, DESIGN §49.8) | ≤ NITQ_SEASON_HUB × baseline `schedule` |
 * | largest `/nitq/<site>`, `/nitq/<site>/schedule`, `/nitq/<site>/clubs` HTML gzip (DESIGN §49) | ≤ NITQ_HUB ×, NITQ_SCHEDULE ×, NITQ_CLUBS × baseline `schedule` |
 * | largest `/nitq/<site>/<division>`, `/nitq/<site>/clubs/<club>`, `/nitq/<site>/teams/<team>` HTML gzip | ≤ NITQ_DIVISION ×, NITQ_CLUB ×, NITQ_TEAM × baseline `schedule` |
 * | `/winterescape`, `/winterescape/schedule`, `/winterescape/clubs` HTML gzip (field hockey, DESIGN §54) | ≤ WES_HUB ×, WES_SCHEDULE ×, WES_CLUBS × baseline `schedule` |
 * | largest `/winterescape/<division>`, `/winterescape/clubs/<club>`, `/winterescape/teams/<team>` HTML gzip | ≤ WES_DIVISION ×, WES_CLUB ×, WES_TEAM × baseline `schedule` |
 * | first-load JS of the seven `/tournaments` routes (DESIGN §57) | ≤ baseline `standings` + 24 KB |
 * | `/tournaments` (the index, with last season's results since DESIGN §58) HTML gzip (field hockey) | ≤ TOURNAMENTS_INDEX × baseline `schedule` |
 * | largest archived `/tournaments/<series>/<edition>`, past `…/<division>`, ranking-only `…/<division>` HTML gzip (DESIGN §44, §58) | ≤ ARCHIVE_EDITION ×, ARCHIVE_DIVISION ×, RANKING_DIVISION × baseline `schedule` |
 * | `/national-clubs`, largest `/national-clubs/<club>` HTML gzip (field hockey, DESIGN §59) | ≤ NATIONAL_INDEX ×, NATIONAL_CLUB × baseline `schedule` |
 * | largest `/club-season/<season>/<key>/<age group>`, `…/<age group>/<round>`, `/clubs/<club>/<season>/<team>` HTML gzip (volleyball, DESIGN §41) | ≤ 0.4 ×, 0.7 ×, 0.3 × baseline `schedule` |
 * | first-load JS of the same three routes (volleyball)            | ≤ baseline `standings` + 24 KB |
 * | `/clubs`, largest `/clubs/<club>` HTML gzip (volleyball, DESIGN §17.7) | ≤ 0.3 ×, 0.4 × baseline `schedule` |
 * | `/recruiting` HTML gzip (volleyball, DESIGN §17.4)             | ≤ 2.8 × baseline `schedule`        |
 * | Worker gzip (`build:cloudflare`), field hockey and soccer       | ≤ baseline + 1900 KB               |
 * | Worker gzip, the basketball build                              | ≤ baseline + 2300 KB               |
 * | Worker gzip, the volleyball build                              | ≤ baseline + 2500 KB               |
 * | Worker gzip, the VAL's soccer build                            | ≤ baseline + 800 KB                |
 * | JS the Worker loads at start, uncompressed, every build        | ≤ WORKER_STARTUP_MAX_BYTES         |
 *
 * THE SOUTHERN CALIFORNIA AMENDMENT (DESIGN §24), measured 2026-10-06. The 99-team, nine-league
 * build crossed nine lines of this table (the Worker among them) and came within 1 % of a tenth
 * (`/playoffs`), so nine multipliers and the Worker allowance were raised, each from its own
 * measurement, never by a uniform factor. What was done:
 *   1. The tree after the amendment was built on the committed live snapshot (data/field-hockey/snapshot.json,
 *      fetched 2026-10-06T03:19Z: 99 teams, 871 games) at a fixed instant:
 *        SCVAL_BUILD_AT=2026-10-06T12:00:00Z pnpm build && pnpm assert:budgets
 *      The tree before it (commit 43807a3, five leagues) was built at the same instant on ITS OWN
 *      snapshot (49 teams, 397 games, fetched 2026-10-05T21:22Z): the pre-amendment code cannot load
 *      the 99-team file, so "before" and "after" differ in data as well as code, as on 2026-10-04.
 *      The golden baselines in tests/golden/page-weights-main.json were NOT touched: they are the
 *      Stage-0 numbers every multiplier is relative to.
 *   2. Every line that was over (or within 5 % of) its limit got
 *        ceil10(measured × 1.12 / baseline) / 10
 *      i.e. the measured bytes plus the usual ~12 % of headroom, rounded UP to one decimal. For the
 *      per-league loops the measured number is the loop's largest page (North County in both). The
 *      lines this moved, measured after (before → after, against the new line):
 *        `/` HTML         2.2 → 4.4 ×   99,016 B (52,077 before)   of 112,429   88 %
 *        `/` RSC          2.2 → 4.4 ×   61,010 B (31,341 before)   of  69,494   88 %
 *        `/standings`     1.0 → 1.2 ×   34,040 B (22,643 before)   of  39,754   86 %
 *        each `/standings/<league>`  1.25 → 1.8 ×  50,431 B, north-county   of  59,630   85 %
 *        each `/schedule/<league>`   1.25 → 2.0 ×  213,698 B, north-county  of 240,888   89 %
 *        `/schedule`      0.5 → 0.6 ×   62,263 B (38,622 before)   of  72,266   86 %
 *        `/teams`         3.0 → 5.2 ×   44,318 B (28,165 before)   of  50,341   88 %
 *        `/playoffs`      2.0 → 2.3 ×   37,375 B (29,970 before)   of  43,224   86 %
 *        `/leaders`       1.2 → 2.3 ×   66,035 B (38,549 before)   of  76,194   87 %
 *        Worker gzip      baseline + 600 KB → + 1000 KB   2,245,128 B (1,916,727 before)   of 2,449,651   92 %
 *      Unchanged: the team pages (largest Tamalpais, 49,311 B, 85 % of 6.0 ×: outside the 5 % band),
 *      the snapshot caps (src/ingest/pipeline/steps/assemble-step.ts, raised by the pipeline work) and every
 *      first-load JS line (the region switcher added no client module; the deltas are in the
 *      first-load comment below).
 *   3. The same numbers are in each check()'s comment below, in this table, and in DESIGN §24.6.
 *
 * THE GAME BOX SCORE AMENDMENT (2026-10-24, DESIGN §24.6): the Worker line alone, by the same rule
 * as the amendment above (measured bytes plus about 10 %, rounded to 100 KB). The box scores the game
 * pages show (data/field-hockey/player-stats.json `games`) are bundled with the rest of that file; see the
 * Worker check's comment for the measurement.
 *   The design review's estimates (`/` 3.3–3.5 ×, `/teams` 6.5 ×, `/standings` 1.5 ×, `/schedule`
 *   0.75 ×, `/leaders` 2.4 ×) were estimates; the multipliers above are from the measurement.
 *
 * THE POSTSEASON WEEK AMENDMENT (2026-10-30, DESIGN §24.6): the `/playoffs` line alone, by the same
 * rule (measured × 1.12 / baseline, rounded up to one decimal), 2.3 → 3.3 ×. The page now lists the
 * postseason's games in the site's game rows (the "This week" strip per region, the Tournament of
 * Champions' seven games, the SCVAL crossovers, the EAL Super Regional's results, the SDS round dates),
 * each row the twin phone/desktop markup every list uses: built on the committed snapshot (fetched
 * 2026-10-29, "today" Oct 30) at 54,338 B against the 43,224 B line (126 %), so the line is 62,017 B
 * (88 %). The two brackets add about 8 KB gzip when their owner files are filled (the 2025 CCS and
 * SDS fixtures render 3.8 and 4.2 KB): whoever commits a filled data/field-hockey/ccs-bracket-2026.json or
 * data/field-hockey/sds-brackets-2026.json re-measures this line in the same PR.
 *
 * THE NOVEMBER AMENDMENT (2026-11-03, DESIGN §24.6): by the same rule, the two lines that were over or
 * within 5 % of their limit, built on the committed snapshot of 2026-11-03 ("today" Nov 3, both bracket
 * files still empty). `/playoffs` had grown with the postseason games the data refreshes added since
 * Oct 30 to 66,694 B, 107.5 % of the 62,017 B line, so 3.3 → 4.0 × (75,172 B, 89 %); `/teams` stood at
 * 47,931 B, 95.2 % of 50,341 B, so 5.2 → 5.6 × (54,214 B, 88 %). Every other line had more than 5 %
 * left (`/standings` the closest, at 94.6 %); the first-load JS lines are not multipliers and were not
 * touched. The bracket note above stands: whoever fills a bracket file re-measures `/playoffs`.
 *
 * THE BRACKETS AMENDMENT (2026-11-03, later the same day): the `/playoffs` line alone, by the same rule, as the
 * bracket note asks of the PR that fills a bracket file. With the CCS seeds (data/field-hockey/ccs-bracket-2026.json, from the
 * MaxPreps tournament page) and the San Diego Section's three brackets (data/field-hockey/sds-brackets-2026.json, from the
 * Section's sheet) filled, and the MCAL tournament drawn in its `#mcal` section (its bracket and seeds table, as
 * every other league's postseason is drawn on the page), built on the committed snapshot of 2026-11-03: 83,957 B,
 * 111.7 % of the 75,172 B line, so 4.0 → 5.1 × (95,844 B, 88 %).
 *
 * THE CLUB SEASON'S HOME (2026-12-06, DESIGN §40): two first-load JS rows, no multiplier moved. `/` renders the
 * club season's hub in the volleyball build (src/catalog/sports/home.ts), so the `/` lines weigh the hub there and today's score
 * view is held where it lives: `/schedule` gains a first-load JS row in every build (`standings` + 24 KB where home is
 * Scores, `index` + 24 KB where it is the club season), and `/club-season` one (`standings` + 24 KB) in the build that
 * has the page. app/schedule/page.tsx imports the first-visit block (src/site/features/home/ScheduleFindYourTeam, the server
 * module over the client FindYourTeam) with `await import()` only inside a branch the bundler folds on the literal
 * `process.env.SCVAL_SPORT === 'volleyball'`: Next counts a client module a route's server modules import statically
 * as that route's, rendered or not, and a static import put the block's script (+9,517 B in field hockey) on every
 * build's `/schedule`. That import is held by tests/site/prefs/home-switch.test.ts ("/schedule's first-visit block"), not by the
 * `/schedule` row, whose line is above the leaked weight (field hockey's `/schedule` with the static import, 493,145 B,
 * against `standings` + 24 KB, 494,463 B); the row still catches a config, registry or zod leak. Measured on builds of this tree at SCVAL_BUILD_AT=2026-12-06T12:00:00Z, against the field
 * hockey and volleyball builds of 660f7a2 made for the design (before → after):
 *   field hockey `/schedule`  first-load JS 483,414 → 483,628 B (`/about` + 1,180 B, as before; `/about` grew 214 B on
 *                             every route), no "Find your team" block in it
 *   volleyball   `/schedule`  first-load JS 482,627 → 492,358 B, HTML 493,302 → 524,967 B (the block and its search
 *                             index; 43.9 KB gzip of the 70.6 KB line)
 *   volleyball   `/`          first-load JS 492,144 → 481,661 B, `/club-season`'s; HTML gzip 44.2 → 20.7 KB (the hub).
 *                             app/page.tsx imports the score view only inside a branch folded on the literal
 *                             `process.env.SCVAL_HOME` (both build configs inline SPORT_HOME); with a static import it
 *                             was 492,358 B, the first-visit block it never renders. tests/site/prefs/home-switch.test.ts holds it.
 *   volleyball   `/club-season` first-load JS 481,661 B, of the 494,463 B line
 *
 * The first-load JS budget is what catches config, the registry or zod leaking into the browser
 * through a 'use client' import. The Worker check reads .cloudflare/output when it exists (it is
 * reported, not failed, when the baseline is null); `--worker-only` requires it and checks nothing
 * else, for the job that builds the Worker.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

import { LEAGUE_IDS } from '../../src/catalog/leagues/leagues';
import { SNAPSHOT_MAX_BYTES, SNAPSHOT_WARN_BYTES, budgetLabel } from '../../src/ingest/pipeline/steps/assemble-step';
import { HOME_IS_SCORES } from '../../src/catalog/sports/home';
import { FESTIVAL_EVENTS } from '../../src/domain/tournaments/live-events';
import { readPastEditions } from '../../src/store/tournaments/past-results';
import { readRankingEditions } from '../../src/store/tournaments/ranking-results';
import { archiveEditionsOf } from '../../src/domain/tournaments/archive-editions';
import { TOURNAMENT_EDITIONS } from '../../src/domain/tournaments/editions';
import { BUILD_COMMAND, PAGES_DIR as APP, VINEXT } from './lib/built-pages';
import { clientAssetsDir, firstLoadMeter, routePages, type PrerenderedRoute } from './lib/vinext-first-load';
import { largestStartupModules, startupModules } from './lib/worker-startup';
import { DATA_DIR, SPORT_ID, bySport } from '../../src/catalog/sports/current';
import {
  HAS_CLUB_HUB,
  HAS_CLUB_LEAGUE,
  HAS_CLUB_RESULTS,
  HAS_CLUB_TEAM_GROUPS,
  HAS_FESTIVAL,
  HAS_NATIONAL_CLUBS,
} from '../../src/catalog/sports/features';
// ---- national clubs (DESIGN §59)

/**
 * The national club pages' lines (DESIGN §59), multiples of baseline `schedule` (120,444 B), set by §24.6's rule
 * (measured × 1.12 / baseline, rounded up to one decimal) on the build of 2026-12-21, 221 club pages.
 */
// The index: 29,933 B (× 1.12 = 0.28) → 0.3 ×.
const NATIONAL_INDEX = 0.3;
// The largest club page, WC Eagles (28 editions, 185 teams): 27,141 B (× 1.12 = 0.25) → 0.3 ×.
const NATIONAL_CLUB = 0.3;
// ---- end national clubs

const STATS = '.next/diagnostics/route-bundle-stats.json';
const VINEXT_PRERENDER = 'dist/server/vinext-prerender.json';
const WORKER_BUNDLE = '.cloudflare/output/v0/workers/default/bundle';
// An empty SCVAL_SNAPSHOT means the bundled file, as src/store/season/snapshot.ts load() (the canonical rule) reads it.
const SNAPSHOT = process.env.SCVAL_SNAPSHOT || `${DATA_DIR}/snapshot.json`;
const KB = 1024;
/** The one line every sport's Worker is held to for what it loads at start (README "Cloudflare Workers", "Start-up"). */
const WORKER_STARTUP_MAX_BYTES = 1600 * KB;
/**
 * What vinext's client runtime weighs over Next's, on every route alike (`--vinext`, header). Measured on 2026-12-14
 * (next 16.4.6, vinext 1.4.5) by building each of the five sports both ways at one instant and taking, route by route,
 * the page's first-load JS (scripts/checks/lib/vinext-first-load.ts) less Next's firstLoadUncompressedJsBytes for the route:
 * from 32,339 B (volleyball's /teams/[slug]) to 33,074 B (field hockey's /festival/clubs/[club]), 32.9 KB on most
 * routes. So the Next lines are kept, each raised by 33 KB, and a route has about the headroom here it has on Next.
 * A vinext upgrade that grows its runtime moves this number, measured the same way, as the dependency update of
 * 2026-11-10 moved the Next lines' allowance.
 */
const VINEXT_RUNTIME = 33 * KB;

/**
 * The National Indoor Tournament Qualifier's pages (/nitq, DESIGN §49.6), each a multiple of the baseline `schedule`
 * page's HTML gzip, by §24.6's rule (measured × 1.12 / baseline, rounded up to one decimal) from the larger of two
 * builds: the committed file (no game played) and the same file with every game final and every crossover side named.
 * Measured 2026-12-18 (next 16.4.6), baseline `schedule` 117.6 KB: hub 27.3 / 28.9 KB, schedule 24.5 / 25.7, clubs
 * 20.0 / 20.2, largest division 27.2 / 29.2 (u16), club 26.9 / 28.4 (pinnacle-field-hockey), team 18.5 / 18.8.
 * The hub re-measured 2026-12-20 with every game final, once it gained "Qualified for the NIT" and "Last weekend"
 * (DESIGN §49.7): 36.5 KB, so 0.4 (36.5 × 1.12 / 117.6 = 0.35, rounded up); the other pages stay under their lines
 * (largest division 31.2 KB, club 28.9, team 18.9).
 *
 * Since DESIGN §49.8 each line holds the largest page of its kind across every posted site (/nitq/<site>/…).
 * Re-measured 2026-12-20 with four sites (Ithaca 88 of 96 games final, the largest of each kind but the club page):
 * hub 32.8 KB (0.4), schedule 27.7 (0.3), clubs 22.5 (0.21 → 0.3), division 31.9 (ithaca/u16: 0.30 → 0.4), club
 * 28.8 (0.3), team 18.8 (0.2).
 */
const NITQ_HUB = 0.4;
/**
 * The tournaments index and the archive's pages (DESIGN §44, §58), each a multiple of the baseline `schedule` page's
 * HTML gzip by §24.6's rule (measured × 1.12 / baseline, rounded up to one decimal). The /club-results lines were set
 * on 2026-12-13: the hub 34,297 B → 0.4 ×; the largest edition page (the Cal Cup, 14 divisions) 26,027 B → 0.3 ×; the
 * largest division page (the NIT's U-14 Wave 2: 142 teams, 355 games) 64,895 B → 0.7 ×. Since DESIGN §58 the index
 * holds what the hub did and the ranking-only editions' list, the edition pages carry a tab row and Other years, and
 * the ranking-only editions have pages of their own. Re-measured on 2026-12-21 (next 16.4.6, baseline `schedule`
 * 117.6 KB): the index 40.7 KB (0.39, so 0.4); the largest archived edition, still the Cal Cup, 27.3 KB (0.26, so
 * 0.3); the largest past division, still the NIT's U-14 Wave 2, 64.0 KB (0.61, so 0.7); the largest ranking-only
 * division, the 2025 NIT's U-14 Wave 2, 57.7 KB (0.55, so 0.6).
 */
const TOURNAMENTS_INDEX = 0.4;
const ARCHIVE_EDITION = 0.3;
const ARCHIVE_DIVISION = 0.7;
const RANKING_DIVISION = 0.6;
/**
 * The season hub, /nitq (DESIGN §49.8), which grows with every team qualified. Built 2026-12-20 with 68 of 324 NIT
 * places decided: 25.9 KB. The same page rendered over a full season (Brighton's results copied to all fourteen
 * sites, every place decided) adds 5.8 KB of gzip to the page's own markup, so about 31.7 KB built:
 * 31.7 × 1.12 / 117.6 = 0.30, rounded up to 0.4.
 */
const NITQ_SEASON_HUB = 0.4;
const NITQ_SCHEDULE = 0.3;
const NITQ_CLUBS = 0.3;
const NITQ_DIVISION = 0.4;
const NITQ_CLUB = 0.3;
const NITQ_TEAM = 0.2;

/**
 * The NFHCA Winter Escape Showcase's pages (/winterescape, DESIGN §54.6), set the same way from the same two builds
 * (the committed file, no game played; the same file with all 340 games final and every placement side named).
 * Measured 2026-12-20 (next 16.4.6), baseline `schedule` 117.6 KB: hub 49.1 / 51.5 KB, schedule 60.2 / 66.1, clubs
 * 34.9 / 35.5, largest division 62.1 / 66.1 (open), club 33.3 / 35.7 (key-biscayne-field-hockey), team 22.9 / 23.3.
 */
const WES_HUB = 0.5;
const WES_SCHEDULE = 0.7;
const WES_CLUBS = 0.4;
const WES_DIVISION = 0.7;
const WES_CLUB = 0.4;
const WES_TEAM = 0.3;

interface Weights { html: number; htmlGzip: number; rsc: number; rscGzip: number; firstLoadJs: number }
type BaselineName = 'index' | 'standings' | 'schedule' | 'playoffs' | 'teams';
const baseline = JSON.parse(readFileSync('tests/golden/page-weights-main.json', 'utf8')) as
  Record<BaselineName, Weights> & { workerGzip: number | null };

const workerOnly = process.argv.includes('--worker-only');
const failures: string[] = [];
const warnings: string[] = [];
const rows: string[] = [];

const gz = (buf: Buffer) => gzipSync(buf, { level: 9 }).length;
const fmt = (n: number) => (n >= 10 * KB ? `${(n / KB).toFixed(1)} KB` : `${n} B`);

/**
 * A page's HTML or RSC weight, and the snapshot's, grow with the season's data (more games, more finals, more
 * players), not only with the code: since 2026-12-01 a line of those over its limit is a warning, never a failure,
 * so a busy week of games never turns ci red (the soccer and basketball `/schedule` pages, 2026-12-01). The lines the
 * code alone moves (first-load JS) and the Worker's size, which Cloudflare caps, still fail.
 */
const DATA_DRIVEN = /(HTML gzip|RSC gzip|snapshot\.json raw)/;

function check(label: string, actual: number, limit: number, rule: string): void {
  const ok = actual <= limit;
  const warnOnly = DATA_DRIVEN.test(label);
  rows.push(`${ok ? 'ok  ' : warnOnly ? 'WARN' : 'FAIL'} ${label.padEnd(40)} ${fmt(actual).padStart(10)}  ≤ ${fmt(limit).padStart(10)}  (${rule})`);
  if (!ok) (warnOnly ? warnings : failures).push(`${label}: ${actual} > ${limit} (${rule})`);
}

function file(name: string): Buffer {
  const p = path.join(APP, name);
  if (!existsSync(p)) {
    failures.push(`${p} missing — run ${BUILD_COMMAND} first`);
    return Buffer.alloc(0);
  }
  return readFileSync(p);
}

if (!workerOnly) {
  // ------------------------------------------------------------ the snapshot
  const snapshotBytes = statSync(SNAPSHOT).size;
  // Labels from the pipeline's own constants (budgetLabel), never literals: the caps moved from 1.6 /
  // 1.2 MB to 3.2 / 2.4 MB with the Southern California amendment, and the old literals would have
  // printed the wrong numbers beside the right check.
  check('data/field-hockey/snapshot.json raw', snapshotBytes, SNAPSHOT_MAX_BYTES, budgetLabel(SNAPSHOT_MAX_BYTES));
  if (snapshotBytes > SNAPSHOT_WARN_BYTES) {
    console.warn(`WARN data/field-hockey/snapshot.json is ${snapshotBytes} bytes (> ${budgetLabel(SNAPSHOT_WARN_BYTES)} warning line)`);
  }

  // ------------------------------------------------------------ documents
  // 2.2 × since 2026-10-03 (it was 2.0 ×). The four-league home page reached 51.2 KB HTML gzip
  // after that day's data refresh, over the old 49.9 KB line. The savings came first: one
  // .sx-monogram rule instead of eight utilities per tile, and the pinned card's 43 views joined to
  // the search index on slug instead of each carrying the team's name and colors (−1.1 KB HTML,
  // −1.0 KB RSC), which left 48.1 / 28.4 KB. 2.2 × (54.9 / 33.9 KB) leaves about 12 % for what the
  // season adds (postseason lines and cards), not room for a new section.
  // Unchanged for the EAL (DESIGN §22.6): on 2026-10-04 (build instant 12:00 UTC) the five-league
  // home page, its fifth panel and card and 49 pinned-card views, measured 52,466 / 31,908 B
  // (93 % / 92 % of the line); the four-league tree before it, built the same day, 49,255 / 29,100 B.
  // 4.4 × since 2026-10-06 (DESIGN §24.6): both regions render in the page (the region toggle only
  // hides one, so a reader without JavaScript gets both and the layout never shifts), with nine
  // league panels and cards, two Find-your-team grids, two Latest blocks and 99 pinned-card views.
  // The five-league tree measured 52,077 / 31,341 B on its own snapshot at the same build instant;
  // this one 99,016 / 61,010 B (3.88 × / 3.86 ×), 88 % of the new lines (112,429 / 69,494 B).
  // In a build whose home is the club season (src/catalog/sports/home.ts; volleyball's since 2026-12-06, DESIGN §40) these two lines
  // weigh the club season's hub, far under them, and today's score view is held by `/schedule`'s lines below.
  check('/ HTML gzip', gz(file('index.html')), 4.4 * baseline.index.htmlGzip, '4.4 × index');
  check('/ RSC gzip', gz(file('index.rsc')), 4.4 * baseline.index.rscGzip, '4.4 × index');
  // 1.2 × since 2026-10-06 (it was 1.0 ×): the overview holds both regions' nine tables, 34,040 B
  // (22,643 before), 86 % of 39,754 B.
  // 2026-12-14, by §24.6's rule (measured × 1.12 / baseline, rounded up to one decimal) on the heavier of each sport's
  // `next build` and Worker prerender (the Worker's, 2 to 5 % over, in every case), all at one instant: 1.5 × (it was
  // 1.2 ×) for every build but volleyball's, from basketball's 41,656 B (field hockey 40,213 B, both over the old
  // 39,754 B line); 1.8 × for volleyball's ten leagues, 51,849 B (48.6 KB on Next).
  const STANDINGS = bySport({ 'field-hockey': 1.5, soccer: 1.5, basketball: 1.5, volleyball: 1.8, 'val-soccer': 1.5 });
  check('/standings HTML gzip', gz(file('standings.html')), STANDINGS * baseline.standings.htmlGzip, `${STANDINGS.toFixed(1)} × standings`);
  // 1.8 × since 2026-10-06 (it was 1.25 ×): North County's three divisions (19 teams, one table each)
  // make the largest league page, 50,431 B, 85 % of 59,630 B. SCVAL is next at 43,365 B (39,466 on
  // the five-league tree), then City at 38,571 B.
  for (const id of LEAGUE_IDS) {
    check(`/standings/${id} HTML gzip`, gz(file(`standings/${id}.html`)), 1.8 * baseline.standings.htmlGzip, '1.8 × standings');
  }
  // 2.0 × since 2026-10-06 (it was 1.25 ×): North County's 19 teams play a double round robin in each
  // division, so its schedule holds the most games, 213,698 B, 89 % of 240,888 B. City is 151,813 B
  // and SCVAL 146,131 B (143,078 on the five-league tree).
  for (const id of LEAGUE_IDS) {
    check(`/schedule/${id} HTML gzip`, gz(file(`schedule/${id}.html`)), 2.0 * baseline.schedule.htmlGzip, '2.0 × schedule');
  }
  // 0.6 × since 2026-10-06 (it was 0.5 ×): Recent and Next per region, 62,263 B (38,622 before),
  // 86 % of 72,266 B. In a build whose home is the club season it also carries the first-visit "Find your team"
  // block and its search index, which move with the score view (DESIGN §40).
  // 2026-12-14, by the same rule on the same builds: 0.8 × (it was 0.6 ×) for every build but volleyball's, from
  // basketball's 84,241 B (79.2 KB on Next; soccer 73,837 B, field hockey 62.7 KB); 0.9 × for volleyball's, 92,275 B.
  const SCHEDULE = bySport({ 'field-hockey': 0.8, soccer: 0.8, basketball: 0.8, volleyball: 0.9, 'val-soccer': 0.8 });
  check('/schedule HTML gzip', gz(file('schedule.html')), SCHEDULE * baseline.schedule.htmlGzip, `${SCHEDULE.toFixed(1)} × schedule`);
  // 49 teams on 2026-10-04: 27,546 B (2.85 ×, 95 % of the line), from 25,316 B for the 43 teams
  // of the four-league tree built the same day.
  // 5.2 × since 2026-10-06 (it was 3.0 ×): 99 teams in two region lists, 44,318 B (4.58 ×; the
  // five-league tree measured 28,165 B, 97 % of the old line, on its own snapshot), 88 % of 50,341 B.
  // 5.6 × since 2026-11-03 (it was 5.2 ×): 47,931 B, 95.2 % of the old line and 88 % of 54,214 B.
  check('/teams HTML gzip', gz(file('teams.html')), 5.6 * baseline.teams.htmlGzip, '5.6 × teams');
  // 2.3 × since 2026-10-06 (it was 2.0 ×): the San Diego Section block with its City, North County
  // and Metro cards (each team's playoff division) and the Sunset card, 37,375 B (29,970 before),
  // 99.4 % of the old line and 86 % of 43,224 B.
  // 3.3 × since 2026-10-30 (it was 2.3 ×): the postseason's games listed in game rows (the two "This
  // week" strips, the Tournament of Champions, the SCVAL crossovers, the EAL results), 54,338 B,
  // 126 % of the old line and 88 % of 62,017 B. The drawn brackets add about 8 KB more (header comment).
  // 4.0 × since 2026-11-03 (it was 3.3 ×): the postseason games the data refreshes added since Oct 30,
  // 66,694 B, 107.5 % of the old line and 89 % of 75,172 B.
  // 5.1 × later that day: the CCS seeds, the San Diego Section's three brackets and the MCAL tournament drawn,
  // 83,957 B, 111.7 % of the 4.0 × line and 88 % of 95,844 B (header comment).
  check('/playoffs HTML gzip', gz(file('playoffs.html')), 5.1 * baseline.playoffs.htmlGzip, '5.1 × playoffs');
  // Six school boards of 10 places and four player boards of 25 (seven and five since DESIGN §27), 15 of them behind "Show N more"
  // (src/site/features/leaders/leaders-view.ts): ~28 KB on 2026-10-03. The player boards' places to 25th
  // (DESIGN §23) took it from 29,328 to 34,664 B on 2026-10-04 (51 more rows), over the 1.0 × line,
  // which moved to 1.2 ×; listing every tied row (no cap since §23) took it to 35,499 B the same day.
  // The places are fixed but the rows sharing them are not, so a long tie is how this page grows.
  // 2.3 × since 2026-10-06 (it was 1.2 ×): every board twice, once per region (DESIGN §24), 66,035 B
  // against 38,549 B for the five-league tree on its own snapshot (97 % of the old line already),
  // 87 % of 76,194 B. Ties still grow it.
  // 2.7 × since 2026-10-15 (it was 2.3 ×): the Elo-adjusted goals and points boards in each region
  // (DESIGN §27), 79,350 B against 69,683 B without them on the same snapshot, over the old line; by
  // §24.6's rule (measured × 1.12 / baseline, rounded up) 89 % of 89,446 B.
  check('/leaders HTML gzip', gz(file('leaders.html')), 2.7 * baseline.standings.htmlGzip, '2.7 × standings');
  // Every team page, all 49: the largest was ~39 KB gzip on 2026-10-03 (Tamalpais, 40,208 B: about
  // 4.2 × the 9,681 B baseline) with both the Roster and the Player stats section; 6.0 × leaves room
  // for a busy week of games, not for a table per player. On 2026-10-04 Tamalpais was still the
  // largest (41,605 B, 4.3 ×) and the largest EAL page was Davis (37,276 B). Unchanged on 2026-10-06
  // (DESIGN §24.6): all 99, the largest still Tamalpais (49,311 B, 5.1 ×, 85 % of the line; 45,893 B
  // on the five-league tree); the SoCal pages run from 27,900 (Southwest) to 45,382 B (Canyon Hills).
  const teamDir = path.join(APP, 'teams');
  const teamPages = existsSync(teamDir) ? readdirSync(teamDir).filter((f) => f.endsWith('.html')).sort() : [];
  if (teamPages.length === 0) failures.push(`${teamDir} has no prerendered team pages — run ${BUILD_COMMAND} first`);
  const teamGz = teamPages.map((f) => ({ f, bytes: gz(file(`teams/${f}`)) }));
  const biggest = teamGz.reduce((m, x) => (x.bytes > m.bytes ? x : m), { f: '', bytes: 0 });
  if (teamGz.length) {
    check(`/teams/<slug> HTML gzip, largest of ${teamGz.length}`, biggest.bytes, 6.0 * baseline.teams.htmlGzip, `6.0 × teams: ${biggest.f}`);
  }

  // The National Hockey Festival (DESIGN §35.8), field hockey's build only. Its pages have no baseline on `main`, so
  // each line is a multiple of the nearest page kind that has one: `schedule`, the long game list, which is what
  // the festival's schedule, hub, division and club pages mostly are (295 games, 118 hidden follow cards on the
  // hub). The lines were set on 2026-11-26 by §24.6's rule (measured × 1.12 / baseline, rounded up to one
  // decimal) from the larger of two builds of this tree: the committed file (24 of 295 games final) and the same
  // file with every game final and every placement side named, the event's end state. The schedule page grows
  // most with results (50.8 → 55.8 KB, a score on every row); the hub shrinks (its "Up next" empties).
  if (HAS_FESTIVAL) {
    const sched = baseline.schedule.htmlGzip;
    // Each edition's pages under /tournaments (DESIGN §57): `fest`, `star` and `wes` are the folders of the festival's,
    // Shooting Star's and the Winter Escape's, from src/domain/tournaments/live-events.ts' bases.
    const dirOf = (base: string) => base.slice(1);
    const fest = dirOf(FESTIVAL_EVENTS.festival.base);
    const star = dirOf(FESTIVAL_EVENTS.shootingstar.base);
    const wes = dirOf(FESTIVAL_EVENTS.winterescape.base);
    check('/festival HTML gzip', gz(file(`${fest}.html`)), 0.5 * sched, '0.5 × schedule');
    check('/festival/schedule HTML gzip', gz(file(`${fest}/schedule.html`)), 0.6 * sched, '0.6 × schedule');
    check('/festival/clubs HTML gzip', gz(file(`${fest}/clubs.html`)), 0.3 * sched, '0.3 × schedule');
    // Shooting Star Thanksgiving (DESIGN §37): 730 games and 296 hidden follow cards, so about twice the festival's.
    // Set on 2026-11-28 by the same rule from the committed file (338 of 730 games final), with 5% more for the end
    // state the festival's schedule page showed (a score on every row): hub 91,545 B, schedule 122,563, clubs
    // 43,660, largest division (U19) 66,621, club (NorthEast Elite) 45,397, team 27,644.
    check('/shootingstar HTML gzip', gz(file(`${star}.html`)), 0.9 * sched, '0.9 × schedule');
    check('/shootingstar/schedule HTML gzip', gz(file(`${star}/schedule.html`)), 1.2 * sched, '1.2 × schedule');
    check('/shootingstar/clubs HTML gzip', gz(file(`${star}/clubs.html`)), 0.5 * sched, '0.5 × schedule');
    // The National Indoor Tournament Qualifier season (DESIGN §49.8; NITQ_* above): the season hub, then the largest
    // of each kind of site page across every posted site (each site's edition, src/domain/tournaments/editions.ts).
    check('/nitq HTML gzip', gz(file(`${dirOf(FESTIVAL_EVENTS.nitq.base)}.html`)), NITQ_SEASON_HUB * sched, `${NITQ_SEASON_HUB} × schedule`);
    const nitqSites = TOURNAMENT_EDITIONS.filter((e) => e.festivalKey?.startsWith('nitq/')).map((e) => dirOf(e.path)).filter((d) => existsSync(path.join(APP, `${d}.html`)));
    const htmlIn = (dir: string) => (existsSync(path.join(APP, dir)) ? readdirSync(path.join(APP, dir)).filter((f) => f.endsWith('.html')).map((f) => `${dir}/${f}`) : []);
    for (const [label, pages, times] of [
      ['/nitq/<site>', nitqSites.map((s) => `${s}.html`), NITQ_HUB],
      ['/nitq/<site>/schedule', nitqSites.map((s) => `${s}/schedule.html`), NITQ_SCHEDULE],
      ['/nitq/<site>/clubs', nitqSites.map((s) => `${s}/clubs.html`), NITQ_CLUBS],
      ['/nitq/<site>/<division>', nitqSites.flatMap((s) => htmlIn(s).filter((f) => !/\/(schedule|clubs)\.html$/.test(f))), NITQ_DIVISION],
      ['/nitq/<site>/clubs/<club>', nitqSites.flatMap((s) => htmlIn(`${s}/clubs`)), NITQ_CLUB],
      ['/nitq/<site>/teams/<team>', nitqSites.flatMap((s) => htmlIn(`${s}/teams`)), NITQ_TEAM],
    ] as const) {
      const found = pages.filter((f) => existsSync(path.join(APP, f)));
      if (found.length === 0) {
        failures.push(`${APP} has no prerendered ${label} pages — run ${BUILD_COMMAND} first`);
        continue;
      }
      const largest = found.map((f) => ({ f, bytes: gz(file(f)) })).reduce((m, x) => (x.bytes > m.bytes ? x : m));
      check(`${label} HTML gzip, largest of ${found.length}`, largest.bytes, times * sched, `${times.toFixed(1)} × schedule: ${largest.f}`);
    }
    // The NFHCA Winter Escape Showcase (DESIGN §54): 340 games, 136 teams (WES_* above).
    check('/winterescape HTML gzip', gz(file(`${wes}.html`)), WES_HUB * sched, `${WES_HUB} × schedule`);
    check('/winterescape/schedule HTML gzip', gz(file(`${wes}/schedule.html`)), WES_SCHEDULE * sched, `${WES_SCHEDULE} × schedule`);
    check('/winterescape/clubs HTML gzip', gz(file(`${wes}/clubs.html`)), WES_CLUBS * sched, `${WES_CLUBS} × schedule`);
    // The largest page of each family, by name. An edition's schedule.html and clubs.html share the division pages'
    // folder and are not division pages.
    for (const [label, family, what, times] of [
      ['festival', fest, 'division', 0.4],
      ['festival/clubs', `${fest}/clubs`, 'club', 0.4],
      ['festival/teams', `${fest}/teams`, 'team', 0.3],
      ['shootingstar', star, 'division', 0.7],
      ['shootingstar/clubs', `${star}/clubs`, 'club', 0.5],
      ['shootingstar/teams', `${star}/teams`, 'team', 0.3],
      ['winterescape', wes, 'division', WES_DIVISION],
      ['winterescape/clubs', `${wes}/clubs`, 'club', WES_CLUB],
      ['winterescape/teams', `${wes}/teams`, 'team', WES_TEAM],
    ] as const) {
      const dir = path.join(APP, family);
      const pages = existsSync(dir)
        ? readdirSync(dir).filter((f) => f.endsWith('.html') && !(what === 'division' && (f === 'schedule.html' || f === 'clubs.html')))
        : [];
      if (pages.length === 0) {
        failures.push(`${dir} has no prerendered ${what} pages — run ${BUILD_COMMAND} first`);
        continue;
      }
      const largest = pages.map((f) => ({ f, bytes: gz(file(`${family}/${f}`)) })).reduce((m, x) => (x.bytes > m.bytes ? x : m));
      check(`/${label}/<${what}> HTML gzip, largest of ${pages.length}`, largest.bytes, times * sched, `${times.toFixed(1)} × schedule: ${largest.f}`);
    }
  }

  // The archive's pages (DESIGN §44, §58), field hockey's build only, under /tournaments since DESIGN §58. No baseline on
  // `main`, so each line is a multiple of `schedule`, as the festival's are. The events are over, so the pages do not
  // grow until an edition is added (ARCHIVE_* and RANKING_DIVISION above: the lines and how they were set).
  if (HAS_CLUB_RESULTS && HAS_FESTIVAL) {
    const sched = baseline.schedule.htmlGzip;
    check('/tournaments HTML gzip', gz(file('tournaments.html')), TOURNAMENTS_INDEX * sched, `${TOURNAMENTS_INDEX} × schedule`);
    const root = path.resolve(import.meta.dirname, '..', '..');
    const archive = archiveEditionsOf(readPastEditions(root), readRankingEditions(root));
    const at = (p: string) => `${p.slice(1)}.html`;
    const divisionsOf = (set: 'past' | 'ranking') =>
      archive.filter((e) => e.set === set).flatMap((e) => e.file.divisions.map((d) => at(`${e.path}/${d.slug}`)));
    for (const [what, pages, times] of [
      ['archived edition', archive.map((e) => at(e.path)), ARCHIVE_EDITION],
      ['past-results division', divisionsOf('past'), ARCHIVE_DIVISION],
      ['ranking-only division', divisionsOf('ranking'), RANKING_DIVISION],
    ] as const) {
      const found = pages.filter((f) => existsSync(path.join(APP, f)));
      if (found.length !== pages.length) {
        failures.push(`${APP} has ${found.length} of ${pages.length} ${what} pages — run ${BUILD_COMMAND} first`);
        if (found.length === 0) continue;
      }
      const largest = found.map((f) => ({ f, bytes: gz(file(f)) })).reduce((m, x) => (x.bytes > m.bytes ? x : m));
      check(`${what} HTML gzip, largest of ${found.length}`, largest.bytes, times * sched, `${times.toFixed(1)} × schedule: ${largest.f}`);
    }
  }

  // ---- national clubs (DESIGN §59), field hockey's build only: the index and the largest club page, each a multiple of
  // `schedule` as the archive's are (NATIONAL_INDEX, NATIONAL_CLUB, with their measurement).
  if (HAS_NATIONAL_CLUBS) {
    const sched = baseline.schedule.htmlGzip;
    check('/national-clubs HTML gzip', gz(file('national-clubs.html')), NATIONAL_INDEX * sched, `${NATIONAL_INDEX.toFixed(1)} × schedule`);
    const dir = path.join(APP, 'national-clubs');
    const pages = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.html')) : [];
    if (pages.length === 0) failures.push(`${dir} has no prerendered club pages — run ${BUILD_COMMAND} first`);
    else {
      const largest = pages.map((f) => ({ f, bytes: gz(file(`national-clubs/${f}`)) })).reduce((m, x) => (x.bytes > m.bytes ? x : m));
      check(`/national-clubs/<club> HTML gzip, largest of ${pages.length}`, largest.bytes, NATIONAL_CLUB * sched, `${NATIONAL_CLUB.toFixed(1)} × schedule: ${largest.f}`);
    }
  }
  // ---- end national clubs

  // The NCVA league's pages (DESIGN §41), volleyball's build only. No baseline on `main`, so each line is a multiple
  // of `schedule`, the long match list, as the festival's are. Set on 2026-12-12 by §24.6's rule (measured × 1.12 /
  // baseline, rounded up to one decimal) on the archived 2026 Power League (event 2136, every round public and
  // played), at level 9: the largest age group page (14s: its standings and its rounds' links) 36,080 B → 0.4 ×;
  // the largest round page (14s League 2) 65,099 B → 0.7 × (0.61); the largest team page 20,436 B → 0.2 × (DESIGN
  // §41.6). One page per age group holding every round would be 0.4 MB of gzip for the 14s, 3.7 × schedule, past
  // every line of this table: the reason the rounds are pages of their own (DESIGN §41.2).
  if (HAS_CLUB_LEAGUE) {
    const sched = baseline.schedule.htmlGzip;
    // The largest day page (Sat May 9, 2026: 535 of the day's 593 matches, those of local clubs' teams; each followed-team
    // card hidden in the markup) is 95,594 B at level 9 (1,856,027 B before compression), 0.9 × `schedule`'s 120,444 B
    // = 108,400 B: it is 88 % of its line (§24.6: 95,594 × 1.12 / 120,444 = 0.889, rounded up), so the headroom is 12 %,
    // thin: a heavier season's day (more local teams, or a second event the same day) will need the line looked at, and
    // the day page cannot be cut without dropping matches a family looks for (DESIGN §41.7).
    const DAY_LINE = 0.9;
    const all = (readdirSync(APP, { recursive: true }) as string[]).map((f) => f.split(path.sep).join('/')).filter((f) => f.endsWith('.html'));
    for (const [what, pattern, times] of [
      ['/club-season/<season>/<key>/<age group>', /^club-season\/[^/]+\/(?!day\/)[^/]+\/[^/]+\.html$/, 0.4],
      ['/club-season/<season>/<key>/<age group>/<round>', /^club-season\/[^/]+\/[^/]+\/[^/]+\/[^/]+\.html$/, 0.7],
      ['/club-season/<season>/day/<date>', /^club-season\/[^/]+\/day\/[^/]+\.html$/, DAY_LINE],
      // The followed teams' page: a hidden card for each of the 422 teams, 46,052 B at level 9 (626,454 B raw) → 0.5 ×
      // (46,052 × 1.12 / 120,444 = 0.43, rounded up to a tenth), 58.8 KB; the hub that carried the cards weighed 56.8 KB (DESIGN §41.9).
      // The second review put the season in every follow value and added the stale line's rules (DESIGN §41.8): about
      // 49,300 B expected, not yet built.
      ['/club-season/your-teams', /^club-season\/your-teams\.html$/, 0.5],
      // 0.3 × since 2026-12-14 (it was 0.2 ×), by the rule: the largest, academy-volleyball's 2025-26 g17acdvp1nc,
      // 28,432 B on the Worker (26.0 KB on Next), over the old 24,089 B line.
      ['/clubs/<club>/<season>/<team>', /^clubs\/[^/]+\/[^/]+\/[^/]+\.html$/, 0.3],
    ] as const) {
      const pages = all.filter((f) => pattern.test(f));
      if (pages.length === 0) {
        failures.push(`no prerendered ${what} pages — run ${BUILD_COMMAND} first`);
        continue;
      }
      const largest = pages.map((f) => ({ f, bytes: gz(file(f)) })).reduce((m, x) => (x.bytes > m.bytes ? x : m));
      check(`${what} HTML gzip, largest of ${pages.length}`, largest.bytes, times * sched, `${times.toFixed(1)} × schedule: ${largest.f}`);
    }
  }

  // The club pages with the club's league teams (DESIGN §17.7; docs/MULTI-SPORT.md, item 6), volleyball's build only: the
  // other builds' /clubs pages have no line (DESIGN §17.6). Each line is a multiple of `schedule`, as the league pages'
  // are, set on 2026-12-12 by §24.6's rule (measured × 1.12 / baseline, rounded up to one decimal) at level 9 on the
  // archived 2026 Power League and main's clubs.json of 805 memberships: /clubs 20,695 B with the teams (0.17 → 0.2 ×);
  // the largest club page 33,696 B (MVVC: its 21 teams, its players by name under them, the rest in full rows; 0.28 ×,
  // × 1.12 = 0.313 → 0.4 ×). Before the teams, on the 736 memberships of the day before: /clubs 19,559 B, the largest
  // club page 36,382 B (Vision, every player in a full row). The 2026-27 file adds a season's section to each club page
  // from January, so these are the lines that will move first.
  if (HAS_CLUB_TEAM_GROUPS) {
    const sched = baseline.schedule.htmlGzip;
    // 0.3 × since 2026-12-14 (it was 0.2 ×), by the rule: 24,776 B on the Worker (22.6 KB on Next), over the old line.
    check('/clubs HTML gzip', gz(file('clubs.html')), 0.3 * sched, '0.3 × schedule');
    // /recruiting, which has a row per tied player and, since item 7 (DESIGN §17.4), a team link on 502 of its 828 rows: it had
    // no line. §24.6's rule on 2026-12-12 at level 9: 151,595 B before item 7, 172,265 B after (1.43 × schedule's 120,444 B);
    // measured × 1.12 / baseline, rounded up to one decimal, is 1.7 × (204,755 B; 84%).
    // 2.8 × since 2026-12-14 (it was 1.7 ×), by the rule: 298,831 B on the Worker (285.4 KB on Next): the ties grew.
    check('/recruiting HTML gzip', gz(file('recruiting.html')), 2.8 * sched, '2.8 × schedule');
    const dir = path.join(APP, 'clubs');
    const pages = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.html')) : [];
    if (pages.length === 0) failures.push(`${dir} has no prerendered club pages — run ${BUILD_COMMAND} first`);
    else {
      const largest = pages.map((f) => ({ f, bytes: gz(file(`clubs/${f}`)) })).reduce((m, x) => (x.bytes > m.bytes ? x : m));
      check(`/clubs/<club> HTML gzip, largest of ${pages.length}`, largest.bytes, 0.4 * sched, `0.4 × schedule: ${largest.f}`);
    }
  }

  // ------------------------------------------------------------ first-load client JS
  const assets = VINEXT ? clientAssetsDir() : null;
  if (VINEXT && !assets) {
    failures.push(`no vinext client output (dist/client or .cloudflare/output/v0/workers/default/assets) — run ${BUILD_COMMAND} first`);
  } else if (!VINEXT && !existsSync(STATS)) {
    failures.push(`${STATS} missing — run ${BUILD_COMMAND} first`);
  } else {
    // The EAL moved these by at most 49 B on 2026-10-04 (no config reached a client bundle).
    // The Southern California amendment (2026-10-06, DESIGN §24.6), against the five-league tree
    // built at the same instant: `/` 504,471 → 506,818 (+2,347), /schedule/[league] 489,050 →
    // 491,294 (+2,244), /teams 486,099 → 488,494 (+2,395), /teams/[slug] 476,240 → 477,272 (+1,032),
    // /standings/[league] 477,128 → 479,372 (+2,244), /leaders 474,664 → 479,372 (+4,708; it gained
    // the region switcher and region-scoped tabs). That is the region switcher's state in the
    // existing LeagueSwitcher and use-league modules; no new client module and no config, so the
    // "+ 20 KB" rule stands. The tightest is still /teams: 488,494 of 490,367 B (1,873 B left), so
    // the next client-side addition on /teams will cross it.
    //
    // The dependency update of 2026-11-10 (next 16.3.6 → 16.4.6, react 19.2.8 → 19.3.1), both trees
    // built at the same instant on the same snapshot, no app code changed: `/` 509,407 → 510,463
    // (+1,056), /schedule/[league] 494,374 → 495,823 (+1,449), /teams 490,219 → 491,581 (+1,362),
    // /teams/[slug] 479,434 → 481,115 (+1,681), /standings/[league] and /leaders 481,227 → 482,809
    // (+1,582). That is the framework's own runtime growing on every route, and /teams had 148 B
    // left before it, so the allowance went from 20 KB to 24 KB on every line: /teams is now
    // 491,581 of 494,463 B (2,882 B left). A config, registry or zod leak is tens of KB, so the
    // line still catches what it is for.
    const stats = VINEXT ? [] : (JSON.parse(readFileSync(STATS, 'utf8')) as Array<{ route: string; firstLoadUncompressedJsBytes: number }>);
    const js: Array<[route: string, base: BaselineName]> = [
      ['/', 'index'],
      // Today's score view wherever it lives (DESIGN §40). In a build whose home is Scores it is `/`'s page without
      // the first-visit block, which app/schedule/page.tsx imports only inside the branch folded on the volleyball
      // literal, so it sits with the `standings`-sized pages; in a build whose home is the club season it carries that
      // block, and is sized like `/` (header comment, THE CLUB SEASON'S HOME). The line is above that block's weight,
      // so tests/site/prefs/home-switch.test.ts, not this row, keeps the block's script off the other builds' `/schedule`.
      ['/schedule', HOME_IS_SCORES ? 'standings' : 'index'],
      ['/schedule/[league]', 'schedule'],
      ['/teams', 'teams'],
      ['/teams/[slug]', 'teams'],
      ['/standings/[league]', 'standings'],
      ['/leaders', 'standings'],
      // The festival family's follow controls, the "Only my teams" filter and the freshness notice are its only client
      // modules (DESIGN §35), mounted under app/tournaments alone (DESIGN §57): no data or zod may reach them
      // (tests/architecture/client-boundary.test.ts), so these routes sit with the other `standings`-sized pages. One route
      // serves every edition's page of a kind; each line holds the largest.
      ...(HAS_FESTIVAL
        ? [
            '/tournaments',
            '/tournaments/[series]',
            '/tournaments/[series]/[edition]',
            '/tournaments/[series]/[edition]/schedule',
            '/tournaments/[series]/[edition]/[division]',
            '/tournaments/[series]/[edition]/clubs/[club]',
            '/tournaments/[series]/[edition]/teams/[team]',
          ].map(
            (route): [string, BaselineName] => [route, 'standings'],
          )
        : []),
      // The club season's hub (DESIGN §40) is a server page with no client module of its own, so it sits with the
      // festival's rows. In a build whose home it is, `/` above is the same page.
      ...(HAS_CLUB_HUB ? [['/club-season', 'standings'] as [string, BaselineName]] : []),
      // The NCVA league's pages (DESIGN §41): server pages; the followed teams' page and the team page hold one small client module each (DESIGN §41.8).
      ...(HAS_CLUB_LEAGUE
        ? ['/club-season/[season]/[key]/[ageGroup]', '/club-season/[season]/[key]/[ageGroup]/[round]', '/club-season/[season]/day/[date]', '/club-season/your-teams', '/clubs/[slug]/[season]/[team]'].map(
            (route): [string, BaselineName] => [route, 'standings'],
          )
        : []),
    ];
    const meter = assets ? firstLoadMeter(assets) : null;
    // Which route made each page (scripts/checks/lib/vinext-first-load.ts routePages).
    const prerendered: PrerenderedRoute[] =
      VINEXT && existsSync(VINEXT_PRERENDER) ? (JSON.parse(readFileSync(VINEXT_PRERENDER, 'utf8')) as { routes: PrerenderedRoute[] }).routes : [];
    for (const [route, base] of js) {
      if (VINEXT) {
        const pages = routePages(route, prerendered).filter((f) => existsSync(path.join(APP, f)));
        if (pages.length === 0) {
          failures.push(`no prerendered page of ${route} in ${APP} — run ${BUILD_COMMAND} first`);
          continue;
        }
        const largest = pages.map((f) => ({ f, bytes: meter!.bytes(readFileSync(path.join(APP, f), 'utf8')) })).reduce((m, x) => (x.bytes > m.bytes ? x : m));
        check(
          `first-load JS ${route}`,
          largest.bytes,
          baseline[base].firstLoadJs + VINEXT_RUNTIME + 24 * KB,
          `${base} + vinext runtime + 24 KB${pages.length > 1 ? `: ${largest.f}` : ''}`,
        );
        continue;
      }
      const row = stats.find((r) => r.route === route);
      if (!row) {
        failures.push(`${STATS} has no row for ${route}`);
        continue;
      }
      check(`first-load JS ${route}`, row.firstLoadUncompressedJsBytes, baseline[base].firstLoadJs + 24 * KB, `${base} + 24 KB`);
    }
    if (meter?.missing.size) failures.push(`pages load scripts that are not in ${assets}: ${[...meter.missing].slice(0, 5).join(', ')}`);
  }
}

// -------------------------------------------------------------- the Worker
if (existsSync(WORKER_BUNDLE)) {
  let total = 0;
  let count = 0;
  for (const rel of readdirSync(WORKER_BUNDLE, { recursive: true }) as string[]) {
    const p = path.join(WORKER_BUNDLE, rel);
    if (!statSync(p).isFile()) continue;
    if (rel.split(path.sep).join('/') === '.vite/manifest.json') continue;
    total += gz(readFileSync(p));
    count += 1;
  }
  if (baseline.workerGzip == null) {
    rows.push(`info Worker gzip ${fmt(total)} over ${count} files (no baseline: reported only)`);
  } else {
    // Every line moved down on 2026-12-15 (README, "What the Worker ships"): the build now puts a stub in place of
    // next/og once the prerender has drawn every image (scripts/bundler/worker-prerender-only.ts, about 950 KB of gzip
    // in every Worker), and folds `bySport` so each Worker holds its own sport's registry and league configs, not
    // all five (scripts/bundler/fold-by-sport.ts; the "not done yet" notes below are that). `pnpm build:cloudflare` at
    // SCVAL_BUILD_AT=2026-12-15T12:00:00Z measured, before (origin/main) → after: field hockey 3,073.4 → 2,102.3 KB,
    // soccer 2,972.6 → 1,991.4 KB, basketball 3,295.6 → 2,310.2 KB, volleyball 3,700.2 → 2,707.6 KB, the VAL's
    // 1,966.7 → 984.3 KB. Each new line is the measured bytes plus about 10 %, rounded up to 100 KB over the
    // baseline, the rule of every move below: field hockey + 1000 KB (87.9 % used), soccer + 800 KB (90.8 %),
    // basketball + 1200 KB (89.1 %), volleyball + 1600 KB (90.5 %), and the VAL's - 300 KB (90.1 %), under the
    // baseline, which predates both the data the other Workers carry and this cut. The older lines follow.
    //
    // baseline + 2500 KB for volleyball since 2026-12-13 (it was + 1700 KB). The build took in the rest of the CCS and
    // the AAA (160 teams, from 60; README, "The rest of the CCS and the AAA in the volleyball build"), and every bundled
    // data file grew with the registry, none out of proportion. gzip -9, before (origin/main) and after: snapshot.json
    // 249,166 → 474,441, player-stats.json 264,060 → 469,641, claims.json 203,346 → 394,457, team-rosters.json 155,711 →
    // 324,074, rosters.json 123,365 → 267,026, jv.json 118,996 → 233,403, jv-rosters.json 60,799 → 135,096,
    // prior-season.json 22,970 → 78,605, prior-players.json 25,504 → 50,005. `pnpm build:cloudflare` at
    // SCVAL_BUILD_AT=2026-12-13T00:00:00Z measured 3,669,357 B over 371 files, 502,906 B over the old line. The new
    // allowance is the measured bytes plus about 10 %, rounded to 100 KB, the rule of every move below: baseline +
    // 2500 KB = 3,985,651 B (92 % used). Keeping each sport's Worker to its own data and configs would take growth like
    // this back out; it is not done yet.
    //
    // The volleyball build's own line (2026-12-12; docs/MULTI-SPORT.md, "Ready to build", item 3): baseline + 1700 KB,
    // checked by the volleyball job in ci after its `build:cloudflare`. Measured on this tree at
    // SCVAL_BUILD_AT=2026-12-12T12:00:00Z: 2,859,357 B over 347 files (13,263,472 B raw; 2,858,328 B before the
    // registry's per-slot ages). The allowance is the measured bytes plus about 10 %, rounded to 100 KB, the rule of
    // every move below: baseline + 1700 KB = 3,166,451 B (90 % used). Its NCVA event file
    // (data/volleyball/ncva-power-league-2025-26.json, the 13s to 18s, 348,719 B gzip -9) is read with node:fs while
    // the pages are prerendered and never imported (src/store/club-season/ncva.ts), so it is not in the Worker; bundled it would
    // come to about 3,208,076 B, over this line. What keeps it out is tests/data/ncva-file.test.ts (no module imports an
    // `ncva-*.json` file); this line would catch it too, and holds the volleyball Worker's growth as the other line
    // holds the others'.
    //
    // baseline + 1900 KB since 2026-11-28 (it was + 1600 KB; DESIGN §37.7). Shooting Star Thanksgiving's pages
    // (/shootingstar) bundle its two data files (shootingstar.json, about 640 KB raw, and its clubs file) and about
    // 400 more prerendered paths: ci's cloudflare job measured 3,054,797 B (2983.2 KB) on the PR, against 2,989,466 B
    // (2919.4 KB) on main the same morning, 99.7 % of the old 3,064,051 B line. The new allowance is the measured
    // bytes plus about 10 %, rounded to 100 KB, the rule of every move below: baseline + 1900 KB = 3,371,251 B
    // (91 % used). Keeping the event files out of the Worker (every page is prerendered) would take the growth back
    // out; it is not done yet.
    //
    // baseline + 1600 KB from 2026-11-14 (it was + 1300 KB; owner decision). Three more builds were added
    // after 2026-10-24 (soccer, basketball, volleyball), and every sport's Worker bundles every sport's league
    // configs and registries, since src/catalog/leagues/leagues.ts and src/catalog/teams/teams.ts import them all. Main measured 2,755,624 B
    // over 269 files on 2026-11-14 (99.96 % of the old 2,756,851 B line), and the WCAL and WBAL volleyball
    // configs added 1,783 B (the `site` chunk 97,571 B → 99,219 B): 2,757,407 B, 556 B over. The new allowance
    // is the measured bytes plus about 10 %, rounded to 100 KB: baseline + 1600 KB = 3,064,051 B (90 % used).
    // Keeping each sport's Worker to its own configs would take that growth back out; it is not done yet.
    //
    // baseline + 1300 KB from 2026-10-24 (it was + 1000 KB; DESIGN §24.6). The game pages' box
    // scores (846 of them, 4,811 player lines, in data/field-hockey/player-stats.json `games`) are 57,945 B of
    // gzip -9 JSON, and the player-stats chunk of `pnpm build:cloudflare` (bundle/_next/static/
    // player-stats-view-*.js) measured 147,806 B with them. The Worker measured 2,486,508 B over 246
    // files, over the old 2,449,651 B line, and without them it would have been about 2,428,000 B
    // (99 %): ordinary data growth since 2026-10-06 (that chunk was 74,707 B of player stats then)
    // had all but used the old allowance. Before the line moved, the box scores were made smaller
    // (no team totals, 8-hex-digit row digests: 158,233 B → 147,806 B for the chunk). The new
    // allowance is the measured bytes plus about 10 %, rounded to 100 KB: baseline + 1300 KB =
    // 2,756,851 B (90 % used).
    //
    // baseline + 1000 KB from 2026-10-06 (it was + 600 KB; DESIGN §24.6). `pnpm build:cloudflare`
    // measured 2,245,128 B gzip over 237 files (8,417,439 B raw), over the old 2,040,051 B line. The
    // five-league tree (commit 43807a3) built the same way the same day measured 1,916,727 B over 236
    // files (94 % of the old line; 1805.5 KB on 2026-10-04), so the amendment added 328,401 B, and
    // 323,888 B of that is the bundled data files, which doubled with the registry. gzip -9 of each on 2026-10-06 (before = commit 43807a3, five leagues):
    // snapshot.json 193,388 (87,509), rosters.json 219,537 (114,672), player-stats.json 74,707
    // (41,716), jv.json 97,139 (39,633), prior-season.json 37,399 (16,138), clubs.json 41,580
    // (unchanged), commits.json 12,416 (unchanged), history-2025-26.json 8,644 (7,800),
    // rosters-enrichment.json 43,520 (42,978): 728,330 B against 404,442, +323,888 B. The new
    // allowance is the measured bytes plus about 10 %, rounded to 100 KB: baseline + 1000 KB =
    // 2,449,651 B (92 % used). Cloudflare's own limit (developers.cloudflare.com/workers/platform/
    // limits/, read 2026-10-06) is 64 MiB UNCOMPRESSED on both the Free and the Paid plan, and the
    // page says there is no compressed size limit (gzip is shown for reference only), so this line is
    // our own guard against bundle growth, not the platform's: 8.0 MiB raw is 13 % of 64 MiB.
    //
    // Soccer's, basketball's and the VAL's Workers have lines since 2026-12-14, when ci began building them (it had
    // weighed only field hockey's and volleyball's), each by the same rule (the measured bytes plus about 10 %, rounded
    // up to 100 KB over the baseline's 1,392.2 KB), measured that day: soccer 2,951.6 KB → + 1900 KB (89.6 % used),
    // basketball 3,271.9 KB → + 2300 KB (88.6 %), the VAL's 1,972.1 KB → + 800 KB (90.0 %).
    const allowance = bySport({ 'field-hockey': 1000, soccer: 800, basketball: 1200, volleyball: 1600, 'val-soccer': -300 });
    const sign = allowance < 0 ? '-' : '+';
    check(`Worker gzip (${count} files)`, total, baseline.workerGzip + allowance * KB, `baseline ${sign} ${Math.abs(allowance)} KB, ${SPORT_ID}`);
  }
  // What the Worker loads before it can answer anything (README, "Start-up"). Cloudflare refuses an upload that takes
  // more than a second of CPU to start. At 9.6 MB, most of it the season's data, soccer's took over half a second on a
  // test machine, and its deploys were failing now and then (2026-12-22). A module that brings the data back in goes behind an `import()`, as app/layout.tsx does.
  const startup = startupModules(WORKER_BUNDLE);
  const startupBytes = startup.reduce((sum, m) => sum + m.bytes, 0);
  check(`Worker start-up JS (${startup.length} modules)`, startupBytes, WORKER_STARTUP_MAX_BYTES, 'loaded before the first request');
  if (startupBytes > WORKER_STARTUP_MAX_BYTES) {
    failures.push(`the largest modules the Worker loads at start, and what imports each:\n     ${largestStartupModules(startup).join('\n     ')}`);
  }
} else if (workerOnly) {
  failures.push(`${WORKER_BUNDLE} missing — run \`pnpm build:cloudflare\` first`);
} else {
  rows.push(`skip Worker gzip: ${WORKER_BUNDLE} not built (checked after \`pnpm build:cloudflare\`)`);
}

for (const r of rows) console.log(r);
// A GitHub annotation each, so a page that keeps growing is seen without failing the build.
for (const w of warnings) console.log(`::warning title=Weight budget (data-driven)::${w}`);
if (failures.length) {
  for (const f of failures) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log('assert-budgets: ok');
