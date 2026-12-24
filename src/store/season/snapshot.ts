/**
 * The snapshot this build renders: data/<sport>/snapshot.json, loaded and validated ONCE at module scope, so a schema
 * failure surfaces when the build starts rather than half-way through a render. A file written before a later change (a
 * league added, a rule changed) is brought up to date in memory by `loadSnapshot`.
 *
 * "Today" is ALWAYS derived from `snapshot.fetchedAt` in America/Los_Angeles, never from Date.now(), so a build is
 * reproducible and every "as of" label is honest. Pages ask the modules beside this one (teams.ts, games.ts,
 * standings.ts, …); `snapshot` and `stored` are for those modules.
 */

import bundledPlayerStatsBasketball from '../../../data/basketball/player-stats.json';
import bundledSnapshotBasketball from '../../../data/basketball/snapshot.json';
import bundledPlayerStatsFieldHockey from '../../../data/field-hockey/player-stats.json';
import bundledSnapshotFieldHockey from '../../../data/field-hockey/snapshot.json';
import bundledPlayerStatsSoccer from '../../../data/soccer/player-stats.json';
import bundledSnapshotSoccer from '../../../data/soccer/snapshot.json';
import bundledPlayerStatsValSoccer from '../../../data/val-soccer/player-stats.json';
import bundledSnapshotValSoccer from '../../../data/val-soccer/snapshot.json';
import bundledPlayerStatsVolleyball from '../../../data/volleyball/player-stats.json';
import bundledSnapshotVolleyball from '../../../data/volleyball/snapshot.json';
import { localDateKey } from '../../core/dates';
import { withCrossLevelNames } from '../../domain/games/cross-level';
import { withSdsFinalLinks } from '../../domain/postseason/sds-final-links';
import { boxEvidenceFrom } from '../../domain/results/box-evidence';
import { withFixtureGames } from '../../domain/results/fixture-games';
import { loadSnapshot } from '../../domain/snapshot/snapshot-load';
import { countsOf } from '../../domain/snapshot/snapshot-migrate';
import type { Snapshot } from '../../model/snapshot';
import { readOverride } from '../data-file';
import { SDS_BRACKETS_FILE } from '../postseason/sds-brackets-file';
import { getHudlStreamsFile, withHudlStreams } from './hudl-streams';

/**
 * This build's copy (data/<sport>/:
 * src/catalog/sports/current.ts DATA_DIR). Chosen on the inlined SCVAL_SPORT itself, not on IS_FIELD_HOCKEY, so a bundler
 * folds the comparison and leaves the other sports' files out of the Worker (scripts/checks/assert-budgets.ts).
 */
const bundledPlayerStats: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledPlayerStatsBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledPlayerStatsVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledPlayerStatsValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledPlayerStatsSoccer : bundledPlayerStatsFieldHockey;

const bundledSnapshot = process.env.SCVAL_SPORT === 'basketball' ? bundledSnapshotBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledSnapshotVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledSnapshotValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledSnapshotSoccer : bundledSnapshotFieldHockey;

/**
 * data/field-hockey/snapshot.json is IMPORTED, so every toolchain bundles it into the server code at build time:
 * Turbopack for `next build`, Vite/Rolldown for vinext's Node server and its Cloudflare Worker.
 * Nothing reads data/ from disk at run time. That is what lets the Worker serve at all: workerd's
 * node:fs sees only /bundle, /tmp and /dev, and this module runs in the Worker, on an instance's first page (never
 * as it starts, which has a second at most: README "Cloudflare Workers", "Start-up"), so the old
 * `readFileSync(path.join(process.cwd(), 'data', 'field-hockey', 'snapshot.json'))` threw before any request was
 * served. A missing file is now a build error (the import does not resolve): run `pnpm fetch-data`
 * first.
 *
 * SCVAL_SNAPSHOT still swaps in another file (tests, a --out build), read with node:fs when this
 * module loads. It needs a real filesystem: next start, vinext start, vitest and tsx, never a
 * Worker. Both paths go through `loadSnapshot`, so an older file is brought up to the current config in memory.
 */
function load(): Snapshot {
  // The box scores of the same commit weigh on each result (src/domain/results/box-evidence.ts): read as plain JSON here,
  // because src/store/players/player-stats.ts imports this module.
  const box = boxEvidenceFrom(readOverride('src/store/season/snapshot.ts', 'SCVAL_PLAYER_STATS', bundledPlayerStats));
  return loadSnapshot(readOverride('src/store/season/snapshot.ts', 'SCVAL_SNAPSHOT', bundledSnapshot), { box });
}

/** The file as stored (and brought up to the current rules): its unmatched fixtures are still fixtures. */
export const stored = load();

/**
 * What the site reads: the stored snapshot with a game for every official fixture no source lists
 * (src/domain/results/fixture-games.ts), so a league's own schedule puts a game on the site's schedule. Those fixtures
 * leave `officialFixtures`, which keeps only the ones that cannot be games (a school outside the registry).
 */
export const snapshot: Snapshot = (() => {
  const listed = withFixtureGames(stored.games, stored.officialFixtures ?? [], localDateKey(stored.fetchedAt), stored.fetchedAt);
  // A San Diego final's stream and tickets from the bracket file, where its game has none (src/domain/postseason/sds-final-links.ts).
  // Then each game's Hudl TV broadcast, where a covered school streams it (src/store/season/hudl-streams.ts).
  // A game against MaxPreps' "Non Varsity Opponent" names that side in words (src/domain/games/cross-level.ts).
  const games = withCrossLevelNames(withHudlStreams(withSdsFinalLinks(listed.games, SDS_BRACKETS_FILE), getHudlStreamsFile()));
  if (listed.listed.length === 0) return { ...stored, games };
  return { ...stored, games, officialFixtures: listed.rest, counts: countsOf(listed.games, stored.standings) };
})();

export function getSnapshot(): Snapshot {
  return snapshot;
}

export function getFetchedAt(): string {
  return snapshot.fetchedAt;
}

/** 'YYYY-MM-DD' in America/Los_Angeles, derived from the snapshot stamp. */
export function getToday(): string {
  return localDateKey(snapshot.fetchedAt);
}

export function getCounts(): Snapshot['counts'] {
  return snapshot.counts;
}
