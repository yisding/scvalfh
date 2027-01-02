/**
 * The pages the accessibility check loads: one page of every route family. The families differ, not the hundreds of
 * pages of one. The fixed addresses are listed here; a route with a parameter comes from the server's sitemap, so no id
 * is.
 *
 * In another sport's build (DESIGN §41.5) they are that build's: the fixed pages its sitemap lists, the first page of
 * each family it has, and in volleyball the NCVA league's samples. SCVAL_A11Y_ROUTES replaces the fixed list in any
 * build.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

import { BASE, FIELD_HOCKEY, SPORT } from './build.mjs';

/**
 * The festival's pages (DESIGN §35, §57) and Shooting Star Thanksgiving's (DESIGN §37), which the follow runs load too.
 */
export const FEST_PATH = '/tournaments/festival/2026';
export const STAR_PATH = '/tournaments/shootingstar/2026';
/** Every live tournament edition: its first division and team page are loaded. */
const LIVE_EDITIONS = [FEST_PATH, STAR_PATH, '/tournaments/nitq-brighton/2027', '/tournaments/winter-escape/2027'];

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
  // pre-event page. A division and a team page of each come from the sitemap.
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
  // The archive (DESIGN §44, §58, §74.2): an archive-only series page; a past edition and division; a ranking-only
  // edition; a division with a bracket and every place; and an edition of one division, whose page holds it.
  '/tournaments/cal-cup',
  '/tournaments/cal-cup/2026',
  '/tournaments/cal-cup/2026/u14-girls',
  '/tournaments/rcc-region-10/2026',
  '/tournaments/ncc/2026',
  '/tournaments/ncc/2026/u14-girls',
  '/tournaments/rcc-region-3/u14-2026',
  // ---- national clubs (DESIGN §59, §74.3): the index, a club with titles and games ahead (WC Eagles), an ordinary one
  // (AGH), a joint squad (RUSH Devils), and a club of this site, whose tournaments are on its page at /clubs (§75.1).
  '/national-clubs',
  '/national-clubs/wc-eagles',
  '/national-clubs/agh',
  '/national-clubs/rush-devils',
  '/clubs/htc',
  // ---- end national clubs
  // The club rankings (DESIGN §78).
  '/rankings',
  // The college rankings (DESIGN §83).
  '/college-rankings',
]);

/** Another build's fixed pages, each kept where its sitemap lists it (`/` always). */
const OTHER_BUILD_ROUTES = ['/', '/standings', '/schedule', '/teams', '/playoffs', '/leaders', '/jv', '/freshman', '/about', '/history/2025-26',
  '/clubs', '/club-calendar', '/club-season', '/commits', '/recruiting'];

/**
 * The clubs of data/field-hockey/clubs.json whose pages show the empty state: no membership names a person on one of
 * this season's squads (data/field-hockey/team-rosters.json, the rosters src/store/clubs/clubs.ts serves the ties
 * through).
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
 * The NCVA league's sample pages (DESIGN §41.5), from the build's own input through
 * scripts/checks/lib/club-season-samples.ts.
 */
function readLeagueSamplesFile() {
  if (SPORT !== 'volleyball' || !existsSync('scripts/checks/lib/club-season-samples.ts')) return { samples: [], follow: null };
  const out = execFileSync('node_modules/.bin/tsx', ['scripts/checks/lib/club-season-samples.ts', '--json'], { encoding: 'utf8', env: process.env });
  return JSON.parse(out);
}
const LEAGUE_FILE = readLeagueSamplesFile();
export const LEAGUE_SAMPLES = LEAGUE_FILE.samples.map((x) => x.path);
/** The club team of the follow runs (DESIGN §41.8) and a day page it plays on. */
export const CLUB_FOLLOW = LEAGUE_FILE.follow ?? null;

/**
 * The fixed routes, and one of each family the sitemap has. It lists the clubs with the most tied players first, so the
 * first club page is the longest player list; the first empty one shows the empty state, the programs and the sources.
 */
export async function readRoutes() {
  const xml = await fetch(`${BASE}/sitemap.xml`).then((r) => r.text());
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const first = (prefix) => locs.find((p) => p.startsWith(prefix));
  const firstEmptyClub = locs.find((p) => p.startsWith('/clubs/') && EMPTY_CLUBS.has(p.slice('/clubs/'.length)));
  // A game with a si.com score only has a source line of its own; /about#backfills links each one.
  const about = await fetch(`${BASE}/about`).then((r) => r.text());
  const backfilled = /href="(\/game\/[^"#?]+)"/.exec(about.slice(Math.max(0, about.indexOf('id="backfills"'))))?.[1];
  // The freshman pages exist only in a build with the level (girls soccer, boys basketball): the hub, a league's
  // calendar and a game, each from the sitemap, none in any other build.
  const freshman = [locs.find((p) => p === '/freshman'), first('/freshman/game/'), locs.find((p) => /^\/freshman\/[^/]+$/.test(p))];
  // Each live tournament edition's first division and team page (field hockey only): an edition's schedule and
  // clubs pages share the division pages' folder and are fixed routes above, not a division.
  const division = (base) => locs.find((p) => p.startsWith(`${base}/`) && /^[^/]+$/.test(p.slice(base.length + 1)) && !/\/(schedule|clubs)$/.test(p));
  const editions = LIVE_EDITIONS.flatMap((base) => [division(base), first(`${base}/teams/`)]);
  // Another build: its fixed pages as its sitemap lists them, and the first per-league page of each family.
  const fixed = ROUTES ?? OTHER_BUILD_ROUTES.filter((p) => p === '/' || locs.includes(p));
  const perLeague = FIELD_HOCKEY ? [] : [first('/standings/'), first('/schedule/'), first('/playoffs/')];
  const clubPages = (p) => /^\/clubs\/[^/]+$/.test(p);
  return {
    fixed,
    dynamic: [first('/game/'), first('/jv/game/'), first('/scores/'), first('/teams/'), backfilled, locs.find(clubPages), firstEmptyClub, ...freshman, ...editions, ...perLeague, ...LEAGUE_SAMPLES]
      .filter((p, i, all) => p && !fixed.includes(p) && all.indexOf(p) === i),
  };
}
