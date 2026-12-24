/**
 * DESIGN §10.9(a), SPEC §12.3: axe-core over one page of every route family, in both themes and at
 * both widths, against the real production build. Exits non-zero on a serious or critical violation.
 *
 * Run it against a server you started yourself:
 *
 *   pnpm build && pnpm exec next start -p 3117 &
 *   node scripts/checks/a11y-axe.mjs                       # SCVAL_BASE_URL defaults to http://127.0.0.1:3117
 *
 * `axe-core` and `playwright` are intentionally NOT repo dependencies — they are needed to check
 * the site, not to build or ship it — so this script resolves them at run time and says plainly
 * what to install when they are missing. Install them in a directory of their own and point
 * NODE_PATH at it, which `require` honours; npm cannot install into the tree pnpm wrote here (CI
 * does the same in $RUNNER_TEMP/axe, scripts/checks/stage-gate-d.sh in /tmp/axe):
 *
 *   (mkdir -p /tmp/axe && cd /tmp/axe && npm init -y >/dev/null &&
 *     npm install --no-save axe-core playwright && npx playwright install --with-deps chromium)
 *   NODE_PATH=/tmp/axe/node_modules node scripts/checks/a11y-axe.mjs
 *
 * What runs (every run is mandatory: `page.addInitScript` always exists, so nothing is skipped):
 *  1. Every route below × light/dark × 390/1280: the fixed pages (/clubs, /commits and /recruiting among them), the
 *     per-league pages (/standings/bval, /standings/mcal, /standings/eal, /schedule/pcal,
 *     /schedule/eal, /playoffs/mcal), a BVAL, an MCAL and an EAL team page, and the first /game/,
 *     /scores/, /teams/ and /clubs/ page of the
 *     sitemap, plus the first game /about#backfills links when it lists one (a si.com-sourced score) and the sitemap's
 *     first /clubs/ page whose club no tracked player is tied to (DESIGN §17). The sitemap lists the
 *     clubs with the most tied players first, so the first club page is the longest player list
 *     (/clubs/sf-hawks today) and the first empty one puts the empty state, the programs and the
 *     sources through axe with no player rows (/clubs/pac-heights today). In field hockey, the National Hockey
 *     Festival's /festival, /festival/schedule and /festival/clubs, and the sitemap's first division, club and
 *     team page of it (DESIGN §35).
 *  2. Today's score view (SCORE_VIEW: `/`, or `/schedule` for a build whose home is the club season) once per
 *     remembered league: an init script sets localStorage['scvalfh.league'] to each
 *     league id of data/field-hockey/snapshot.json (plus 'city', so a SoCal league runs even on a snapshot written
 *     before the SoCal leagues were added) and to 'all' (the no-league run is the same page in 1: `/` or `/schedule`), once with
 *     only scvalfh.pinnedTeam = 'tamalpais', and the region runs (DESIGN-socal §2.4): scvalfh.region =
 *     'socal' alone (the SoCal first-visit view), and with a NorCal pin (the pin kept, no league from
 *     it). axe skips `display:none` subtrees, so each league’s blocks and each region are checked only in
 *     its own run; each run also asserts the pre-paint stamp (html[data-league], html[data-pin],
 *     html[data-region]) the run was meant to produce. And /festival with scvalfh.festivalTeams set to the first
 *     festival team of the sitemap: the run asserts html[data-fest-follow] holds it and its "Your teams" card is
 *     rendered, so the card goes through axe as well as the empty state. In the volleyball build the same for /club-season and
 *     the day-of-play sample with scvalfh.clubTeams set to a team that plays that day (DESIGN §41.8): html[data-club-follow]
 *     holds it, its card is rendered and, on the day page, its name is starred in the rows.
 *  3. `/teams` with "mar" typed into the finder (the filtered list and the live region), and with
 *     "la jolla" typed under the default (NorCal) region: the /teams lift must show the SoCal team's
 *     tile (rendered, not display:none) while the finder searches.
 *  4. A keyboard probe on today's score view with no stored league: Tab to the BVAL tab of the league row, press
 *     Enter: it is pressed, the page is stamped data-league="bval", the first-visit block
 *     ([data-scope="none"]) is hidden, any [data-scope="bval"] block is rendered and focus is still on
 *     the tab or inside a [data-scope="bval"] block (WCAG 2.4.3; SPEC §8.2). And the region probe: Tab
 *     to the "SoCal" button of the region switch (in the league row at every width), press Enter: it
 *     is pressed, the page is stamped data-region="socal" and a [data-region-scope="socal"] element is
 *     rendered.
 *  5. The fold on today's score view at 390×664 and 390×844 (DESIGN §33: the first score or game row within 300px
 *     of the top), measured and PRINTED (`fold:` lines): where the first score and the first game row
 *     start, how many game rows end above the fold, and for a pinned reader where that team's first
 *     row (its game, or its one-line team row) starts. A miss is reported, not failed.
 *  6. The first-visit score view (no stored league) at 320, 360 and 390 px wide: the region switch, the
 *     league tabs (All plus one per league of the region) and the "Find your team" block, measured and
 *     PRINTED (`layout:` lines): where the region switch sits, how many rows the league tabs wrap to,
 *     where the block and its search field sit, and whether the field is above the fold at 664 and
 *     844 px tall. Reported, never failed.
 *
 * The page loads of 1-3 run side by side, one per core (SCVAL_A11Y_CONCURRENCY overrides it; 1 runs
 * them one at a time), and each prints in the order listed. SCVAL_A11Y_SAMPLE=1, ci's pull request run, checks about
 * half of them: each route in both themes and at both widths but not in all four pairs (see SAMPLE). 4-6 run one at a time after them: the
 * keyboard probes wait on timeouts and the measurements are best taken on a quiet machine.
 *
 * Another sport's build (SCVAL_SPORT, as the build was made; DESIGN §41.5). The routes of 1 are that build's: the fixed
 * pages its sitemap lists, the first page of each family it has, and in the volleyball build the NCVA league's samples
 * (scripts/checks/lib/club-season-samples.ts: an age group, a round, a day of play, a team with players from the tracked rosters, one with
 * none, one entered under three rows). 2 runs once per league of its snapshot and 'all'; the pin, region and SoCal
 * runs, the "la jolla" lift and the region probe are field hockey's (its teams, its two regions) and are skipped with a
 * printed note; the BVAL keyboard probe and the bval fold run run where the build has a BVAL league. SCVAL_A11Y_ROUTES
 * still replaces the routes of 1 in any build.
 *
 * What it does not cover: §10.9(b) grayscale and (c) forced-colors are visual comparisons that a
 * machine cannot judge for us. The token-contrast half of the gate is a unit test
 * (tests/site/ui/contrast.test.ts) and the never-0-0 half is tests/site/shared/games/rendered-never-00.test.ts.
 */

