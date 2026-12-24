/**
 * The snapshot: everything a refresh writes to data/<sport>/snapshot.json, and everything a page reads.
 */

import type { Game, OfficialFixture } from './game';
import type { ContestId, LeagueId } from './ids';
import type { CcsPlayoffs } from './postseason';
import type {
  CifssCrossCheck,
  ContentRemoval,
  CrossCheckRow,
  DroppedContest,
  LeagueHealth,
  SbliveCrossCheck,
  SourceStatus,
} from './run-report';
import type { Season } from './season';
import type { Standing } from './standings';
import type { Team } from './team';

export interface Snapshot {
  /** The one version there is. A file without it (the SCVAL-only site's) is refused: its migration was removed 2026-12-06. */
  schemaVersion: 2;
  /** ISO UTC, when the run started. 'today' everywhere is derived from this. */
  fetchedAt: string;
  season: Season;
  /** EXACTLY the registry (102), in registry order, left-joined against the feeds. */
  teams: Team[];
  /** Deduped on contestId. */
  games: Game[];
  /** One row per registry team, in LEAGUES order then division order then place. */
  standings: Standing[];
  /** The CCS section block. */
  /** The CCS block; null in a build none of whose leagues is in the CCS (the VAL: src/catalog/leagues/config/sections.ts CCS). */
  playoffs: CcsPlayoffs | null;
  /** One row per request; deterministic order (§7.12). */
  sources: SourceStatus[];
  /** NEW. One row per configured league, config order. */
  leagueHealth: LeagueHealth[];
  /** NEW. Contests removed on purpose this run. */
  dropped: DroppedContest[];
  crossCheck: CrossCheckRow[];
  sbliveCrossCheck?: SbliveCrossCheck;
  /** NEW. The cifsshome.org score cross-check (never changes a published score). */
  cifssCrossCheck?: CifssCrossCheck;
  /** Official fixtures, ALL leagues, that matched no published game. */
  officialFixtures?: OfficialFixture[];
  /**
   * NEW. Games an earlier build published that a MaxPreps contest has since superseded (D2 rule 10: an si.com
   * `sblive:` fill, a San Diego bracket-sheet `cifsds:` game, an added or league-schedule `official:` game), mapped
   * to that contest. Carried forward for the season. The pipeline reads it when it assigns URLs: the contest
   * takes over the superseded game's slug and aliases, its old id URL among them (src/domain/games/game-urls.ts), so every
   * URL it was published at still arrives. Empty object when none.
   */
  supersededGames: Record<ContestId, ContestId>;
  /**
   * Contests that left a date: deleted, superseded, or moved to another day (src/domain/snapshot/content-dates.ts
   * contentRemovalsOf). The pages that showed one still changed when it went, though no game left on
   * them did, so the sitemap's `lastmod` counts these too. Carried for the season; never shown.
   */
  contentRemovals?: ContentRemoval[];
  /** SCVAL-only (scval.com standings PDF poll). */
  officialStandingsPdfUrl?: string | null;
  counts: {
    teams: number;
    games: number;
    finals: number;
    pending: number;
    /** games with countsFor !== null, any status (was: isLeague). */
    leagueGames: number;
    mismatches: number;
    /** NEW */
    byLeague: Record<LeagueId, { teams: number; games: number; finals: number; leagueGames: number; backfilled: number }>;
  };
}
