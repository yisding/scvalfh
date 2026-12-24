/**
 * Step 6 of a final's result: who won, how it ended, how sure the record is and what it rests on. The first case that
 * fits decides: a forfeit; a cited correction; a score the sources agreed on; a level score settled after play, by what
 * is known of the tiebreak; and an ordinary score, with what another source says against it.
 */

import { SPORT } from '../../catalog/sports/current';
import { numberWord } from '../../core/words';
import type { Game, GameResult } from '../../model/game';
import { sideOutcome } from '../games/score';
import { boxGoals } from './box-evidence';
import type { Pair } from './other-scores';
import { excessOver, otherScores, readExcess } from './other-scores';
import { shootoutRuleSectionOf } from './section-rule';

const listOf = (items: readonly string[]): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const pairText = (p: Pair, winner: 'home' | 'away' | null): string =>
  winner === 'away' ? `${p.away}-${p.home}` : `${p.home}-${p.away}`;

/**
 * The recorded result of a final with both scores; null for any other game. Reads only the game (its
 * score, flags, decider, tally and provenance) and the section rule that reaches it.
 */
export function resolveResult(game: Game): GameResult | null {
  if (game.status !== 'final' || game.home.score === null || game.away.score === null) return null;
  const outcome = sideOutcome(game, 'home');
  const winner: GameResult['winner'] = outcome === 'W' ? 'home' : outcome === 'L' ? 'away' : null;
  const p = game.provenance;
  const others = otherScores(game);
  const winnerName = winner ? game[winner].name : null;
  /**
   * Another source that gives the win to the other side, or a win where this is a tie, or a tie where this is a win.
   */
  const dissent = others.find((o) => {
    const theirs = o.score.home > o.score.away ? 'home' : o.score.home < o.score.away ? 'away' : null;
    // A level second score says nothing against a win settled after a level score.
    return theirs !== winner && !(theirs === null && game.decider === 'SO');
  });
  const disputed = (ending: GameResult['ending']): GameResult | null =>
    dissent
      ? {
          winner,
          ending,
          certainty: 'disputed',
          basis: `another source, ${dissent.name}, records ${game.home.name} ${dissent.score.home}, ${game.away.name} ${dissent.score.away}: a different outcome, with nothing else to settle it, so MaxPreps’ score stands`,
        }
      : null;

  if ((game.isForfeit || game.decider === 'FORFEIT') && !p.resultCorrection) {
    return { winner, ending: 'forfeit', certainty: 'reported', basis: 'MaxPreps records a forfeit' };
  }

  if (p.resultCorrection) {
    const ending = game.isForfeit ? 'forfeit' : game.shootout || game.decider === 'SO' ? 'shootout' : game.otPeriods > 0 ? 'overtime' : 'regulation';
    return { winner, ending, certainty: p.resultCorrection.certainty ?? 'confirmed', basis: p.resultCorrection.source };
  }

  if (p.adjudicated) {
    const was = p.adjudicated.maxpreps;
    return {
      winner,
      ending: game.otPeriods > 0 ? 'overtime' : 'regulation',
      certainty: 'inferred',
      basis: `${numberWord(p.adjudicated.by.length)} sources agree on ${game.home.name} ${game.home.score}, ${game.away.name} ${game.away.score} (${listOf(p.adjudicated.by)}); MaxPreps lists ${game.home.name} ${was.home}, ${game.away.name} ${was.away}, and nothing else supports that`,
    };
  }

  if (game.decider === 'SO') {
    const level = game.home.score;
    if (game.shootout) {
      if (p.shootoutSource) {
        const from = p.shootoutSource.source === 'sblive' ? 'si.com' : 'cifsshome.org';
        return {
          winner,
          ending: 'shootout',
          certainty: 'inferred',
          basis: `MaxPreps lists ${level}-${level} and marks ${winnerName} the winner; ${from} records ${pairText(p.shootoutSource.score, winner)}, the level score with the tally added`,
        };
      }
      return {
        winner,
        ending: 'shootout',
        certainty: 'confirmed',
        basis: p.scores === 'cifsds-sheet' || p.sectionSheet ? 'the San Diego Section’s bracket sheet gives the tally' : 'a tally is recorded',
      };
    }
    if (p.scores === 'cifsds-sheet') {
      return { winner, ending: 'shootout', certainty: 'confirmed', basis: 'the San Diego Section’s bracket sheet marks a shootout and gives no tally' };
    }
    const credited = winner
      ? others.filter((o) => readExcess(excessOver(level, o.score, winner)) === 'credited-goal')
      : [];
    if (credited.length > 0) {
      const names = credited.map((o) => o.name).join(' and ');
      return {
        winner,
        ending: 'shootout',
        certainty: 'confirmed',
        basis: `MaxPreps lists ${level}-${level} and marks ${winnerName} the winner; ${names} ${credited.length === 1 ? 'records' : 'record'} ${level + 1}-${level}, the level score with the one goal a shootout winner is credited`,
      };
    }
    const contested = disputed('unstated');
    if (contested) return contested;
    const section = shootoutRuleSectionOf(game);
    if (section?.shootout?.inference === 'verified') {
      return { winner, ending: 'shootout', certainty: 'inferred', basis: `MaxPreps marks the winner of a level score, and ${section.shootout.citation}` };
    }
    // Both teams' box scores total the level score: the game WAS level in play, so the marked win came after it,
    // and the sport has one way to break a level score.
    const box = boxGoals(game);
    if (SPORT.scoring.tiebreak && box.home.length > 0 && box.away.length > 0 && [...box.home, ...box.away].every((n) => n === level)) {
      return {
        winner,
        ending: 'shootout',
        certainty: 'inferred',
        basis: `MaxPreps lists ${level}-${level} and marks ${winnerName} the winner, and both teams’ box scores have ${level} ${level === 1 ? SPORT.scoring.unit : SPORT.scoring.units} each, so the game was level in play and was settled after it; no source gives the tally`,
      };
    }
    const unclear = winner ? others.find((o) => readExcess(excessOver(level, o.score, winner)) === 'unclear') : undefined;
    return {
      winner,
      ending: 'unstated',
      certainty: 'reported',
      basis: unclear
        ? `MaxPreps lists ${level}-${level} and marks ${winnerName} the winner; ${unclear.name} records ${pairText(unclear.score, winner)}, which may be a tally or another score`
        : `MaxPreps lists ${level}-${level} and marks ${winnerName} the winner, and no source says how the level score was broken`,
    };
  }

  const ending = game.otPeriods > 0 ? 'overtime' : 'regulation';
  if (dissent && !p.backfill && !p.resultConflict) {
    // One source against MaxPreps: a box score that has MaxPreps' figure where they differ settles it for MaxPreps.
    const box = boxGoals(game);
    const backed = (['home', 'away'] as const).some(
      (side) => dissent.score[side] !== game[side].score && box[side].some((n) => n === game[side].score),
    );
    if (backed) {
      return {
        winner,
        ending,
        certainty: 'confirmed',
        basis: `a box score agrees with MaxPreps’ ${game.home.name} ${game.home.score}, ${game.away.name} ${game.away.score}; another source, ${dissent.name}, records ${dissent.score.home}-${dissent.score.away}`,
      };
    }
  }
  if (p.backfill) return { winner, ending, certainty: 'reported', basis: 'the score is si.com’s' };
  if (p.resultConflict) return { winner, ending, certainty: 'disputed', basis: 'MaxPreps’ own result flags contradict its score, or its two team feeds disagree; the published score stands' };
  return disputed(ending) ?? { winner, ending, certainty: 'reported' };
}