import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';

/** The build being checked (src/catalog/sports/current.ts SPORT_ID's rule): field hockey unless SCVAL_SPORT names another. */
const SPORT = process.env.SCVAL_SPORT || 'field-hockey';
const FIELD_HOCKEY = SPORT === 'field-hockey';

const require = createRequire(import.meta.url);
const BASE = process.env.SCVAL_BASE_URL ?? 'http://127.0.0.1:3117';
/**
 * Today's score view, where runs 2 and 4-6 load (DESIGN §40): `/` wherever home is Scores, `/schedule` in a build
 * whose home is the club season (src/catalog/sports/home.ts TODAY_SCORES_PATH; this script runs on plain node and reads no
 * TypeScript, so the volleyball build's run sets SCVAL_A11Y_SCORE_VIEW=/schedule). Run 1's ROUTES keep `/` either way.
 */
const SCORE_VIEW = process.env.SCVAL_A11Y_SCORE_VIEW ?? '/';
/**
 * How many page loads of 1-3 run at once. axe's own run (color-contrast above all) is most of each
 * load's time and it is browser CPU, so one page per core: on a 4-core machine 16 loads took 12.4 s
 * four at a time against 28.8 s one at a time. SCVAL_A11Y_CONCURRENCY=1 runs them one by one.
 */
const CONCURRENCY = Math.max(1, Number(process.env.SCVAL_A11Y_CONCURRENCY) || availableParallelism());
/**
 * SCVAL_A11Y_SAMPLE=1 (ci on a pull request; a push to main and a manual run check everything): the page loads of 1-3
 * in fewer theme and width pairs, about half of them. Every route and every follow run (the "mar" and "la jolla"
 * finders, the festival, Shooting Star and club-season follows) is checked in both themes and at both widths, but not
 * in all four pairs: the n-th in light at 390 and dark at 1280 when n is even, in dark at 390 and light at 1280 when it
 * is odd, so each of the four pairs is still loaded, on about half the routes. A contrast failure is a theme's and a
 * layout failure a width's, and each route still meets both of each; what a sample can miss is a failure of one theme
 * at one width only, which the full run on main still reports. The runs of 2 (today's score view once per remembered
 * league, the pin and the region runs) are each checked in one pair, the j-th in pair j mod 4 (light 390, dark 390,
 * light 1280, dark 1280): those runs exist to put each league's blocks through axe, the same components as the other
 * leagues' with other rows, and every pair is still met by one of them. 4-6 are unchanged.
 */
const SAMPLE = process.env.SCVAL_A11Y_SAMPLE === '1';
/** Whether the page load `k` of a kind ('pairs': routes and follows; 'one': the runs of 2) runs at this theme and width. */
function inSample(theme, width, kind, k) {
  if (!SAMPLE) return true;
  const pair = (theme === 'dark' ? 1 : 0) + (width === 1280 ? 2 : 0);
  if (kind === 'one') return pair === k % 4;
  return k % 2 === 0 ? pair === 0 || pair === 3 : pair === 1 || pair === 2;
}

/**
 * League ids in config order, from the snapshot this tree holds (the server was built from it);
 * the five ids are the fallback when the script runs outside the repo.
 */
function readSnapshot() {
  // An empty SCVAL_SNAPSHOT means the bundled file, as src/store/season/snapshot.ts load() (the canonical rule) reads it.
  const file = process.env.SCVAL_SNAPSHOT || `data/${SPORT}/snapshot.json`;
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}
const snapshot = readSnapshot();
const LEAGUES = snapshot
  ? snapshot.season.leagues.map((l) => l.id)
  : ['scval', 'bval', 'pcal', 'mcal', 'eal', 'sunset', 'city', 'north-county', 'metro', 'independents'];
/**
 * The SoCal leagues (DESIGN-socal §2.1.5), for the expected `data-region` stamp. Spelled out: this
 * script runs on plain node and reads no TypeScript config; tests/site/prefs/prefs-script.test.ts holds the
 * prefs script's own map to src/catalog/leagues/leagues.ts.
 */
const SOCAL_LEAGUES = new Set(['sunset', 'city', 'north-county', 'metro', 'independents']);
/**
 * The region a stored league stamps: 'socal', or null (no data-region: NorCal). Only field hockey has a SoCal region:
 * another build's `independents` is the CCS independents (volleyball's since 2026-12-13), and stamps none.
 */
const regionStampOf = (league) => (FIELD_HOCKEY && league && SOCAL_LEAGUES.has(league) ? 'socal' : null);
/** The pinned team of the pin run (an MCAL team) and the league the prefs script derives from it. */
const PIN = 'tamalpais';
const PIN_LEAGUE = snapshot?.teams.find((t) => t.slug === PIN)?.league ?? 'mcal';
/** A San Diego Section team the /teams lift probe searches for under the default region. */
const SOCAL_QUERY = 'la jolla';

/**
 * The clubs of data/field-hockey/clubs.json whose pages show the empty state: no membership names a person on one of
 * this season's squads (data/field-hockey/team-rosters.json, the rosters src/store/clubs/clubs.ts serves the
 * ties through). Read like the snapshot, from this tree; none (and no extra run) when the script runs outside the repo.
 */
function readEmptyClubs() {
  if (!FIELD_HOCKEY) return new Set();
  const file = 'data/field-hockey/clubs.json';
  const rostersFile = 'data/field-hockey/team-rosters.json';
  if (!existsSync(file) || !existsSync(rostersFile)) return new Set();
  const { clubs, memberships } = JSON.parse(readFileSync(file, 'utf8'));
  const onARow = new Set(
    JSON.parse(readFileSync(rostersFile, 'utf8')).teams.flatMap((t) => [...t.varsity.players, ...t.jv.players].flatMap((p) => (p.playerId === null ? [] : [p.playerId]))),
  );
  const tied = new Set(memberships.filter((m) => onARow.has(m.playerId)).map((m) => m.club));
  return new Set(clubs.map((c) => c.slug).filter((slug) => !tied.has(slug)));
}
const EMPTY_CLUBS = readEmptyClubs();

/**
 * Another build's fixed pages, kept where its sitemap lists them (`/` always): the pages every build or one of them
 * has, none of field hockey's league, team or event pages.
 */
