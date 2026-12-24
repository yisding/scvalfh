/**
 * A place in a table: spoken, shared, and as a mark.
 */

import { EM_DASH, ordinal } from '../../core/words';

/** The rank cell: '1st', or an em dash for a team with no reported results (DESIGN §8). */
export function ordinalPlace(place: number, hasResults = true): string {
  return hasResults ? ordinal(place) : EM_DASH;
}

/**
 * A place in words, as a sentence or a screen reader says it: '7th', or 'tied for 7th' for a
 * shared place (a level place the league's tiebreakers do not settle).
 */
export function placeWords(place: number, shared: boolean): string {
  return shared ? `tied for ${ordinal(place)}` : ordinal(place);
}

/**
 * A place as the eye reads it, in the site's two notations: a table cell's `7` / `T7`, and a
 * pill's or a tile's `7th` / `T-7th`. The spoken form is always `placeWords`.
 */
export function placeMark(place: number, shared: boolean, form: 'table' | 'pill'): string {
  if (form === 'table') return shared ? `T${place}` : String(place);
  return shared ? `T-${ordinal(place)}` : ordinal(place);
}
