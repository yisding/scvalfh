/**
 * The teams of a San Diego Section division, and the numbered place each fills, as the hand-entered bracket file gives
 * them.
 */

import type { TeamSlug } from '../../model/ids';
import type { SdsBracketsDivision } from './sds-brackets-schema';

/** Every team in a division's bracket: its placed teams and both play-in teams. */
export function sdsDivisionTeams(div: SdsBracketsDivision): TeamSlug[] {
  return [...div.seeds.map((s) => s.slug), ...(div.playIn ? [div.playIn.home, div.playIn.away] : [])];
}

/** A team's numbered place in its division (a play-in team's is the place it plays for), or null. */
export function sdsPlaceOf(div: SdsBracketsDivision, slug: TeamSlug): number | null {
  const placed = div.seeds.find((s) => s.slug === slug);
  if (placed) return placed.seed;
  if (div.playIn && (div.playIn.home === slug || div.playIn.away === slug)) return div.playIn.forSeed;
  return null;
}
