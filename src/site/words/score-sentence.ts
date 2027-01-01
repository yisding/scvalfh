/**
 * A score in a cell, and a score read aloud.
 */

import type { ShootoutInference } from '../../catalog/leagues/config/shape';
import { shootoutPhrases } from '../../catalog/leagues/shootout-phrases';
import { SPORT_HAS_NO_TIES, SPORT_TIEBREAK_WORDS } from '../../catalog/sports/deciders';
import { EN_DASH } from '../../core/words';
import { matchupJoiner, renderScore } from '../../domain/games/score';
import type { Game } from '../../model/game';

/** A real 0 is '0'; a null is an en dash (DESIGN §5.3). NEVER coerce. */
export function scoreGlyph(score: number | null): string {
  return score === null ? EN_DASH : String(score);
}

/** The words a sentence uses when its caller names no section: the sport's own tiebreak ('a shootout'). */
const GENERIC_SHOOTOUT_WORDS = SPORT_TIEBREAK_WORDS;

/**
 * 'Saint Francis 7, Homestead 0, final.' — the screen-reader sentence (DESIGN §10.6). A final
 * decided by a shootout with no stored tally (decider 'SO') names the winner instead, in the words
 * of the section's rule (`shootoutWords`, SectionConfig.shootout.words: src/site/shared/games/describe-game.ts
 * passes them): 'Chico 1, Davis 1, final; Chico won on 1 v 1s.' for the EAL, '<home> 0, <away> 0,
 * final; <winner> won in a shootout.' for a section whose shootouts are verified. A caller that names
 * no section gets the generic 'won in a shootout', true of every 'SO' game. With `shootoutInference`
 * 'unverified' (the San Diego Section) it names no shootout: '<home> 0, <away> 0, final; <winner>
 * credited with the win (MaxPreps lists 0–0 with no tally).' The same words serve a level playoff final outside a
 * shootout section (src/site/shared/games/how-decided.ts `tiebreakRuleOf`). `quietOvertime` drops " after overtime"
 * (the view sets it when MaxPreps' overtime count cannot be right for the league).
 */
export function scoreSentence(
  g: Game,
  opts: { quietOvertime?: boolean; shootoutWords?: string | null; shootoutInference?: ShootoutInference | null } = {},
): string {
  const view = renderScore(g);
  switch (view.kind) {
    case 'final': {
      const head = `${g.home.name} ${view.home}, ${g.away.name} ${view.away}, final`;
      if (view.decider === 'SO' && view.shootout === null && view.outcome !== 'T') {
        const inference = opts.shootoutInference ?? 'verified';
        const { wonOn } = shootoutPhrases(opts.shootoutWords ?? GENERIC_SHOOTOUT_WORDS, inference);
        const winner = view.outcome === 'W' ? g.home.name : g.away.name;
        // A sport with no ties has no tally to miss: the level score itself is what MaxPreps has wrong.
        return inference === 'unverified'
          ? `${head}; ${winner} ${wonOn} (MaxPreps lists ${view.home}${EN_DASH}${view.away}${SPORT_HAS_NO_TIES ? '' : ' with no tally'}).`
          : `${head}; ${winner} ${wonOn}.`;
      }
      if (view.shootout && view.outcome !== 'T') {
        // A stored tally: say who won it and by what, winner's count first.
        const { wonOn } = shootoutPhrases(opts.shootoutWords ?? GENERIC_SHOOTOUT_WORDS);
        const winner = view.outcome === 'W' ? g.home.name : g.away.name;
        const [most, least] = [Math.max(view.shootout.home, view.shootout.away), Math.min(view.shootout.home, view.shootout.away)];
        return `${head}; ${winner} ${wonOn}, ${most}${EN_DASH}${least}.`;
      }
      return `${head}${
        !opts.quietOvertime && (view.decider === 'OT' || view.decider === '2OT') ? ' after overtime' : ''
      }${view.decider === 'FORFEIT' ? ' by forfeit' : ''}.`;
    }
    case 'unreported':
      return `${g.away.name} ${matchupJoiner(g)} ${g.home.name}: score not reported.`;
    case 'postponed':
      return `${g.away.name} ${matchupJoiner(g)} ${g.home.name}: postponed.`;
    case 'scheduled':
      return `${g.away.name} ${matchupJoiner(g)} ${g.home.name}: ${
        view.time ? `${view.time} PT` : 'time to be announced'
      }.`;
  }
}
