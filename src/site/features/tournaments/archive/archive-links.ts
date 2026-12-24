/**
 * The addresses of the archive's pages, /tournaments/<series>/<edition> (DESIGN §58;
 * src/domain/tournaments/editions.ts archiveAddress), and of the anchors on them.
 */
import { archiveAddress, editionOfShortPath } from '../../../../domain/tournaments/editions';
import type { PastDivision, PastEdition, PastTeam } from '../../../../domain/tournaments/past-results-schema';

/** An archived edition's page: /tournaments/<series>/<edition> (DESIGN §58). */
export function editionHref(e: Pick<PastEdition, 'id' | 'series'>): string {
  return archiveAddress(e).path;
}

export function divisionHref(e: Pick<PastEdition, 'id' | 'series'>, d: Pick<PastDivision, 'slug'>): string {
  return `${editionHref(e)}/${d.slug}`;
}

/** A team's anchor on its division page. */
export function teamAnchor(t: Pick<PastTeam, 'key'>): string {
  return `t-${t.key}`;
}

/** A team's roster on its division page (DESIGN §45). */
export function rosterAnchor(t: Pick<PastTeam, 'key'>): string {
  return `roster-${t.key}`;
}

export function teamHref(e: Pick<PastEdition, 'id' | 'series'>, d: Pick<PastDivision, 'slug'>, t: Pick<PastTeam, 'key'>): string {
  return `${divisionHref(e, d)}#${teamAnchor(t)}`;
}

export interface NextLink {
  href: string;
  label: string;
}

/**
 * Where the next edition is on this site: its own page, else its club-calendar entry. A file's `next.href` is the
 * series' short address ('/festival'), the join key the files keep (DESIGN §57.4); the link goes to the edition it
 * stands for now (src/domain/tournaments/editions.ts), not through the redirect.
 */
export function nextLink(e: Pick<PastEdition, 'next'>): NextLink | null {
  if (e.next.href) return { href: editionOfShortPath(e.next.href)?.path ?? e.next.href, label: 'This year’s event page' };
  if (e.next.calendarId) return { href: `/club-calendar#${e.next.calendarId}`, label: 'This year’s edition on the club calendar' };
  return null;
}
