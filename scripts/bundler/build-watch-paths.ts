#!/usr/bin/env tsx
/**
 * The build watch paths of each sport's Worker: which pushes to `main` Cloudflare Workers Builds builds it for
 * (docs/deployment.md, "How the sites deploy"). They are a Cloudflare setting, kept in the dashboard (Workers & Pages →
 * the Worker → Settings → Build → Build watch paths) or the Builds API (`path_includes`, `path_excludes`), never in
 * this repository: Cloudflare's docs say neither the Wrangler configuration nor `cloudflare.config.ts` stores them.
 * This file is the record of what they should be, and tests/operations/build-watch-paths.test.ts holds it to the code:
 * no build renders from an excluded path. (Every build still bundles every sport's data files, as static imports;
 * leaving a folder out changes when a site rebuilds, never what it renders.)
 *
 *   pnpm -s watch-paths      print each Worker's include and exclude lines, to paste into the dashboard
 *
 * Every Worker builds on every path (`*`) but:
 * - what no build reads: the docs, the tests, the workflows and the Markdown at the root;
 * - the other four sports' data folders. Each build renders its own sport's copy of a data file, chosen by the
 *   literal `process.env.SCVAL_SPORT` that the build replaces (src/store/bundled/), so a
 *   refresh that writes only `data/<sport>/` (a sport's scores or schedule) changes no other site. A refresh that
 *   also writes the shared files builds the other Workers too, as it should: the weekly roster refresh rebuilds the
 *   registry (scripts/refresh/refresh-player-registry.sh: data/players.json, the person-filed files, every sport's
 *   team-rosters.json and player-index.json), and so does a stats refresh whose stats name a new player, or give
 *   one a new name or jersey number. Before 2026-12-06 the sport-only case held for soccer's and
 *   basketball's folders only; a VAL refresh built all five Workers.
 * The data files at `data/` itself are never excluded: every build reads commitments.json and broken-links.json, and
 * the others (players.json, player-accounts.json, player-identity.json) are kept in for safety.
 *
 * Cloudflare's rules (developers.cloudflare.com/workers/ci-cd/builds/build-watch-paths/, read 2026-12-06): a path
 * a push changes is dropped if it matches an exclude, and the push builds if any path left matches an include; `*`
 * matches zero or more characters (whether it crosses `/` is not said: a refresh writes only files directly in
 * its folder, so `data/<sport>/*` holds either way, and a file in a subfolder of `tests/` or `docs/` at worst
 * builds when it need not); a push of 20 commits or more, or of 3,000 files or more, or of none, builds every
 * Worker whatever the paths say.
 */

import { runCliIfMain } from '../lib/cli';

/** Each sport's Worker (cloudflare.config.ts WORKER_NAMES, which the test holds this to). */
export const WORKER_NAMES = {
  'field-hockey': 'scvalfh',
  soccer: 'scvalfh-soccer',
  basketball: 'scvalfh-basketball',
  volleyball: 'scvalfh-volleyball',
  'val-soccer': 'scvalfh-val-soccer',
} as const;

export type WatchSport = keyof typeof WORKER_NAMES;
export const WATCH_SPORTS = Object.keys(WORKER_NAMES) as WatchSport[];

/** A sport's data folder: src/catalog/sports/current.ts DATA_DIR. */
export const dataFolder = (sport: WatchSport): string => `data/${sport}`;

/** Paths no build reads, left out by every Worker. */
export const NOT_READ_BY_ANY_BUILD = ['docs/*', 'tests/*', '.github/*', 'README.md', 'AGENTS.md', 'CLAUDE.md'] as const;

export interface WatchPaths {
  worker: string;
  include: string[];
  exclude: string[];
}

/** What one sport's Worker builds on. */
export function watchPaths(sport: WatchSport): WatchPaths {
  return {
    worker: WORKER_NAMES[sport],
    include: ['*'],
    exclude: [...NOT_READ_BY_ANY_BUILD, ...WATCH_SPORTS.filter((s) => s !== sport).map((s) => `${dataFolder(s)}/*`)],
  };
}

export function main(): number {
  for (const sport of WATCH_SPORTS) {
    const { worker, include, exclude } = watchPaths(sport);
    console.log(`${worker}\n  Include paths: ${include.join(', ')}\n  Exclude paths: ${exclude.join(', ')}\n`);
  }
  return 0;
}

runCliIfMain(import.meta.url, main);
