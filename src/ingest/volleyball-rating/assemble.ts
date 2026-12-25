/**
 * From what a source's reader found of one event to its file (./results-schema.ts), the same way for every source: the
 * girls' scored matches in a fixed order, only the teams and divisions they name, and no more of a team than the rating
 * reads.
 */

import { clubSeasonOf } from './club-season';
import { VolleyballResultsSchema, type VolleyballResults } from './results-schema';
import { HOME_REGION, readCode, tidyCode } from './team-code';

export interface SourceMatch {
  /** YYYY-MM-DD, the event's own day. */
  date: string;
  division: number | string;
  a: number | string;
  b: number | string;
  /** Each set that was played, the first team's points first. */
  sets: [number, number][];
  /** Who the source says won, where it says so apart from the sets. */
  winner?: 'a' | 'b' | null;
}

export interface SourceEvent {
  id: string;
  name: string;
  source: VolleyballResults['source'];
  url: string;
  capturedOn: string;
  partial: boolean;
  divisions: { id: number | string; name: string }[];
  teams: { id: number | string; code: string | null; name: string; club: string | null }[];
  matches: SourceMatch[];
}

/** A division for boys or men, for both together, or for adults and coaches. */
const NOT_GIRLS = /\b(boys?|mens?|men|co-?ed|adults?|coaches)\b/i;
/** A boys' team's code, which a few enter in a girls' division. */
const BOYS_CODE = /^B\d\d/i;

/** Whether the sets name the other side the winner: one of the two was typed wrong, and nothing says which. */
const contradicted = ({ sets, winner }: SourceMatch) => winner != null && sets.reduce((n, [x, y]) => n + Math.sign(x - y), 0) * (winner === 'a' ? 1 : -1) < 0;

const tidy = (s: string | null) => s?.replace(/\s+/g, ' ').trim() || null;

export function assembleResults(e: SourceEvent): VolleyballResults {
  const divisions = new Map(e.divisions.filter((d) => !NOT_GIRLS.test(d.name)).map((d) => [d.id, tidy(d.name)!]));
  const teams = new Map(e.teams.filter((t) => !BOYS_CODE.test(t.code?.trim() ?? '')).map((t) => [t.id, t]));
  const matches = e.matches.filter((m) => m.sets.length > 0 && !contradicted(m) && m.a !== m.b && divisions.has(m.division) && teams.has(m.a) && teams.has(m.b));
  if (matches.length === 0) throw new Error(`${e.source}: ${e.id} (${e.name}) holds no scored girls' match`);

  const usedDivisions = [...divisions.keys()].filter((id) => matches.some((m) => m.division === id));
  const rows = [...teams.values()]
    .filter((t) => matches.some((m) => m.a === t.id || m.b === t.id))
    .map((t) => {
      const code = tidyCode(t.code);
      // Another region's team is known by its code and club; its own name, often a coach's, says nothing more.
      const named = code === null || readCode(code).region === HOME_REGION;
      return { id: t.id, row: [code, named ? (tidy(t.name) ?? tidy(t.club)) : null, tidy(t.club)] as [string | null, string | null, string | null] };
    })
    .sort((x, y) => order(x.row[0] ?? '~', y.row[0] ?? '~') || order(x.row[1] ?? '', y.row[1] ?? '') || order(String(x.id), String(y.id)));
  const place = new Map(rows.map((r, i) => [r.id, i]));
  const divisionPlace = new Map(usedDivisions.map((id, i) => [id, i]));

  return VolleyballResultsSchema.parse({
    id: e.id,
    name: tidy(e.name),
    source: e.source,
    url: e.url,
    season: clubSeasonOf(matches[0]!.date),
    capturedOn: e.capturedOn,
    partial: e.partial,
    divisions: usedDivisions.map((id) => divisions.get(id)!),
    teams: rows.map((r) => r.row),
    matches: matches
      .map((m) => [m.date, divisionPlace.get(m.division)!, place.get(m.a)!, place.get(m.b)!, m.sets.map((s) => s.join('-')).join(' ')] as const)
      .sort((x, y) => order(x[0], y[0]) || x[1] - y[1] || x[2] - y[2] || x[3] - y[3] || order(x[4], y[4])),
  });
}

const order = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
