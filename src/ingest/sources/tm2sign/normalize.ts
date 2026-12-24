/**
 * TM2Sign's rows (./payload.ts) → our values (./values.ts). Pure. Each list is read by one rule: every row of the event
 * asked for, none listed twice, in id order. A read that cannot be given faithfully (a row of another event, a set with
 * one side's points, another time zone) throws `tm2sign: …`, so a refresh fails and the committed file stays.
 *
 * Never given: a match's officials, a roster's staff, `is_published`, and a team's `club_team_id`, but through
 * `teamClubSlots`, which writes it nowhere. Held by tests/ingest/sources/tm2sign/normalize.test.ts.
 */

import { z } from 'zod';

import { recaseNameParts } from '../../../domain/names/confirmed-spellings';
import {
  CourtSchema,
  DivisionSchema,
  EventSchema,
  GroupSchema,
  MatchSchema,
  PoolBracketSchema,
  RosterSchema,
  RoundSchema,
  SET_NUMBERS,
  StandingSchema,
  TeamSchema,
  TeamSlotSchema,
  type Tm2Raw,
} from './payload';
import { fail, id, TM2_TIME_ZONE } from './requests';
import type {
  Tm2Court,
  Tm2Division,
  Tm2DivisionStandings,
  Tm2Event,
  Tm2Group,
  Tm2Match,
  Tm2MatchSide,
  Tm2Normalized,
  Tm2PoolBracket,
  Tm2RosterPlayer,
  Tm2Round,
  Tm2Standing,
  Tm2Team,
} from './values';

/** The tracking label a seat that comes from nowhere sometimes carries instead of null (2164's 824778). */
const UNAVAILABLE_LABEL = 'Unavailable';

/** "G16RROCK2NC" → 16: the age a girls' USAV team code starts with; null for no code or any other form. */
export function usavAge(code: string | null | undefined): number | null {
  const m = /^G(\d{2})/.exec(code ?? '');
  return m ? Number(m[1]) : null;
}

/** Unix seconds as the repository writes an instant: UTC, no milliseconds. */
function instant(seconds: number): string {
  return new Date(seconds * 1000).toISOString().replace(/\.000Z$/, 'Z');
}

/**
 * A list's rows, parsed, each of `eventId` and none listed twice, by id: the rule every list of one event is read by.
 * A row of another event is what a read of the unfiltered table gives.
 */
function eventRows<S extends z.ZodType<{ id: number; event_id: number }>>(what: string, schema: S, rows: unknown, eventId: number): Array<z.infer<S>> {
  const parsed = z.array(schema).parse(rows);
  const seen = new Set<number>();
  for (const row of parsed) {
    if (row.event_id !== eventId) fail(`${what} ${row.id} is of event ${row.event_id}, not ${eventId}: was the filter read?`);
    if (seen.has(row.id)) fail(`${what} ${row.id} is listed twice`);
    seen.add(row.id);
  }
  return [...parsed].sort((a, b) => a.id - b.id);
}

/** An event (`events/<id>`): its name, days and public flag. Fails on another time zone. */
export function normalizeEvent(raw: unknown): Tm2Event {
  const e = EventSchema.parse(raw);
  if (e.timezone !== TM2_TIME_ZONE) fail(`event ${e.id} is in ${e.timezone}, not ${TM2_TIME_ZONE}`);
  if (e.schedulerEventProfile.event_id !== e.id) fail(`event ${e.id}'s scheduler profile is of event ${e.schedulerEventProfile.event_id}`);
  return { id: e.id, name: e.name, dates: [...e.event_dates], resultsPublic: e.schedulerEventProfile.is_result_lookup_public_view_enabled };
}

/** An event's age groups (`event-divisions`), by id. */
export function normalizeDivisions(rows: unknown, eventId: number): Tm2Division[] {
  return eventRows('division', DivisionSchema, rows, eventId).map((d) => ({
    id: d.id,
    name: d.name,
    abbreviation: d.abbreviation,
    dates: [...d.division_dates],
    order: d.view_order,
  }));
}

/** An event's rounds (`scheduler-rounds`, every age group's together), by id, each flag as read. */
export function normalizeRounds(rows: unknown, eventId: number): Tm2Round[] {
  return eventRows('round', RoundSchema, rows, eventId).map((r) => ({
    id: r.id,
    divisionId: r.event_division_id,
    name: r.name,
    abbreviation: r.abbreviation,
    order: r.round_order,
    resultsPublic: r.is_result_lookup_public_view_enabled,
    isLeagueStandingsRound: r.is_league_standings_round,
  }));
}

