/**
 * The postseason: the CCS block the snapshot stores as `playoffs`, and the projections src/store/season/postseason.ts
 * derives from the tables and never stores.
 */

import type { Game } from './game';
import type { CcsDivisionName, ContestId, DivisionId, LeagueId, TeamId, TeamSlug } from './ids';
import type { PlayoffStatus } from './standings';

export interface CcsKeyDates {
  entriesDue: string;          // '2026-11-02T12:00:00'
  seedingMeeting: string;      // '2026-11-02T13:00:00'
  /**
   * The first playoff day where the bracket opens before the quarterfinals (basketball: Divisions 1-5 play a
   * first round Fri Feb 19 and a second Sat Feb 20, and the Open Division its first game Feb 19). Absent where
   * the quarterfinals open it; read through `ccsFirstDay` (src/catalog/leagues/config/sections.ts).
   */
  firstRound?: string;
  /** The second round's day, where the bracket has one before the quarterfinals (basketball: Sat Feb 20). */
  secondRound?: string;
  quarterfinals: string;       // '2026-11-07'
  semifinals: string;          // '2026-11-11'
  finals: string;              // '2026-11-14'
  /**
   * The last day of a round some divisions play later (soccer: Division 1's semifinal Tue Feb 23 and final Fri
   * Feb 26, Divisions 2-5's Wed Feb 24 and Sat Feb 27). `semifinals` and `finals` stay each round's first day.
   * Absent where every division plays a round the same day (field hockey).
   */
  semifinalsLast?: string;
  finalsLast?: string;
  evaluationMeeting: string;   // '2026-11-19T16:00:00'
  /** NEW: CCS end of league season. `crossover` MOVED to LEAGUES.scval (pairings + phases). */
  endOfLeagueSeason: string;   // '2026-10-31'
}

/** Numbers only. Keys = every league whose postseason.kind is 'ccs-ladder', plus atLarge and total. */
export interface CcsAutoQualifiers {
  [leagueId: string]: number | null;
  /** null where only the CCS's own bylaws give the number (soccer). */
  atLarge: number | null;
  total: number | null;
}

/** One VEVENT from `cifccs.org/calendar/Field_Hockey?print=ical` (DATA-SOURCES §1.4). */
export type CcsEventKind =
  | 'entries-due'
  | 'seeding'
  | 'first-round'
  | 'second-round'
  | 'quarterfinals'
  | 'semifinals'
  | 'finals'
  | 'evaluation'
  | 'other';

export interface CcsCalendarEvent {
  /** YYYY-MM-DD — these are all-day VEVENTs. */
  date: string;
  /** SUMMARY with the feed's "(Field Hockey) " prefix stripped. */
  summary: string;
  kind: CcsEventKind;
  uid: string | null;
  /** DESCRIPTION, which carries the clock time ("12:00 noon", "4:00 pm"). */
  detail: string | null;
}

/**
 * One side of a matchup on a MaxPreps tournament page (src/ingest/sources/maxpreps/tournament.ts). `teamId` is MaxPreps'
 * school id, which is the registry's team id for a team of ours; null while the side is still to be decided.
 */
export interface TournamentBracketSide {
  teamId: string | null;
  /** MaxPreps' name for the school ('St. Ignatius College Preparatory'); null while undecided. */
  name: string | null;
  seed: number | null;
  /** What the page prints as the side's result (sets won, goals, points); null before a result. */
  score: number | null;
  /** The matchup whose winner fills this side; null in the bracket's opening round. */
  from: string | null;
}

export interface TournamentBracketMatchup {
  id: string;
  /** The page's own round name ('1st round', 'Quarter Finals', 'Regional Finals'). */
  round: string;
  /** The round's day as its header gives it, YYYY-MM-DD. */
  roundDate: string;
  /** The matchup its winner goes to; null for the last game. */
  next: string | null;
  /** MaxPreps' contest id once the page links the game; null for a bye and before it is listed. */
  contestId: ContestId | null;
  /** The game's own start, 'YYYY-MM-DDTHH:MM:SS' Pacific, where the page prints one (an unplayed game); else null. */
  dateLocal: string | null;
  /** A bye: one side, no game. */
  bye: boolean;
  /** The side the page marks as the winner (0 = first listed); null before a result and on a bye. */
  winner: 0 | 1 | null;
  /** Where the page says it is played ('Santiago Canyon College'), without its leading '@'; else null. */
  site: string | null;
  sides: [TournamentBracketSide, TournamentBracketSide];
}

/**
 * One published bracket of a MaxPreps tournament page, whole: every matchup in page order, joined into a tree by
 * `next` and each side's `from`. `event` says whose it is: 'ccs' = a division of the CCS championship
 * (CCS.bracketUrl), 'cif' = a division of the CIF State championships (found from the `bracket.url` of our games,
 * and the championship's division list those pages link).
 */
export interface TournamentBracket {
  event: 'ccs' | 'cif';
  /** '2026 CIF State Girls Volleyball Championships' (the page's heading); '' when the page names none. */
  tournament: string;
  bracketId: string;
  /** 'Open Division', 'Division 1', 'Division III'. */
  name: string;
  /** The page it was read from. */
  url: string;
  matchups: TournamentBracketMatchup[];
}

