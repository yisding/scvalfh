/**
 * Tournaments the /festival family will cover once their schedules are out (DESIGN §38): the NFHCA Winter Escape
 * Showcase (/winterescape) and USA Field Hockey's Sunshine Showcase (/sunshine), January 2027. Owner ask,
 * 2026-11-29: "Add pages for the Winter Escape and the Sunshine Showcase tournaments like the other two."
 *
 * Neither has posted its schedule on TourneyMachine yet (checked 2026-11-29 and again 2026-12-12; DATA-SOURCES
 * §1.16b), so there are no teams, pools or games to read, and each event gets one pre-event page built from its
 * organizer's own words: dates, place, divisions, games guaranteed, game hours, where the schedule will appear. Every
 * fact here has a quoted source in `sources`. When an event's schedule is posted, it moves into lib/festival/events.ts as Shooting Star did (DESIGN
 * §37.1, §38.3): its TourneyMachine id, data files, refresh workflow and the five other routes, and this entry goes.
 *
 * Pure and import-free, like lib/festival/events.ts.
 */

export const UPCOMING_EVENT_IDS = ['winterescape', 'sunshine'] as const;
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
  /** The page's URL: '/winterescape'. */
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

const NFHCA_PAGE = 'https://nfhca.org/events/winter-escape-showcase/';
const PSE_PAGE = 'https://performancesportevents.com/tournament/nfhca-winter-escape-showcase-2027/';
const USAFH_PAGE = 'https://www.usafieldhockey.com/events/2027/january/22/sunshine-showcase';

export const UPCOMING_EVENTS: Readonly<Record<UpcomingEventId, UpcomingEventInfo>> = {
  winterescape: {
    id: 'winterescape',
    base: '/winterescape',
    title: 'NFHCA Winter Escape Showcase',
    navLabel: 'Winter Escape',
    organizer: 'the National Field Hockey Coaches Association (NFHCA), with Performance Sport Events',
    infoUrl: NFHCA_PAGE,
    infoLabel: 'the NFHCA’s site',
    startDate: '2027-01-15',
    endDate: '2027-01-17',
    venue: 'Boombah Sports Complex',
    place: 'Sanford, Fla.',
    divisions: ['Open (11v11), for the classes of 2027 to 2030', 'U14 (7v7)', 'U12 (7v7)', 'U10 (7v7)'],
    format: [
      'Five guaranteed games for every team.',
      'An Open team may roster up to four players from the class of 2031.',
      'Rosters of up to 18 players in the Open division and 12 in the 7v7 divisions, which are new for 2027.',
      'Up to two teams per club in each division.',
      'No pool winners are recognized.',
      'Shooter and goalkeeper showcases, an uncommitted showcase and recruiting seminars run beside the games.',
    ],
    hours: [
      { day: 'Fri Jan 15', hours: '10 AM – 10 PM ET' },
      { day: 'Sat Jan 16', hours: '8 AM – 2 PM and 4 – 10 PM ET' },
      { day: 'Sun Jan 17', hours: '8 AM – 3 PM ET' },
    ],
    hoursNotes: [
      'Saturday’s break from 2 to 4 PM is for the uncommitted, Ready2Play and shooter and goalkeeper showcases, open to Open division players only.',
    ],
    coachList: { label: 'Performance Sport Events’ list', url: `${PSE_PAGE}#nav-college-coach-attendance` },
    scheduleNote:
      'The schedule will be on TourneyMachine, as Performance Sport Events posted last year’s; it is not up yet.',
    lastEdition: null,
    clubEventId: null,
    clubs: ['htc'],
    checkedOn: '2026-12-12',
    sources: [
      {
        url: NFHCA_PAGE,
        what: 'NFHCA Winter Escape Showcase page',
        quote:
          'WINTER ESCAPE SHOWCASE JANUARY 15 – 17, 2027 | SANFORD, FL … Five guaranteed games. 11v11 games for 2027-2030 grads. Each team has option to roster maximum of four 2031 grad athletes. 7v7 games for U10-U14 division (new!). Two teams per club may participate per division.',
      },
      {
        url: NFHCA_PAGE,
        what: 'NFHCA Winter Escape Showcase page',
        quote:
          'the Boombah Sports Complex in Sanford, FL … Performance Sports Events (PSE) is the host alliance partner of the NFHCA. … SHOOTER & GOALKEEPER SHOWCASES … UNCOMMITTED SHOWCASE … RECRUITING SEMINARS',
      },
      {
        url: NFHCA_PAGE,
        what: 'NFHCA Winter Escape Showcase page, its schedule',
        quote:
          'FRIDAY, JAN 15 10:00 a.m. – 10:00 p.m. Games … SATURDAY, JAN 16 8:00 a.m. – 10:00 p.m. Games + Showcase Events + Ready2Play Skills Stations … SUNDAY, JAN 17 8:00 a.m. – 3:00 p.m. Games',
      },
      {
        url: PSE_PAGE,
        what: 'Performance Sport Events’ Winter Escape Showcase page, its divisions and rosters',
        quote:
          '7 vs 7 Games: U10, U12 & U14, Maximum of 12 players … 11 vs 11 Games: OPEN Division, Maximum of 18 players … The NFHCA WES does not recognize pool winners.',
      },
      {
        url: PSE_PAGE,
        what: 'Performance Sport Events’ Winter Escape Showcase page, its schedule and college coaches',
        quote:
          'SATURDAY, January 16 Games: 8am – 2pm SHOWCASE BREAK: 2pm – 4pm (Open Division Athletes ONLY!) Uncommitted Showcase, Ready2Play Clinic Showcase and Shot Stopper and Shooter Showcase Games: 4pm – 10pm … Please see below for the list of college coaches who will be attending – this list will be updated until the date of the event.',
      },
      {
        url: 'https://www.htcfieldhockey.com/events/winter-escape-showcase-2027/',
        what: 'HTC Field Hockey’s Winter Escape Showcase 2027 page (a club’s own, for its entry)',
        quote:
          'HTC is excited to announce we will be taking 4 teams to the 2027 NFHCA Winter Escape Showcase. We will be taking 2 East Coast Teams and 2 West Coast Teams.',
      },
      {
        url: 'https://performancesportevents.com/wp-content/uploads/2026/01/WES2026-College-Coach-Info.pdf',
        what: 'Performance Sport Events’ 2026 Winter Escape college coach packet',
        quote: 'The schedule will be posted on our App: NFHCA Winter Escape Showcase in Tourney Machine',
      },
    ],
  },
  sunshine: {
    id: 'sunshine',
    base: '/sunshine',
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
      'The schedule will be on TourneyMachine, where USA Field Hockey posted last year’s about three weeks before the event; it is not up yet.',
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

