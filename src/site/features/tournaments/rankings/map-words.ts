import { ordinal } from '../../../../core/words';
import type { RankingView } from '../../../../domain/club-rating/rankings-schema';

/**
 * What /rankings calls its views and a likely range (DESIGN §78), the same in the rows, the status line and over the map.
 * The map's own sentences are map-headline.ts's, which the browser loads with the map.
 */

export type RankingAge = Extract<RankingView, 'u14' | 'u16' | 'u19'>;

/** Whether a view is one group of its own, an age or a division: the other two place a club from several. */
export const isAge = <V extends string>(view: V): view is V & RankingAge => view !== 'overall' && view !== 'hs';

/** A view's name on its button and in a table. */
export const LABEL: Record<RankingView, string> = { overall: 'Overall', hs: 'HS ages', u14: 'U-14', u16: 'U-16', u19: 'U-19' };

/** The whole map: in the state select, on the way back to it from a state, and in the status line. */
export const EVERYWHERE = 'US and Canada';

/** 'overall', 'at high school ages', 'at U-14'. */
export function at(view: RankingView): string {
  if (view === 'overall') return 'overall';
  return view === 'hs' ? 'at high school ages' : `at ${LABEL[view]}`;
}

/** '33rd to 72nd', or one place when both ends are the same. */
export const places = ([low, high]: readonly [number, number]): string =>
  low === high ? ordinal(low) : `${ordinal(low)} to ${ordinal(high)}`;
