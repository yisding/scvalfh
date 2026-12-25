/**
 * One finished event read from Advanced Event Systems' public results site (USA Volleyball's and AAU's nationals, the
 * qualifiers, the WCVBA's leagues: DATA-SOURCES §1.20) as the rating keeps it. An event there can have a thousand teams, so
 * it is read for the region's: a division with none of its teams is not read at all.
 *
 * - Every team of the event comes in one answer, with its code and club.
 * - A division with three or more of the region's teams is read by its brackets and the pools they played in; one with
 *   fewer, by those teams' own schedules. `whole` reads every pool and bracket, for a tournament that is nearly all theirs.
 * - A match not finished is left out; one that ended level in sets is kept. No roster and no note is asked for.
 */

import { z } from 'zod';

import { assembleResults, type SourceMatch } from './assemble';
import type { VolleyballResults } from './results-schema';
import { HOME_REGION, readCode, tidyCode } from './team-code';
import type { Get } from './tm2sign-results';

const SITE = 'https://results.advancedeventsystems.com';
/** How many of the region's teams make a division worth its brackets, not the teams' schedules alone. */
const MANY = 3;

const Event = z.looseObject({ EventId: z.number().int(), Name: z.string() });
const SetScore = z.looseObject({ FirstTeamScore: z.number().nullish(), SecondTeamScore: z.number().nullish() });
const Side = z.looseObject({ TeamId: z.number().nullish() }).nullish();
/** `TypeOfOutcome` of a match played and level in sets, as a pool's two-set matches can be. */
const LEVEL = 3;
const Match = z.looseObject({
  MatchId: z.number(),
  FirstTeamId: z.number().nullish(),
  SecondTeamId: z.number().nullish(),
  FirstTeam: Side,
  SecondTeam: Side,
  TypeOfOutcome: z.number().nullish(),
  HasScores: z.boolean().nullish(),
  FirstTeamWon: z.boolean().nullish(),
  SecondTeamWon: z.boolean().nullish(),
  ScheduledStartDateTime: z.string().nullish(),
  Sets: z.array(SetScore).nullish(),
});
const Teams = z.looseObject({
  '@odata.count': z.number(),
  value: z.array(
    z.looseObject({
      TeamId: z.number(),
      TeamName: z.string(),
      TeamCode: z.string().nullish(),
      /** The name as its pages print it, the region behind it: `Vision 16 Gold (NC) (3)`, the seed last. */
      TeamText: z.string().nullish(),
      MatchesWon: z.number().nullish(),
      MatchesLost: z.number().nullish(),
      Club: z.looseObject({ Name: z.string().nullish() }).nullish(),
      Division: z.looseObject({ DivisionId: z.number(), Name: z.string() }).nullish(),
    }),
  ),
});
const PlayDays = z.array(z.looseObject({ DateTime: z.string(), HasPools: z.boolean().nullish(), HasBrackets: z.boolean().nullish() }));
const Pools = z.array(z.looseObject({ PlayId: z.number(), Teams: z.array(z.looseObject({ TeamId: z.number().nullish() })).nullish() }));
interface Node {
  Match?: unknown;
  TopSource?: Node | null;
  BottomSource?: Node | null;
}
const Brackets = z.array(z.looseObject({ Roots: z.array(z.custom<Node>()).nullish() }));
const Sheet = z.looseObject({ Matches: z.array(z.unknown()).nullish() });
const Schedule = z.array(z.looseObject({ Match: z.unknown() }));

/** Whether a team is the region's: by its code, or, with none, by the region its label prints. */
function isHome(code: string | null, label: string | null | undefined): boolean {
  const region = code ? readCode(code).region : /\(([A-Z]{2})\)(?: \(\d+\))?$/.exec(label ?? '')?.[1];
  return region === HOME_REGION;
}

