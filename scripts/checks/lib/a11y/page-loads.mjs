/**
 * Every page load axe checks, in both themes and at both widths, as jobs for pool.mjs:
 *  - each route (routes.mjs), and /teams with "mar" typed into its finder: the filtered list and the live region;
 *  - the followed teams' pages, with a team in storage: its card or block must be rendered, so axe sees it as well as
 *    the empty state;
 *  - today's scores once per remembered league. axe skips `display:none` subtrees, so each league's blocks and each
 *    region are checked only in their own run, and each run asserts the stamp the head script puts on `<html>` before
 *    paint.
 */
import { CLUB_FOLLOW, FEST_PATH, STAR_PATH } from './routes.mjs';
import { FIELD_HOCKEY, LEAGUES, PIN, PIN_LEAGUE, SCORE_VIEW, regionStampOf } from './build.mjs';
import { check, failRun, newContext, open, typeIntoFinder } from './checker.mjs';
import { inSample } from './pool.mjs';

/** A San Diego Section team the /teams lift probe searches for under the default region. */
const SOCAL_QUERY = 'la jolla';

/**
 * `route` opened in `context`, or in a context of its own when `context` holds the settings of one; closed after `run`.
 */
async function onPage(context, route, log, run) {
  const page = await open(context, route, log);
  if (!page) return;
  await run(page);
  await page.close();
}
async function onOwnPage(settings, route, log, run) {
  const context = await newContext(settings);
  await onPage(context, route, log, run);
  await context.close();
}

/** /teams with "mar" typed: the in-place filter, its result chips and the live region. */
function finderJob(context, tag) {
  const label = `/teams (typed "mar") ${tag}`;
  return { label, run: (log) => onPage(context, '/teams', log, async (page) => {
    // The page's own finder, not the header's team search (a plain GET form, DESIGN §33).
    const input = page.locator('#main input[type="search"]').first();
    if ((await input.count()) === 0) failRun(`/teams ${tag}`, 'no search field', log);
    else if (await typeIntoFinder(page, input, 'mar', label, log)) await check(page, label, log);
  }) };
}

/**
 * /teams with a SoCal team typed under the default (NorCal) region: while the finder searches, app/globals.css lifts
 * the region (`[data-teams-page]:has(search[data-searching]) #team-list [data-region-scope]`), so the tile its live
 * region announces is rendered, not display:none.
 */
function liftedFinderJob(context, tag) {
  const label = `/teams (typed "${SOCAL_QUERY}") ${tag}`;
  return { label, run: (log) => onPage(context, '/teams', log, async (page) => {
    const input = page.locator('#main input[type="search"]').first();
    if ((await input.count()) === 0) {
      failRun(label, 'no search field', log);
      return;
    }
    if (!(await typeIntoFinder(page, input, SOCAL_QUERY, label, log))) return;
    const shown = await page.evaluate(() => {
      const scope = document.querySelector('#team-list [data-region-scope="socal"]');
      const tile = document.querySelector('#team-list [data-team-slug="la-jolla"]');
      return {
        region: document.documentElement.getAttribute('data-region'),
        scope: scope ? getComputedStyle(scope).display : null,
        tile: tile ? tile.getClientRects().length > 0 : null,
      };
    });
    if (shown.region !== null) failRun(label, `stamped data-region=${shown.region}, expected none (NorCal)`, log);
    if (shown.scope === null) failRun(label, 'no [data-region-scope="socal"] list in #team-list', log);
    else if (shown.scope === 'none') failRun(label, 'the SoCal list stays display:none while the finder searches', log);
    if (shown.tile === false) failRun(label, 'the la-jolla tile is not rendered', log);
    await check(page, `/teams (typed "${SOCAL_QUERY}", NorCal region) ${tag}`, log);
  }) };
}

/**
 * A tournament's hub with one followed team (DESIGN §35, §37): the head script stamps the event's attribute, and the
 * layout's generated CSS reveals that team's "Your teams" card. Each event has a list and an attribute of its own.
 */
function tournamentFollowJob({ path, team, key, attribute }, theme, width, tag) {
  const label = `${path} (${key}=${team}) ${tag}`;
  return { label, run: (log) => onOwnPage({ theme, width, storage: { [`scvalfh.${key}`]: team } }, path, log, async (page) => {
    const got = await page.evaluate(({ slug, attribute }) => {
      const card = document.querySelector(`[data-fest-card="${slug}"]`);
      return { stamp: document.documentElement.getAttribute(attribute), card: card ? card.getClientRects().length > 0 : null };
    }, { slug: team, attribute });
    if (!(got.stamp ?? '').split(' ').includes(team)) failRun(label, `stamped ${attribute}=${got.stamp}, expected it to hold ${team}`, log);
    if (got.card === null) failRun(label, `no [data-fest-card="${team}"] card on ${path}`, log);
    else if (!got.card) failRun(label, `the [data-fest-card="${team}"] card stays hidden`, log);
    await check(page, label, log);
  }) };
}

/** The team of an edition's follow run: the first team page the sitemap has of it (none outside field hockey). */
const firstTeam = (dynamic, path) => dynamic.find((p) => p.startsWith(`${path}/teams/`))?.slice(`${path}/teams/`.length) ?? null;

/**
 * The volleyball build's pages with one followed club team (DESIGN §41.8), each by the block its generated CSS reveals:
 * the hub's link, the card on the followed teams' page and on the day page, and the day page's "Teams you follow",
 * where the team's name is starred in the day's rows too.
 */
const CLUB_FOLLOW_VIEWS = CLUB_FOLLOW
  ? [['/club-season', 'data-club-yours'], ['/club-season/your-teams', 'data-club-card'], [CLUB_FOLLOW.day, 'data-club-card'], [CLUB_FOLLOW.day, 'data-club-yours']]
  : [];

