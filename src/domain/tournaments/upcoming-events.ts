/**
 * Tournaments the /festival family will cover once their schedules are out (DESIGN §38): USA Field Hockey's Sunshine
 * Showcase (/sunshine), January 2027. Owner ask, 2026-11-29: "Add pages for the Winter Escape and the Sunshine
 * Showcase tournaments like the other two."
 *
 * The NFHCA Winter Escape Showcase (/winterescape) was here until its schedule went up on TourneyMachine
 * (2026-12-17): it is now an event of src/domain/tournaments/live-events.ts (DESIGN §54), as §38.3 planned. The Sunshine Showcase has
 * not posted its schedule yet (checked 2026-11-29, 2026-12-12 and 2026-12-20; DATA-SOURCES §1.16b), so there are no
 * teams, pools or games to read, and it gets one pre-event page built from its organizer's own words: dates, place,
 * divisions, games guaranteed, game hours, where the schedule will appear. Every fact here has a quoted source in
 * `sources`. When its schedule is posted, it moves into src/domain/tournaments/live-events.ts the same way (DESIGN §37.1, §38.3):
 * its TourneyMachine id, data files, refresh workflow and the five other routes, and this entry goes.
 *
 * Its `base` is its edition's address in src/domain/tournaments/editions.ts (/tournaments/sunshine-showcase/2027; DESIGN
 * §57); /sunshine redirects there. Pure and import-free apart from that registry, like src/domain/tournaments/live-events.ts.
 */

import { editionOfUpcoming } from './editions';
import type { TournamentEdition } from './editions';

export const UPCOMING_EVENT_IDS = ['sunshine'] as const;
export type UpcomingEventId = (typeof UPCOMING_EVENT_IDS)[number];

export interface UpcomingEventSource {
  url: string;
  /** What the page is: 'NFHCA Winter Escape Showcase page'. */
  what: string;
  /** The page's own words, verbatim, that back the facts drawn from it. */
  quote: string;
}

export interface UpcomingEventInfo {
  id: UpcomingEventId;
  /** The page's URL, its edition's address: '/tournaments/sunshine-showcase/2027'. */
  base: string;
  /** The event as the page title names it. */
  title: string;
  /** The More sheet's row. */
  navLabel: string;
  /** Who runs it, as the page credits it. */
  organizer: string;
  /** The organizer's event page. */
  infoUrl: string;
  /** The organizer's site as a link names it: 'the NFHCA’s site'. */
  infoLabel: string;
  /** The first and last game days, Eastern (YYYY-MM-DD). */
  startDate: string;
  endDate: string;
  /** The venue, as the organizer names it. */
  venue: string;
  /** The town, in the site's style: 'Sanford, Fla.'. */
  place: string;
  /** The divisions as the organizer lists them, in its order. */
  divisions: readonly string[];
  /** One-line facts about the format, each from a source below. */
  format: readonly string[];
  /** Game hours by day, as the organizer posts them; empty when it posts none. */
  hours: ReadonlyArray<{ day: string; hours: string }>;
  /** What the organizer says about those hours beyond the day's span (a break, end times by division), a sentence each. */
  hoursNotes: readonly string[];
  /** The organizer's list of the college coaches signed up to attend, when it posts one. */
  coachList: { label: string; url: string } | null;
  /** Where the organizer says the schedule will appear, in a sentence. */
  scheduleNote: string;
  /** The last edition's results on TourneyMachine, when its tournament id is known. */
  lastEdition: { label: string; url: string } | null;
  /** data/field-hockey/club-events.json's entry for the event, when it has one (its Northern California clubs). */
  clubEventId: string | null;
  /**
   * Clubs of data/field-hockey/clubs.json whose own pages say they enter, beyond that entry's: the club calendar is
   * Northern California's, so a Southern California club's entry in an out-of-state event is named here. Each has
   * the club's page among `sources`.
   */
  clubs: readonly string[];
  /** The day these facts were last read from the sources. */
  checkedOn: string;
  sources: readonly UpcomingEventSource[];
}

const USAFH_PAGE = 'https://www.usafieldhockey.com/events/2027/january/22/sunshine-showcase';

