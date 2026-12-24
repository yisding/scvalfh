/**
 * How a game was decided, as the site may word it: the overtime and shootout tags, the rule a shootout's copy is worded
 * by, and the overtime records that cannot be right.
 */

import type { SectionConfig, ShootoutInference } from '../../../catalog/leagues/config/shape';
import { LEAGUES } from '../../../catalog/leagues/leagues';
import { shootoutPhrases } from '../../../catalog/leagues/shootout-phrases';
import {
  SPORT_COUNTS_OVERTIMES,
  SPORT_HAS_NO_TIES,
  SPORT_OVERTIME_IS_SUDDEN_VICTORY,
  SPORT_TIEBREAK_TAG,
  SPORT_TIEBREAK_WORDS,
} from '../../../catalog/sports/deciders';
import { resolveResult } from '../../../domain/results/resolve-result';
import { shootoutRuleSectionOf, shootoutSectionOf } from '../../../domain/results/section-rule';
import type { Game } from '../../../model/game';

/**
 * What shootout copy calls the teams a section's rule covers: the section's one covered league when it
 * has just one ('EAL': every EAL string has always said "the EAL’s rules", "two EAL teams"), else the
 * section ('San Diego Section': its rule covers the City, North County and Metro conferences alike, and
 * a game between two of them). src/ingest/crosscheck/backfill.ts words its D24 note by the same rule.
 */
export function shootoutGroupName(section: Pick<SectionConfig, 'id' | 'name'>): string {
  const leagues = LEAGUES.filter((l) => l.sectionId === section.id);
  return leagues.length === 1 ? leagues[0].shortName : section.name;
}

/**
 * A section shootout citation split into its source and its procedure: 'Northern Section Field Hockey
 * Guidelines §VII.E.4 (one 10-minute sudden-victory period, then 1 v 1s)' → source 'Northern Section
 * Field Hockey Guidelines §VII.E.4', procedure 'a 10-minute sudden-victory period, then 1 v 1s'. The
 * procedure follows "a level varsity game goes to", so a leading count word 'one' reads as 'a' (the
 * EAL's game-page sentence, pinned by tests, has always said "goes to a 10-minute …"). A citation
 * without a parenthesis is all source, with no procedure.
 */
export function shootoutCitationParts(citation: string): { source: string; procedure: string | null } {
  const m = /^(.*?) \((.*)\)$/.exec(citation);
  if (!m) return { source: citation, procedure: null };
  return { source: m[1], procedure: m[2].replace(/^one /, 'a ') };
}

/**
 * Why MaxPreps' overtime record cannot be right for a regular-season game between two teams of a section that
 * plays one sudden-victory overtime period and then a shootout (`shootoutRuleSectionOf`: the EAL's 1 v 1s; the
 * San Diego Section's shootout, outside a tournament), or null when nothing rules it out. MaxPreps may have
 * stored the shootout win as goals, so the view shows the score as MaxPreps has it with no overtime tag and no
 * "after overtime", and the game page says why (src/site/features/game/score-note.ts).
 *
 *  - `periods`: more than one overtime period recorded. Pleasant Valley 1, Chico 0 (Sep 2) has 3.
 *  - `margin`: one period recorded, but the game ended more than a goal apart, which a period that ends on the
 *    first goal cannot give (field hockey only: `SPORT_OVERTIME_IS_SUDDEN_VICTORY`). Corning 2, Bella Vista 0
 *    (Oct 5, EAL) has one overtime period recorded.
 *
 * Keyed on the section, as src/ingest/sources/maxpreps/games.ts keys 'SO', not on the table the game counts in: Mission Hills
 * 1, Del Norte 2 (Sep 14, 59b0f6a5, Valley v Palomar, countsFor null) has 2 overtime periods recorded and
 * read '(2 OT)', which the San Diego rule of one period then a shootout cannot give. A postseason-tagged
 * game is left alone: the SDFHOA playoff procedure is one full 10-minute period, then a 10-minute
 * sudden-victory period, so a San Diego playoff game can show '2 OT' and end two goals apart. So is a game
 * outside those sections: MaxPreps' count stands there, whatever the league's own overtime rule.
 */
