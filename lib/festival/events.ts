/**
 * The tournaments the /festival family of pages is built for (DESIGN §35, §37): one entry per event, each with its
 * own URL base, data files, refresh and follow list, and the same pages, views and data contract.
 *
 * - `festival`: USA Field Hockey's 2026 National Hockey Festival (Naples, Fla., Nov 26-28), at /festival.
 * - `shootingstar`: Performance Sport Events' Shooting Star Thanksgiving 2026 (Glen Allen and Midlothian, Va.,
 *   Nov 27-29), at /shootingstar (owner ask, 2026-11-28: "do the same things we did for the Festival").
 * - `nitq`: USA Field Hockey's National Indoor Tournament Qualifiers, 2026-27: fourteen regional sites, Dec 12 to Jan
 *   18, each its own tournament (lib/festival/nitq-season.ts). The season hub is /nitq; each site's pages are the
 *   family's, at /nitq/<site>, with this entry's facts and the site's own base, place and tournament (nitqSiteEvent).
 *   Owner asks, 2026-12-18: "add a tournament page for the national indoor qualifier" (Brighton, DESIGN §49), and
 *   2026-12-20: "continue to track the qualifiers through each weekend" (DESIGN §49.8). Read from TourneyMachine's
 *   HTML pages: its JSON feed is closed (`source`).
 *
 * Pure and import-free, so lib/sources (the normalizer), lib/festival (the loader), the scripts and the pages all
 * read the same facts. Everything here is a fact about the event, not about one fetch: the data lives in
 * data/field-hockey/<dataName>.json.
 */

import type { NitqSite } from './nitq-season';

export const FESTIVAL_EVENT_IDS = ['festival', 'shootingstar', 'nitq'] as const;
export type FestivalEventId = (typeof FESTIVAL_EVENT_IDS)[number];

export interface FestivalEventInfo {
  id: FestivalEventId;
  /** An NITQ site's slug (lib/festival/nitq-season.ts) when these are a site's facts; absent for an event's own. */
  site?: string;
  /** The pages' URL base: '/festival'. */
  base: string;
  /** The event as page titles name it: 'National Hockey Festival'. */
  title: string;
  /** The event in a sentence after "the": 'National Hockey Festival' ("at the National Hockey Festival"). */
  short: string;
  /** The More sheet's row and the pages' nav label. */
  navLabel: string;
  /** Who runs it, as the About section credits it. */
  organizer: string;
  /** TourneyMachine's IDTournament. */
  tournamentId: string;
  /** The organizer's event page. */
  infoUrl: string;
  /** The organizer's site, as the About section names it: 'USA Field Hockey’s site'. */
  infoLabel: string;
  /** data/field-hockey/<dataName>.json and <dataName>-clubs.json. */
  dataName: string;
  /** The refresh workflow's file name under .github/workflows. */
  workflow: string;
  /** The refresh commit's message prefix ("data: refresh festival"), which the deploy gate accepts. */
  commitPrefix: string;
  /**
   * A game's length as the organizer states it, printed on the division pages; null when no source states one.
   * The National Hockey Festival: "The format is 55-minute games". Shooting Star's club packet: "55 minute games
   * (2 x 25 min halves)" (11v11) and "55 minute games (4 x 12 min quarters)" (7v7).
   */
  statedGameMinutes: number | null;
  /**
   * How long after its start a slot's games are taken to be over, for the refresh schedule (lib/festival/festival-crons.ts)
   * and the "Up next" cut: the stated length, or, with none, the hour between the event's slots less five minutes.
   */
  scheduleGameMinutes: number;
  /**
   * TourneyMachine divisions that are not a team competition and are left out of the file whole (their teams, pools
   * and games): Shooting Star's "GK/Shooter Showcase", a goalie and shooter session between four entries named
   * "Friday Goalie Showcase" and the like, with no scores.
   */
  skipDivisions: readonly RegExp[];
  /**
   * Whether a pool-stage game between teams of two pools of one division is read as a crossover game (Shooting
   * Star's 13: TourneyMachine counts them in neither pool's record). False for the festival, which has none: there
   * such a game fails the refresh, as a feed the normalizer cannot read faithfully.
   */
  crossoverGames: boolean;
  /**
   * Leave out a team that no game in the feed names (never one whose pool feeds a placement game). Shooting Star's
   * four "College Connection" entries (2026-11-28) sit in the four pools whose missing games became crossovers and play
   * nothing; shown, they read as a club with four teams and no record. False for the festival.
   */
  dropTeamsWithoutGames: boolean;
  /**
   * The format of a division whose name gives none ("U16 Team Division"): the organizer's page lists "U19 11v11, U16
   * 11v11, U14 11v11, U14 7v7 Girls, U12 7v7 CO-ED", so 11v11. The NITQ's "U-16 Girls" and "U-19 Girls" are indoor
   * hockey ('Indoor'). Null for an event whose every division names its format (an unnamed one fails the refresh).
   */
  defaultFormat: '11v11' | '7v7' | 'Indoor' | null;
  /**
   * A complex's name as the pages print it beside a field, when the event has more than one ('Rivercity Sports
   * Complex' → 'River City'): the feed's own name otherwise. Unused with one complex (no field names a site).
   */
  siteNames: Readonly<Record<string, string>>;
  /**
   * How a pool table's level teams are told apart where the pages decide what is still tied (components/festival/
   * festival-model.ts tieAt): 'usafh', USA Field Hockey's regulations D.2 (points, wins, goal difference, goals for,
   * then head-to-head and a shoot-out the feed lacks); 'shootingstar', the club packet's "Tie breaker criteria"
   * (points, head-to-head, goal difference counting at most 8 goals a game, goals allowed, then the goal difference
   * against the next team, repeated down the pool, then co-champions).
   */
  tiebreak: 'usafh' | 'shootingstar';
  /** The organizer's rules document, when it has one the pages cite. */
  rulesUrl: string | null;
  /** The home page notice's kicker meta: 'Naples, Fla. · Nov 26–28'. */
  noticeMeta: string;
  /**
   * Where scripts/fetch-festival.ts reads the event: 'feed', TourneyMachine's JSON (`TournamentResults.aspx`); 'pages',
   * its public HTML pages (the tournament page and each division's), for an event whose JSON answers a 302 to an error
   * page from the start (the NITQ's, 2026-12-18; DATA-SOURCES §1.16d). The pages carry no venue coordinates and no live
   * state: a game is final once it has a score.
   */
  source: 'feed' | 'pages';
  /** The venue as the organizer's pages give it, for a 'pages' event (the feed's ComplexDictionary otherwise). */
  venue: { name: string; address?: string; city: string; state: string; zip?: string } | null;
  /**
   * What the placement games are called: 'finals' (the festival's and Shooting Star's words) or 'crossovers' (the
   * NITQ's: TourneyMachine heads them "Pools A and F Crossovers" and USA Field Hockey's indoor regulations speak of
   * "crossover competition"; they pair 1st v 1st, 2nd v 3rd, 3rd v 2nd and 4th v 4th, so no place is a final).
   */
  placementWord: 'finals' | 'crossovers';
  /** A game's length in words where the organizer states it otherwise than as whole minutes; overrides statedGameMinutes. */
  statedGameWords: string | null;
  /**
   * UTC hours the refresh's cron lines leave out (lib/festival/festival-crons.ts festivalCrons): hours another
   * workflow keeps to itself. The NITQ's 8 AM ET games end at 8:27, so its first runs would fall in 13 UTC, the NCVA
   * refresh's morning hour (update-data-ncva.yml: "clear … of every other workflow's cron hours"); its 9:09 run reads them.
   */
  cronClearHoursUtc: readonly number[];
  /**
   * How a team goes on from this event, for an event that is a qualifier (the NITQ's; null elsewhere): `perDivision`
   * teams of each age group go to the NIT, each pool's winner and the winner of each 2nd v 3rd crossover, the rule
   * USA Field Hockey's own lists bear out (components/festival/qualify-view.ts, DESIGN §49.7). `listUrl` is its page of
   * the teams qualified so far.
   */
  qualifying: { perDivision: number; listUrl: string } | null;
}