/** An event's groups (`scheduler-groups`), by id. */
export function normalizeGroups(rows: unknown, eventId: number): Tm2Group[] {
  return eventRows('group', GroupSchema, rows, eventId).map((g) => ({
    id: g.id,
    roundId: g.scheduler_round_id,
    divisionId: g.event_division_id,
    name: g.name,
    abbreviation: g.abbreviation,
    order: g.group_order,
  }));
}

/** An event's pools and brackets (`scheduler-pool-brackets`), by id. */
export function normalizePoolBrackets(rows: unknown, eventId: number): Tm2PoolBracket[] {
  return eventRows('pool or bracket', PoolBracketSchema, rows, eventId).map((p) => ({
    id: p.id,
    groupId: p.scheduler_group_id,
    roundId: p.scheduler_round_id,
    divisionId: p.event_division_id,
    kind: p.type,
    name: p.name,
    abbreviation: p.abbreviation,
    label: p.friendly_label,
    order: p.pool_bracket_order,
    teams: p.number_of_teams,
    complete: p.is_all_pool_style_matches_completed,
    winnerFinishes: p.winner_finishes_position_number,
  }));
}

/** An event's courts (`scheduler-courts`), by id, each with its site's id and name. */
export function normalizeCourts(rows: unknown, eventId: number): Tm2Court[] {
  return eventRows('court', CourtSchema, rows, eventId).map((c) => ({
    id: c.id,
    name: c.name,
    abbreviation: c.abbreviation,
    site: { id: c.schedulerCourtLocation.id, name: c.schedulerCourtLocation.name },
  }));
}

/**
 * An event's team rows (`scheduler-teams`), by id: row id, age group, name, club and USAV code (an empty code is
 * none). A team in two age groups stays two rows. `club_team_id` is never read (header, "Dropped on purpose").
 */
export function normalizeTeams(rows: unknown, eventId: number): Tm2Team[] {
  return eventRows('team', TeamSchema, rows, eventId).map((t) => {
    const code = t.alternate_identifier === '' ? null : t.alternate_identifier;
    return { id: t.id, divisionId: t.event_division_id, name: t.name, club: t.club_name, code, age: usavAge(code) };
  });
}

/**
 * Each team row's `club_team_id` (null where the row has none), by row id: read only by scripts/refresh/fetch-ncva.ts, to
 * tell the two exceptions to "a code is a team" apart within one event (a code on two rows of one age group with
 * two of these ids is two teams; one id under two codes is one team the source lists twice). Never written to a
 * file, and never a key across events or seasons: the next season the same id is the club's team of that age
 * group with other players (header, "Dropped on purpose").
 */
export function teamClubSlots(rows: unknown, eventId: number): Map<number, number | null> {
  return new Map(eventRows('team', TeamSlotSchema, rows, eventId).map((t) => [t.id, t.club_team_id]));
}

/** A match's sets, one to five in order: a set is there when either side has points; one side alone, or a gap, fails. */
function setsOf(m: z.infer<typeof MatchSchema>): Array<[number, number]> {
  const sets: Array<[number, number]> = [];
  for (const [i, n] of SET_NUMBERS.entries()) {
    const one = m[`position_one_score_${n}`];
    const two = m[`position_two_score_${n}`];
    if (one === null && two === null) continue;
    if (one === null || two === null) return fail(`match ${m.id} has one side's points in set ${i + 1}`);
    if (sets.length !== i) return fail(`match ${m.id} has set ${i + 1} but not set ${i}`);
    sets.push([one, two]);
  }
  return sets;
}

/** A seat's tracking label as read, the placeholder `Unavailable` (a seat that comes from nowhere) as null. */
function trackingLabel(label: string | null): string | null {
  return label === UNAVAILABLE_LABEL ? null : label;
}

/**
 * An event's matches (`scheduler-matches`), by id: times as instants, both seats, every set's points as the match
 * holds them, winner, loser, flags as read, the tracking labels (the placeholder `Unavailable` as null) and the
 * work team's id. The officials' slots and `is_published` are never read. Fails on another time zone and on a set
 * with one side's points or after a missing one.
 */
export function normalizeMatches(rows: unknown, eventId: number): Tm2Match[] {
  return eventRows('match', MatchSchema, rows, eventId).map((m) => {
    if (m.timezone !== TM2_TIME_ZONE) fail(`match ${m.id} is in ${m.timezone}, not ${TM2_TIME_ZONE}`);
    const side = (p: 'one' | 'two'): Tm2MatchSide => ({
      teamId: m[`position_${p}_scheduler_team_id`],
      seed: m[`position_${p}_seed_number`],
      poolSeed: m[`position_${p}_seed_root_number`],
      trackingLabel: trackingLabel(m[`position_${p}_tracking_label`]),
      setsWon: m[`position_${p}_match_set_wins`],
    });
    return {
      id: m.id,
      divisionId: m.event_division_id,
      roundId: m.scheduler_round_id,
      groupId: m.scheduler_group_id,
      poolBracketId: m.scheduler_pool_bracket_id,
      kind: m.pool_bracket_type,
      courtId: m.scheduler_court_id,
      start: instant(m.start_time),
      end: instant(m.end_time),
      label: m.friendly_label,
      sides: [side('one'), side('two')],
      sets: setsOf(m),
      winnerTeamId: m.winning_scheduler_team_id,
      loserTeamId: m.losing_scheduler_team_id,
      isSplit: m.is_split,
      isTiebreaker: m.is_tiebreaker,
      workTeamId: m.work_team_scheduler_team_id,
    };
  });
}

