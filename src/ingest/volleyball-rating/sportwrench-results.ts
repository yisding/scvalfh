/**
 * One finished event read from SportWrench's public results (the Las Vegas Classic, Red Rock Rave, the Pacific Northwest
 * Qualifier: DATA-SOURCES §1.20) as the rating keeps it: the event, its girls' divisions, each division's
 * standings for its teams and their codes, and each day's matches. No roster is asked for.
 *
 * - A match's `scores` print the winner's points first, `2-1 (25-20, 23-25, 15-10)`, but not always: `0-1 (8-15)` prints the
 *   loser's. So the sets won in front say whose come first.
 * - A match with no winner was not finished, and is left out.
 */

import { z } from 'zod';

import { assembleResults, type SourceEvent, type SourceMatch } from './assemble';
import type { VolleyballResults } from './results-schema';
import type { Get } from './tm2sign-results';

const API = 'https://eventslegacy.ottoevent.ai/api/esw';

const Id = z.union([z.string(), z.number()]).transform(String);
const Event = z.looseObject({ long_name: z.string(), days: z.array(z.string()).nullish(), match_days: z.array(z.string()).nullish() });
const Divisions = z.array(z.looseObject({ division_id: Id, name: z.string(), gender: z.string() }));
const Team = z.looseObject({ roster_team_id: Id, team_name: z.string(), organization_code: z.string().nullish(), club_name: z.string().nullish() });
const Match = z.looseObject({
  match_id: Id,
  division_id: Id,
  team1_roster_id: Id.nullish(),
  team2_roster_id: Id.nullish(),
  res_winner: Id.nullish(),
  scores: z.string().nullish(),
});

/** Every object of an answer that has the key, however deep its groups nest it. */
function having(key: string, value: unknown): unknown[] {
  if (value === null || typeof value !== 'object') return [];
  if (!Array.isArray(value) && key in value) return [value];
  return Object.values(value).flatMap((v) => having(key, v));
}

/** `2-1 (25-20, 23-25, 15-10)` as its sets, the first team's points first. */
function setsOf(scores: string, winner: '1' | '2'): [number, number][] {
  const [, x, y, printed] = /(\d+)\s*-\s*(\d+)\s*\(([^)]*)\)/.exec(scores) ?? [];
  const winnerFirst = x === undefined || Number(x) >= Number(y);
  const turned = winnerFirst === (winner === '2');
  return [...(printed ?? '').matchAll(/(\d+)\s*-\s*(\d+)/g)].map((m) => (turned ? [Number(m[2]), Number(m[1])] : [Number(m[1]), Number(m[2])]));
}

export async function readSportWrenchResults(get: Get, key: string, capturedOn: string): Promise<VolleyballResults> {
  if (!/^[0-9a-f]+$/.test(key)) throw new Error(`sportwrench: ${key} is no event key`);
  const at = `${API}/${key}`;
  const event = Event.parse(await get(at));
  const divisions = Divisions.parse(await get(`${at}/divisions`)).filter((d) => d.gender === 'female');
  const teams = new Map<string, SourceEvent['teams'][number]>();
  for (const d of divisions) {
    for (const row of having('roster_team_id', await get(`${at}/divisions/${d.division_id}/standings`))) {
      const t = Team.parse(row);
      teams.set(t.roster_team_id, { id: t.roster_team_id, code: t.organization_code ?? null, name: t.team_name, club: t.club_name ?? null });
    }
  }
  const matches = new Map<string, SourceMatch>();
  let unfinished = 0;
  const kept = new Set(divisions.map((d) => d.division_id));
  for (const day of event.days?.length ? event.days : (event.match_days ?? [])) {
    for (const row of having('match_id', await get(`${at}/courts_matches/${day}/hour/0/hours/24/0`))) {
      const m = Match.parse(row);
      if (!kept.has(m.division_id) || !m.team1_roster_id || !m.team2_roster_id) continue;
      if (m.res_winner !== '1' && m.res_winner !== '2') {
        unfinished += 1;
        continue;
      }
      matches.set(m.match_id, { date: day, division: m.division_id, a: m.team1_roster_id, b: m.team2_roster_id, sets: setsOf(m.scores ?? '', m.res_winner), winner: m.res_winner === '1' ? 'a' : 'b' });
    }
  }
  return assembleResults({
    id: `sportwrench-${key}`,
    name: event.long_name,
    source: 'sportwrench',
    url: at,
    capturedOn,
    partial: unfinished > 0,
    divisions: divisions.map((d) => ({ id: d.division_id, name: d.name })),
    teams: [...teams.values()],
    matches: [...matches.values()],
  });
}