export const FESTIVAL_EVENTS: Readonly<Record<FestivalEventId, FestivalEventInfo>> = {
  festival: {
    id: 'festival',
    base: '/festival',
    title: 'National Hockey Festival',
    short: 'National Hockey Festival',
    navLabel: 'Festival',
    organizer: 'USA Field Hockey',
    tournamentId: 'h20260601141424398b290c0851f3e4c',
    infoUrl: 'https://www.usafieldhockey.com/events/2026/november/26/festival',
    infoLabel: 'USA Field Hockey’s site',
    dataName: 'festival',
    workflow: 'update-data-festival.yml',
    commitPrefix: 'data: refresh festival',
    statedGameMinutes: 55,
    scheduleGameMinutes: 55,
    tiebreak: 'usafh',
    rulesUrl: null,
    skipDivisions: [],
    crossoverGames: false,
    dropTeamsWithoutGames: false,
    defaultFormat: null,
    siteNames: {},
    noticeMeta: 'Naples, Fla. · Nov 26–28',
    source: 'feed',
    venue: null,
    placementWord: 'finals',
    statedGameWords: null,
    cronClearHoursUtc: [],
    qualifying: null,
  },
  shootingstar: {
    id: 'shootingstar',
    base: '/shootingstar',
    title: 'Shooting Star Thanksgiving',
    short: 'Shooting Star Thanksgiving tournament',
    navLabel: 'Shooting Star',
    organizer: 'Performance Sport Events',
    tournamentId: 'h20261020204131274ce70eb3d24cd40',
    infoUrl: 'https://performancesportevents.com/tournament/shooting-star-thanksgiving-2026/',
    infoLabel: 'Performance Sport Events’ site',
    dataName: 'shootingstar',
    workflow: 'update-data-shootingstar.yml',
    commitPrefix: 'data: refresh shootingstar',
    statedGameMinutes: 55,
    scheduleGameMinutes: 55,
    tiebreak: 'shootingstar',
    rulesUrl: 'https://performancesportevents.com/wp-content/uploads/2026/10/SSTG26-Club-Packet.pdf',
    // Matched, not compared: a renamed or second showcase session must not fail a live weekend's refresh.
    skipDivisions: [/showcase/i],
    crossoverGames: true,
    dropTeamsWithoutGames: true,
    defaultFormat: '11v11',
    siteNames: { 'Glover Park': 'Glover Park', 'Rivercity Sports Complex': 'River City' },
    noticeMeta: 'Glen Allen and Midlothian, Va. · Nov 27–29',
    source: 'feed',
    venue: null,
    placementWord: 'finals',
    statedGameWords: null,
    cronClearHoursUtc: [],
    qualifying: null,
  },
  // The season's shared facts; each site's base, names, tournament and venue are nitqSiteEvent's.
  nitq: {
    id: 'nitq',
    base: '/nitq',
    title: 'National Indoor Tournament Qualifiers',
    short: 'National Indoor Tournament Qualifiers',
    navLabel: 'Indoor qualifiers',
    organizer: 'USA Field Hockey',
    // No one tournament: each site's is its file's (scripts/fetch-nitq.ts finds it).
    tournamentId: '',
    infoUrl: 'https://www.usafieldhockey.com/events/2026/december/12/2026-27-nitq',
    infoLabel: 'USA Field Hockey’s site',
    dataName: 'nitq',
    workflow: 'update-data-nitq.yml',
    commitPrefix: 'data: refresh nitq',
    // Indoor regulations E.b: "two 12.5-minute halves with a 2-minute halftime"; games start every 30 minutes.
    statedGameMinutes: null,
    statedGameWords: 'two 12.5-minute halves',
    scheduleGameMinutes: 27,
    // Indoor regulations D.b: points, matches won, goal differential, goals for, head to head, shoot-out.
    tiebreak: 'usafh',
    rulesUrl:
      'https://assets.contentstack.io/v3/assets/blteb7d012fc7ebef7f/blt4b882aaba4ee9826/6b0deb8e4d6fceacabbfcfde/1_November_2026_-_USA_Field_Hockey_Indoor_Regulations.pdf',
    skipDivisions: [],
    crossoverGames: false,
    dropTeamsWithoutGames: false,
    defaultFormat: 'Indoor',
    siteNames: {},
    noticeMeta: '14 sites · Dec 12–Jan 18',
    source: 'pages',
    venue: null,
    placementWord: 'crossovers',
    cronClearHoursUtc: [13],
    qualifying: {
      perDivision: 12,
      listUrl: 'https://www.usafieldhockey.com/events/2027/february/12/nit/qualified',
    },
  },
};

