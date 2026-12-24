/**
 * Each sport's build to its own sport's part of a data file every sport shares (vite.config.ts; docs/deployment.md, "What
 * the Worker ships").
 *
 * Two bundled files hold every sport's records under one field keyed by sport, and the module that serves each takes the
 * build's own: `sports` of data/broken-links.json (src/store/broken-links.ts) and `rounds` of data/commitments.json
 * (src/store/players/commits.ts). `ownSportDataPlugin(sport)` leaves the other sports' entries out of the bundle, so
 * those modules serve the same thing from less. The files themselves, the tests and the scripts keep every sport.
 * tests/architecture/own-sport-data.test.ts holds this.
 */

import path from 'node:path';

import type { Plugin } from 'vite';

import { SPORT_IDS, type SportId } from '../../src/catalog/sports/current';

/** The field keyed by sport, by the file that has it (under the repo root). */
export const KEYED_BY_SPORT: Readonly<Record<string, string>> = {
  'data/broken-links.json': 'sports',
  'data/commitments.json': 'rounds',
};

/** The file's text with only `sport`'s entry under `field`. */
export function ownSportOnly(json: string, field: string, sport: SportId): string {
  const file = JSON.parse(json) as Record<string, unknown>;
  const keyed = file[field];
  if (keyed === null || typeof keyed !== 'object' || Array.isArray(keyed)) throw new Error(`own-sport-data: no '${field}' keyed by sport`);
  const other = Object.keys(keyed).filter((key) => !(SPORT_IDS as readonly string[]).includes(key));
  if (other.length > 0) throw new Error(`own-sport-data: '${field}' has ${other.join(', ')}, no sport of the site`);
  return JSON.stringify({ ...file, [field]: Object.fromEntries(Object.entries(keyed).filter(([key]) => key === sport)) });
}

/** The Vite plugin (vite.config.ts). It runs before Vite turns a .json file into a module. */
export function ownSportDataPlugin(sport: SportId): Plugin {
  let root = process.cwd();
  return {
    name: 'scvalfh:own-sport-data',
    apply: 'build',
    enforce: 'pre',
    configResolved(config) {
      root = config.root;
    },
    transform: {
      filter: { id: /\/data\/[^/]+\.json(\?.*)?$/ },
      handler(code, id) {
        const field = KEYED_BY_SPORT[path.relative(root, id.split('?')[0]).split(path.sep).join('/')];
        return field === undefined ? null : { code: ownSportOnly(code, field, sport), map: null };
      },
    },
  };
}
