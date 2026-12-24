/**
 * Every route of the `next build` is prerendered, with EXACT page sets (SPEC §12.3, §8.1).
 *
 *   pnpm build && pnpm assert:prerender
 *
 * The expected pages come from the build's input (lib/prerender/), never from its output, so a family that came back short
 * or long, or a page that lost its generateStaticParams, fails here by name. Each family with an image has a card per page
 * BY NAME, never by count, so one missing card and one extra cannot cancel out. Every team page has its Roster and Player
 * stats sections, every NCVA page its data, and no path has a ':' (a raw contest id leaking into a URL).
 *
 * `next build` writes a page as `<path>.html` and a metadata route as `<path>.body` under .next/server/app. `next start`
 * writes there too: an unknown param's card is rendered on demand, answers 404 and is kept (0 bytes, `"status":404`).
 * Those are no part of the build and are left out (`notBuilt`), so this holds on a build that has served traffic.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { LISTS_PLAYERS, HAS_CLUB_LEAGUE } from '../../src/catalog/sports/features';
import { getSnapshot } from '../../src/store/season/snapshot';
import { ncvaEvents } from '../../src/store/club-season/ncva';
import { FIXED_PAGES } from './lib/prerender/fixed-pages';
import { checkLeaguePages } from './lib/prerender/club-season-pages';
import { expectedFamilies } from './lib/prerender/expected-families';
import { makeFamilyChecker } from './lib/prerender/family-checker';
import { sample } from './lib/prerender/name-lists';

const APP = '.next/server/app';

const problems: string[] = [];
const fail = (msg: string) => problems.push(msg);

if (!existsSync(APP)) {
  console.error(`assert-prerender: ${APP} does not exist; run \`pnpm build\` first`);
  process.exit(1);
}
const snapshot = getSnapshot();

/** Every file under .next/server/app, as forward-slash paths relative to it. */
const allFiles = (readdirSync(APP, { recursive: true }) as string[]).map((f) => f.split(path.sep).join('/'));

/**
 * An `opengraph-image` entry whose `.meta` records a status other than 200: a 404 that `next start`
 * rendered on request for an unknown param and cached (see the header), never a prerendered card.
 * A card without a `.meta`, or with no status in it, counts as prerendered.
 */
function notBuilt(base: string): boolean {
  if (!base.endsWith('opengraph-image')) return false;
  const meta = path.join(APP, `${base}.meta`);
  if (!existsSync(meta)) return false;
  try {
    const status = (JSON.parse(readFileSync(meta, 'utf8')) as { status?: unknown }).status;
    return status !== undefined && status !== 200;
  } catch {
    return false;
  }
}
const runtime404 = new Set(
  allFiles.filter((f) => f.endsWith('.meta')).map((f) => f.slice(0, -'.meta'.length)).filter(notBuilt),
);
const files = allFiles.filter((f) => !runtime404.has(f.replace(/\.(body|meta)$/, '')));
const fileSet = new Set(files);
if (runtime404.size) {
  console.log(`assert-prerender: ignoring ${runtime404.size} opengraph-image 404(s) cached by \`next start\``);
}

// ---------------------------------------------------------------- ':' in a prerendered path
const colon = files.filter((f) => f.includes(':') && /\.(html|rsc|body|meta|segments)$/.test(f));
if (colon.length) fail(`prerendered paths contain ':' (raw contest id in a URL): ${colon.slice(0, 5).join(', ')}`);

// ---------------------------------------------------------------- config agrees with the snapshot
const expected = expectedFamilies(snapshot, fail);
const { gameParams, redirectParams, dates, slugs, clubSlugs } = expected;

// ---------------------------------------------------------------- fixed pages
for (const p of FIXED_PAGES) if (!fileSet.has(`${p}.html`)) fail(`fixed page not prerendered: ${p}.html`);

// ---------------------------------------------------------------- families
const { pagesIn, allFamilies } = makeFamilyChecker(files, { cardSuffix: '/opengraph-image.body', fail });
allFamilies(expected);

// The league pages hold their data (an empty loader renders pages with no match: DESIGN §41.5).
const leagueChecked = checkLeaguePages(
  HAS_CLUB_LEAGUE ? ncvaEvents() : [],
  (page) => (fileSet.has(`${page}.html`) ? readFileSync(path.join(APP, `${page}.html`), 'utf8') : null),
  fail,
);

// Roster and Player stats on every team page, every league (the empty states count: a team
// nothing has been collected for still says so, rather than dropping the section). A build that lists no
// players (the VAL's middle schools: SPORT_LISTS_PLAYERS) is held to the opposite: no team page has either.
const noSections: string[] = [];
for (const slug of slugs) {
  const p = path.join(APP, 'teams', `${slug}.html`);
  if (!existsSync(p)) continue; // already reported by family('teams')
  const html = readFileSync(p, 'utf8');
  for (const id of ['roster', 'player-stats']) {
    if (html.includes(`id="${id}"`) !== LISTS_PLAYERS) noSections.push(`${slug} (#${id})`);
  }
}
if (noSections.length) {
  fail(`teams/: ${noSections.length} team page section(s) ${LISTS_PLAYERS ? 'missing' : 'present in a build that lists no players'}: ${sample(noSections)}`);
}

// Index pages' own cards (file-based, no params) stay where they are.
for (const card of ['opengraph-image', 'standings/opengraph-image']) {
  if (!fileSet.has(`${card}.body`)) fail(`${card} not prerendered`);
}

const totalHtml = files.filter((f) => f.endsWith('.html') && !f.startsWith('_')).length;
console.log(
  `prerendered (next): ${totalHtml} pages — fixed ${FIXED_PAGES.length}; standings ${pagesIn('standings').length}/${expected.leagueIds.length}; ` +
    `schedule ${pagesIn('schedule').length}/${expected.leagueIds.length}; playoffs ${pagesIn('playoffs').length}/${expected.tournament.length}; ` +
    `game ${pagesIn('game').length}/${gameParams.length} (+ ${redirectParams.length} aliases redirected); ` +
    `scores ${pagesIn('scores').length}/${dates.length}; teams ${pagesIn('teams').length}/${slugs.length}; ` +
    `clubs ${pagesIn('clubs').length}/${clubSlugs.length}; ` +
    `tournaments ${expected.tournamentSeries.length} series, ${expected.tournamentEditions.length} editions, ` +
    `${expected.tournamentPages.length} edition pages, ${expected.tournamentClubs.length} clubs, ${expected.tournamentTeams.length} teams; ` +
    `national-clubs ${pagesIn('national-clubs').length}/${expected.nationalClubs.length}; ` +
    `club league ${expected.leagueAgeGroups.length} age groups, ${expected.leagueRounds.length} rounds, ${expected.leagueDays.length} days, ${expected.leagueTeams.length} teams (${leagueChecked} pages hold their data)`,
);
if (problems.length) {
  for (const p of problems) console.error(`FAIL ${p}`);
  process.exit(1);
}
console.log('assert-prerender: ok');
