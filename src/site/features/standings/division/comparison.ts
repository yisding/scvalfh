/** How a division's table compares with MaxPreps' own (DATA-SOURCES §2; DESIGN §15.7). */
import type { DivisionConfig } from '../../../../catalog/leagues/config/shape';
import { crossCheckSkipReason } from '../../../../domain/standings/cross-check';
import type { CrossCheckRow } from '../../../../model/run-report';
import type { Team } from '../../../../model/team';
import type { StandingsRowData } from '../standings-table/types';
import type { TeamSlug } from '../../../../model/ids';

export interface MismatchNote {
  slug: TeamSlug;
  name: string;
  field: string;
  ours: string;
  theirs: string;
  url: string;
}

/** What the notes say about MaxPreps' own table for this division (DATA-SOURCES §2; DESIGN §15.7). */
export interface ComparisonView {
  /** The agreement sentence — only when trust is not informational, nothing is left out and no row differs. */
  agreement: string | null;
  /** `DivisionConfig.knownCause`, printed above the comparison lines when there is no agreement. */
  knownCause: string | null;
  /** `MaxPreps’ table leaves out <Team>.` per `maxprepsMissing` slug. */
  leftOut: string[];
  /** ⚑ marks a difference only in a `full` division; elsewhere a difference is an annotation. */
  flag: boolean;
}

/** The cross-check rows of this table's teams, with each team's name. */
export function mismatchNotes(rows: readonly StandingsRowData[], crossCheck: readonly CrossCheckRow[]): MismatchNote[] {
  const nameBySlug = new Map(rows.map((r) => [r.team.slug, r.team.shortName]));
  return crossCheck
    .filter((row) => nameBySlug.has(row.slug))
    .map((row) => ({
      slug: row.slug,
      name: nameBySlug.get(row.slug)!,
      field: row.field,
      ours: row.ours,
      theirs: row.theirs,
      url: row.url,
    }));
}

/**
 * How this table compares with MaxPreps' own. "MaxPreps’ table leaves out X" is said only where MaxPreps HAS a
 * table for the division: the San Diego Section's Valley has none (`crossCheckSkipReason`), yet all six of its
 * teams sit in `maxprepsMissing`, which the count invariant in src/catalog/leagues/leagues.ts needs. There the
 * no-table sentence alone says it.
 */
export function comparisonOf(config: DivisionConfig, label: string, teams: readonly Team[], mismatches: readonly MismatchNote[]): ComparisonView {
  const agrees =
    config.reportedTrust !== 'informational' && config.maxprepsMissing.length === 0 && mismatches.length === 0;
  const leftOut =
    agrees || crossCheckSkipReason(config.id) !== null
      ? []
      : config.maxprepsMissing.map((slug) => `MaxPreps’ table leaves out ${teams.find((t) => t.slug === slug)?.name ?? slug}.`);
  return {
    agreement: agrees ? `Our computed records match MaxPreps’ published ${label} table for every team.` : null,
    knownCause: agrees ? null : config.knownCause,
    leftOut,
    flag: config.reportedTrust === 'full',
  };
}
