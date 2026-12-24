/**
 * The past-results editions checked as a set: the joins one file's schema
 * (src/domain/tournaments/past-results-schema.ts) cannot see. Every team's `club` and each of a joint squad's `joint`
 * clubs is a club of the site, every `calendarId` and `next.calendarId` an event of the club calendar, and every id is
 * unique.
 */

import type { PastEdition } from './past-results-schema';

/**
 * What an edition's joins are checked against: the clubs of data/field-hockey/clubs.json and the events of
 * club-events.json.
 */
export interface PastJoins {
  hasClub: (slug: string) => boolean;
  hasCalendarEvent: (id: string) => boolean;
}

/** The editions, checked against each other and the site's clubs and calendar, oldest first. Throws on a failure. */
export function checkPastEditions(editions: readonly PastEdition[], joins: PastJoins): PastEdition[] {
  const ids = new Set<string>();
  for (const e of editions) {
    if (ids.has(e.id)) throw new Error(`past-results: two editions are ${e.id}`);
    ids.add(e.id);
    for (const id of [e.calendarId, e.next.calendarId]) {
      if (id !== null && !joins.hasCalendarEvent(id)) {
        throw new Error(`past-results: ${e.id} names calendar event ${id}, which is not in data/field-hockey/club-events.json`);
      }
    }
    for (const d of e.divisions) {
      for (const t of d.teams) {
        for (const club of [...(t.club !== null ? [t.club] : []), ...(t.joint ?? [])]) {
          if (!joins.hasClub(club)) {
            throw new Error(`past-results: ${e.id} ${d.slug} ${t.key} names club ${club}, which is not in data/field-hockey/clubs.json`);
          }
        }
      }
    }
  }
  return [...editions].sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
}
