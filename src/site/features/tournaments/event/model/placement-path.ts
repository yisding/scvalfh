/**
 * Where each finishing place of a team's pool sends it: "If 2nd in Pool K: plays Pool L 2nd", with the team's place now
 * marked, and the games those games feed. Held by tests/site/features/tournaments/{event-model,winterescape-pages}.test.ts.
 */
import { ordinal } from '../../../../../core/words';
import type { FestivalGame } from '../../../../../domain/tournaments/event-file-schema';
import { placementNouns } from '../../../../../domain/tournaments/live-events';
import { whenET } from '../event-time';
import type { EventModel } from './event-model';
import { divisionHref, fieldName, gameAnchor } from './event-model';
import { finalLabel } from './placement-bracket';
import type { PlaceModel } from './pools';
import { placeOf, poolComplete } from './pools';
import { push } from './push';
import type { SideModel } from './sides';
import { sideAt, sidePlays, sidesOf } from './sides';

export interface PathGameModel {
  number: string;
  /** '1st-place final' (finalLabel). */
  label: string;
  /**
   * What stands before the opponent in "If 2nd in Pool K: … Pool L 2nd": the label and 'v' ('2nd-place final v'), or,
   * where the label only repeats the two places ('1st v 4th', the Winter Escape's), 'plays'.
   */
  lead: string;
  href: string;
  when: string;
  field: string;
  /** The other side of the game, as the bracket shows it. */
  opponent: SideModel;
  /** The team is in this game: TourneyMachine filled it, or the pool finished with the team at this place. */
  settled: boolean;
  /**
   * The placement games this one feeds (the Winter Escape's U12 B21 and B22, fed by B1's winner and loser), in game
   * order. Which of them the team plays is TourneyMachine's to say: none is read ahead from this game's score.
   */
  then: PathFedModel[];
}

/** A placement game fed by a path game's winner or loser. */
export interface PathFedModel {
  number: string;
  outcome: 'winner' | 'loser';
  /** 'with a win' / 'with a loss'. */
  outcomeWords: string;
  href: string;
  when: string;
  field: string;
  /** The other side of that game, as the bracket shows it. */
  opponent: SideModel;
  /** TourneyMachine named the team on the fed side. */
  settled: boolean;
}

export interface PathEntryModel {
  place: number;
  /** '2nd'. */
  placeWord: string;
  /** The team holds this place in the table now (or finished there), or shares it in a full tie (PlaceModel.first … last). */
  current: boolean;
  /** What marks a current entry: 'Now 2nd.', or 'Tied for 1st now.' across a full tie; null for the others. */
  nowWords: string | null;
  games: PathGameModel[];
}

export interface PlacementPathModel {
  poolName: string;
  poolComplete: boolean;
  /** The team's place now, once its pool has a result. */
  place: PlaceModel | null;
  /** One entry per place its pool feeds into a placement game, in place order. Empty: the pool feeds none. */
  entries: PathEntryModel[];
  bracketHref: string;
  /** The link's word: 'Finals', or the NITQ's 'Crossovers' (src/domain/tournaments/live-events.ts placementNouns). */
  placementTitle: string;
  /** The same games in a sentence: 'finals', 'crossovers', 'placement games'. */
  placementMany: string;
  /**
   * What settles a place the table leaves tied, as the event's rules say: 'the head-to-head result or a shoot-out';
   * where the organizer states no order (the Winter Escape), 'the order the event staff post'.
   */
  tieDecider: string;
}

/** The placement sides of the division that `game`'s winner or loser feeds, in game order. */
export function fedBy(m: EventModel, game: FestivalGame): { game: FestivalGame; side: 0 | 1 }[] {
  const out: { game: FestivalGame; side: 0 | 1 }[] = [];
  for (const g of m.placementOfDivision.get(game.divisionKey) ?? []) {
    g.sides.forEach((side, j) => {
      if (side.from?.game === game.number) out.push({ game: g, side: j as 0 | 1 });
    });
  }
  return out;
}

/**
 * "If 2nd in Pool K: plays Pool L 2nd · Sat 9:00 AM ET · Field 3", for every place of the team's pool that feeds a
 * placement game (a 4th place in a five-team pool can feed two). The team's place now is marked; once the pool is
 * complete or TourneyMachine fills the game, that game is `settled`.
 */
export function placementPath(m: EventModel, teamId: string): PlacementPathModel {
  const team = m.teamById.get(teamId)!;
  const division = m.divisionByKey.get(team.divisionKey)!;
  const pool = m.poolById.get(team.poolId)!;
  const place = placeOf(m, teamId);
  const complete = poolComplete(m, pool.id);
  const byPlace = new Map<number, PathGameModel[]>();
  for (const g of m.placementOfDivision.get(division.key) ?? []) {
    const sides = sidesOf(m, g);
    g.sides.forEach((side, i) => {
      if (side.source?.poolId !== pool.id) return;
      const own = sides[i];
      const settled = sidePlays(own) && own.team?.id === teamId;
      const opponent = sides[1 - i];
      push(byPlace, side.source.place, {
        number: g.number,
        label: finalLabel(g, m.event.placementWord),
        lead: m.event.placementWord === 'placement' ? 'plays' : `${finalLabel(g, m.event.placementWord)} v`,
        href: `${divisionHref(division.slug, m.base)}#${gameAnchor(g.number)}`,
        when: whenET(g.startUtc),
        field: fieldName(m, g.fieldId),
        // In a one-pool division both sides can draw on the team's own pool, and the slot it would play is one it
        // holds now ("If 1st: plays Pool F 2nd (now <itself>)"), provisionally or from the final table. It cannot
        // hold that place and play against it, and who would is unknown, so the slot is printed alone (its name too:
        // a resolved side carries the team's name there).
        opponent:
          opponent.team?.id === teamId
            ? { ...opponent, state: 'placeholder', team: null, name: opponent.slot ?? opponent.name }
            : opponent,
        settled,
        then: fedBy(m, g).map(({ game, side: j }) => ({
          number: game.number,
          outcome: game.sides[j].from!.outcome,
          outcomeWords: game.sides[j].from!.outcome === 'winner' ? 'with a win' : 'with a loss',
          href: `${divisionHref(division.slug, m.base)}#${gameAnchor(game.number)}`,
          when: whenET(game.startUtc),
          field: fieldName(m, game.fieldId),
          opponent: sideAt(m, game, (1 - j) as 0 | 1),
          settled: game.sides[j].teamId === teamId,
        })),
      });
    });
  }
  return {
    poolName: pool.name,
    poolComplete: complete,
    place,
    entries: [...byPlace.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([p, games]) => {
        const current = place !== null && p >= place.first && p <= place.last;
        const nowWords = !current ? null : place.tied ? `Tied for ${ordinal(place.first)} now.` : `Now ${ordinal(p)}.`;
        return { place: p, placeWord: ordinal(p), current, nowWords, games };
      }),
    bracketHref: `${divisionHref(division.slug, m.base)}#bracket`,
    placementTitle: placementNouns(m.event).title,
    placementMany: placementNouns(m.event).many,
    tieDecider: m.event.tiebreak === 'points' ? 'the order the event staff post' : 'the head-to-head result or a shoot-out',
  };
}