const OTHER_BUILD_ROUTES = ['/', '/standings', '/schedule', '/teams', '/playoffs', '/leaders', '/jv', '/freshman', '/about', '/history/2025-26',
  '/clubs', '/club-calendar', '/club-season', '/commits', '/recruiting'];

/**
 * The NCVA league's sample pages (volleyball, DESIGN §41.5), from the build's own input through
 * scripts/checks/lib/club-season-samples.ts; none in another build, or when the script runs outside the repo.
 */
function readLeagueSamplesFile() {
  if (SPORT !== 'volleyball' || !existsSync('scripts/checks/lib/club-season-samples.ts')) return { samples: [], follow: null };
  const out = execFileSync('node_modules/.bin/tsx', ['scripts/checks/lib/club-season-samples.ts', '--json'], { encoding: 'utf8', env: process.env });
  return JSON.parse(out);
}
const LEAGUE_FILE = readLeagueSamplesFile();
const LEAGUE_SAMPLES = LEAGUE_FILE.samples.map((x) => x.path);
/** The club team of the follow runs (DESIGN §41.8) and the day page it plays on: the hub's and the day page's follow lists. */
const CLUB_FOLLOW = LEAGUE_FILE.follow ?? null;

/** One page per route family — the families are what differ, not the hundreds of instances of one. */
const ROUTES = process.env.SCVAL_A11Y_ROUTES?.split(',') ?? (!FIELD_HOCKEY ? null : [
  '/',
  '/standings',
  '/standings/bval',
  '/standings/mcal',
  '/standings/eal',
  '/standings/city',
  // A group with no league table (DESIGN §24.9): its standings page and a team page have their own layout.
  '/standings/independents',
  '/schedule',
  '/schedule/pcal',
  '/schedule/eal',
  '/schedule/sunset',
  '/teams',
  '/teams/leigh',
  '/teams/tamalpais',
  '/teams/davis',
  '/teams/la-jolla',
  '/teams/glendora',
  '/playoffs',
  '/playoffs/mcal',
  '/leaders',
  '/jv',
  '/about',
  '/history/2025-26',
  '/clubs',
  '/club-calendar',
  '/commits',
  '/recruiting',
  // The tournaments (field hockey, DESIGN §57): the index and a series page; the festival's, Shooting Star's and the
  // Winter Escape's hub, schedule and club index; the NITQ season hub and Brighton's three; the Sunshine Showcase's
  // pre-event page. A division, a club and a team page of each come from the sitemap.
  '/tournaments',
  '/tournaments/festival',
  '/tournaments/festival/2026',
  '/tournaments/festival/2026/schedule',
  '/tournaments/festival/2026/clubs',
  '/tournaments/shootingstar/2026',
  '/tournaments/shootingstar/2026/schedule',
  '/tournaments/shootingstar/2026/clubs',
  '/tournaments/nitq/2026-27',
  '/tournaments/nitq-brighton/2027',
  '/tournaments/nitq-brighton/2027/schedule',
  '/tournaments/nitq-brighton/2027/clubs',
  '/tournaments/winter-escape/2027',
  '/tournaments/winter-escape/2027/schedule',
  '/tournaments/winter-escape/2027/clubs',
  '/tournaments/sunshine-showcase/2027',
  // The archive (DESIGN §44, §58): the index above holds last season's results; a past edition and division, a
  // ranking-only edition and division and an archive-only series page.
  '/tournaments/cal-cup',
  '/tournaments/cal-cup/2026',
  '/tournaments/cal-cup/2026/u14-girls',
  '/tournaments/rcc-region-10/2026',
  '/tournaments/rcc-region-10/2026/u14-girls',
  // ---- national clubs (DESIGN §59): the index, an ordinary club (AGH), a joint squad (RUSH Devils) and a club with a
  // page on /clubs (HTC CA).
  '/national-clubs',
  '/national-clubs/agh',
  '/national-clubs/rush-devils',
  '/national-clubs/htc-ca',
  // ---- end national clubs
]);

function load() {
  try {
    return {
      axeSource: readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'),
      chromium: require('playwright').chromium,
    };
  } catch {
    console.error(
      'scripts/checks/a11y-axe.mjs needs axe-core and playwright. Install them outside this pnpm tree\n' +
        'and point NODE_PATH at them:\n' +
        '  (mkdir -p /tmp/axe && cd /tmp/axe && npm init -y >/dev/null &&\n' +
        '    npm install --no-save axe-core playwright && npx playwright install --with-deps chromium)\n' +
        '  NODE_PATH=/tmp/axe/node_modules node scripts/checks/a11y-axe.mjs',
    );
    process.exit(2);
  }
}

/**
 * The half of WCAG 2.5.8 axe will not report: a STANDALONE action link that is 17-18px tall.
 *
 * axe exempts an undersized target whenever a 24px circle on it clears its neighbours, which a lone
 * link in its own paragraph always does — so `target-size` passed while the day nav on
 * /scores/[date], the back link on /game/[id] and the one action of every empty state were all the
 * bare height of `text-meta`. 2.5.8's exception is for a target "in a sentence or ... constrained by
 * the line-height of non-target text", and a link that is the only thing in its block is neither;
 * app/globals.css states the rule and `.sx-action` is how it is met.
 *
 * "Standalone" is read off the rendered DOM rather than guessed from the source: the link's nearest
 * block ancestor is cloned, the interactive elements and the visually hidden text are removed, and if
 * nothing readable survives then there was no sentence around it. Decorative text STAYS — a run of
 * names joined by `aria-hidden` middots (the CCS-qualifying band under each standings table) is
 * constrained by the line-height of that punctuation, which is the other half of the exception.
 *
 * A target inside a `<table>` or a `<dl>` is also left alone. There the row, not the link, is the
 * thing being aimed at, and the rows are far enough apart that the 24px circles never meet (the
 * archive tables on /history measure 44px centre to centre) — so padding the link would add height to
 * every row of every table to restate a rule already satisfied.
 */
const STANDALONE_TARGET_PROBE = `window.findUndersizedStandaloneTargets = () => {
  const out = [];
  for (const el of document.querySelectorAll('a[href], button, summary')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0 || rect.height >= 24) continue;
    if (el.closest('.sr-only')) continue;
    if (el.closest('table, dl')) continue;
    let block = el.parentElement;
    while (block && getComputedStyle(block).display.startsWith('inline')) block = block.parentElement;
    if (!block) continue;
    const clone = block.cloneNode(true);
    for (const drop of clone.querySelectorAll('a, button, summary, .sr-only')) drop.remove();
    if ((clone.textContent || '').trim().length > 0) continue;
    out.push({
      tag: el.tagName.toLowerCase(),
      text: (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 40),
      size: Math.round(rect.width) + 'x' + Math.round(rect.height),
      block: block.tagName.toLowerCase(),
    });
  }
  return out;
};`;

