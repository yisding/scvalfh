/**
 * Every route of the `next build` is prerendered, with EXACT page counts (SPEC §12.3, §8.1).
 *
 *   pnpm build && pnpm assert:prerender
 *
 * The expected set is derived from the inputs of the build, never from its output: the snapshot
 * (`data/field-hockey/snapshot.json`, or `SCVAL_SNAPSHOT`, read through lib/data.ts' getSnapshot as the build
 * reads it, so a file written before a league was added is checked as the build rendered it,
 * upgraded), the league config (`lib/leagues.ts`) and the clubs file (`data/field-hockey/clubs.json`, through
 * lib/players/clubs.ts). So a family that came back short, or long, or a page that lost its
 * generateStaticParams (it would render on demand instead), fails here by name:
 *
 *  - fixed pages: index, about, standings, schedule, playoffs, teams, leaders, history/2025-26, clubs,
 *    commits (DESIGN §21: one page from data/commitments.json, with the root OG card), and the pages one sport's
 *    build alone has (scripts/lib/prerender-expectations.ts FIXED_PAGES: club-calendar where HAS_CLUB_CALENDAR,
 *    club-season, the club season's hub, where HAS_CLUB_HUB);
 *  - `standings/<id>.html` and `schedule/<id>.html` for each league id (nine since the Southern
 *    California amendment), `playoffs/<id>.html` for each league-tournament league (still MCAL only:
 *    the EAL, the Sunset and the three San Diego leagues have no page of their own, only a card,
 *    `id="<league>"`, on /playoffs);
 *  - `game/*.html` = every game, at its slug (`Game.slug`, lib/game-slug.ts), and no page for an alias
 *    (`Game.aliases`: next.config.ts and proxy.ts redirect those, lib/game-aliases.ts);
 *  - `scores/*.html` = the distinct game dates, `teams/*.html` = the registry slugs (102 since the
 *    LA independents joined, 99 with the Southern California amendment; the snapshot's team
 *    slugs must equal TEAMS, in order);
 *  - the National Hockey Festival (field hockey only, DESIGN §35): `festival/<division>.html` = the division
 *    slugs of data/field-hockey/festival.json (the fixed festival/schedule and festival/clubs pages beside them are
 *    not division pages), `festival/clubs/<club>.html` = its clubs and `festival/teams/<team>.html` = its teams,
 *    all on the root OG card;
 *  - `clubs/*.html` = the slugs of data/field-hockey/clubs.json, by name (DESIGN §17, SPEC §1.1j2). They come
 *    from `getClubSlugs()`, which reads the file through the bundled import lib/players/clubs.ts validates
 *    at load, not from the working directory: tests/assert-prerender.test.ts runs this script with its cwd
 *    in a temporary tree. A club with no tied player still has a page, so every slug counts. There
 *    is no clubs OG card (the pages take the root one), so no parity check either;
 *  - every `teams/<slug>.html` carries both a Roster (`id="roster"`) and a Player stats
 *    (`id="player-stats"`) section: every registry team, in every league (a missing one means a team
 *    page went back to showing them for SCVAL only);
 *  - the NCVA league's pages (volleyball only, DESIGN §41): `club-season/<season>/<key>/<age group>.html` for every
 *    age group of every event file, `…/<age group>/<round>.html` for every round with public results,
 *    `club-season/<season>/day/<date>.html` for every day with a match of such a round (worked out from the matches)
 *    and `clubs/<club>/<season>/<team>.html` for every team with a club record, each family exact by path; and each page
 *    holds its data (checkLeaguePages: a known set score, a match count, the standings rows), so a build whose loader
 *    read nothing fails here;
 *  - no prerendered path contains ':' (a raw `sblive:` id leaking into a URL);
 *  - OG/page parity BY NAME per family with an image: `game/X.html` ⇔ `game/X/opengraph-image`,
 *    and the same for `standings/<id>`, `schedule/<id>`, `playoffs/<id>`, `teams/<slug>` and
 *    `scores/<date>` — never by count, so one missing card and one extra card cannot cancel out.
 *
 * The fixed pages, the families' params and the cross-checks are scripts/lib/prerender-expectations.ts,
 * shared with the vinext gate (scripts/assert-vinext-prerender.ts), so the two cannot drift apart.
 *
 * `next build` writes a prerendered page as `<path>.html` (+ `.rsc`, `.meta`) and a prerendered
 * metadata route as `<path>.body` (+ `.meta`) under `.next/server/app`.
 *
 * `next start` writes there too: `dynamicParams = false` does not reach a metadata route, so an
 * unknown param's card (`/standings/nope/opengraph-image`, which the smoke script and any crawler
 * request) is rendered on demand, answers 404, and is persisted as `<family>/nope/opengraph-image`
 * `.body` (0 bytes) + `.meta` (`"status":404`). Those entries are not part of the build: they are
 * left out here (see `notBuilt`), so this assertion holds on a `.next` that has served traffic.
 */

import { LISTS_PLAYERS } from '../lib/sports/current';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { getSnapshot } from '../lib/data';
import { HAS_CLUB_LEAGUE } from '../lib/sports/current';
import { ncvaEvents } from '../lib/ncva/ncva';
import { FIXED_PAGES, checkLeaguePages, expectedFamilies, makeFamilyChecker, sample } from './lib/prerender-expectations';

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
const { pagesIn, membersOf, allFamilies } = makeFamilyChecker(files, { cardSuffix: '/opengraph-image.body', fail });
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
    `festival ${membersOf('festival', expected.festivalDivisions).length}/${expected.festivalDivisions.length} divisions, ` +
    `${pagesIn('festival/clubs').length}/${expected.festivalClubs.length} clubs, ` +
    `${pagesIn('festival/teams').length}/${expected.festivalTeams.length} teams; ` +
    `shootingstar ${membersOf('shootingstar', expected.starDivisions).length}/${expected.starDivisions.length} divisions, ` +
    `${pagesIn('shootingstar/clubs').length}/${expected.starClubs.length} clubs, ` +
    `${pagesIn('shootingstar/teams').length}/${expected.starTeams.length} teams; ` +
    `nitq ${membersOf('nitq', expected.nitqDivisions).length}/${expected.nitqDivisions.length} divisions, ` +
    `${pagesIn('nitq/clubs').length}/${expected.nitqClubs.length} clubs, ` +
    `${pagesIn('nitq/teams').length}/${expected.nitqTeams.length} teams; ` +
    `winterescape ${membersOf('winterescape', expected.wesDivisions).length}/${expected.wesDivisions.length} divisions, ` +
    `${pagesIn('winterescape/clubs').length}/${expected.wesClubs.length} clubs, ` +
    `${pagesIn('winterescape/teams').length}/${expected.wesTeams.length} teams; ` +
    `club-results ${pagesIn('club-results').length}/${expected.pastEditions.length} editions, ${expected.pastDivisions.length} divisions; ` +
    `club league ${expected.leagueAgeGroups.length} age groups, ${expected.leagueRounds.length} rounds, ${expected.leagueDays.length} days, ${expected.leagueTeams.length} teams (${leagueChecked} pages hold their data)`,
);
if (problems.length) {
  for (const p of problems) console.error(`FAIL ${p}`);
  process.exit(1);
}
console.log('assert-prerender: ok');
