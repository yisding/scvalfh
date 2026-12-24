/**
 * What TM2Sign answers, as far as it is read (zod). A declared field that is missing or of another type fails the read
 * (a ZodError), so the source's drift stops a refresh instead of writing a guess.
 *
 * What the fields mean: an unplayed set is `null` and 0 is a score; an unplayed match has null winner, loser, set
 * counts and points. Times are Unix seconds, true instants. `is_published` is not the visibility flag: the event's and
 * the round's `is_result_lookup_public_view_enabled` are. A team row has no age-group field but its `event_division_id`
 * and its code.
 *
 * Left undeclared on purpose: a match's four officials' slots, a roster's `staff`, `is_published`, and a team's
 * `club_team_id` (the club's slot for an age group, other players a season later) but in TeamSlotSchema, which
 * `teamClubSlots` alone reads.
 */

import { z } from 'zod';

/** What a whole read of one event holds: each call's body or rows, as parsed JSON. No roster: the event file holds none. */
export interface Tm2Raw {
  /** `events/<id>`. */
  event: unknown;
  /** `event-divisions`. */
  divisions: unknown;
  /** `scheduler-rounds`, every age group's rows together. */
  rounds: unknown;
  /** `scheduler-groups`, every page's rows. */
  groups: unknown;
  /** `scheduler-pool-brackets`, every row. */
  poolBrackets: unknown;
  /** `scheduler-courts`, every row. */
  courts: unknown;
  /** `scheduler-teams`, every row. */
  teams: unknown;
  /** `scheduler-matches`, every row. */
  matches: unknown;
  /** `league-standings`, by age group. */
  standings: ReadonlyArray<{ divisionId: number; rows: unknown }>;
}

// Only the fields read are declared; required unless nullable. Typed from the rows the captures were cut from
// (tests/fixtures/tm2sign/README.md): a key none of them lacked is required, and a value none of them held null is
// not nullable, but where the plan says "or null" (a seat not yet filled, a match not yet played) it is allowed.

const int = z.number().int();

const nullableInt = int.nullable();

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const kind = z.enum(['pool', 'bracket']);

export const EventSchema = z.looseObject({
  id: int,
  name: z.string().min(1),
  event_dates: z.array(isoDay),
  timezone: z.string(),
  schedulerEventProfile: z.looseObject({ event_id: int, is_result_lookup_public_view_enabled: z.boolean() }),
});

export const DivisionSchema = z.looseObject({
  id: int,
  event_id: int,
  name: z.string().min(1),
  abbreviation: z.string(),
  division_dates: z.array(isoDay),
  view_order: int,
});

export const RoundSchema = z.looseObject({
  id: int,
  event_id: int,
  event_division_id: int,
  name: z.string().min(1),
  abbreviation: z.string(),
  round_order: int,
  is_result_lookup_public_view_enabled: z.boolean(),
  is_league_standings_round: z.boolean(),
});

export const GroupSchema = z.looseObject({
  id: int,
  event_id: int,
  scheduler_round_id: int,
  event_division_id: int,
  name: z.string().min(1),
  abbreviation: z.string(),
  group_order: int,
});

export const PoolBracketSchema = z.looseObject({
  id: int,
  event_id: int,
  scheduler_group_id: int,
  scheduler_round_id: int,
  event_division_id: int,
  name: z.string().min(1),
  abbreviation: z.string(),
  friendly_label: z.string(),
  type: kind,
  number_of_teams: int,
  pool_bracket_order: int,
  is_all_pool_style_matches_completed: z.boolean(),
  winner_finishes_position_number: nullableInt,
});

export const CourtSchema = z.looseObject({
  id: int,
  event_id: int,
  name: z.string().min(1),
  abbreviation: z.string(),
  schedulerCourtLocation: z.looseObject({ id: int, name: z.string().min(1) }),
});

export const TeamSchema = z.looseObject({
  id: int,
  event_id: int,
  event_division_id: int,
  name: z.string().min(1),
  club_name: z.string(),
  alternate_identifier: z.string().nullable(),
});

export const SET_NUMBERS = ['one', 'two', 'three', 'four', 'five'] as const;

const scoreFields = Object.fromEntries(
  (['one', 'two'] as const).flatMap((side) => SET_NUMBERS.map((n) => [`position_${side}_score_${n}`, nullableInt] as const)),
) as Record<`position_${'one' | 'two'}_score_${(typeof SET_NUMBERS)[number]}`, typeof nullableInt>;

export const MatchSchema = z.looseObject({
  id: int,
  event_id: int,
  event_division_id: int,
  scheduler_round_id: int,
  scheduler_group_id: int,
  scheduler_pool_bracket_id: int,
  scheduler_court_id: int,
  start_time: int,
  end_time: int,
  timezone: z.string(),
  friendly_label: z.string(),
  pool_bracket_type: kind,
  is_split: z.boolean(),
  is_tiebreaker: z.boolean(),
  position_one_scheduler_team_id: nullableInt,
  position_two_scheduler_team_id: nullableInt,
  position_one_seed_number: nullableInt,
  position_two_seed_number: nullableInt,
  position_one_seed_root_number: nullableInt,
  position_two_seed_root_number: nullableInt,
  position_one_tracking_label: z.string().nullable(),
  position_two_tracking_label: z.string().nullable(),
  position_one_match_set_wins: nullableInt,
  position_two_match_set_wins: nullableInt,
  ...scoreFields,
  winning_scheduler_team_id: nullableInt,
  losing_scheduler_team_id: nullableInt,
  work_team_scheduler_team_id: nullableInt,
});

export const StandingSchema = z.looseObject({
  team_id: int,
  place: nullableInt,
  league_score: z.number().nullable(),
  // PHP writes an empty map as `[]`: not seen, allowed.
  rounds: z.union([
    z.record(z.string(), z.looseObject({ group_id: int, finish: nullableInt, league_score: z.number().nullable() })),
    z.array(z.never()).length(0),
  ]),
});

// `players` is required: a team with no players answers `players: []`, so an answer without the list is not a roster.
export const RosterSchema = z.looseObject({
  players: z.array(
    z.looseObject({
      first_name: z.string().nullable().optional(),
      last_name: z.string().nullable().optional(),
      // The kept copy's own limit (src/ingest/club-rosters/club-rosters.ts `number`): a larger one fails the read, not the file.
      uniform_number: z.number().int().min(0).max(999).nullable().optional(),
    }),
  ),
});

export const TeamSlotSchema = z.looseObject({ id: int, event_id: int, club_team_id: nullableInt });
