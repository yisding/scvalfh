/**
 * A club's overall place (DESIGN §78): the mean, over the age groups it is ranked in, of how far it stands above the clubs
 * ranked in all of them, in those clubs' spreads. Pure.
 *
 * Each age group weighs the same, though its ratings spread wider at one than at another, and an age group a club is not
 * ranked in is left out: neither guessed nor held against it. The yardstick is the clubs ranked in every age group of the
 * view, so that each age group is measured against the same clubs, whoever else is ranked there.
 */

import { RATING_AGES, type GameRole, type RatingAge } from '../../domain/club-rating/rated-event';
import type { RatedGame } from './games';
import type { Resolver } from './identity';
import type { AgeRatings } from './rank-draws';

/** The two lists over several age groups: every one, of which a club needs two, and the high school ages, which it needs both of. */
export const OVERALL_AGES = { overall: RATING_AGES, hs: ['u16', 'u19'] } as const satisfies Record<string, readonly RatingAge[]>;
export type OverallView = keyof typeof OVERALL_AGES;

/** Age groups a club must be ranked in to have a place over several. */
export const MIN_AGES = 2;

/** Clubs the yardstick needs: a spread of fewer measures nothing, and of one alone is 0. */
export const MIN_YARDSTICK = 3;

const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Club → what it is placed by, over `ages`. The figure is in goals, its zero the average of the yardstick's clubs: it
 * orders the list and is never shown, since an age group's own goals start from another zero. Nobody has one while the
 * yardstick has under MIN_YARDSTICK clubs, or no spread at an age group: a season's first events.
 */
export function overallRatings(ratings: AgeRatings, ages: readonly RatingAge[]): Map<string, number> {
  const yardstick = [...ratings[ages[0]!].keys()].filter((club) => ages.every((age) => ratings[age].has(club)));
  const norms = ages.map((age) => {
    const values = yardstick.map((club) => ratings[age].get(club)!);
    const middle = mean(values);
    return { age, middle, spread: Math.sqrt(mean(values.map((x) => (x - middle) ** 2))) };
  });
  if (yardstick.length < MIN_YARDSTICK || norms.some((n) => n.spread === 0)) return new Map();
  const goals = mean(norms.map((n) => n.spread));
  const out = new Map<string, number>();
  for (const club of new Set(ages.flatMap((age) => [...ratings[age].keys()]))) {
    const stands = norms.flatMap(({ age, middle, spread }) => {
      const rating = ratings[age].get(club);
      return rating === undefined ? [] : [(rating - middle) / spread];
    });
    if (stands.length >= MIN_AGES) out.set(club, goals * mean(stands));
  }
  return out;
}

/** Club → its place, 1 the best; a tie goes by slug, so a rebuild is identical. Throws on a figure that is no number, which would sort by slug unseen. */
export function placesOf(overall: ReadonlyMap<string, number>): Map<string, number> {
  for (const [club, figure] of overall) if (!Number.isFinite(figure)) throw new Error(`club rating: ${club} is placed by ${figure}`);
  return new Map([...overall].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([club], i) => [club, i + 1]));
}

/** The kinds of game that say nothing of a club outdoors: an indoor score is not the same game. */
const INDOORS: ReadonlySet<GameRole> = new Set(['indoor', 'festival', 'coed']);

/** The clubs with a game outdoors among `games`, 7v7 ones counted. */
export function clubsOutdoors(games: readonly RatedGame[], resolver: Resolver): Set<string> {
  return new Set(games.filter((g) => !INDOORS.has(g.role)).flatMap((g) => g.teams.flatMap((t) => resolver.resolve(t).club ?? [])));
}

/** Club → its place over a view's age groups, among those that have played `outdoors`: the others stay in the yardstick. */
export function overallPlaces(ratings: AgeRatings, view: OverallView, outdoors: ReadonlySet<string>): Map<string, number> {
  return placesOf(new Map([...overallRatings(ratings, OVERALL_AGES[view])].filter(([club]) => outdoors.has(club))));
}

/** Club → its place in each draw, over a view's age groups: a draw's age groups are one draw, and its yardstick is worked out afresh. */
export function overallRanksIn(drawn: Iterable<AgeRatings>, view: OverallView, outdoors: ReadonlySet<string>): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const ratings of drawn) for (const [club, place] of overallPlaces(ratings, view, outdoors)) (out.get(club) ?? out.set(club, []).get(club)!).push(place);
  return out;
}
