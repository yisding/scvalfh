/**
 * The addresses of the archive's pages, /tournaments/<series>/<edition> (DESIGN §58;
 * src/domain/tournaments/editions.ts archiveAddress), and of the anchors on them.
 */
import { archiveDivisionPath, archiveEditionPath } from '../../../../domain/tournaments/archive-editions';
import { editionOfShortPath } from '../../../../domain/tournaments/editions';
import type { PastDivision, PastEdition, PastTeam } from '../../../../domain/tournaments/past-results-schema';
import { resultsPathOfCalendarEvent } from '../../../../store/tournaments/tournaments';
import { datesWithYear } from '../../../words/date-spans';

/** An archived edition's page: /tournaments/<series>/<edition> (DESIGN §58). */
export function editionHref(e: Pick<PastEdition, 'id' | 'series'>): string {
  return archiveEditionPath(e);
}

/** 'Jan 23–25, 2026'; 'Apr 18, 2026' for one day; 'Dec 20, 2025–Feb 14, 2026' for a winter league. */
export function editionWhen(e: Pick<PastEdition, 'start' | 'end'>): string {
  return datesWithYear(e.start, e.end ?? e.start);
}

/** A division's page, the edition's own where it is the only one. */
export function divisionHref(e: Pick<PastEdition, 'id' | 'series' | 'divisions'>, d: Pick<PastDivision, 'slug'>): string {
  return archiveDivisionPath(e, d);
}

/** A team's anchor on its division page. */
export function teamAnchor(t: Pick<PastTeam, 'key'>): string {
  return `t-${t.key}`;
}

/** A team's roster on its division page (DESIGN §45). */
export function rosterAnchor(t: Pick<PastTeam, 'key'>): string {
  return `roster-${t.key}`;
}

export function teamHref(e: Pick<PastEdition, 'id' | 'series' | 'divisions'>, d: Pick<PastDivision, 'slug'>, t: Pick<PastTeam, 'key'>): string {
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
  if (e.next.href) return { href: editionOfShortPath(e.next.href)?.path ?? e.next.href, label: 'The next one' };
  // A calendar entry that is over with its results here has left the calendar, and is among the edition's other years.
  if (e.next.calendarId && resultsPathOfCalendarEvent(e.next.calendarId) === null) return { href: `/club-calendar#${e.next.calendarId}`, label: 'The next one, on the club calendar' };
  return null;
}
