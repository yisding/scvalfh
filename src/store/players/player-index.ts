/**
 * The read API for data/<sport>/player-index.json (src/domain/players/player-index-schema.ts): the recruiting pages of the
 * people on this sport's rosters, by person, and the people something is filed under whom no roster lists any more.
 * Which row a person is on is src/store/players/rosters.ts' to say: every roster line names its person.
 *
 * Imported so the build bundles it, for the reason src/store/players/rosters.ts gives: a Worker has no project
 * filesystem. Validated once at module scope. `SCVAL_PLAYER_INDEX` swaps in another file through node:fs
 * (Node only).
 *
 * The file is rewritten by `pnpm build-players` with the registry and the rosters.
 */

import bundledFieldHockey from '../../../data/field-hockey/player-index.json';
import bundledBasketball from '../../../data/basketball/player-index.json';
import bundledVolleyball from '../../../data/volleyball/player-index.json';
import bundledSoccer from '../../../data/soccer/player-index.json';
import bundledValSoccer from '../../../data/val-soccer/player-index.json';
import { readOverride } from '../data-file';
import { validateData } from '../../core/schema-primitives';
import { maxPrepsCareerId, type JvResearch } from '../../domain/players/accounts-schema';
import { oneEachSite, PlayerIndexFileSchema, type PlayerIndexFile } from '../../domain/players/player-index-schema';
import type { CommitSport } from '../../domain/players/commits-schema';
import type { PlayerProfile, ProfilePlatform } from '../../domain/players/rosters-schema';
import { SPORT_ID } from '../../catalog/sports/current';

/** This build's copy (data/<sport>/: src/catalog/sports/current.ts DATA_DIR). */
const bundled = process.env.SCVAL_SPORT === 'basketball' ? bundledBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledSoccer : bundledFieldHockey;

const MODULE = 'src/store/players/player-index.ts';

const file: PlayerIndexFile = validateData('player-index', PlayerIndexFileSchema, readOverride(MODULE, 'SCVAL_PLAYER_INDEX', bundled));
if (file.sport !== SPORT_ID) throw new Error(`player-index is ${file.sport}'s, this build is ${SPORT_ID}'s`);

const GONE = new Map(file.gone);

/** The team a person had a row on this season that no source lists any more, when she has no row now; else null. */
export function goneFrom(playerId: string): string | null {
  return GONE.get(playerId) ?? null;
}

/** The season the index's rows are of; null for a sport that lists no players. */
export function getPlayerIndexSeason(): string | null {
  return file.season;
}

/**
 * Throws unless the index is of `season` (the rosters'): a new season's rows with last season's index would
 * be nobody, which a rebuild fixes. A sport that lists no players has no index to check.
 */
export function assertPlayerIndexSeason(season: string): void {
  if (file.season !== null && file.season !== season) {
    throw new Error(`player-index.json is for season ${file.season}, the rosters for ${season}: run pnpm build-players`);
  }
}

/**
 * A person's recruiting pages (data/player-accounts.json) as this build links them (src/domain/players/rosters-schema.ts
 * PlayerProfile): a page that shows her in this build's sport names no sport, any other names the first it shows
 * her in. In the file's order; [] for most people. With `shown`, only the pages a row shows: one a site and sport,
 * her primary (oneEachSite). The checks against a row (class year, MaxPreps career) are the caller's:
 * src/store/players/rosters.ts.
 */
export function accountsOfPerson(playerId: string | null, opts: { shown?: boolean } = {}): PlayerProfile[] {
  if (playerId === null) return [];
  const pages = file.accounts[playerId] ?? [];
  return (opts.shown ? oneEachSite(pages) : pages).map(([platform, url, sports, classOf]) => {
    const sport = sports === null || sports.includes(SPORT_ID) ? undefined : (sports[0] as CommitSport);
    return { platform: platform as ProfilePlatform, url, classOf, note: null, ...(sport ? { sport } : {}) };
  });
}

/** Whether a MaxPreps career page is the page of the career `careerId` (its URL's `careerid`). */
export function isCareerPage(url: string, careerId: string | null): boolean {
  return careerId !== null && maxPrepsCareerId(url) === careerId;
}

/** Every recruiting page of this build's people, as this build links them (accountsOfPerson). */
export function everyAccount(): PlayerProfile[] {
  return Object.keys(file.accounts).flatMap((id) => accountsOfPerson(id));
}

/** Every recruiting page this build's rows can show, counted once a person: what a researched-or-not check reads. */
export function accountCount(): number {
  return Object.values(file.accounts).reduce((n, a) => n + a.length, 0);
}

/** This sport's JV round of looking for recruiting pages, as it recorded itself; null when there was none. */
export function getJvResearch(): JvResearch | null {
  return file.jvResearch;
}
