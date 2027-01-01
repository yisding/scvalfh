/**
 * The two sides of a game: who plays, who holds the place now, or the slot alone, by how far the source pool has got. A
 * placement game level at the end is "Shoot-out, result not posted" with no winner where the event's rules send it to one (regs
 * D.4): the feed has no shoot-out field. An event read from TourneyMachine's pages may say how a game was settled
 * (`settledBy`). Held by tests/site/features/tournaments/event-model.test.ts.
 */
import { ordinal } from '../../../../../core/words';
import type { FestivalGame } from '../../../../../domain/tournaments/event-file-schema';
import type { EventModel, TeamRef } from './event-model';
import { teamRef } from './event-model';
import { poolComplete, poolHasResults, tieAt } from './pools';

/**
 * Where a side of a game stands:
 * - `team`: a pool game's team, or a placement side TourneyMachine has filled;
 * - `pool-complete`: an unfilled placement side whose source pool has played every game, with one team alone at
 *   that place in the final pool table (no full tie with a neighbour: tieAt);
 * - `provisional`: the source pool is under way, or finished with that place tied: the team TourneyMachine lists
 *   there NOW, which can still change (a tie goes to a head-to-head result or a shoot-out the feed lacks);
 * - `placeholder`: the source pool has no result yet: only the slot.
 */
export type SideState = 'team' | 'pool-complete' | 'provisional' | 'placeholder';

export interface SideModel {
  state: SideState;
  /** The team that plays (`team`, `pool-complete`), or that holds the place now (`provisional`). */
  team: TeamRef | null;
  /** A placement side's slot: 'Pool R 1st'; null for a pool game. */
  slot: string | null;
  /** What a line prints first: the team's name, else the slot. */
  name: string;
  /**
   * The score figure for a live or final game (a live game's shows only as its "Live" does: live-window.ts); undefined
   * when there is none to print.
   */
  score?: string;
  result: 'won' | 'lost' | null;
}

export function slotLabel(m: EventModel, source: { poolId: string; place: number }): string {
  return `${m.poolById.get(source.poolId)!.name} ${ordinal(source.place)}`;
}

/** A side fed by another placement game (FestivalSide.from): 'Winner of B1', 'Loser of B2'. */
export function fedLabel(from: { game: string; outcome: 'winner' | 'loser' }): string {
  return `${from.outcome === 'winner' ? 'Winner' : 'Loser'} of ${from.game}`;
}

export function sideAt(m: EventModel, game: FestivalGame, i: 0 | 1): SideModel {
  const side = game.sides[i];
  // A side with no pool place behind it still has a slot to print until a team is named: the game that feeds it, or
  // (label-only: "U12 5th Place") TourneyMachine's own words.
  const slot = side.source ? slotLabel(m, side.source) : side.from ? fedLabel(side.from) : side.labelOnly && !side.teamId ? side.label : null;
  const scored = game.score !== null && game.status !== 'scheduled';
  const score = scored ? String(game.score![i]) : undefined;
  let result: SideModel['result'] = null;
  if (game.status === 'final' && game.score && game.score[0] !== game.score[1]) {
    const mine = game.score[i];
    const theirs = game.score[1 - i];
    result = mine > theirs ? 'won' : 'lost';
  }
  if (side.teamId) {
    const team = teamRef(m, side.teamId);
    return { state: 'team', team, slot, name: team.name, score, result };
  }
  if (!side.source) {
    // A pool game always names its teams (the schema). A placement side with no pool place is fed by another game or
    // is its label alone: only the slot, until TourneyMachine names the team (a feeding game's result is not read
    // ahead of it: a level one is settled in a way the pages do not post).
    return { state: 'placeholder', team: null, slot, name: slot ?? side.label, score, result };
  }
  const pool = m.poolById.get(side.source.poolId)!;
  const holder = pool.teamIds[side.source.place - 1];
  // A complete pool settles the side only when its holder is alone at the place: a full tie is listed
  // alphabetically (tieAt), so that team is shown as "Now: …" until the event staff fill the side.
  if (poolComplete(m, pool.id) && holder && !tieAt(m, pool, side.source.place).tied) {
    const team = teamRef(m, holder);
    return { state: 'pool-complete', team, slot, name: team.name, score, result };
  }
  if (poolHasResults(m, pool.id) && holder) {
    return { state: 'provisional', team: teamRef(m, holder), slot, name: slot!, score, result };
  }
  return { state: 'placeholder', team: null, slot, name: slot!, score, result };
}

export function sidesOf(m: EventModel, game: FestivalGame): [SideModel, SideModel] {
  return [sideAt(m, game, 0), sideAt(m, game, 1)];
}

/**
 * A game level at the end whose shoot-out's winner is not posted: one whose scorer noted the shoot-out alone, or a
 * placement game at an event whose rules send it to one (`placementTie`, regs D.4).
 * The Winter Escape's packet says nothing of a level placement game, so its row shows the level score, no winner, and no
 * word of how it is settled.
 */
export function isShootoutTie(m: EventModel, game: FestivalGame): boolean {
  return (
    game.status === 'final' &&
    game.score !== null &&
    game.score[0] === game.score[1] &&
    (game.settledBy === 'shoot-out' || (m.event.placementTie === 'shoot-out' && game.kind === 'placement'))
  );
}

/** What a game that ended level and went to a shoot-out says. */
export const SHOOTOUT_WORDS = 'Shoot-out, result not posted';

/**
 * What a game's line adds to its score, in the archive's words (archive/result-line.ts): how the game was settled, or that
 * an event now over never posted it; null for any other.
 */
export function resultNote(m: EventModel, game: FestivalGame): string | null {
  if (m.over && game.status === 'scheduled') return 'No score posted';
  if (game.settledBy === 'forfeit') return 'Forfeit';
  if (isShootoutTie(m, game)) return SHOOTOUT_WORDS;
  return game.settledBy === 'shoot-out' ? 'Won on a shoot-out' : null;
}

/** The side is the team that plays: TourneyMachine named it, or a final pool table put it alone at the place. */
export function sidePlays(side: SideModel): boolean {
  return side.state === 'team' || side.state === 'pool-complete';
}

/**
 * Every team slug a game names or (filled from a complete pool, the place untied) will name: the "Only my teams"
 * filter's hook. A tied place is `provisional`, so its alphabetical first team is not filed under the game.
 */
export function gameTeamSlugs(sides: readonly SideModel[]): string[] {
  return sides.filter(sidePlays).map((s) => s.team!.slug);
}

/** The ids of the teams that play `game`, in side order (gamesOfTeam's index, a club's schedule). */
export function playingTeamIds(m: EventModel, game: FestivalGame): string[] {
  return sidesOf(m, game)
    .filter(sidePlays)
    .map((s) => s.team!.id);
}

/** 'v Pool R 1st' / 'v Texas Pride Red': the opponent as one plain phrase (cards, summaries). */
export function opponentWords(side: SideModel): string {
  if (side.state === 'provisional') return `${side.slot} (now ${side.team!.name})`;
  return side.name;
}
