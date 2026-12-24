/**
 * A division's crossovers as results, the winner first (DESIGN §71.4): the games between pool winners (1st v 1st), whose
 * two sides have already qualified, so that each decides only who won it, and the game a 2nd or 3rd qualified by. A level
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
    score: final ? (flip ? `${g.score![1]}${EN_DASH}${g.score![0]}` : `${g.score![0]}${EN_DASH}${g.score![1]}`) : null,
    when: final ? null : whenET(g.startUtc),
    note: isShootoutTie(m, g) ? SHOOTOUT_UNPOSTED : null,
  };
}

/** The division's 1st v 1st crossovers, in the order they are played. */
export function poolWinnerGames(m: EventModel, divisionKey: number): CrossoverResultModel[] {
  return (m.placementOfDivision.get(divisionKey) ?? [])
    .filter((g) => g.sides.every((s) => s.source?.place === 1))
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
