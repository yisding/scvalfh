/**
 * A division's crossovers as results, the winner first (DESIGN §74.4): the games between pool winners (1st v 1st), whose
 * two sides have already qualified, so that each decides only who won it, and the games a 2nd or 3rd qualifies by. A level
 * one went to a shoot-out TourneyMachine does not post, so it names no winner.
 * tests/site/features/tournaments/nitq-crossover-results.test.ts holds it.
 */
import { EN_DASH } from '../../../../../core/words';
import type { FestivalGame } from '../../../../../domain/tournaments/event-file-schema';
import { whenET } from '../event-time';
import type { EventModel } from './event-model';
import type { SideModel } from './sides';
import { isShootoutTie, sidesOf } from './sides';

export interface CrossoverResultModel {
  key: number;
  /** The winner first, once there is one; else the feed's order. */
  sides: [SideModel, SideModel];
  status: FestivalGame['status'];
  /** Whether its places are two pools', not one's. */
  betweenPools: boolean;
  /** '5–3', the first side's goals first; null until the game is final. */
  score: string | null;
  /** 'Sun 2:00 PM ET', for a game still to be played. */
  when: string | null;
  /** 'Shoot-out, result not posted', for a level one. */
  note: string | null;
}

export const SHOOTOUT_UNPOSTED = 'Shoot-out, result not posted';

function crossoverResult(m: EventModel, g: FestivalGame): CrossoverResultModel {
  const [a, b] = sidesOf(m, g);
  const flip = b.result === 'won';
  const final = g.status === 'final' && g.score !== null;
  return {
    key: g.key,
    sides: flip ? [b, a] : [a, b],
    status: g.status,
    betweenPools: new Set(g.sides.map((s) => s.source?.poolId)).size > 1,
    score: final ? (flip ? `${g.score![1]}${EN_DASH}${g.score![0]}` : `${g.score![0]}${EN_DASH}${g.score![1]}`) : null,
    when: final ? null : whenET(g.startUtc),
    note: isShootoutTie(m, g) ? SHOOTOUT_UNPOSTED : null,
  };
}

/** The division's 1st v 1st crossovers, in the order they are played. */
export const poolWinnerGames = (m: EventModel, divisionKey: number): CrossoverResultModel[] => gamesOfPlaces(m, divisionKey, [1, 1]);

/** The division's 2nd v 3rd crossovers, in the order they are played. */
export const secondsGames = (m: EventModel, divisionKey: number): CrossoverResultModel[] => gamesOfPlaces(m, divisionKey, [2, 3]);

function gamesOfPlaces(m: EventModel, divisionKey: number, [first, second]: readonly [number, number]): CrossoverResultModel[] {
  return (m.placementOfDivision.get(divisionKey) ?? [])
    .filter((g) => {
      const [a, b] = g.sides.map((s) => s.source?.place);
      return (a === first && b === second) || (a === second && b === first);
    })
    .sort((a, b) => a.startUtc.localeCompare(b.startUtc) || a.key - b.key)
    .map((g) => crossoverResult(m, g));
}

/**
 * A division's finals for 1st place, where an event plays finals: between the winners of two pools, or the 1st and 2nd
 * of one. [] elsewhere: a showcase's placement games and a qualifier's crossovers decide no such thing.
 */
export function firstPlaceFinals(m: EventModel, divisionKey: number): CrossoverResultModel[] {
  if (m.event.placementWord !== 'finals') return [];
  return (m.placementOfDivision.get(divisionKey) ?? [])
    .filter((g) => g.sides.some((s) => s.source?.place === 1) && g.sides.every((s) => s.source !== null && s.source.place <= 2))
    .sort((a, b) => a.startUtc.localeCompare(b.startUtc) || a.key - b.key)
    .map((g) => crossoverResult(m, g));
}

/** The crossover a team won, or null. */
export function wonCrossover(m: EventModel, teamId: string): CrossoverResultModel | null {
  for (const g of m.gamesOfTeam.get(teamId) ?? []) {
    if (g.kind !== 'placement') continue;
    const r = crossoverResult(m, g);
    if (r.sides[0].result === 'won' && r.sides[0].team?.id === teamId) return r;
  }
  return null;
}