function clubFollowJob([path, hook], theme, width, tag) {
  const { team, day } = CLUB_FOLLOW;
  const label = `${path} (clubTeams=${team}, ${hook}) ${tag}`;
  return { label, run: (log) => onOwnPage({ theme, width, storage: { 'scvalfh.clubTeams': team } }, path, log, async (page) => {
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
    }, { slug: team, hook });
    if (!(got.stamp ?? '').split(' ').includes(team)) failRun(label, `stamped data-club-follow=${got.stamp}, expected it to hold ${team}`, log);
    if (got.card === null) failRun(label, `no [${hook}] block on ${path}`, log);
    else if (!got.card) failRun(label, `the [${hook}] block stays hidden for a followed team on ${path}`, log);
    if (path === day && hook === 'data-club-card' && (got.named === 0 || !got.star)) {
      failRun(label, `the followed team's name is not starred in the day's rows (${got.named} rows, star ${got.star})`, log);
    }
    await check(page, label, log);
  }) };
}

/**
 * What a reader may have stored, and the stamp each must produce. 'city' is always among field hockey's leagues, so a
 * SoCal league runs whatever snapshot the tree holds. The pin and region runs (DESIGN §24.3) are field hockey's: a pin
 * alone, whose league the head script derives; the SoCal first visit; and a stored region against a pin of the other
 * region, where the pin is kept and no league comes from it. No league at all is the plain page, one of the routes.
 */
const STORED = [
  ...[...new Set([...LEAGUES, ...(FIELD_HOCKEY ? ['city'] : [])])].map((id) => ({
    label: `league=${id}`, storage: { 'scvalfh.league': id }, league: id, pin: null, region: regionStampOf(id),
  })),
  { label: 'league=all', storage: { 'scvalfh.league': 'all' }, league: null, pin: null, region: null },
  ...(FIELD_HOCKEY
    ? [
        { label: `pinnedTeam=${PIN}`, storage: { 'scvalfh.pinnedTeam': PIN }, league: PIN_LEAGUE, pin: PIN, region: regionStampOf(PIN_LEAGUE) },
        { label: 'region=socal', storage: { 'scvalfh.region': 'socal' }, league: null, pin: null, region: 'socal' },
        {
          label: `region=socal, pinnedTeam=${PIN}`,
          storage: { 'scvalfh.region': 'socal', 'scvalfh.pinnedTeam': PIN },
          league: regionStampOf(PIN_LEAGUE) === 'socal' ? PIN_LEAGUE : null,
          pin: PIN,
          region: 'socal',
        },
      ]
    : []),
];

/** Today's scores for a reader with `run.storage`. Each has a context of its own: its storage is the point. */
function storedJob(run, theme, width, tag) {
  const label = `${SCORE_VIEW} (${run.label}) ${tag}`;
  return { label, run: (log) => onOwnPage({ theme, width, storage: run.storage }, SCORE_VIEW, log, async (page) => {
    const stamp = await page.evaluate(() => ({
      league: document.documentElement.getAttribute('data-league'),
      pin: document.documentElement.getAttribute('data-pin'),
      region: document.documentElement.getAttribute('data-region'),
    }));
    if (stamp.league !== run.league || stamp.pin !== run.pin || stamp.region !== run.region) {
      failRun(
        label,
        `stamped data-league=${stamp.league} data-pin=${stamp.pin} data-region=${stamp.region}, ` +
          `expected ${run.league} / ${run.pin} / ${run.region}`,
        log,
      );
    }
    await check(page, label, log);
  }) };
}

/**
 * The jobs, in the order they print, and the contexts to close once they have run. The routes of one theme and width
 * share a context: none of them writes storage, and the shared HTTP cache saves fetching the CSS and JS again.
 */
export async function pageLoads({ fixed, dynamic }) {
  const routes = [...fixed, ...dynamic];
  const follows = [
    { path: FEST_PATH, team: firstTeam(dynamic, FEST_PATH), key: 'festivalTeams', attribute: 'data-fest-follow' },
    { path: STAR_PATH, team: firstTeam(dynamic, STAR_PATH), key: 'shootingStarTeams', attribute: 'data-star-follow' },
  ];
  const jobs = [];
  const contexts = [];
  for (const theme of ['light', 'dark']) {
    for (const width of [390, 1280]) {
      const tag = `${width} ${theme}`;
      const context = await newContext({ theme, width });
      contexts.push(context);
      // The n-th of the routes and follow runs, whether or not this build has it: a sample goes by the number.
      const pairs = (n) => inSample(theme, width, 'pairs', n);
      routes.forEach((route, i) => {
        const label = `${route} ${tag}`;
        if (pairs(i)) jobs.push({ label, run: (log) => onPage(context, route, log, (page) => check(page, label, log)) });
      });
      if (pairs(routes.length)) jobs.push(finderJob(context, tag));
      if (FIELD_HOCKEY && pairs(routes.length + 1)) jobs.push(liftedFinderJob(context, tag));
      follows.forEach((follow, i) => {
        if (follow.team && pairs(routes.length + 2 + i)) jobs.push(tournamentFollowJob(follow, theme, width, tag));
      });
      CLUB_FOLLOW_VIEWS.forEach((view, i) => {
        if (pairs(routes.length + 4 + i)) jobs.push(clubFollowJob(view, theme, width, tag));
      });
      STORED.forEach((run, i) => {
        if (inSample(theme, width, 'one', i)) jobs.push(storedJob(run, theme, width, tag));
      });
    }
  }
  return { jobs, contexts };
}