/** The event a value names, or a thrown error: the scripts' --event flag. */
export function festivalEvent(id: string): FestivalEventInfo {
  // Only the registry's own ids: 'toString' and the like are inherited, not events.
  const info = (FESTIVAL_EVENT_IDS as readonly string[]).includes(id) ? FESTIVAL_EVENTS[id as FestivalEventId] : undefined;
  if (!info) throw new Error(`unknown event ${id}: expected one of ${FESTIVAL_EVENT_IDS.join(', ')}`);
  return info;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'Dec 19–20', 'Dec 27', 'Dec 31–Jan 1'. */
function dates(start: string, end: string): string {
  const [, sm, sd] = start.split('-').map(Number);
  const [, em, ed] = end.split('-').map(Number);
  if (start === end) return `${MONTHS[sm! - 1]} ${sd}`;
  return sm === em ? `${MONTHS[sm! - 1]} ${sd}–${ed}` : `${MONTHS[sm! - 1]} ${sd}–${MONTHS[em! - 1]} ${ed}`;
}

/**
 * One NITQ site's facts (DESIGN §49.8): the NITQ's, with the site's base (/nitq/<slug>), names, tournament and venue.
 * The id stays 'nitq', so every site shares the season's follow list.
 */
export function nitqSiteEvent(
  site: Pick<NitqSite, 'slug' | 'city' | 'place' | 'startDate' | 'endDate'>,
  tournament: { id: string; venue: { name: string; address?: string; city: string; state: string; zip?: string } },
): FestivalEventInfo {
  const nitq = FESTIVAL_EVENTS.nitq;
  return {
    ...nitq,
    site: site.slug,
    base: `${nitq.base}/${site.slug}`,
    title: `Indoor Qualifier: ${site.city}`,
    short: `National Indoor Tournament Qualifier in ${site.city}`,
    navLabel: `NITQ ${site.city}`,
    tournamentId: tournament.id,
    noticeMeta: `${site.place} · ${dates(site.startDate, site.endDate)}`,
    venue: tournament.venue,
  };
}

/** An event's placement games as the pages name them: 'finals' / 'Finals', or the NITQ's 'crossovers' / 'Crossovers'. */
export function placementNouns(info: Pick<FestivalEventInfo, 'placementWord'>): { many: string; title: string } {
  return info.placementWord === 'crossovers' ? { many: 'crossovers', title: 'Crossovers' } : { many: 'finals', title: 'Finals' };
}
