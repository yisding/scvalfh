/**
 * The club pages that have moved, for the redirects (src/domain/tournaments/redirects.ts, DESIGN §74.1, §75.1): worked out
 * from the registry, the live events' files and the archive, so read at build time alone (scripts/bundler/print-redirects.ts).
 */

import { nationalClubPath } from '../../domain/club-rating/national-club-teams';
import type { ClubPageMove } from '../../domain/tournaments/redirects';
import { festivalClubs } from './live-event-files';
import { clubPagePath, getNationalClubPage, siteClubsOfNational } from './national-club-directory';
import { getNationalClubs } from './national-clubs';
import { liveEditions } from './tournaments';

/** The events that had club pages of their own: one posted since has no such address to move. */
const HAD_CLUB_PAGES: ReadonlySet<string> = new Set(['festival', 'shootingstar', 'winterescape', 'nitq/collegeville', 'nitq/brighton', 'nitq/ithaca', 'nitq/downingtown', 'nitq/fitchburg']);

/**
 * The clubs whose page at a live event is not at /national-clubs under the slug it had there: one of this site's clubs,
 * whose page is at /clubs; a club made from a team's name, which has no page; a program, whose page is its club's, listed
 * at the event or not; and a registry club's former slug (`aliases`, DESIGN §56) at the event's older address, unless
 * another club there has that slug.
 */
export function clubPageMoves(): ClubPageMove[] {
  const registry = new Map(getNationalClubs().clubs.map((c) => [c.slug, c]));
  return liveEditions().filter((e) => HAD_CLUB_PAGES.has(e.festivalKey)).flatMap(({ festivalKey }) => {
    const clubs = festivalClubs(festivalKey);
    const taken = new Set(clubs.map((c) => c.slug));
    return clubs.flatMap((c): ClubPageMove[] => {
      const to = c.page === null ? null : clubPagePath(c.page);
      return [
        ...(to === nationalClubPath(c.slug) ? [] : [{ festivalKey, from: c.slug, to }]),
        ...[...registry.values()].filter((x) => x.programOf === c.page && !taken.has(x.slug)).map((x) => ({ festivalKey, from: x.slug, to })),
        ...(registry.get(c.slug)?.aliases ?? []).filter((from) => !taken.has(from)).map((from) => ({ festivalKey, from, to, olderOnly: true })),
      ];
    });
  });
}

/** Each of this site's clubs that had a page at /national-clubs: its one page now, by the slug it had there. */
export function siteClubPageMoves(): Map<string, string> {
  return new Map([...siteClubsOfNational().keys()].filter((slug) => getNationalClubPage(slug)).map((slug) => [slug, clubPagePath(slug)]));
}
