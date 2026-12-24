/**
 * A win-loss record, printed and spoken, the way this build's sport keeps one. Client-safe.
 */

import { SPORT_HAS_NO_TIES } from '../../catalog/sports/deciders';
import { plural } from '../../core/words';
import type { Record3 } from '../../model/game';

/**
 * 'W-L-T', e.g. '4-1-0'; 'W-L' ('4-1') in a sport with no ties. A tie that a source records anyway is never
 * hidden: the record then prints all three numbers.
 */
export function recordString(r: Record3 | { w: number; l: number; t: number }): string {
  // Written as one template so the client bundles stay at their budget (/teams' first-load JS is within bytes of it).
  return `${r.w}-${r.l}${SPORT_HAS_NO_TIES && !r.t ? '' : `-${r.t}`}`;
}

/**
 * '5 wins, 1 loss, 0 ties' — the record in words, for a screen-reader label. '4-1-0' read aloud
 * is "four minus one minus zero" in some voices and a date in others; the words are unambiguous.
 */
export function recordWords(r: Record3 | { w: number; l: number; t: number }): string {
  return `${plural(r.w, 'win')}, ${plural(r.l, 'loss', 'losses')}${SPORT_HAS_NO_TIES && !r.t ? '' : `, ${plural(r.t, 'tie')}`}`;
}