/** A route that carries a parameter is resolved from the sitemap, so no id is hard-coded here. */
async function sampleDynamicRoutes() {
  const xml = await fetch(`${BASE}/sitemap.xml`).then((r) => r.text());
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const first = (prefix) => locs.find((p) => p.startsWith(prefix));
  const firstEmptyClub = locs.find((p) => p.startsWith('/clubs/') && EMPTY_CLUBS.has(p.slice('/clubs/'.length)));
  // A si.com-only game's page (its source line is its own): /about#backfills links each one, at its slug.
  const about = await fetch(`${BASE}/about`).then((r) => r.text());
  const backfilled = /href="(\/game\/[^"#?]+)"/.exec(about.slice(Math.max(0, about.indexOf('id="backfills"'))))?.[1];
  // The freshman pages exist only in a build with the level (girls soccer, boys basketball): the hub, a league's
  // calendar and a game, each from the sitemap, none in any other build.
  const freshman = [locs.find((p) => p === '/freshman'), first('/freshman/game/'), locs.find((p) => /^\/freshman\/[^/]+$/.test(p))];
  // Each live tournament edition's first division, club and team page (field hockey only): an edition's schedule and
  // clubs pages share the division pages' folder and are fixed routes above, not a division.
  const division = (base) => locs.find((p) => p.startsWith(`${base}/`) && /^[^/]+$/.test(p.slice(base.length + 1)) && !/\/(schedule|clubs)$/.test(p));
  const festival = [
    ...['/tournaments/festival/2026', '/tournaments/shootingstar/2026', '/tournaments/nitq-brighton/2027', '/tournaments/winter-escape/2027'].flatMap((base) => [
      division(base),
      first(`${base}/clubs/`),
      first(`${base}/teams/`),
    ]),
  ];
  // Another build: its fixed pages as its sitemap lists them, and the first per-league page of each family.
  const fixed = ROUTES ?? OTHER_BUILD_ROUTES.filter((p) => p === '/' || locs.includes(p));
  const perLeague = FIELD_HOCKEY ? [] : [first('/standings/'), first('/schedule/'), first('/playoffs/')];
  const clubPages = (p) => /^\/clubs\/[^/]+$/.test(p);
  return {
    fixed,
    dynamic: [first('/game/'), first('/jv/game/'), first('/scores/'), first('/teams/'), backfilled, locs.find(clubPages), firstEmptyClub, ...freshman, ...festival, ...perLeague, ...LEAGUE_SAMPLES]
      .filter((p, i, all) => p && !fixed.includes(p) && all.indexOf(p) === i),
  };
}

const { axeSource, chromium } = load();
const sampled = await sampleDynamicRoutes();
const dynamicRoutes = sampled.dynamic;
const routes = [...sampled.fixed, ...dynamicRoutes];
if (!FIELD_HOCKEY) {
  console.log(
    `${SPORT} build: ${routes.length} routes (${LEAGUE_SAMPLES.length} NCVA league samples); the pin, region and SoCal runs, ` +
      'the "la jolla" lift and the region probe are field hockey\'s and are skipped',
  );
}
/** Whether the build has a BVAL league: the keyboard probe and a fold run use it. */
const HAS_BVAL = LEAGUES.includes('bval');
/** The festival's pages (DESIGN §35, §57) and Shooting Star Thanksgiving's (DESIGN §37). */
const FEST_PATH = '/tournaments/festival/2026';
const STAR_PATH = '/tournaments/shootingstar/2026';
/** The team of the festival follow run: the first festival team page in the sitemap (none outside field hockey). */
const FEST_TEAM = dynamicRoutes.find((p) => p.startsWith(`${FEST_PATH}/teams/`))?.slice(`${FEST_PATH}/teams/`.length) ?? null;
/** Shooting Star Thanksgiving's: its first team page, followed on its own list. */
const STAR_TEAM = dynamicRoutes.find((p) => p.startsWith(`${STAR_PATH}/teams/`))?.slice(`${STAR_PATH}/teams/`.length) ?? null;
const browser = await chromium.launch({ args: ['--no-sandbox'] });
let serious = 0;
let checked = 0;

/** A context with the theme and the given localStorage entries set before any page script runs. */
async function newContext({ theme = 'light', width = 390, height = 900, storage = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme });
  // The browser's clock is the snapshot's own instant, so every run sees the build's day as today. Past it, the day-ahead
  // head script (src/site/features/schedule/day-behind.ts) would send `/` to a later day's page, and what this checks would
  // depend on when CI ran.
  if (snapshot?.fetchedAt && context.clock) await context.clock.setFixedTime(new Date(snapshot.fetchedAt));
  await context.addInitScript((entries) => {
    try {
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
    } catch {
      /* a blocked store is a supported state — the page still renders */
    }
  }, { 'scvalfh.theme': theme, ...storage });
  return context;
}

/** Where a check prints: straight to the console, or into a job's buffer (runPool). */
const direct = { out: (line) => console.log(line), err: (line) => console.error(line) };

async function open(context, route, log = direct) {
  const page = await context.newPage();
  const response = await page.goto(BASE + route, { waitUntil: 'networkidle' });
  if (!response || response.status() !== 200) {
    log.err(`FAIL ${route}: HTTP ${response ? response.status() : '??'}`);
    serious += 1;
    await page.close();
    return null;
  }
  return page;
}

/**
 * Lays out every date group before the page is measured. A `.sx-dategroup` below the fold is `content-visibility: auto`
 * with an estimated height (app/globals.css), so the browser has not laid its rows out; axe measures them anyway, and
 * rows of a group taller than its estimate then overlap the next group's, which `target-size` reports as a link
 * "partially obscured". A reader never sees that: a group is laid out at its real height when it nears the viewport.
 * It showed on a slow run only (one load in twenty of /schedule/scval at 1280px with the CPU slowed six times, none of
 * 96 with this rule), and failed ci's volleyball job once on a pull request that touched no page. The print stylesheet
 * turns the same property off for the same reason.
 */
const LAY_OUT_DATE_GROUPS = '.sx-dategroup{content-visibility:visible!important}';

