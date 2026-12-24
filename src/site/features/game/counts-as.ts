/**
 * What a varsity game counts for, in words (GameDetails "Counts as"): a league game's division and points rule, or
 * none. A postseason game's words are game-postseason.ts.
 */

import { leagueOfDivision } from '../../../catalog/leagues/leagues';
import { divisionHeading } from '../../../catalog/leagues/league-names';
import type { Game } from '../../../model/game';
import type { DivisionId } from '../../../model/ids';

/** How the game counts, in words (GameDetails "Counts as"). */
export interface CountsAs {
  /** `League game · De Anza Division` | `League game · MCAL` | `MCAL semifinal` | `Non-league game` */
  label: string;
  /** The sentence under it: the points citation, the postseason sentence, or the non-league rule. */
  detail: string;
  /** The classifier's own note when a same-division game does not count (verbatim). */
  classificationNote: string | null;
}

/**
 * A division heading as a noun: 'De Anza Division', 'Mt. Hamilton Division'; a San Diego division's label
 * alone ('City Western', 'Avocado'), because there "Division" names the Section's PLAYOFF divisions (Open,
 * Division I, Division II: Green Book 2000.1) and the Section calls these leagues, not divisions. null for a
 * single-division league, which has no heading.
 */
function divisionNoun(division: DivisionId): string | null {
  const heading = divisionHeading(division);
  if (heading === null) return null;
  return leagueOfDivision(division).postseason.kind === 'section-playoffs' ? heading : `${heading} Division`;
}

export function countsAsFor(game: Game): CountsAs {
  if (game.countsFor !== null) {
    const league = leagueOfDivision(game.countsFor);
    const heading = divisionHeading(game.countsFor);
    const noun = divisionNoun(game.countsFor);
    return {
      label: noun ? `League game · ${noun}` : `League game · ${league.shortName}`,
      detail: `Counts toward the ${heading ?? league.shortName} standings — ${league.rules.citations.points}.`,
      classificationNote: null,
    };
  }
  return {
    label: 'Non-league game',
    detail: 'Counts in the overall record only, not in a league table.',
    classificationNote: game.provenance.classificationNote ?? null,
  };
}
