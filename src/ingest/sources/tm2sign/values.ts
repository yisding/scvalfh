/**
 * A TM2Sign event as plain typed values: what ./normalize.ts makes of the answers and what the event file and the
 * roster fetch are written from. Ids are the source's own row ids, instants are UTC, and days are Pacific.
 */

/** An event (`events/<id>`). */
export interface Tm2Event {
  /** The source's event id (2136: the 2026 Power League). */
  id: number;
  /** Its name as the source gives it. */
  name: string;
  /** Its days as the source lists them (`event_dates`, YYYY-MM-DD, Pacific). */
  dates: string[];
  /** `schedulerEventProfile.is_result_lookup_public_view_enabled`, as read: results are public only while true. */
  resultsPublic: boolean;
}

/** An age group of an event ("16", "18 Championship", "18/17 League"): an `event-divisions` row. */
export interface Tm2Division {
  /** The age group's id (`event_division_id` on every other row). */
  id: number;
  /** Its name ("16 Championship"). */
  name: string;
  /** Its short name ("16"). */
  abbreviation: string;
  /** `division_dates`: the days it plays (YYYY-MM-DD, Pacific). */
  dates: string[];
  /** `view_order`, the source's own order of its age groups. */
  order: number;
}

/** A round of an age group ("League 1"): a `scheduler-rounds` row. */
export interface Tm2Round {
  /** The round's id. */
  id: number;
  /** The age group it is of. */
  divisionId: number;
  /** Its name ("Qualifier Round 1"). */
  name: string;
  /** Its short name ("R1"), the `R1` of a friendly label. */
  abbreviation: string;
  /** `round_order`. */
  order: number;
  /** The round's own `is_result_lookup_public_view_enabled`, as read. */
  resultsPublic: boolean;
  /** `is_league_standings_round`, as read: whether the round counts toward the league standings. */
  isLeagueStandingsRound: boolean;
}

/** A group of a round ("Group 1"): a `scheduler-groups` row. */
export interface Tm2Group {
  /** The group's id. */
  id: number;
  /** The round it is of. */
  roundId: number;
  /** The age group it is of. */
  divisionId: number;
  /** Its name ("Group 1"). */
  name: string;
  /** Its short name ("G1"). */
  abbreviation: string;
  /** `group_order`. */
  order: number;
}

/** A pool or a bracket of a group: a `scheduler-pool-brackets` row. */
export interface Tm2PoolBracket {
  /** The pool's or bracket's id (`scheduler_pool_bracket_id` on a match). */
  id: number;
  /** The group it is of. */
  groupId: number;
  /** The round it is of. */
  roundId: number;
  /** The age group it is of. */
  divisionId: number;
  /** `type`. */
  kind: 'pool' | 'bracket';
  /** Its name ("Pool 1", "Crossover Bracket 1"). */
  name: string;
  /** Its short name ("P1", "b1"). */
  abbreviation: string;
  /** `friendly_label` ("11R1G1P1"): what a tracking label points at. */
  label: string;
  /** `pool_bracket_order`. */
  order: number;
  /** `number_of_teams`. */
  teams: number;
  /** `is_all_pool_style_matches_completed`, as read: no rank is shown before it. */
  complete: boolean;
  /** `winner_finishes_position_number`, or null. */
  winnerFinishes: number | null;
}

/** A court of an event: a `scheduler-courts` row. */
export interface Tm2Court {
  /** The court's id (`scheduler_court_id` on a match). */
  id: number;
  /** Its name ("SMEC 16"). */
  name: string;
  /** Its short name ("CT 25"). */
  abbreviation: string;
  /** Its site (`schedulerCourtLocation`): a name only; the feed gives no city. */
  site: { id: number; name: string };
}

/** A team row: one team in one age group of one event (a `scheduler-teams` row). */
export interface Tm2Team {
  /** The row's id: one team in one age group of one event; the id in a roster's address and in every match. */
  id: number;
  /** The age group the row is entered in (`event_division_id`): the row has no age-group field of its own. */
  divisionId: number;
  /** Its name as the source gives it. */
  name: string;
  /** `club_name`. */
  club: string;
  /** The USAV code (`alternate_identifier`, "G16RROCK2NC"): the team within a season. Null where the row has none. */
  code: string | null;
  /** The age the code starts with (`usavAge`), or null. */
  age: number | null;
}

