/**
 * Every school, by slug: the seven tables put together and checked once at module load (a bad record fails at import,
 * as a bad data file does). Imports types only besides the tables, so lib/registry and src/catalog/teams/teams can read it without
 * a cycle.
 */

import { SLUG_PATTERN } from '../../../core/schema-primitives';
import type { TeamSlug } from '../../../model/ids';
import type { School } from '../school';
import { CCS_SCHOOLS } from './ccs';
import { NCS_SCHOOLS } from './ncs';
import { NS_SCHOOLS } from './ns';
import { SDS_SCHOOLS } from './sds';
import { SFS_SCHOOLS } from './sfs';
import { SS_SCHOOLS } from './ss';
import { VAL_SCHOOLS } from './val';

/** Every school, in table order: the CCS, the San Francisco Section, the NCS, the Northern, Southern and San Diego Sections, then the VAL's. */
export const SCHOOLS: readonly School[] = [...CCS_SCHOOLS, ...SFS_SCHOOLS, ...NCS_SCHOOLS, ...NS_SCHOOLS, ...SS_SCHOOLS, ...SDS_SCHOOLS, ...VAL_SCHOOLS];

/**
 * What must be true of a table, as a list of what is not (empty for a good one): one record per id and per slug, a
 * slug that is a URL segment, a MaxPreps path that is a school's root, and a whole street address with a two-letter
 * state and a five-digit ZIP.
 */
export function schoolTableProblems(schools: readonly School[]): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const slugs = new Set<string>();
  for (const s of schools) {
    if (ids.has(s.id)) problems.push(`${s.slug}: id ${s.id} is another school's too`);
    if (slugs.has(s.slug)) problems.push(`${s.slug}: slug listed twice`);
    ids.add(s.id);
    slugs.add(s.slug);
    if (!SLUG_PATTERN.test(s.slug)) problems.push(`${s.slug}: not a slug`);
    if (s.maxprepsPath !== null && !/^\/[a-z]{2}\/[^/]+\/[^/]+\/$/.test(s.maxprepsPath)) {
      problems.push(`${s.slug}: maxprepsPath ${s.maxprepsPath} is not a school's root (/ca/<city>/<school>/)`);
    }
    const a = s.address;
    if (a.street.trim() === '' || a.street !== a.street.trim()) problems.push(`${s.slug}: address has no street`);
    if (a.city.trim() === '' || a.city !== a.city.trim()) problems.push(`${s.slug}: address has no city`);
    if (!/^[A-Z]{2}$/.test(a.region)) problems.push(`${s.slug}: address region ${a.region} is not a two-letter state code`);
    if (!/^\d{5}$/.test(a.postalCode)) problems.push(`${s.slug}: address postalCode ${a.postalCode} is not a five-digit ZIP code`);
  }
  return problems;
}

const problems = schoolTableProblems(SCHOOLS);
if (problems.length) throw new Error(`src/catalog/schools/table: ${problems.join('; ')}`);

const BY_SLUG: ReadonlyMap<TeamSlug, School> = new Map(SCHOOLS.map((s) => [s.slug, s]));

/** The school with this slug, or undefined. */
export function findSchool(slug: TeamSlug): School | undefined {
  return BY_SLUG.get(slug);
}
