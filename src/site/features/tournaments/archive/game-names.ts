/**
 * What each game of an archived division is called (DESIGN §74.2): a knockout round and the places a game was for, as
 * src/domain/tournaments/knockout.ts works them out; a crossover by the pool places that met ("1st v 1st"); else what
 * the source prints. TourneyMachine's own label for all of them is a number ("B43"), which says nothing.
 */
import { ordinal } from '../../../../core/words';
import type { KnockoutGame, KnockoutTree } from '../../../../domain/tournaments/knockout';
import type { PastDivision, PastGame } from '../../../../domain/tournaments/past-results-schema';
import { isForfeit, placesMet, poolTitle, roundName } from './team-results';

/** A round as a column's heading: 'Final', 'Semifinals', 'Round of 16'. */
export function roundHeading(round: number, tree: KnockoutTree | null): string {
  return round === 1 || round === 2 ? `${roundName(round, tree)}s` : roundName(round, tree);
}

/** '3rd-place game', '5th to 8th place'. */
export function spanName([first, last]: readonly [number, number]): string {
  return last === first + 1 ? `${ordinal(first)}-place game` : `${ordinal(first)} to ${ordinal(last)} place`;
}

function stageWords(g: PastGame): string {
  // A forfeit's label ends in the word ("Pool A, forfeit", or "Forfeit" alone), which every line says beside the game.
  const printed = isForfeit(g) ? g.label!.replace(/,?\s*forfeit$/i, '') || null : g.label;
  // 'Semi-final 2' and 'Semi Final 1' are the site's 'Semifinal'.
  const label = printed?.replace(/\b(semi|quarter)[- ]final/gi, (_, round: string) => `${round.charAt(0).toUpperCase()}${round.slice(1).toLowerCase()}final`) ?? null;
  switch (g.stage) {
    case 'pool':
      // The label repeats the pool. A name that does not say it is one ("Bravery") reads as a pool's under the pool's own
      // heading alone.
      return g.pool && /^pool\b/i.test(poolTitle(g.pool)) ? poolTitle(g.pool) : 'Pool game';
    case 'crossover':
      // The label is usually "Crossover" itself ("Crossover 1" too): "Crossover, Crossover" would say it twice.
      return !label || /^crossover\b/i.test(label) ? (label ?? 'Crossover') : `Crossover, ${label}`;
    case 'bracket':
      return label ?? 'After pool play';
    case 'final':
      return label ?? 'Final';
    case 'placement':
      return label ?? 'Placement game';
    case 'league':
      return label ?? 'League game';
    default:
      return label ?? 'Game';
  }
}

/** What a game was: 'Semifinal', '5th-place game', '1st v 1st', 'Pool C'. */
export function gameName(d: Pick<PastDivision, 'pools'>, g: PastGame, k: KnockoutGame | undefined, tree: KnockoutTree | null): string {
  if (k?.round !== null && k?.round !== undefined) return roundName(k.round, tree);
  if (k?.span) return spanName(k.span);
  if (k && g.label === null) return placesMet(d, g) ?? stageWords(g);
  return stageWords(g);
}
