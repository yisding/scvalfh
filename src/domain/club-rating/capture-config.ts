/**
 * The shapes of a captured edition's configuration (DESIGN §44, §53, §59.3): a TourneyMachine tournament's
 * (src/ingest/tournament-captures/past-results-tm.ts assembles it) and a set of USA Field Hockey result sheets'
 * (src/ingest/tournament-captures/nitq-sheets.ts). They live here, beside the rated editions that are written in them
 * (src/domain/club-rating/nitq-editions.ts and its neighbours), so the site can read which editions the national club
 * rating reads without importing scripts/.
 *
 * Types only.
 */

import type { PastEdition, PastSource } from '../tournaments/past-results-schema';

export interface TmEditionConfig {
  id: string;
  series: string;
  tournamentId: string;
  organizer: string;
  kind: PastEdition['kind'];
  region: PastEdition['region'];
  /** The first and last game days, as the organizer states them; checked against the page's printed dates. */
  start: string;
  end: string;
  venue: string | null;
  place: string | null;
  calendarId?: string;
  next: PastEdition['next'];
  /** The name the pages use for the edition when TourneyMachine's needs restyling; TourneyMachine's otherwise. */
  name?: string;
  /** Pages beyond TourneyMachine's own, each with its quote; TourneyMachine's page is added first. */
  sources: PastSource[];
  notes: string[];
  /** Each division's format when its name does not give one: by TourneyMachine's division name. */
  formats?: Readonly<Record<string, string>>;
  /** A sentence per division on how it was decided, from a source: by TourneyMachine's division name. */
  divisionNotes?: Readonly<Record<string, string>>;
  /** Team name as TourneyMachine prints it → club slug in data/field-hockey/clubs.json, each checked by hand. */
  clubs: Readonly<Record<string, string>>;
  /**
   * Team name as TourneyMachine prints it → the clubs of data/field-hockey/clubs.json whose joint squad it is (two or
   * more; DESIGN §51.3), each checked by hand. The team's `club` stays null.
   */
  joint?: Readonly<Record<string, readonly string[]>>;
  clubNote: string | null;
  /**
   * Final places a source beyond TourneyMachine prints, by TourneyMachine's division name: team names as TourneyMachine
   * prints them, first place first; null for a place the source leaves unclear. Each must agree with TourneyMachine's
   * champion when it names one.
   */
  placements?: Readonly<Record<string, ReadonlyArray<string | null>>>;
  /**
   * Games TourneyMachine prints as 0-0 that were never played, as a source says, by its division name and the games'
   * numbers: left out, so that nobody reads one as a draw or as a game whose score is missing. Each must be printed 0-0.
   * The division's own note says why.
   */
  unplayed?: Readonly<Record<string, readonly string[]>>;
  /**
   * TourneyMachine "divisions" that are not a competition (a skills station, a showcase), by name: not read or kept.
   */
  skipDivisions?: readonly string[];
  /**
   * A TourneyMachine division that holds several age groups, told apart by the first word of its pools' names ("U14 Pool A
   * - Witch") → those words. Each is then a division of the edition, by that name, with the word off its pools' names; and
   * `skipDivisions` and the other fields can name it. Every pool must begin with one of them, and every game be between teams of one.
   */
  splitByPool?: Readonly<Record<string, readonly string[]>>;
}

export interface NitqSheet {
  url: string;
  /** The division's name in the edition: 'U-16 Girls' or 'U-19 Girls'. */
  division: 'U-16 Girls' | 'U-19 Girls';
  /** The day the sheet's games were played (USA Field Hockey's host page gives each site's days). */
  date: string;
  /** The day of the games below the sheet's "DAY TWO BEGINS" line; required when it prints one. */
  dayTwo?: string;
  /** Printed name → the team's name as its pool games print it, for names a crossover shortens. */
  aliases?: Readonly<Record<string, string>>;
}

export interface NitqSheetSite {
  /** `nitq-<site>-<year>`, or a Regional Club Championship's id (src/domain/club-rating/history-editions.ts). */
  id: string;
  series: string;
  name: string;
  start: string;
  end: string;
  venue: string | null;
  place: string;
  sources: PastSource[];
  notes: string[];
  /** What an outdoor championship's sheets print in place of a qualifier's. */
  outdoor?: {
    /** The sheets' heading, verbatim. */
    heading: string;
    /** What they are the results of: 'the championship'. */
    event: string;
  };
  sheets: readonly NitqSheet[];
}
