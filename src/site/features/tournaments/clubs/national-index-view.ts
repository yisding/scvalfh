/**
 * The view of /national-clubs (DESIGN §59, §74.3): every club of the national club registry with a team at a tournament
 * this site has pages for, California's first, then by state, each with its town and the words a search finds it by.
 *
 * The builder takes the pages, the registry's clubs and this site's, so the tests feed it their own.
 */

import { compareNames } from '../../../../core/name-order';
import { nationalClubPath, type NationalClubPage } from '../../../../domain/club-rating/national-club-teams';
import { isCaliforniaClub } from '../../../../domain/tournaments/national-club-registry';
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
  /** The clubs of /clubs with no team at these tournaments, which the search finds too. */
  elsewhere: Array<{ name: string; href: string; town: string | null }>;
}

/** A club of /clubs: the page of its own it has there, its town and the region it is listed under. */
export interface SiteClubPlace {
  slug: string;
  name: string;
  town: string | null;
  region: string;
}

/** 'Joint squad of RUSH and Ventura County Red Devils (VCRD)'; null for a club that is no joint squad. */
function squadNote(club: NationalClub, nameOf: (slug: string) => string): string | null {
  if (!club.joint) return null;
  const names = club.joint.members.map(nameOf);
  return `Joint squad of ${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/**
 * California's clubs first, then each state A to Z by its name, then the clubs the registry gives no state, each
 * group A to Z by club name. `site`: the clubs of /clubs, and which of them a registry club is.
 */
export function buildNationalIndex(
  pages: readonly NationalClubPage[],
  clubs: readonly NationalClub[],
  site: { clubs: readonly SiteClubPlace[]; of: ReadonlyMap<string, string> },
): NationalIndexView {
  const siteClub = (slug: string) => site.clubs.find((c) => c.slug === site.of.get(slug));
  const nameOf = (slug: string) => clubs.find((c) => c.slug === slug)?.name ?? slug;
  const namesOf = (c: NationalClub) => [...c.match, ...(c.usafh ?? []), ...(c.ratingName ? [c.ratingName] : [])];
  const byName = (a: NationalClubRow, b: NationalClubRow) => compareNames(a.name, b.name) || a.slug.localeCompare(b.slug);
  const groups = new Map<string, NationalClubGroup>();
  for (const p of pages) {
    const c = p.club;
    const own = siteClub(c.slug);
    const region = c.region ?? own?.region ?? null;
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
      find: otherNameWords(`${c.name} ${region ?? ''}`, [...namesOf(c), ...programs, own?.town ?? '']),
    });
  }
  const all = [...groups.values()];
  for (const g of all) g.rows.sort(byName);
  const rank = (g: NationalClubGroup) => (g.id === 'california' ? 0 : g.id === 'no-state' ? 2 : 1);
  all.sort((a, b) => rank(a) - rank(b) || a.heading.localeCompare(b.heading));
  const listed = new Set(pages.map((p) => site.of.get(p.club.slug)));
  const elsewhere = site.clubs.filter((c) => !listed.has(c.slug)).map((c) => ({ name: c.name, href: `/clubs/${c.slug}`, town: c.town }));
  return { groups: all, clubs: pages.length, elsewhere: elsewhere.sort((a, b) => compareNames(a.name, b.name)) };
}
