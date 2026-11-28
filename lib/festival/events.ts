/**
 * The tournaments the /festival family of pages is built for (DESIGN §35, §37): one entry per event, each with its
 * own URL base, data files, refresh and follow list, and the same pages, views and data contract.
 *
 * - `festival`: USA Field Hockey's 2026 National Hockey Festival (Naples, Fla., Nov 26-28), at /festival.
 * - `shootingstar`: Performance Sport Events' Shooting Star Thanksgiving 2026 (Glen Allen and Midlothian, Va.,
 *   Nov 27-29), at /shootingstar (owner ask, 2026-11-28: "do the same things we did for the Festival").
 *
 * Pure and import-free, so lib/sources (the normalizer), lib/festival (the loader), the scripts and the pages all
 * read the same facts. Everything here is a fact about the event, not about one fetch: the data lives in
 * data/field-hockey/<dataName>.json.
 */

export const FESTIVAL_EVENT_IDS = ['festival', 'shootingstar'] as const;
export type FestivalEventId = (typeof FESTIVAL_EVENT_IDS)[number];

export interface FestivalEventInfo {
  id: FestivalEventId;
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
   * 11v11, U14 11v11, U14 7v7 Girls, U12 7v7 CO-ED", so 11v11. Null for an event whose every division names its format (an unnamed one fails the refresh).
   */
  defaultFormat: '11v11' | '7v7' | null;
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
  },
};

/** The event a value names, or a thrown error: the scripts' --event flag. */
export function festivalEvent(id: string): FestivalEventInfo {
  // Only the registry's own ids: 'toString' and the like are inherited, not events.
  const info = (FESTIVAL_EVENT_IDS as readonly string[]).includes(id) ? FESTIVAL_EVENTS[id as FestivalEventId] : undefined;
  if (!info) throw new Error(`unknown event ${id}: expected one of ${FESTIVAL_EVENT_IDS.join(', ')}`);
  return info;
}
