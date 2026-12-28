/**
 * What a rated event is: its age groups, its role, the kinds of its divisions. The events themselves are listed in
 * rated-events.ts, which gathers the lists beside it.
 */

export const RATING_AGES = ['u14', 'u16', 'u19'] as const;
export type RatingAge = (typeof RATING_AGES)[number];

/**
 * A rated game's age: an age group's, or `open`, one division for high school girls of every age (the Winter Escape's:
 * "11v11 games for 2027-2030 grads"). Such a team is no age group's, and no source says which of its players are: it is
 * read as half its club's U-16 and half its U-19 (DESIGN §68.2).
 */
export const GAME_AGES = [...RATING_AGES, 'open'] as const;
export type GameAge = (typeof GAME_AGES)[number];

/** The age groups an open division's teams are drawn from, in equal parts (§68.2). */
export const OPEN_AGES = ['u16', 'u19'] as const satisfies readonly RatingAge[];

export type RatedEventRole = 'championship' | 'showcase' | 'indoor' | 'festival';

/**
 * What a division that is not girls' eleven a side, nor a girls' indoor one, is (§70):
 *
 * - `small`: seven or six a side outdoors, girls' or co-ed. A game counts as an 11v11 showcase game does.
 * - `coed`: an indoor division co-ed teams play in, some of them beside girls' teams. A game weighs what a National
 *   Indoor Festival's does.
 *
 * Both tell about a club's level at the age group, and neither about its depth or its place in the ranking's minimum of
 * games: a 7v7 or co-ed team is no squad the club could send to a championship.
 */
export type DivisionKind = 'small' | 'coed';

/** What a rated game is: its division's kind, or else its event's role. */
export type GameRole = RatedEventRole | DivisionKind;
export const GAME_ROLES = ['championship', 'showcase', 'indoor', 'festival', 'small', 'coed'] as const satisfies readonly GameRole[];

export interface RatedEvent {
  /** The edition id (archive, ranking) or this list's own id for a live file. */
  id: string;
  source: 'archive' | 'ranking' | 'live';
  role: RatedEventRole;
  /** A live file's name under data/field-hockey/, and the TourneyMachine tournament it must hold. */
  live?: { file: string; tournamentId: string };
  /** Division name, exactly as the file prints it → age group, or `open`. Every other division is skipped. */
  divisions: Readonly<Record<string, GameAge>>;
  /** The rated divisions that are 7v7 (or 6v6) or co-ed (§70), by name; every other is of the event's role. */
  kinds?: Readonly<Record<string, DivisionKind>>;
  /**
   * The divisions are separate competitions, so a name in two of one age group is two squads (JPOL's Elite and its
   * region's, §68.3; the U-14 National Indoor Tournament's two waves, §69.1), and each is read with its division after
   * its name. Elsewhere it is one team at two stages, as in the U-16 and U-19 tournament's pools and tiers.
   */
  separateDivisions?: true;
  /**
   * The divisions the organizer makes an age group's top flight; the age group's other divisions are lower ones, and the
   * flights never meet. A club's team in a lower flight is its lesser one where it has a team in the top flight too, and
   * is expected below the club's level (RatingParams.lowerFlight, §81.8).
   */
  topFlights?: readonly string[];
  /**
   * The organizer drew the pools by strength, checked against last season's levels (§72.2): teams that meet are closer
   * than their clubs are, so forecasts of its games are pulled toward level (RatingParams.seededMargin).
   */
  seededPools?: true;
  /**
   * An indoor event a club or a company runs. How many teams a club brings to one is no sign of its depth: the clubs that
   * brought the most did no better at the championships for it (§81.2). Its games count like any indoor event's.
   */
  noDepth?: true;
}
