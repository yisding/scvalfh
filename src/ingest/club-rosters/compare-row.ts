/** What a high school row is compared on, and what the league-roster rule (compare-club-rosters.ts) can make of it. */

import { rosterSource, type ClubRosterPlayer, type ClubRosterTeam } from './club-rosters';

/** A high school roster row, as the comparison needs it. */
export interface SchoolRow {
  level: 'varsity' | 'jv';
  teamSlug: string;
  /** The row's person (data/players.json `id`); null on a row that is nobody the registry knows (such a row is never tied in clubs.json). */
  playerId: string | null;
  fullName: string;
  /**
   * The name the site shows for the row's person, nickname in quotes ('Aaron "Yaozeng" Huang', src/domain/names/name-parts.ts),
   * where it is not `fullName`: a roster that lists her by the nickname lists another form of it.
   */
  shownName?: string;
  /** The class year the row's grade gives; null for a row with no grade. */
  classYear: number | null;
  /**
   * The class years the player's own linked recruiting pages state (the roster overlay's and the JV
   * list's `profiles[].classOf`). A row with no grade takes its class year from them when they agree;
   * on any row, one that disagrees with the class year compared on rules the match out.
   */
  statedClassYears?: readonly number[];
}

/** One roster row under a high school row's name. */
export interface RosterHit {
  team: ClubRosterTeam;
  player: ClubRosterPlayer;
  /** The club's slug in clubs.json, when clubSlugs maps it. */
  club: string | null;
}

export type CompareOutcome =
  /** Passes the league-roster rule. */
  | 'match'
  /** Rules 1-3 hold, but the agreeing rows are at more than one club, and other pages do not pick one of them out. */
  | 'several-clubs'
  /** Rules 1-4 hold, but the club has no record in clubs.json. */
  | 'no-club-record'
  /** Rules 1-4 hold, but the club is based outside LOCAL_REGIONS. */
  | 'club-elsewhere'
  /** Another tracked school has a row under this name. */
  | 'name-at-two-schools'
  /**
   * The high school row has no grade and nothing else gives its class year: no linked page states one,
   * and the roster rows under the name give none, two different ones, or one no high school player has
   * this season. The name is all there is.
   */
  | 'no-grade'
  /** No roster row under the name carries a class year, nor is on a team whose name gives its birth years. */
  | 'no-class-year'
  /** Every class year under the name disagrees with the row's. */
  | 'class-year-differs';

/** How a match stands in clubs.json. */
export type TieState =
  /** The tie is there and cites this roster. */
  | 'linked'
  /** The tie is there on other pages; the roster is not cited. */
  | 'tie-without-roster'
  /** No tie to this club yet. */
  | 'new';

/**
 * Which roster rows an outcome rests on: those that give each player's class year, or those that give
 * only the team's birth years (Girls Academy's). Each tier is judged on its own (see the header).
 */
export type CompareTier = 'class-year' | 'birth-years';

/** Where the class year a row was compared on came from: its grade, its own linked pages, or the roster (a row with no grade). */
export type ClassYearFrom = 'grade' | 'profile' | 'roster';

/**
 * How the roster rows of a result are named: under the row's own name (rule 1), or under another form of it
 * (`isAnotherFormOf`), which a person checks before it is tied.
 */
export type NameForm = 'same' | 'other';

export interface CompareRow {
  row: SchoolRow;
  tier: CompareTier;
  nameForm: NameForm;
  outcome: CompareOutcome;
  /** The class year compared on, and where it came from; null when there was none (no-grade, name-at-two-schools). */
  classYear: number | null;
  classYearFrom: ClassYearFrom | null;
  /** For a match (and the outcomes that fail only rule 4 or 5): the roster rows whose class year agrees. Otherwise every row under the name. */
  hits: RosterHit[];
  /** Set for a match only. */
  tie: TieState | null;
  /**
   * For a match rule 4 resolved by another page's tie: the agreeing rows at the other clubs, which the
   * match leaves unlinked. Empty otherwise.
   */
  setAside: RosterHit[];
}

/**
 * The tier a team's rows are compared in: a GotSport roster's on the team's birth years alone, every
 * other's (ECNL's, Hudl's) on the class year a row carries, else the team's birth years.
 */
export const teamTier = (team: Pick<ClubRosterTeam, 'url'>): CompareTier => (rosterSource(team) === 'gotsport' ? 'birth-years' : 'class-year');