export async function readAesResults(get: Get, key: string, capturedOn: string, { whole = false } = {}): Promise<VolleyballResults> {
  if (!/^[A-Za-z0-9+=]+$/.test(key)) throw new Error(`aes: ${key} is no event key`);
  const event = Event.parse(await get(`${SITE}/api/event/${key}`));
  const listed = Teams.parse(await get(`${SITE}/odata/${key}/standings(dId=null,cId=null,tIds=[])?$orderby=TeamCode&$count=true`));
  // Its server has answered one query with another's rows: a list that is not whole is not read.
  if (listed.value.length !== listed['@odata.count']) throw new Error(`aes: ${key} lists ${listed.value.length} of ${listed['@odata.count']} teams`);
  /** Each division's name, and the region's teams in it with how many matches each has won or lost. */
  const divisions = new Map<number, { name: string; home: Map<number, number> }>();
  for (const t of listed.value) {
    if (!t.Division) continue;
    const d = divisions.get(t.Division.DivisionId) ?? { name: t.Division.Name, home: new Map<number, number>() };
    if (isHome(tidyCode(t.TeamCode), t.TeamText)) d.home.set(t.TeamId, (t.MatchesWon ?? 0) + (t.MatchesLost ?? 0));
    divisions.set(t.Division.DivisionId, d);
  }

  const matches = new Map<number, SourceMatch>();
  for (const [division, { home }] of divisions) {
    if (home.size === 0 && !whole) continue;
    const at = `${SITE}/api/event/${key}/division/${division}`;
    const decided = new Map<number, Set<number>>();
    const add = (row: unknown) => {
      if (!row) return;
      const m = Match.parse(row);
      const [a, b] = [m.FirstTeamId ?? m.FirstTeam?.TeamId, m.SecondTeamId ?? m.SecondTeam?.TeamId];
      const finished = m.FirstTeamWon || m.SecondTeamWon || (m.HasScores && m.TypeOfOutcome === LEVEL);
      if (!a || !b || !finished) return;
      if (m.FirstTeamWon || m.SecondTeamWon) for (const t of [a, b]) decided.set(t, (decided.get(t) ?? new Set()).add(m.MatchId));
      const sets = (m.Sets ?? []).flatMap(({ FirstTeamScore: x, SecondTeamScore: y }): [number, number][] => (x == null || y == null || x + y === 0 ? [] : [[x, y]]));
      const date = m.ScheduledStartDateTime?.slice(0, 10) ?? '';
      // A forfeit has no time: `0001-01-01`.
      if (date > '2000') matches.set(m.MatchId, { date, division, a, b, sets, winner: m.FirstTeamWon ? 'a' : m.SecondTeamWon ? 'b' : null });
    };
    const readSchedule = async (team: number) => {
      for (const x of Schedule.parse(await get(`${at}/team/${team}/schedule/past`))) add(x.Match);
    };
    if (!whole && home.size < MANY) {
      // Every one, whatever its record: a match level in sets is in no team's wins or losses.
      for (const team of home.keys()) await readSchedule(team);
      continue;
    }
    const walk = (n: Node | null | undefined): void => {
      if (!n) return;
      add(n.Match);
      walk(n.TopSource);
      walk(n.BottomSource);
    };
    const read = new Set<number>();
    for (const day of PlayDays.parse(await get(`${at}/playdays`))) {
      const date = day.DateTime.slice(0, 10);
      if (day.HasBrackets) for (const b of Brackets.parse(await get(`${at}/brackets/${date}`))) for (const root of b.Roots ?? []) walk(root);
      if (!day.HasPools) continue;
      for (const pool of Pools.parse(await get(`${at}/pools/${date}`))) {
        const theirs = whole || (pool.Teams ?? []).some((t) => t.TeamId != null && home.has(t.TeamId));
        if (!theirs || read.has(pool.PlayId)) continue;
        read.add(pool.PlayId);
        for (const m of Sheet.parse(await get(`${SITE}/api/event/${key}/poolsheet/${pool.PlayId}`)).Matches ?? []) add(m);
      }
    }
    // A crossover is in no pool and no bracket: the schedules of those with matches not met yet.
    for (const [team, played] of home) if ((decided.get(team)?.size ?? 0) < played) await readSchedule(team);
  }
  return assembleResults({
    id: `aes-${event.EventId}`,
    name: event.Name,
    source: 'aes',
    url: `${SITE}/event/${key}/home`,
    capturedOn,
    partial: !whole,
    divisions: [...divisions].map(([d, { name: division }]) => ({ id: d, name: division })),
    teams: listed.value.map((t) => ({ id: t.TeamId, code: t.TeamCode ?? null, name: t.TeamName, club: t.Club?.Name ?? null })),
    matches: [...matches.values()],
  });
}
