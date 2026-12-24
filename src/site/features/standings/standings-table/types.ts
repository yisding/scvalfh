import type { StandingContext } from '../../../../store/season/standings';
import type { DivisionId, TeamId, TeamSlug } from '../../../../model/ids';
import type { Standing } from '../../../../model/standings';
import type { Team } from '../../../../model/team';

/** `full` is a division's table on its league's page; `mini` is the compact one (the scores rail, a team page). */
export type StandingsVariant = 'full' | 'mini';

export interface StandingsRowData {
  standing: Standing;
  team: Team;
}

export interface StandingsTableProps {
  division: DivisionId;
  /** Already sorted and ranked by src/domain/standings/engine.ts. */
  rows: StandingsRowData[];
  variant: StandingsVariant;
  /** "De Anza Division league standings through Sep 29" */
  caption: string;
  /**
   * Teams whose published MaxPreps row disagrees with ours in ANY field (`snapshot.crossCheck`).
   * `standing.mismatch` covers only a W-L-T disagreement, and a place can differ with the record equal
   * (we order on points, By-Laws Article VI §2; MaxPreps orders on win percentage), so without this list
   * such a row would carry no †. The explanation is in the notes under the table.
   */
  flaggedSlugs?: readonly TeamSlug[];
  /**
   * The qualification line: an extra `tr.sx-cutline` row after this row (1-based), labelled with the
   * division's own line from the league config (`ladderLine.label`: "Automatic-berth line", "Tournament line").
   */
  berthRuleAfter?: number;
  /** The team whose page this is: its row is `tr.sx-self` (a bold name). */
  self?: TeamSlug;
  /** `mini` shows only this many rows (default: all of them). */
  limit?: number;
  /**
   * Derived per-row facts (`getStandingContext(division)`), keyed by team id: the GP column and the † of a si.com
   * score.
   */
  context?: ReadonlyMap<TeamId, StandingContext>;
}