/** One seat of a match: position one or position two. */
export interface Tm2MatchSide {
  /** The team's row id, or null while the seat is not filled. */
  teamId: number | null;
  /** `_seed_number`, as given (801258's position two: 19). */
  seed: number | null;
  /** `_seed_root_number`, as given (801258's position two: 3, in a pool of three). */
  poolSeed: number | null;
  /**
   * Where the seat's team comes from ("16R3G1P1-1st", "16R3G1B1M1*W"): what a bracket is drawn from. Null where the
   * source gives none, or gives the placeholder `Unavailable`.
   */
  trackingLabel: string | null;
  /** `_match_set_wins`, or null before a result. */
  setsWon: number | null;
}

/** A match: a `scheduler-matches` row. */
export interface Tm2Match {
  /** The match's id. */
  id: number;
  /** The age group it is of. */
  divisionId: number;
  /** The round it is of. */
  roundId: number;
  /** The group it is of. */
  groupId: number;
  /** The pool or bracket it is of. */
  poolBracketId: number;
  /** `pool_bracket_type`. */
  kind: 'pool' | 'bracket';
  /** The court it is on. */
  courtId: number;
  /** Its start, an instant (UTC, `2026-01-31T16:00:00Z`). */
  start: string;
  /** Its end, an instant. */
  end: string;
  /** `friendly_label` ("16R1G1P1M1"). */
  label: string;
  /** Position one, then position two: the source's order; a club match has no host. */
  sides: [Tm2MatchSide, Tm2MatchSide];
  /** Each set played, in order, as [position one's points, position two's]: as many as the match holds, never assumed to be two or three. Empty before a result. 0 is a score. */
  sets: Array<[number, number]>;
  /** The winner's row id, or null before a result. */
  winnerTeamId: number | null;
  /** The loser's row id, or null before a result. */
  loserTeamId: number | null;
  /** `is_split`, as read. */
  isSplit: boolean;
  /** `is_tiebreaker`, as read. */
  isTiebreaker: boolean;
  /** The team that works (officiates) the match (`work_team_scheduler_team_id`): kept, shown by no page. */
  workTeamId: number | null;
}

/** One team's line of an age group's league standings. */
export interface Tm2Standing {
  /** The team's row id. */
  teamId: number;
  /** The team's `place`, as given; null where the source gives none. */
  place: number | null;
  /** Its total `league_score` (not always whole: 1341.75), as given; null where the source gives none. */
  leagueScore: number | null;
  /** Its finish in each round it played, by round id ascending; a round it did not play is absent. `leagueScore` is null outside a standings round. */
  rounds: Array<{ roundId: number; groupId: number; finish: number | null; leagueScore: number | null }>;
}

/** An age group's league standings (`event-divisions/<id>/league-standings`). */
export interface Tm2DivisionStandings {
  /** The age group. */
  divisionId: number;
  /** Its teams, by place (none last), then by row id. */
  rows: Tm2Standing[];
}

/**
 * One player of a roster: her two names as the roster spells them, trimmed, and recased where they were typed with no
 * case at all ("MURIEL HARRIS", "hannah wu": `recaseNameParts`, the rule a MaxPreps roster's names are read by), and
 * her number. Nothing else of a roster is read.
 */
export interface Tm2RosterPlayer {
  firstName: string;
  lastName: string;
  /** `uniform_number` (1 to 99 on the rosters read 2026-12-13); null when the roster gives none. */
  number: number | null;
}

/** A whole read of one event as plain typed values: every list by id, the standings by age group. */
export interface Tm2Normalized {
  event: Tm2Event;
  divisions: Tm2Division[];
  rounds: Tm2Round[];
  groups: Tm2Group[];
  poolBrackets: Tm2PoolBracket[];
  courts: Tm2Court[];
  teams: Tm2Team[];
  matches: Tm2Match[];
  standings: Tm2DivisionStandings[];
}