export interface CcsPlayoffs {
  keyDates: CcsKeyDates;
  ccsCalendar?: CcsCalendarEvent[];
  keyDatesConfirmed?: boolean;
  format: {
    elimination: 'single';
    /** RENAMED from `divisions`. */
    ccsDivisions: Array<{ name: CcsDivisionName; seeds: [number, number] }>;
    autoQualifiers: CcsAutoQualifiers;
    /** The last round the higher seed hosts (CCS config; 'semifinals' in files written before 2026-10-29). */
    highSeedHostsThrough: 'quarterfinals' | 'semifinals' | null;
  };
  /**
   * Some CCS division's bracket is published on the MaxPreps tournament page (src/ingest/sources/ccs.ts
   * readTournamentPage: a division is published when its `<li id="bracket_<GUID>">` block carries no
   * `not-published` marker). Carried from the previous snapshot when the page was not read or not recognised.
   */
  bracketPublished: boolean;
  /**
   * The per-division answer behind `bracketPublished`, by CCS division name (added 2026-10-29; absent in files
   * written before and in a run that never read a recognised page with no previous value to carry).
   */
  divisionsPublished?: Record<CcsDivisionName, boolean>;
  /** null until MaxPreps makes a tournament page for the season (soccer, 2026-11-06). */
  bracketUrl: string | null;
  /**
   * The published brackets read whole from MaxPreps' tournament pages (src/ingest/pipeline/steps/brackets-step.ts), for a
   * championship whose divisions this site does not name itself (CCS.ccsDivisions empty: volleyball's Open Division
   * and Divisions 1-5): the CCS divisions in page order, then every CIF State division but a SoCal-only one.
   * Carried from the previous snapshot, bracket by bracket, when a page was not read. Absent when none was ever read.
   */
  brackets?: TournamentBracket[];
  /**
   * The CCS bracket games: src/domain/postseason/ccs-bracket-games.ts ccsBracketGames over `games` — every game tagged 'ccs' that is
   * dated on or after the quarterfinals or that MaxPreps' feed marks published (`Game.bracket.published`), the
   * same objects as in `games`. Empty until the bracket is published (the committed file of 2026-10-29).
   */
  games: Game[];
}

/** Who can take one seat. Empty = TBD; 2+ = a level place spans the seat (all are named). */
export type CrossoverSeat = Array<{ teamId: TeamId; slug: TeamSlug }>;

/** SCVAL crossover (×4) and BVAL play-in (×1): one generic, config-driven shape. */
export interface LeaguePairing {
  id: string;                          // 'scval-crossover-1' … 'scval-crossover-4', 'bval-play-in'
  leagueId: LeagueId;
  date: string;                        // YYYY-MM-DD
  time: string | null;                 // '11:00' (BVAL); null (SCVAL)
  seats: [CrossoverSeat, CrossoverSeat];
  seatLabels: [string, string];        // ['De Anza #4', 'El Camino #4'] | ['Santa Teresa #1', 'Mt. Hamilton #4']
  /** Index of the hosting seat; null = not stated (SCVAL crossover). BVAL: 0. */
  host: 0 | 1 | null;
  isPlayIn: boolean;
  label: string;
  /** The contest once MaxPreps has it (postseason tag + seat teams on the pairing date). */
  game: Game | null;
}

export interface LadderRow {
  teamId: TeamId;
  slug: TeamSlug;
  place: number;
  /** statuses[0] */
  status: PlayoffStatus;
  /** Every status still open, best first; >1 only when a level place straddles a rung boundary. */
  statuses: PlayoffStatus[];
  /** Written words from the league's ladder; 'No results reported' for a team without results. */
  label: string;
  shared: boolean;
}

/** Per CCS league. */
export interface PlayoffProjection {
  asOf: string;
  leagueId: LeagueId;
  /** { auto: autoQualifiers[league], total: 16 } */
  /** `total` is null where the CCS field size is unread (soccer). */
  berths: { auto: number; total: number | null };
  byDivision: Record<DivisionId, LadderRow[]>;
  /** SCVAL: 4 crossover pairings; BVAL: the play-in; PCAL: []. */
  pairings: LeaguePairing[];
}

export type TournamentSlot =
  | { kind: 'seed'; seed: number; seat: CrossoverSeat }
  | { kind: 'winner-of'; gameId: TournamentGame['id']; label: string }
  | { kind: 'rule'; text: string };

    // e.g. 'Lowest-ranked remaining seed'

export interface TournamentGame {
  id: 'play-in' | 'qf-1' | 'qf-2' | 'sf-1' | 'sf-2' | 'final';
  round: 'play-in' | 'quarterfinal' | 'semifinal' | 'final';
  date: string;
  time: string;                        // '16:00'
  home: TournamentSlot;
  away: TournamentSlot;
  /** 'Tamalpais' for the final (fixed site); null = the home seat's field. */
  site: string | null;
  /** The matched MCAL postseason contest, once it exists. */
  game: Game | null;
  /** e.g. the shootout caveat on a one-goal tournament result. */
  note: string | null;
}

export interface LeagueTournamentProjection {
  leagueId: LeagueId;
  asOf: string;
  status: 'projected' | 'seeded' | 'in-progress' | 'complete';
  /** Seeds 1..6; a seat with >1 contender = an unresolved 6th-place play-in or an undefined tie. */
  seeds: Array<{ seed: number; seat: CrossoverSeat }>;
  playInNeeded: 'no' | 'yes' | 'possible';
  playIn: TournamentGame | null;
  games: TournamentGame[];             // qf-1, qf-2, sf-1, sf-2, final (play-in is separate)
  notes: string[];
  /** The final's winner once it has a result (status 'complete'); null before. */
  champion: { slug: TeamSlug; teamId: TeamId; seed: number } | null;
}
