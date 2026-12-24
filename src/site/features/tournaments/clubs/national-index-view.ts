/**
 * The view of /national-clubs (DESIGN §59, §74.3, §75.3): every club from another state with a team at a tournament this
 * site has pages for, by state, each with its town and the words a search finds it by. California's are listed at /clubs,
 * and are here for the search alone.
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
  /** The group's anchor: 'state-pa', 'no-state'. */
  id: string;
  heading: string;
  rows: NationalClubRow[];
}

export interface NationalIndexView {
  groups: NationalClubGroup[];
  clubs: number;
  /** California's clubs, which the search finds too, each with the words its name and town lack. */
  california: Array<{ name: string; href: string; town: string | null; find: string }>;
}

/** A club of data/field-hockey/clubs.json: its name, its town, and its other names and its area's, for the search. */
export interface SiteClubPlace {
  slug: string;
  name: string;
  town: string | null;
  names: readonly string[];
}

/** 'Joint squad of RUSH and Ventura County Red Devils (VCRD)'; null for a club that is no joint squad. */
function squadNote(club: NationalClub, nameOf: (slug: string) => string): string | null {
  if (!club.joint) return null;
  const names = club.joint.members.map(nameOf);
  return `Joint squad of ${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/**
 * Each state A to Z by its name, then the clubs the registry gives no state, each group A to Z by club name. `site`: this
 * site's own clubs, and which of them a registry club is.
 */
export function buildNationalIndex(
  pages: readonly NationalClubPage[],
  clubs: readonly NationalClub[],
  site: { clubs: readonly SiteClubPlace[]; of: ReadonlyMap<string, string> },
): NationalIndexView {
  const nameOf = (slug: string) => clubs.find((c) => c.slug === slug)?.name ?? slug;
  const namesOf = (c: NationalClub) => [...c.match, ...(c.usafh ?? []), ...(c.ratingName ? [c.ratingName] : [])];
  const byName = (a: NationalClubRow, b: NationalClubRow) => compareNames(a.name, b.name) || a.slug.localeCompare(b.slug);
  /** Every name its teams play under, its programs' among them. */
  const played = (c: NationalClub) => [...namesOf(c), ...clubs.filter((x) => x.programOf === c.slug).flatMap((x) => [x.name, ...namesOf(x)])];
  const californian = (c: NationalClub) => isCaliforniaClub(c) || site.of.has(c.slug);
  const groups = new Map<string, NationalClubGroup>();
  const away = pages.map((p) => p.club).filter((c) => !californian(c));
  for (const c of away) {
    const region = c.region ?? null;
    const id = c.state ? `state-${c.state.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : 'no-state';
    const heading = c.state ? stateName(c.state) : 'No state listed';
    if (!groups.has(id)) groups.set(id, { id, heading, rows: [] });
    groups.get(id)!.rows.push({
      slug: c.slug,
      name: c.name,
      href: nationalClubPath(c.slug),
      region,
      note: squadNote(c, nameOf),
      find: otherNameWords(`${c.name} ${region ?? ''}`, played(c)),
    });
  }
  const all = [...groups.values()];
  for (const g of all) g.rows.sort(byName);
  const rank = (g: NationalClubGroup) => (g.id === 'no-state' ? 1 : 0);
  all.sort((a, b) => rank(a) - rank(b) || a.heading.localeCompare(b.heading));
  const registry = new Map([...site.of].map(([slug, own]) => [own, clubs.find((c) => c.slug === slug)]));
  const own = site.clubs.map((c) => {
    const national = registry.get(c.slug);
    return { name: c.name, href: `/clubs/${c.slug}`, town: c.town, find: otherNameWords(`${c.name} ${c.town ?? ''}`, [...c.names, ...(national ? played(national) : [])]) };
  });
  const others = pages
    .map((p) => p.club)
    .filter((c) => californian(c) && !site.of.has(c.slug))
    .map((c) => ({ name: c.name, href: nationalClubPath(c.slug), town: c.region ?? null, find: otherNameWords(`${c.name} ${c.region ?? ''}`, played(c)) }));
  return { groups: all, clubs: away.length, california: [...own, ...others].sort((a, b) => compareNames(a.name, b.name)) };
}