/** axe (serious/critical) and the standalone-target probe on the page as it is now, every date group laid out. */
async function check(page, label, log = direct) {
  await page.addStyleTag({ content: LAY_OUT_DATE_GROUPS });
  await page.addScriptTag({ content: axeSource });
  await page.addScriptTag({ content: STANDALONE_TARGET_PROBE });
  const violations = await page.evaluate(async () => {
    // `target-size` (WCAG 2.2 SC 2.5.8) ships DISABLED in axe-core, so a run with the defaults
    // reported zero while standalone action links were 18px tall and the margin-strip columns
    // were 18px wide with a 2px gap. Enabled explicitly rather than switching to `runOnly`,
    // which would have narrowed the run to one tag set and dropped rules that are on today.
    const result = await window.axe.run(document, {
      resultTypes: ['violations'],
      rules: { 'target-size': { enabled: true } },
    });
    return result.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.slice(0, 3).map((n) => ({
        target: n.target.join(' '),
        summary: (n.failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 240),
      })),
    }));
  });
  checked += 1;
  const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  serious += bad.length;
  if (violations.length) {
    log.out(`${label}: ${violations.length} violation(s)`);
    for (const v of violations) {
      log.out(`   [${v.impact}] ${v.id} — ${v.help}`);
      for (const n of v.nodes) log.out(`        ${n.target} :: ${n.summary}`);
    }
  }
  const undersized = await page.evaluate(() => findUndersizedStandaloneTargets());
  serious += undersized.length;
  if (undersized.length) {
    log.out(`${label}: ${undersized.length} standalone target(s) under 24px`);
    for (const t of undersized) log.out(`   ${t.size} ${t.tag} ${JSON.stringify(t.text)} in <${t.block}>`);
  }
}

function failRun(label, why, log = direct) {
  log.err(`FAIL ${label}: ${why}`);
  serious += 1;
}

/**
 * Types `query` into a finder and waits for its live region to announce the result (it is debounced
 * 250 ms, src/site/shared/search/TeamFinder.tsx), so axe sees the filtered list and the announcement
 * rather than whatever a fixed wait happened to catch while other pages hold the CPU. False, and a
 * failure, when nothing is announced.
 */
async function typeIntoFinder(page, input, query, label, log) {
  await input.fill(query);
  const announced = await page
    .waitForFunction(() => document.querySelector('search[data-searching] [role="status"]')?.textContent.trim(), null, { timeout: 5000 })
    .then(() => true, () => false);
  if (!announced) failRun(label, `typed "${query}", the finder's live region announced nothing within 5 s`, log);
  return announced;
}

/**
 * Runs `jobs` ({ label, run }, run an async function of a log) CONCURRENCY at a time. A job's lines are held and printed
 * whole, in the order the jobs were queued, once every job before it has finished, so the output
 * reads as a one-at-a-time run's would. A job that throws is a failure; the others still run.
 */