export interface OvertimeDoubt {
  why: 'periods' | 'margin';
  section: SectionConfig;
}

export function overtimeDoubtOf(game: Game): OvertimeDoubt | null {
  if (game.otPeriods < 1 || (game.postseason !== null && game.postseason !== undefined)) return null;
  const apart =
    SPORT_OVERTIME_IS_SUDDEN_VICTORY && game.home.score !== null && game.away.score !== null
      ? Math.abs(game.home.score - game.away.score)
      : 0;
  const why = game.otPeriods > 1 ? 'periods' : apart > 1 ? 'margin' : null;
  if (why === null) return null;
  const section = shootoutRuleSectionOf(game);
  return section ? { why, section } : null;
}

/** true when MaxPreps' overtime record cannot be right for the game (`overtimeDoubtOf`). */
export function overtimeInDoubt(game: Game): boolean {
  return overtimeDoubtOf(game) !== null;
}

/**
 * The rule an 'SO' game's copy is worded by: what broke the tie, in words, and whether a source confirms it.
 *
 *  - Two teams of a section whose rule ends a level varsity game with a shootout (`shootoutSectionOf`): the
 *    section's words and its inference ('verified' for the EAL's 1 v 1s, 'unverified' for the San Diego Section).
 *  - Any other 'SO' game is a level final in a game that had to have a winner (a playoff game outside those
 *    sections: src/domain/postseason/tied-final.ts): the sport's own tiebreak (`SPORT_TIEBREAK_WORDS`: 'a shootout',
 *    soccer's 'penalty kicks'), 'unverified', because the feed marks the winner and says nothing of how.
 *
 * Whether the tiebreak is established is the recorded result's call (src/domain/results/result.ts `resolveResult`, ending
 * 'shootout'): a stored tally, the San Diego Section's own bracket sheet ("1-1 (2-1 SO)"), a second source that
 * records the level score with the one goal a shootout winner is credited (Escondido 0, El Capitan 0: si.com and
 * cifsshome.org both have 1-0), or a section whose box scores show it (the EAL). Anything else is 'unverified'.
 */
export function tiebreakRuleOf(game: Game): { words: string; inference: ShootoutInference; section: SectionConfig | null } {
  const section = shootoutSectionOf(game);
  return {
    words: section?.shootout?.words ?? SPORT_TIEBREAK_WORDS,
    // The recorded result is the one judge of whether the tiebreak is established (src/domain/results/result.ts).
    inference: resolveResult(game)?.ending === 'shootout' ? 'verified' : 'unverified',
    section,
  };
}

/** The accessible words of a tiebreak decider tag (GameDisplay.shootoutLabel): 'decided on 1 v 1s'. */
export function shootoutLabelFor(game: Game, deciderTag: string | null): string | null {
  if (deciderTag !== SPORT_TIEBREAK_TAG) return null;
  return shootoutPhrases(tiebreakRuleOf(game).words).decidedOn;
}

export function deciderTagFor(game: Game): string | null {
  if (game.isForfeit || game.decider === 'FORFEIT') return 'F';
  // A shootout win with no stored tally (an EAL 1 v 1 win); a game with a tally prints it as
  // `shootoutText` instead. A San Diego level W/L final, or a level playoff final elsewhere, gets no tag: the
  // tiebreak is not verified.
  if (game.decider === 'SO') {
    // With a stored tally too: the tag says how the game ended, and `shootoutText` adds the tally where there is room.
    return tiebreakRuleOf(game).inference === 'unverified' ? null : SPORT_TIEBREAK_TAG;
  }
  if (overtimeInDoubt(game)) return null;
  // Soccer's overtime is one stage of two halves, whatever count MaxPreps holds for it.
  if (!SPORT_COUNTS_OVERTIMES) return game.decider === 'OT' || game.decider === '2OT' ? 'OT' : null;
  // Basketball plays overtime periods until one team leads, so a third or fourth is named ('3 OT'); the
  // stored decider stops at '2OT', which is as far as a sudden-victory sport goes.
  if (game.decider === '2OT') return SPORT_HAS_NO_TIES && game.otPeriods > 2 ? `${game.otPeriods} OT` : '2 OT';
  if (game.decider === 'OT') return 'OT';
  return null;
}
