/**
 * A school's campus address, by team slug: the one place it is read from. The game pages' WHERE line and every
 * Directions link (src/store/season/venue.ts) and a league final's fixed site (LeagueConfig postseason `finalSite.slug`)
 * all come here. The address is written in the school's record in the school table (src/catalog/schools/table/,
 * src/catalog/schools/school.ts says where each came from), once for every sport. It is not a field of `Team`, because the
 * snapshot stores the registry's teams and a school's address is not fetched data.
 *
 * No script writes the table: a new registry school needs its record added by hand, and its registry file fails
 * at import until it has one (src/catalog/teams/registry/seed.ts `teamSeeds`). This module imports neither src/catalog/teams/teams nor
 * src/catalog/leagues/leagues, so src/catalog/teams/teams can read it without a cycle.
 */

import type { StreetAddress } from '../../model/game';
import type { TeamSlug } from '../../model/ids';
import { SCHOOLS, findSchool } from './table';

/** Every school's campus address, by slug: every sport's schools, so a build's registry is a subset of the keys. */
export const SCHOOL_ADDRESSES: Readonly<Record<TeamSlug, StreetAddress>> = Object.fromEntries(SCHOOLS.map((s) => [s.slug, s.address]));

/** A school's campus address. Every registry team has one: a team is built from its school's record. */
export function schoolAddress(slug: TeamSlug): StreetAddress {
  const school = findSchool(slug);
  if (!school) throw new Error(`src/catalog/schools/table: no record for ${slug}`);
  return school.address;
}