async function runPool(jobs) {
  const logs = jobs.map(() => []);
  const done = jobs.map(() => false);
  let next = 0;
  let printed = 0;
  async function worker() {
    while (next < jobs.length) {
      const i = next++;
      const lines = logs[i];
      const log = { out: (line) => lines.push(['out', line]), err: (line) => lines.push(['err', line]) };
      try {
        await jobs[i].run(log);
      } catch (error) {
        failRun(jobs[i].label, error?.stack ?? String(error), log);
      }
      done[i] = true;
      for (; printed < jobs.length && done[printed]; printed += 1) {
        for (const [stream, line] of logs[printed]) direct[stream](line);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker));
}

// ---------------------------------------------------------------- 1-3: the route families
// Queued in the order a one-at-a-time run checks them, and printed in that order (runPool). The
// route checks of one theme and width share a context, as they did run one after another: nothing
// they do writes storage (only the theme toggle, a league or pin choice does), so sharing it is safe
// while they run side by side, and the shared HTTP cache saves refetching the CSS and JS.
const jobs = [];
const sharedContexts = [];
for (const theme of ['light', 'dark']) {
  for (const width of [390, 1280]) {
    const tag = `${width} ${theme}`;
    const want = (kind, k) => inSample(theme, width, kind, k);
    const context = await newContext({ theme, width });
    sharedContexts.push(context);
    for (const [i, route] of routes.entries()) {
      if (!want('pairs', i)) continue;
      const label = `${route} ${tag}`;
      jobs.push({ label, run: async (log) => {
        const page = await open(context, route, log);
        if (!page) return;
        await check(page, label, log);
        await page.close();
      } });
    }

    // /teams with "mar" typed: the in-place filter, its result chips and the live region.
    const typed = `/teams (typed "mar") ${tag}`;
    if (want('pairs', routes.length)) jobs.push({ label: typed, run: async (log) => {
      const teams = await open(context, '/teams', log);
      if (!teams) return;
      // The page's own finder, not the header's team search (a plain GET form, DESIGN §33).
      const input = teams.locator('#main input[type="search"]').first();
      if ((await input.count()) === 0) failRun(`/teams ${tag}`, 'no search field', log);
      else if (await typeIntoFinder(teams, input, 'mar', typed, log)) await check(teams, typed, log);
      await teams.close();
    } });

    // /teams with a SoCal team typed under the default (NorCal) region: the lift
    // (`[data-teams-page]:has(search[data-searching]) #team-list [data-region-scope]`) must show the
    // SoCal list, so the tile the finder's live region announces is rendered, not display:none.
    const lifted = `/teams (typed "${SOCAL_QUERY}") ${tag}`;
    if (FIELD_HOCKEY && want('pairs', routes.length + 1)) jobs.push({ label: lifted, run: async (log) => {
      const lift = await open(context, '/teams', log);
      if (!lift) return;
      const input = lift.locator('#main input[type="search"]').first();
      if ((await input.count()) === 0) failRun(lifted, 'no search field', log);
      else if (await typeIntoFinder(lift, input, SOCAL_QUERY, lifted, log)) {
        const shown = await lift.evaluate(() => {
          const scope = document.querySelector('#team-list [data-region-scope="socal"]');
          const tile = document.querySelector('#team-list [data-team-slug="la-jolla"]');
          return {
            region: document.documentElement.getAttribute('data-region'),
            scope: scope ? getComputedStyle(scope).display : null,
            tile: tile ? tile.getClientRects().length > 0 : null,
          };
        });
        if (shown.region !== null) failRun(lifted, `stamped data-region=${shown.region}, expected none (NorCal)`, log);
        if (shown.scope === null) failRun(lifted, 'no [data-region-scope="socal"] list in #team-list', log);
        else if (shown.scope === 'none') failRun(lifted, 'the SoCal list stays display:none while the finder searches', log);
        if (shown.tile === false) failRun(lifted, 'the la-jolla tile is not rendered', log);
        await check(lift, `/teams (typed "${SOCAL_QUERY}", NorCal region) ${tag}`, log);
      }
      await lift.close();
    } });

    // `/` under each remembered league, 'all', a pin alone (the prefs script derives the league), and
    // the region runs (DESIGN-socal §2.4). Each has a context of its own: its storage is the point.
    const runs = [
      ...[...new Set([...LEAGUES, ...(FIELD_HOCKEY ? ['city'] : [])])].map((id) => ({
        label: `league=${id}`, storage: { 'scvalfh.league': id }, league: id, pin: null, region: regionStampOf(id),
      })),
      { label: 'league=all', storage: { 'scvalfh.league': 'all' }, league: null, pin: null, region: null },
    ];
    // The pin and region runs: field hockey's team and its two regions.
    if (FIELD_HOCKEY) runs.push(
      { label: `pinnedTeam=${PIN}`, storage: { 'scvalfh.pinnedTeam': PIN }, league: PIN_LEAGUE, pin: PIN, region: regionStampOf(PIN_LEAGUE) },
      // The SoCal first-visit view: no league, region SoCal.
      { label: 'region=socal', storage: { 'scvalfh.region': 'socal' }, league: null, pin: null, region: 'socal' },
      // A stored region beats a pin of the other region: the pin is kept, no league comes from it.
      {
        label: `region=socal, pinnedTeam=${PIN}`,
        storage: { 'scvalfh.region': 'socal', 'scvalfh.pinnedTeam': PIN },
        league: regionStampOf(PIN_LEAGUE) === 'socal' ? PIN_LEAGUE : null,
        pin: PIN,
        region: 'socal',
      },
    );
    // /festival with one followed team (DESIGN §35): the head script stamps html[data-fest-follow] before paint and
    // the festival layout's generated CSS reveals that team's "Your teams" card, so axe sees the card, not the empty state.
    if (FEST_TEAM && want('pairs', routes.length + 2)) {
      const label = `${FEST_PATH} (festivalTeams=${FEST_TEAM}) ${tag}`;
      jobs.push({ label, run: async (log) => {
        const ctx = await newContext({ theme, width, storage: { 'scvalfh.festivalTeams': FEST_TEAM } });
        const page = await open(ctx, FEST_PATH, log);
        if (page) {
          const got = await page.evaluate((slug) => {
            const card = document.querySelector(`[data-fest-card="${slug}"]`);
            return {
              stamp: document.documentElement.getAttribute('data-fest-follow'),
              card: card ? card.getClientRects().length > 0 : null,
            };
          }, FEST_TEAM);
          if (!(got.stamp ?? '').split(' ').includes(FEST_TEAM)) {
            failRun(label, `stamped data-fest-follow=${got.stamp}, expected it to hold ${FEST_TEAM}`, log);
          }
          if (got.card === null) failRun(label, `no [data-fest-card="${FEST_TEAM}"] card on ${FEST_PATH}`, log);
          else if (!got.card) failRun(label, `the [data-fest-card="${FEST_TEAM}"] card stays hidden`, log);
          await check(page, label, log);
          await page.close();
        }
        await ctx.close();
      } });
    }

    // /shootingstar with one followed team (DESIGN §37), on its own list and attribute: the head script stamps html[data-fest-follow] before paint and
    // the festival layout's generated CSS reveals that team's "Your teams" card, so axe sees the card, not the empty state.
    if (STAR_TEAM && want('pairs', routes.length + 3)) {
      const label = `${STAR_PATH} (shootingStarTeams=${STAR_TEAM}) ${tag}`;
      jobs.push({ label, run: async (log) => {
        const ctx = await newContext({ theme, width, storage: { 'scvalfh.shootingStarTeams': STAR_TEAM } });
        const page = await open(ctx, STAR_PATH, log);
        if (page) {
          const got = await page.evaluate((slug) => {
            const card = document.querySelector(`[data-fest-card="${slug}"]`);
            return {
              stamp: document.documentElement.getAttribute('data-star-follow'),
              card: card ? card.getClientRects().length > 0 : null,
            };
          }, STAR_TEAM);
          if (!(got.stamp ?? '').split(' ').includes(STAR_TEAM)) {
            failRun(label, `stamped data-star-follow=${got.stamp}, expected it to hold ${STAR_TEAM}`, log);
          }
          if (got.card === null) failRun(label, `no [data-fest-card="${STAR_TEAM}"] card on ${STAR_PATH}`, log);
          else if (!got.card) failRun(label, `the [data-fest-card="${STAR_TEAM}"] card stays hidden`, log);
          await check(page, label, log);
          await page.close();
        }
        await ctx.close();
      } });
    }

    // The volleyball build's hub, followed teams' page and a day page with one followed club team (DESIGN §41.8): the head
    // script stamps html[data-club-follow] before paint and the page's generated CSS reveals the hub's link, the card on
    // the followed teams' page and on the day page, and the day page's "Teams you follow" block (and stars the team's
    // name in the day's rows), so axe sees the card and the mark, not the empty state.
    if (CLUB_FOLLOW) {
      for (const [n, [path, hook]] of [['/club-season', 'data-club-yours'], ['/club-season/your-teams', 'data-club-card'], [CLUB_FOLLOW.day, 'data-club-card'], [CLUB_FOLLOW.day, 'data-club-yours']].entries()) {
        if (!want('pairs', routes.length + 4 + n)) continue;
        const label = `${path} (clubTeams=${CLUB_FOLLOW.team}, ${hook}) ${tag}`;
        jobs.push({ label, run: async (log) => {
          const ctx = await newContext({ theme, width, storage: { 'scvalfh.clubTeams': CLUB_FOLLOW.team } });
          const page = await open(ctx, path, log);
          if (page) {
            const got = await page.evaluate(({ slug, hook }) => {
              const card = document.querySelector(hook === 'data-club-yours' ? `[${hook}]` : `[${hook}="${slug}"]`);
              const named = [...document.querySelectorAll(`[data-club-team="${slug}"]`)].filter((e) => e.getClientRects().length > 0);
              const star = named.map((e) => e.querySelector('.sx-pin-note[hidden]')).find((n) => n && getComputedStyle(n).display !== 'none');
              return {
                stamp: document.documentElement.getAttribute('data-club-follow'),
                card: card ? card.getClientRects().length > 0 : null,
                named: named.length,
                star: Boolean(star),
              };
            }, { slug: CLUB_FOLLOW.team, hook });
            if (!(got.stamp ?? '').split(' ').includes(CLUB_FOLLOW.team)) failRun(label, `stamped data-club-follow=${got.stamp}, expected it to hold ${CLUB_FOLLOW.team}`, log);
            if (got.card === null) failRun(label, `no [${hook}] block on ${path}`, log);
            else if (!got.card) failRun(label, `the [${hook}] block stays hidden for a followed team on ${path}`, log);
            if (path === CLUB_FOLLOW.day && hook === 'data-club-card' && (got.named === 0 || !got.star)) failRun(label, `the followed team's name is not starred in the day's rows (${got.named} rows, star ${got.star})`, log);
            await check(page, label, log);
            await page.close();
          }
          await ctx.close();
        } });
      }
    }

    for (const [j, run] of runs.entries()) {
      if (!want('one', j)) continue;
      jobs.push({ label: `${SCORE_VIEW} (${run.label}) ${tag}`, run: async (log) => {
        const ctx = await newContext({ theme, width, storage: run.storage });
        const page = await open(ctx, SCORE_VIEW, log);
        if (page) {
          const stamp = await page.evaluate(() => ({
            league: document.documentElement.getAttribute('data-league'),
            pin: document.documentElement.getAttribute('data-pin'),
            region: document.documentElement.getAttribute('data-region'),
          }));
          if (stamp.league !== run.league || stamp.pin !== run.pin || stamp.region !== run.region) {
            failRun(
              `${SCORE_VIEW} (${run.label}) ${tag}`,
              `stamped data-league=${stamp.league} data-pin=${stamp.pin} data-region=${stamp.region}, ` +
                `expected ${run.league} / ${run.pin} / ${run.region}`,
              log,
            );
          }
          await check(page, `${SCORE_VIEW} (${run.label}) ${tag}`, log);
          await page.close();
        }
        await ctx.close();
      } });
    }
  }
}
await runPool(jobs);
for (const context of sharedContexts) await context.close();

// ---------------------------------------------------------------- 4: keyboard: the league row
if (HAS_BVAL) {
  const label = `keyboard: ${SCORE_VIEW} (no stored league) Tab to the BVAL tab, Enter`;
  const ctx = await newContext({ width: 390, height: 844 });
  const page = await open(ctx, SCORE_VIEW);
  if (page) {
    const selector = '[role="group"][aria-label="Your league"] button[data-league-option="bval"]';
    await page.waitForFunction((sel) => document.querySelector(sel)?.disabled === false, selector, { timeout: 5000 })
      .catch(() => undefined);
    let reached = false;
    for (let i = 0; i < 300 && !reached; i += 1) {
      await page.keyboard.press('Tab');
      reached = await page.evaluate((sel) => document.activeElement === document.querySelector(sel), selector);
    }
    if (!reached) failRun(label, 'Tab never reached the BVAL tab');
    else {
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.documentElement.getAttribute('data-league') === 'bval', null, { timeout: 3000 })
        .catch(() => undefined);
      const after = await page.evaluate((sel) => {
        const rendered = (el) => el.getClientRects().length > 0;
        const active = document.activeElement;
        const scoped = [...document.querySelectorAll('[data-scope="bval"]')];
        return {
          league: document.documentElement.getAttribute('data-league'),
          pressed: document.querySelector(sel)?.getAttribute('aria-pressed'),
          focusOk: active === document.querySelector(sel) || active?.closest('[data-scope="bval"]') != null,
          what: active ? `${active.tagName.toLowerCase()}#${active.id}` : 'none',
          scoped: scoped.length,
          scopedShown: scoped.some(rendered),
          firstVisitShown: [...document.querySelectorAll('[data-scope="none"]')].some(rendered),
        };
      }, selector);
      if (after.league !== 'bval') failRun(label, `stamped data-league=${after.league}, expected bval`);
      if (after.pressed !== 'true') failRun(label, `aria-pressed=${after.pressed}, expected true`);
      if (!after.focusOk) failRun(label, `focus is on ${after.what}, not on the tab or inside [data-scope="bval"]`);
      if (after.scoped > 0 && !after.scopedShown) failRun(label, 'no [data-scope="bval"] block is rendered');
      if (after.firstVisitShown) failRun(label, 'a [data-scope="none"] block is still rendered');
      if (after.league === 'bval' && after.pressed === 'true' && after.focusOk && !after.firstVisitShown && (after.scoped === 0 || after.scopedShown)) {
        console.log(
          `${label}: data-league=bval, focus on ${after.what}, ${after.scoped} [data-scope="bval"] block(s) ` +
            `${after.scoped > 0 ? 'rendered' : 'on this day'}, the first-visit block hidden`,
        );
      }
    }
    await page.close();
  }
  await ctx.close();
}

