/**
 * A street address on one line, as every page prints it. Which address a game has is src/store/season/venue.ts'.
 */

import type { StreetAddress } from '../../model/game';

/** The one-line form the pages print: "575 W. Fremont Avenue, Sunnyvale, CA 94087". */
export function addressLine(a: StreetAddress): string {
  return `${a.street}, ${a.city}, ${a.region} ${a.postalCode}`;
}
