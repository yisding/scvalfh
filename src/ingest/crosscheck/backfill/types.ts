/**
 * What goes into `decideBackfill` and what comes out: the input, a decision about an existing game, a game to append,
 * and the report. The claims keep these shapes (src/ingest/claims/types.ts), so the fields are also a file format.
 */

import type { FixtureMoves } from '../../../domain/corrections/ledger';
import type { BackfillProvenance, Game, GameSide, OfficialFixture } from '../../../model/game';
import type { ContestId } from '../../../model/ids';
import type { BackfillRow, SbliveOnlyRow } from '../../../model/run-report';
import type { Snapshot } from '../../../model/snapshot';
import type { SbliveGame } from '../../sources/sblive/games';

/** A score from our home and away sides. */
export interface Score {
  home: number;
  away: number;
}

export interface BackfillInput {
  /** After the official step (classification runs later). */
  games: readonly Game[];
  unmatched: readonly OfficialFixture[];
  /** Deduped, resolved si.com rows (decideBackfill re-applies the junk-row guards itself). */
  sblive: readonly SbliveGame[];
  today: string;
  /** The previous snapshot, read for rule 10 only when `earlier` is not given (earlierFillsOf). */
  previous: Snapshot | null;
  /**
   * The si.com fills the last publication showed, which rule 10 carries (the pipeline reads them from the claims,
   * src/ingest/claims/sources/sblive-claims.ts). Undefined: read off `previous`. Null: none.
   */
  earlier?: EarlierFills | null;
  /** Every si.com request failed this run (or si.com was not read at all): every earlier fill is carried. */
  sbliveFailed: boolean;
  /**
   * Whether this run read the si.com data that decides the item of `pairKey` near `date`: a scoreboard row
   * of the pair, or a team-games page of either side, read successfully. An earlier fill (rules 2-4) whose
   * item this run did not consult (its page failed, was past the cap, or was not planned) is carried
   * (rule 10) instead of being dropped; a consulted item is decided by this run's rows alone. Defaults to
   * "everything was consulted".
   */
  consulted?: (pairKey: string, date: string) => boolean;
  /** The run's fetchedAt, stamped on a rule-2 game's provenance. Defaults to the input games' stamp. */
  fetchedAt?: string;
  /** Where the editor moves a league fixture (playedFixture). Undefined: playedFixture's default, the ledger's own. */
  moves?: FixtureMoves;
}

/** What rule 10 carries: each published game's si.com value (rules 3 and 4) by contest, and the rule-2 games. */
export interface EarlierFills {
  /** Every published game with a si.com fill, by contestId: what the fill published. */
  contests: ReadonlyMap<ContestId, BackfillPublished>;
  /** The published rule-2 games (an `sblive:` id, the absent-fixture rule and an official stamp), in the publication's order. */
  games: readonly Game[];
}

export interface BackfillResult {
  games: Game[];
  /** Fixtures still unmatched after rule-2 fills. */
  unmatched: OfficialFixture[];
  /** Every si.com value published this run (rules 2-4), fresh or carried. */
  rows: BackfillRow[];
  /** si.com Finals the rules looked at and did NOT publish, with the reason. */
  skipped: SbliveOnlyRow[];
  warnings: string[];
  /** Rule 10: the games whose si.com value was carried from the last publication rather than read this run. */
  carried: ContestId[];
}

/** What a rule-10 carry re-applies to a MaxPreps contest: the si.com value the last publication showed. */
export interface BackfillPublished extends Pick<Game, 'decider' | 'otPeriods' | 'isOt' | 'isForfeit' | 'forfeitBy'> {
  home: Pick<GameSide, 'score' | 'result'>;
  away: Pick<GameSide, 'score' | 'result'>;
  sbliveUrl: Game['urls']['sblive'];
  backfill: BackfillProvenance;
  scoreConflict?: Game['provenance']['scoreConflict'];
}

/**
 * The decision for one existing game: si.com's score written by rule 3 or 4 (`override`), or an earlier
 * fill re-applied by rule 10 (`carried`). A game has at most one, because a carry never touches a game that
 * already has a fill.
 */
export type BackfillDecision =
  | {
      kind: 'override';
      rule: Exclude<BackfillProvenance['rule'], 'absent-fixture'>;
      row: SbliveGame;
      score: Score;
      note: string;
    }
  | { kind: 'carried'; published: BackfillPublished };

/** A rule-2 game appended after the existing games: a fresh si.com fill, or the game as last published, carried. */
export interface BackfillCreate {
  kind: 'create';
  game: Game;
  /** The official fixture the game publishes, removed from `unmatched`. */
  fixture: OfficialFixture;
  carried: boolean;
}

export interface BackfillDecisions extends Omit<BackfillResult, 'games'> {
  /**
   * The decision for each existing game that changes, by contestId. Contest ids are unique in the input
   * (normalize dedupes on contestId), so one key names one game.
   */
  byContestId: ReadonlyMap<ContestId, BackfillDecision>;
  /** The rule-2 games, in the order they are appended: this run's fills first, then the carried ones. */
  created: BackfillCreate[];
  /** The fixtures the rule-2 games consumed, in `created` order. */
  consumed: OfficialFixture[];
}
