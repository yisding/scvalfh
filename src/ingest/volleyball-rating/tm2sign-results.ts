/**
 * One finished event read from TM2Sign's public API (DATA-SOURCES §1.18) as the rating keeps it: its girls' teams, each
 * with its code, and their scored matches. Fewer calls than the league pages' own read (src/ingest/ncva/ncva-read.ts):
 * the event, its age groups, its team rows, each age group's rounds, and its matches page by page.
 *
 * - An event or a round whose results are not public is left out, as on the NCVA's own results page.
 * - A match whose winner or loser is neither of its two teams is left out: its teams were changed after it was scored.
 * - A boys' or an adults' age group is left out, and so is a boys' team entered in a girls' one.
 */

import { z } from 'zod';

import { DivisionSchema, EventSchema, RoundSchema, SET_NUMBERS, TeamSchema } from '../sources/tm2sign/payload';
import { divisionsUrl, eventUrl, matchesUrl, readPaged, roundsUrl, teamsUrl, TM2_TIME_ZONE } from '../sources/tm2sign/requests';
import type { VolleyballResults } from './results-schema';
import { assembleResults, type SourceMatch } from './assemble';

/** One call's parsed body. */
export type Get = (url: string) => Promise<unknown>;

const score = z.number().int().nullable();
const MatchRow = z.looseObject({
  event_division_id: z.number().int(),
  scheduler_round_id: z.number().int().nullable(),
  start_time: z.number().int(),
  position_one_scheduler_team_id: z.number().int().nullable(),
  position_two_scheduler_team_id: z.number().int().nullable(),
  winning_scheduler_team_id: z.number().int().nullish(),
  losing_scheduler_team_id: z.number().int().nullish(),
  ...(Object.fromEntries(SET_NUMBERS.flatMap((n) => [[`position_one_score_${n}`, score], [`position_two_score_${n}`, score]])) as Record<
    `position_${'one' | 'two'}_score_${(typeof SET_NUMBERS)[number]}`,
    typeof score
  >),
});

const pacificDay = new Intl.DateTimeFormat('en-CA', { timeZone: TM2_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

export async function readTm2Results(get: Get, eventId: number, capturedOn: string): Promise<VolleyballResults> {
  const event = EventSchema.pick({ id: true, name: true, schedulerEventProfile: true }).parse(await get(eventUrl(eventId)));
  if (!event.schedulerEventProfile.is_result_lookup_public_view_enabled) throw new Error(`tm2sign: event ${eventId} keeps its results private`);
  const divisions = z.array(DivisionSchema.pick({ id: true, name: true })).parse(await get(divisionsUrl(eventId)));
  const teams = z.array(TeamSchema.pick({ id: true, name: true, club_name: true, alternate_identifier: true }).extend({ club_name: z.string().nullable() })).parse(await get(teamsUrl(eventId)));
  const hidden = new Set<number>();
  for (const d of divisions) {
    const rounds = z.array(RoundSchema.pick({ id: true, is_result_lookup_public_view_enabled: true })).parse(await get(roundsUrl(d.id)));
    for (const r of rounds) if (!r.is_result_lookup_public_view_enabled) hidden.add(r.id);
  }
  const rows = z.array(MatchRow).parse(await readPaged((page) => matchesUrl(eventId, { page }), get));
  const matches = rows.flatMap((m): SourceMatch[] => {
    const [a, b] = [m.position_one_scheduler_team_id, m.position_two_scheduler_team_id];
    if (a === null || b === null || (m.scheduler_round_id !== null && hidden.has(m.scheduler_round_id))) return [];
    const [won, lost] = [m.winning_scheduler_team_id, m.losing_scheduler_team_id];
    if ([won, lost].some((t) => t != null && t !== a && t !== b)) return [];
    const sets = SET_NUMBERS.flatMap((n): [number, number][] => {
      const [x, y] = [m[`position_one_score_${n}`], m[`position_two_score_${n}`]];
      return x === null || y === null || x + y === 0 ? [] : [[x, y]];
    });
    return [{ date: pacificDay.format(new Date(m.start_time * 1000)), division: m.event_division_id, a, b, sets, winner: won === a ? 'a' : won === b ? 'b' : null }];
  });
  return assembleResults({
    id: `tm2sign-${eventId}`,
    name: event.name,
    source: 'tm2sign',
    url: eventUrl(eventId),
    capturedOn,
    partial: hidden.size > 0,
    divisions: divisions.map((d) => ({ id: d.id, name: d.name })),
    teams: teams.map((t) => ({ id: t.id, code: t.alternate_identifier, name: t.name, club: t.club_name })),
    matches,
  });
}
