/**
 * What each site is built from: which changed files leave a sport's Worker as it was, and so need no deploy of it
 * (docs/deployment.md, "How the sites deploy"). scripts/deploy/plan.mjs asks before each deploy.
 *
 * A site is built from every path but:
 * - what no build reads (NOT_READ_BY_ANY_BUILD);
 * - the other four sports' data folders. Each build renders its own sport's copy of a data file, chosen by the literal
 *   `process.env.SCVAL_SPORT` that the build replaces (src/store/bundled/). Every build still bundles every sport's data
 *   files, as static imports: leaving a folder out changes when a site is rebuilt, never what it renders.
 *
 * It is a list of what to leave out, so a new folder rebuilds every site until someone adds it here.
 * tests/operations/site-paths.test.ts walks the build's imports and fails if one reaches a path left out.
 *
 * Plain JavaScript, importing nothing: the plan is made before anything is installed.
 */

/** Each sport's Worker (cloudflare.config.ts WORKER_NAMES, which the test holds this to). */
export const WORKER_NAMES = {
  'field-hockey': 'scvalfh',
  soccer: 'scvalfh-soccer',
  basketball: 'scvalfh-basketball',
  volleyball: 'scvalfh-volleyball',
  'val-soccer': 'scvalfh-val-soccer',
};

/** @typedef {keyof typeof WORKER_NAMES} SiteSport */

/** Where each is served (src/catalog/sports/sites.ts SPORT_SITE_ORIGINS, which the test holds this to). */
export const SITE_ORIGINS = {
  'field-hockey': 'https://ncfh.net',
  soccer: 'https://soccer.ncfh.net',
  basketball: 'https://basketball.ncfh.net',
  volleyball: 'https://volleyball.ncfh.net',
  'val-soccer': 'https://mssoccer.ncfh.net',
};

export const SITE_SPORTS = /** @type {SiteSport[]} */ (Object.keys(WORKER_NAMES));

/**
 * Paths no build reads: a folder ends with `/`, anything else is one file.
 *
 * The player registry's three files are here because a site reads only what the refreshes make of them, each sport's
 * own data/<sport>/player-index.json. The other two files at the root of data/ (commitments.json, broken-links.json)
 * are in every build.
 */
export const NOT_READ_BY_ANY_BUILD = [
  'docs/',
  'tests/',
  '.github/',
  'workers/',
  'src/ingest/',
  'scripts/by-hand/',
  'scripts/checks/',
  'scripts/deploy/',
  'scripts/lib/',
  'scripts/refresh/',
  'scripts/season/',
  'scripts/vercel-ignore-build.sh',
  'data/players.json',
  'data/player-accounts.json',
  'data/player-identity.json',
  'README.md',
  'AGENTS.md',
  'CLAUDE.md',
  '.env.example',
  'architecture.config.mjs',
  'eslint.config.mjs',
  'vitest.config.mts',
];

/**
 * A sport's data folder: src/catalog/sports/current.ts DATA_DIR.
 * @param {SiteSport} sport
 */
export const dataFolder = (sport) => `data/${sport}/`;

/**
 * Whether a list of paths names `file`, itself or by a folder it is in.
 * @param {readonly string[]} paths
 * @param {string} file repo-relative
 */
export const names = (paths, file) => paths.some((p) => (p.endsWith('/') ? file.startsWith(p) : file === p));

/**
 * Whether `file` is one a sport's site is built from.
 * @param {SiteSport} sport
 * @param {string} file repo-relative
 */
export function isBuiltFrom(sport, file) {
  return !names([...NOT_READ_BY_ANY_BUILD, ...SITE_SPORTS.filter((s) => s !== sport).map(dataFolder)], file);
}