// ---------------------------------------------------------------- 4b: keyboard: the region switcher
if (FIELD_HOCKEY) {
  const label = `keyboard: ${SCORE_VIEW} (no stored region) Tab to "SoCal", Enter`;
  const ctx = await newContext({ width: 390, height: 844 });
  const page = await open(ctx, SCORE_VIEW);
  if (page) {
    const selector = '[role="group"][aria-label="Region"] button[data-region-option="socal"]';
    await page.waitForFunction((sel) => document.querySelector(sel)?.disabled === false, selector, { timeout: 5000 })
      .catch(() => undefined);
    let reached = false;
    for (let i = 0; i < 300 && !reached; i += 1) {
      await page.keyboard.press('Tab');
      reached = await page.evaluate((sel) => document.activeElement === document.querySelector(sel), selector);
    }
    if (!reached) failRun(label, 'Tab never reached the SoCal button');
    else {
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.documentElement.getAttribute('data-region') === 'socal', null, { timeout: 3000 })
        .catch(() => undefined);
      const after = await page.evaluate((sel) => ({
        region: document.documentElement.getAttribute('data-region'),
        pressed: document.querySelector(sel)?.getAttribute('aria-pressed'),
        focusKept: document.activeElement === document.querySelector(sel),
        rendered: [...document.querySelectorAll('[data-region-scope="socal"]')].some((el) => el.getClientRects().length > 0),
        norcalShown: [...document.querySelectorAll('[data-region-scope="norcal"]')].some((el) => el.getClientRects().length > 0),
      }), selector);
      if (after.region !== 'socal') failRun(label, `stamped data-region=${after.region}, expected socal`);
      if (after.pressed !== 'true') failRun(label, `aria-pressed=${after.pressed}, expected true`);
      if (!after.rendered) failRun(label, 'no [data-region-scope="socal"] element is rendered');
      if (after.norcalShown) failRun(label, 'a [data-region-scope="norcal"] element is still rendered');
      if (!after.focusKept) failRun(label, 'focus left the SoCal button');
      if (after.region === 'socal' && after.pressed === 'true' && after.rendered && !after.norcalShown) {
        console.log(`${label}: data-region=socal, the SoCal blocks rendered, the NorCal ones hidden, focus kept`);
      }
    }
    await page.close();
  }
  await ctx.close();
}

