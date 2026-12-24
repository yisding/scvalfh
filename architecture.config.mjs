/**
 * The architecture, as data. eslint.config.mjs reports a wrong import while you type, tests/architecture/layers.test.ts
 * checks every import in the repo and that no two folders import each other, and docs/ARCHITECTURE.md explains why the
 * lines are where they are.
 *
 * Two applications meet at data/. `ingest` reads the outside world and writes committed JSON; `site` reads that JSON
 * and prerenders pages. Neither imports the other. Both stand on one shared domain.
 */

/** Lowest first. A module may import its own layer and the layers below it: never one above. Type imports count. */
export const LAYERS = [
  { path: 'src/core', holds: 'dates, words, stable JSON, schema primitives', rule: 'knows nothing about sports' },
  { path: 'src/model', holds: 'the nouns: a game, a team, a standing, a snapshot', rule: 'types only' },
  { path: 'src/catalog', holds: 'what exists: sports, leagues, schools, teams', rule: 'says which sport this build is' },
  { path: 'src/domain', holds: 'the rules: results, standings, postseason, ratings, names, corrections', rule: 'takes its data as parameters, never loads a file' },
  { path: 'src/store', holds: 'validated reads of the committed data, one module per question', rule: 'the only code in src/ that imports data/' },
  { path: 'src/ingest', holds: 'sources, claims, cross-checks, the pipeline, the player registry, the club rating', rule: 'runs in jobs and by hand, never in a page' },
  { path: 'src/site', holds: 'components and the view models behind them', rule: 'decides nothing about the rules' },
  { path: 'app', holds: 'the routes', rule: 'thin: params, metadata, one page' },
  { path: 'scripts', holds: 'the command lines, grouped by who runs them', rule: 'thin: arguments, files, exit codes' },
  { path: 'tests', holds: 'the tests, in the shape of the tree they test', rule: 'nothing imports them' },
];

/** Inside src/site, lowest first. Folders on one line are peers: any order that stays free of cycles. */
export const SITE_LAYERS = [
  ['src/site/ui', 'src/site/words', 'src/site/metadata', 'src/site/prefs'],
  ['src/site/layout'],
  ['src/site/shared'],
  ['src/site/features'],
  ['src/site/shell'],
];

/** Bans the layer order alone does not give. `except` names single modules, without their extension. */
export const BANS = [
  {
    from: ['src/site', 'app'],
    to: ['src/ingest'],
    why: 'the site renders the committed data and never builds it',
  },
  {
    from: ['src/ingest'],
    to: ['src/store'],
    except: ['src/store/postseason/sds-brackets-file'],
    why: 'the store loads and validates the committed files on import, so a refresh would crash on the very file it is there to replace',
  },
  {
    from: ['app'],
    to: ['scripts'],
    why: 'a route is not a command line',
  },
  {
    from: ['scripts'],
    to: ['app'],
    why: 'a script checks the built pages, not the route modules',
  },
  {
    from: ['src/ingest/sources'],
    to: ['src/ingest/pipeline', 'src/ingest/crosscheck', 'src/ingest/claims', 'src/ingest/official'],
    why: 'a source reads one outside site and knows nothing of what is done with it',
  },
  {
    from: ['src/ingest/crosscheck', 'src/ingest/official'],
    to: ['src/ingest/pipeline', 'src/ingest/claims'],
    why: 'the cross-checks and the official schedules feed the pipeline and the claims',
  },
  {
    from: ['src/ingest/claims'],
    to: ['src/ingest/pipeline'],
    except: ['src/ingest/pipeline/contract'],
    why: 'the pipeline calls the claims; they share only its contract',
  },
];

/** The only folders whose modules may import a file of data/. */
export const DATA_READERS = ['src/store', 'scripts', 'tests'];

const under = (file, dir) => file === dir || file.startsWith(`${dir}/`);
const rank = (layers, file) => layers.findIndex((l) => [l.path ?? l].flat().some((dir) => under(file, dir)));
const stem = (file) => file.replace(/\.(d\.json\.)?(ts|tsx|mts|mjs|js)$/, '');

/**
 * Why the module `from` may not import `to`, or null when it may. Both are repo paths with forward slashes
 * (`src/domain/results/result.ts`); files outside the layers (config files, node_modules) are not judged.
 */
export function importProblem(from, to) {
  if (under(to, 'data')) {
    return rank(LAYERS, from) === -1 || DATA_READERS.some((dir) => under(from, dir)) ? null : `only ${DATA_READERS.join(', ')} import data/: ask src/store for it`;
  }
  const [a, b] = [rank(LAYERS, from), rank(LAYERS, to)];
  if (a === -1 || b === -1) return null;
  if (b > a) return `${LAYERS[a].path} sits below ${LAYERS[b].path} and may not import it`;
  const ban = BANS.find((r) => r.from.some((dir) => under(from, dir)) && r.to.some((dir) => under(to, dir)) && !r.except?.includes(stem(to)));
  if (ban) return `${ban.from.find((dir) => under(from, dir))} may not import ${ban.to.find((dir) => under(to, dir))}: ${ban.why}`;
  const [c, d] = [rank(SITE_LAYERS, from), rank(SITE_LAYERS, to)];
  if (c !== -1 && d > c) return `${SITE_LAYERS[c].find((dir) => under(from, dir))} sits below ${SITE_LAYERS[d].find((dir) => under(to, dir))} and may not import it`;
  return null;
}

/**
 * The folder a module counts as in the no-cycles rule: a folder of a layer (`src/domain/results`), a shared part or a
 * feature of the site, and inside the tournaments feature, which is five features in one, each of its own folders.
 */
export function folderOf(file) {
  const parts = file.split('/').slice(0, -1);
  if (parts[0] !== 'src') return parts[0] ?? '.';
  if (parts[1] !== 'site' || !['shared', 'features'].includes(parts[2])) return parts.slice(0, 3).join('/');
  return parts.slice(0, parts[3] === 'tournaments' ? 5 : 4).join('/');
}