export const UPCOMING_EVENTS: Readonly<Record<UpcomingEventId, UpcomingEventInfo>> = {
  sunshine: {
    id: 'sunshine',
    base: editionOfUpcoming('sunshine').path,
    title: 'Sunshine Showcase',
    navLabel: 'Sunshine Showcase',
    organizer: 'USA Field Hockey',
    infoUrl: USAFH_PAGE,
    infoLabel: 'USA Field Hockey’s site',
    startDate: '2027-01-22',
    endDate: '2027-01-24',
    venue: 'ESPN Wide World of Sports Complex',
    place: 'Kissimmee, Fla.',
    divisions: [
      'U-10 Co-Ed (7v7)',
      'U-12 Co-Ed (7v7)',
      'U-14 Co-Ed (7v7)',
      'U-14 Girls (7v7)',
      'U-14 Girls (11v11)',
      'U-16 Girls (11v11)',
      'U-19 Girls (11v11)',
    ],
    format: ['Five guaranteed games for every team, and at most six.'],
    hours: [
      { day: 'Fri Jan 22', hours: '8 AM – 10 PM ET' },
      { day: 'Sat Jan 23', hours: '8 AM – 10 PM ET' },
      { day: 'Sun Jan 24', hours: '8 AM – 7 PM ET' },
    ],
    hoursNotes: [
      'Sunday’s end times by division: U-10 noon, U-12 4 PM, U-14 7v7 (co-ed and girls) 2 PM, U-14 11v11 5 PM, U-16 3 PM, U-19 5 PM ET.',
    ],
    coachList: { label: 'USA Field Hockey’s list', url: `${USAFH_PAGE}/college-coaches` },
    scheduleNote:
      'The schedule is not on TourneyMachine yet; last year’s went up about three weeks before the event.',
    lastEdition: {
      label: '2026 Sunshine Showcase results',
      url: 'https://tourneymachine.com/Public/Results/Tournament.aspx?IDTournament=h20251229200950641bc9c6703bae040',
    },
    clubEventId: 'sunshine-showcase-2027',
    clubs: [],
    checkedOn: '2026-12-12',
    sources: [
      {
        url: USAFH_PAGE,
        what: 'USA Field Hockey Sunshine Showcase page',
        quote:
          'ESPN Wide World of Sports at Walt Disney World Resort, presented by Approach Clothing Co., in Kissimmee, Fla. Games will take place Friday, January 22 through Sunday, January 24, 2027. … the following divisions for 2027: U-10 Co-Ed (7v7), U-12 Co-Ed (7v7), U-14 Co-Ed (7v7), U-14 Girls (7v7), U-14 Girls (11v11), U-16 Girls (11v11) and U-19 Girls (11v11). Each division is guaranteed five (5) games with a maximum of six (6) games.',
      },
      {
        url: USAFH_PAGE,
        what: 'USA Field Hockey Sunshine Showcase page',
        quote: '8:00 a.m - 10:00 p.m. ET Saturday, January 23: 8:00 a.m. - 10:00 p.m. ET Sunday, January 24: 8:00 a.m. - 7:00 p.m. ET',
      },
      {
        url: USAFH_PAGE,
        what: 'USA Field Hockey Sunshine Showcase page, Sunday’s end times',
        quote:
          'End Times by Age Division for Sunday, January 24: U-10 - 12:00 p.m. ET U-12 - 4:00 p.m. ET U-14 7v7 Co-Ed - 2:00 p.m. ET U-14 7v7 Girls - 2:00 p.m. ET U-14 11v11 - 5:00 p.m. ET U-16 - 3:00 p.m. ET U-19 - 5:00 p.m. ET',
      },
      {
        url: `${USAFH_PAGE}/college-coaches`,
        what: 'USA Field Hockey’s list of college coaches for the Sunshine Showcase (its title)',
        quote: '2027 Sunshine Showcase College Coaches',
      },
      {
        url: 'https://www.usafieldhockey.com/events/2026/january/23/sunshine-showcase',
        what: 'USA Field Hockey’s 2026 Sunshine Showcase page, whose “See Schedule” button opens the 2026 results',
        quote: 'See Schedule',
      },
      {
        url: 'https://www.usafieldhockey.com/news/2025/january/03/schedule-for-2025-sunshine-showcase-now-available',
        what: 'USA Field Hockey’s news post of Jan 3, 2025, three weeks before the Jan 24–26 event (its title)',
        quote: 'Schedule for 2025 Sunshine Showcase Now Available',
      },
    ],
  },
};

/** The id of an announced edition's facts, from its route params. */
export function upcomingIdOf(e: TournamentEdition): UpcomingEventId {
  if (e.upcomingId === null) throw new Error(`tournaments: ${e.path} is not an announced event`);
  return e.upcomingId as UpcomingEventId;
}