// ---------------------------------------------------------------- 5: the fold on `/`, measured and printed
/**
 * The fold is the top of the fixed bottom tab bar (the viewport bottom where there is none):
 * content under the bar is not visible without scrolling. Positions are page coordinates (scroll 0).
 */
async function measureFold(storage, height) {
  const ctx = await newContext({ width: 390, height, storage });
  const page = await open(ctx, SCORE_VIEW);
  let out = null;
  if (page) {
    out = await page.evaluate(() => {
      const rendered = (el) => el.getClientRects().length > 0;
      const bar = document.querySelector('nav.sx-chrome-bottom');
      const barTop = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().top : window.innerHeight;
      const top = (el) => (el ? Math.round(el.getBoundingClientRect().top) : null);
      const rows = [...document.querySelectorAll('#main .sx-game')].filter(rendered);
      const score = [...document.querySelectorAll('#main .sx-game-score')].find(rendered);
      const pin = document.documentElement.getAttribute('data-pin');
      // The pinned team's first row: its game in the list, else its one-line team row.
      const mine = pin
        ? [...document.querySelectorAll(`#main [data-team-slug="${pin}"], #main .sx-myline`)].find(rendered)
        : null;
      return {
        fold: Math.round(barTop),
        firstRow: top(rows[0]),
        firstScore: top(score),
        rowsAbove: rows.filter((el) => el.getBoundingClientRect().bottom <= barTop).length,
        rows: rows.length,
        mine: top(mine),
      };
    });
    await page.close();
  }
  await ctx.close();
  return out;
}
const within = (y, limit) => y != null && y <= limit;
const foldRuns = [
  ...(FIELD_HOCKEY
    ? [
        { label: `pinned (${PIN})`, storage: { 'scvalfh.pinnedTeam': PIN }, height: 664, target: (m) => within(m.mine, m.fold), goal: 'the pinned team’s row starts above the fold' },
        { label: `pinned (${PIN})`, storage: { 'scvalfh.pinnedTeam': PIN }, height: 844, target: (m) => within(m.firstRow, 300), goal: 'first game row within 300px of the top' },
      ]
    : []),
  ...(HAS_BVAL
    ? [{ label: 'no pin, league=bval', storage: { 'scvalfh.league': 'bval' }, height: 664, target: (m) => within(m.firstRow, 300), goal: 'first game row within 300px of the top' }]
    : []),
  { label: 'first visit', storage: {}, height: 844, target: (m) => within(m.firstRow, 300 + 120), goal: 'first game row within 420px of the top (under "Find your team")' },
];
for (const run of foldRuns) {
  const m = await measureFold(run.storage, run.height);
  if (!m) continue;
  console.log(
    `fold: ${run.label} at 390×${run.height}: fold ${m.fold}px; first game row at ${m.firstRow ?? '—'}px, first score at ${m.firstScore ?? '—'}px; ` +
      `${m.rowsAbove} of ${m.rows} game rows end above the fold; pinned team’s row at ${m.mine ?? '—'}px; ` +
      `target "${run.goal}": ${run.target(m) ? 'met' : 'MISSED'}`,
  );
}

// ---------------------------------------------------------------- 6: the league row and "Find your team", measured and printed
/**
 * The first-visit `/` (no stored league, no pin) at one width and height. Positions are page
 * coordinates (scroll 0), so they do not depend on the height; the fold does.
 */
async function measureLayout(width, height) {
  const ctx = await newContext({ width, height });
  const page = await open(ctx, SCORE_VIEW);
  let out = null;
  if (page) {
    await page.waitForFunction(() => document.querySelector('[role="group"][aria-label="Your league"] button:not([disabled])') != null, null, { timeout: 5000 })
      .catch(() => undefined);
    out = await page.evaluate(() => {
      const bar = document.querySelector('nav.sx-chrome-bottom');
      const fold = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().top : window.innerHeight;
      const group = document.querySelector('[role="group"][aria-label="Your league"]');
      // Rendered tabs only: the other region's lists are display:none.
      const chips = group
        ? [...group.querySelectorAll('button[data-league-option]')].filter((b) => b.getClientRects().length > 0).map((b) => b.getBoundingClientRect())
        : [];
      const groupRect = group?.getBoundingClientRect() ?? null;
      const region = document.querySelector('[role="group"][aria-label="Region"]');
      const regionRect = region && region.getClientRects().length > 0 ? region.getBoundingClientRect() : null;
      const span = (el) => {
        if (!el || el.getClientRects().length === 0) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), width: Math.round(r.width) };
      };
      const block = document.querySelector('section[data-scope="none"][aria-labelledby="find-your-team"]');
      const field = span(block?.querySelector('input[type="search"]'));
      return {
        fold: Math.round(fold),
        chips: chips.length,
        chipRows: new Set(chips.map((r) => Math.round(r.top))).size,
        switcherBottom: groupRect ? Math.round(groupRect.bottom) : null,
        region: span(regionRect ? region : null),
        block: span(block),
        field,
        fieldAbove: field != null && field.bottom <= fold,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    await page.close();
  }
  await ctx.close();
  return out;
}
const spanWords = (s) => (s ? `${s.top}–${s.bottom} w${s.width}` : '—');
for (const width of [320, 360, 390]) {
  for (const height of [664, 844]) {
    const m = await measureLayout(width, height);
    if (!m) continue;
    console.log(
      `layout: ${SCORE_VIEW} (first visit) at ${width}×${height}: fold ${m.fold}px; region switch ${spanWords(m.region)}; ` +
        `${m.chips} league tabs in ${m.chipRows} row(s), bottom ${m.switcherBottom ?? '—'}px; ` +
        `"Find your team" ${spanWords(m.block)}, its search field ${spanWords(m.field)} ` +
        `(${m.fieldAbove ? 'above' : 'not above'} the fold); sideways overflow ${m.overflow}px`,
    );
  }
}

await browser.close();
console.log(
  `axe: ${checked} page loads checked${SAMPLE ? ' (sampled: SCVAL_A11Y_SAMPLE=1)' : ''}, ${serious} serious/critical violation(s) ` +
    'including undersized standalone targets and failed probes',
);
process.exit(serious === 0 ? 0 : 1);