/** An age group's league standings: by place (none last), then row id; each team's rounds by round id. */
export function normalizeStandings(rows: unknown, divisionId: number): Tm2DivisionStandings {
  id(divisionId, 'a division id');
  const parsed = z.array(StandingSchema).parse(rows);
  const seen = new Set<number>();
  const out = parsed.map((s): Tm2Standing => {
    if (seen.has(s.team_id)) fail(`standing of team ${s.team_id} is listed twice (division ${divisionId})`);
    seen.add(s.team_id);
    const rounds = Array.isArray(s.rounds)
      ? []
      : Object.entries(s.rounds).map(([key, r]) => ({
          roundId: /^[1-9]\d*$/.test(key) ? Number(key) : fail(`standing of team ${s.team_id} has a round ${key}, not a round id`),
          groupId: r.group_id,
          finish: r.finish,
          leagueScore: r.league_score,
        }));
    rounds.sort((a, b) => a.roundId - b.roundId);
    return { teamId: s.team_id, place: s.place, leagueScore: s.league_score, rounds };
  });
  out.sort((a, b) => (a.place ?? Number.POSITIVE_INFINITY) - (b.place ?? Number.POSITIVE_INFINITY) || a.teamId - b.teamId);
  return { divisionId, rows: out };
}

/**
 * A roster's players, in the roster's order: each name trimmed (none given reads as ''), a row with both names
 * blank left out, with her `uniform_number` where the roster gives one. A name typed in capitals or with none is
 * recased by the rule every roster's names are (src/domain/names/confirmed-spellings.ts `recaseNameParts`: one decision from the
 * two names together, so "Jessy DE CASTRO" is "Jessy De Castro" and "Anna de la Cruz" keeps its "de la"); a compare
 * reads names without case (`nameKey`), so no match changes with it. Its `staff` are never copied. A ZodError on an
 * answer that is not a roster: one with no `players` list (an empty team's is `[]`), so an error answered with a 200
 * is never written as a team with no players. Not part of `normalize`: only the roster fetch reads rosters.
 */
export function normalizeRoster(raw: unknown): Tm2RosterPlayer[] {
  const parsed = RosterSchema.parse(raw);
  return parsed.players
    .map((p) => ({ firstName: (p.first_name ?? '').trim(), lastName: (p.last_name ?? '').trim(), number: p.uniform_number ?? null }))
    .filter((p) => p.firstName !== '' || p.lastName !== '')
    .map(({ firstName, lastName, number }) => {
      const cased = recaseNameParts({ firstName, lastName, fullName: `${firstName} ${lastName}`.trim() });
      return { firstName: cased.firstName ?? '', lastName: cased.lastName ?? '', number };
    });
}

/**
 * A whole read of one event as plain typed values. Pure; throws `tm2sign: …` on a read it cannot give faithfully
 * (a row of another event, a row listed twice, a set with one side's points, another time zone), and a ZodError
 * on a field that is missing or of another type, so a refresh fails and the committed file stays as it was. What
 * the rows say of each other (a match's teams and pool exist, a team's rows share its code) is the event file's
 * schema to hold, not this function's.
 */
export function normalize(raw: Tm2Raw): Tm2Normalized {
  const event = normalizeEvent(raw.event);
  const seen = new Set<number>();
  const standings = raw.standings.map((s) => {
    if (seen.has(s.divisionId)) fail(`the standings of division ${s.divisionId} are given twice`);
    seen.add(s.divisionId);
    return normalizeStandings(s.rows, s.divisionId);
  });
  standings.sort((a, b) => a.divisionId - b.divisionId);
  return {
    event,
    divisions: normalizeDivisions(raw.divisions, event.id),
    rounds: normalizeRounds(raw.rounds, event.id),
    groups: normalizeGroups(raw.groups, event.id),
    poolBrackets: normalizePoolBrackets(raw.poolBrackets, event.id),
    courts: normalizeCourts(raw.courts, event.id),
    teams: normalizeTeams(raw.teams, event.id),
    matches: normalizeMatches(raw.matches, event.id),
    standings,
  };
}
