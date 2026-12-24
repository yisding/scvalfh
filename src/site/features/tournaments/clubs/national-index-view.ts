/**
 * The view of /national-clubs (DESIGN §59, §74.3): every club of the national club registry with a team at a tournament
 * this site has pages for, California's first, then by state, each with its town and the words a search finds it by.
 *
 * The builder takes the pages, the registry's clubs and the site clubs' regions, so the tests feed it their own.
 */

import { compareNames } from '../../../../core/name-order';
import { nationalClubPath, type NationalClubPage } from '../../../../domain/club-rating/national-club-teams';
import type { NationalClub } from '../../../../domain/tournaments/national-clubs-schema';
import { otherNameWords } from './club-find';
import { stateName } from './states';

export interface NationalClubRow {
  slug: string;
  name: string;
  href: string;
  /** Its town or region, as its page has it ('Encinitas, Calif.', 'San Diego'), else null. */
  region: string | null;
  /** 'Joint squad of RUSH and VCRD', for a joint squad. */
  note: string | null;
  /** Words of the other names its teams play under ('fdl'), its programs' among them, for the search. */
  find: string;
}

export interface NationalClubGroup {
  /** The group's anchor: 'california', 'state-pa', 'no-state'. */
  id: string;
  heading: string;
  rows: NationalClubRow[];
}

export interface NationalIndexView {
  groups: NationalClubGroup[];
  clubs: number;
}

/**
 * Whether a club is a California one as the registry has it: its state, its flag, or its page among this site's clubs
 * (all Californian).
 */
export function isCaliforniaClub(c: Pick<NationalClub, 'state' | 'california' | 'siteClub'>): boolean {
  return c.state === 'CA' || c.california === true || c.siteClub !== undefined;
}

/** 'Joint squad of RUSH and Ventura County Red Devils (VCRD)'; null for a club that is no joint squad. */
function squadNote(club: NationalClub, nameOf: (slug: string) => string): string | null {
  if (!club.joint) return null;
  const names = club.joint.members.map(nameOf);
  return `Joint squad of ${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/**
 * California's clubs first, then each state A to Z by its name, then the clubs the registry gives no state, each
 * group A to Z by club name.
 */
export function buildNationalIndex(pages: readonly NationalClubPage[], clubs: readonly NationalClub[], siteRegionOf: (slug: string) => string | null): NationalIndexView {
  const nameOf = (slug: string) => clubs.find((c) => c.slug === slug)?.name ?? slug;
  const namesOf = (c: NationalClub) => [...c.match, ...(c.usafh ?? []), ...(c.ratingName ? [c.ratingName] : [])];
  const byName = (a: NationalClubRow, b: NationalClubRow) => compareNames(a.name, b.name) || a.slug.localeCompare(b.slug);
  const groups = new Map<string, NationalClubGroup>();
  for (const p of pages) {
    const c = p.club;
    const region = c.region ?? siteRegionOf(c.slug);
    const programs = clubs.filter((x) => x.programOf === c.slug).flatMap((x) => [x.name, ...namesOf(x)]);
    const id = isCaliforniaClub(c) ? 'california' : c.state ? `state-${c.state.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : 'no-state';
    const heading = id === 'california' ? 'California' : c.state ? stateName(c.state) : 'No state listed';
    if (!groups.has(id)) groups.set(id, { id, heading, rows: [] });
    groups.get(id)!.rows.push({
      slug: c.slug,
      name: c.name,
      href: nationalClubPath(c.slug),
      region,
      note: squadNote(c, nameOf),
      find: otherNameWords(`${c.name} ${region ?? ''}`, [...namesOf(c), ...programs]),
    });
  }
  const all = [...groups.values()];
  for (const g of all) g.rows.sort(byName);
  const rank = (g: NationalClubGroup) => (g.id === 'california' ? 0 : g.id === 'no-state' ? 2 : 1);
  all.sort((a, b) => rank(a) - rank(b) || a.heading.localeCompare(b.heading));
  return { groups: all, clubs: pages.length };
}
