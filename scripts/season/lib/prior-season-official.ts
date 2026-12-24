/**
 * Last season's results a league published and MaxPreps lacks, for scripts/season/fetch-prior-season.ts:
 * `data/<sport>/official/<league>-results-<season>.json`, transcribed by hand from the league's own site. Two so far,
 * the AAA's girls soccer and boys basketball (2025-26).
 *
 * `results` are added to the MaxPreps games under the id `<publisher>-<row id>` ("cifsf-3531958"). MaxPreps' own row
 * wins where it has one by now, and so does a forfeit it records: the rating leaves forfeits out, and a league's page
 * may print one as a score. `leftOut` is the record of what was read and not used, and why.
 */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { z } from 'zod';

import type { PriorGame } from '../../../src/domain/history/prior-season-schema';
import { dateKey } from '../../../src/core/schema-primitives';
import type { PriorForfeit } from '../../../src/ingest/sources/maxpreps/prior-season';
import type { Team } from '../../../src/model/team';

const ResultSchema = z.strictObject({
  /** The publisher's own row id. */
  id: z.string().min(1),
  date: dateKey,
  away: z.string().min(1),
  awayScore: z.number().int().min(0),
  home: z.string().min(1),
  homeScore: z.number().int().min(0),
});

export const OfficialPriorResultsSchema = z.strictObject({
  season: z.string().regex(/^\d{4}-\d{2}$/),
  sport: z.string().min(1),
  league: z.string().min(1),
  publisher: z.string().min(1),
  retrievedOn: dateKey,
  url: z.url(),
  transcription: z.string().min(1),
  notes: z.array(z.string().min(1)),
  results: z.array(ResultSchema),
  leftOut: z.array(ResultSchema.extend({ why: z.string().min(1) })),
});

export type OfficialPriorResults = z.infer<typeof OfficialPriorResultsSchema>;

/** Every league's file for `season` in a sport's `official/` directory, by file name. */
export function readOfficialPriorResults(dir: string, season: string): OfficialPriorResults[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(`-results-${season}.json`))
    .sort()
    .map((f) => OfficialPriorResultsSchema.parse(JSON.parse(readFileSync(path.join(dir, f), 'utf8'))));
}

/** The id a published result has among the season's games: "cifsf-3531958". */
export const officialContestId = (file: OfficialPriorResults, id: string): string => `${file.publisher.split('.')[0]}-${id}`;

const pairKey = (date: string, a: string, b: string) => [date, ...[a, b].sort()].join(' ');

/**
 * `games` (MaxPreps') with `file`'s results added, in the file's order (date, then contest id). `alreadyThere` names the
 * results MaxPreps has by now and `forfeited` those it has as a forfeit (`forfeits`); neither is added. Throws on a
 * school that is not one of `teams`.
 */
export function withOfficialResults(
  games: readonly PriorGame[],
  file: OfficialPriorResults,
  teams: readonly Pick<Team, 'id' | 'slug'>[],
  forfeits: readonly PriorForfeit[] = [],
): { games: PriorGame[]; added: number; alreadyThere: string[]; forfeited: string[] } {
  const idOf = new Map<string, string>(teams.map((t) => [t.slug, t.id]));
  const teamId = (slug: string) => {
    const id = idOf.get(slug);
    if (id === undefined) throw new Error(`${file.league} results ${file.season}: ${slug} is not a registry team`);
    return id;
  };
  const out = new Map(games.map((g) => [g.contestId, g]));
  const played = new Set(games.map((g) => pairKey(g.date, g.homeSlug, g.awaySlug)));
  const forfeit = new Set(forfeits.map((g) => pairKey(g.date, g.homeSlug, g.awaySlug)));
  const alreadyThere: string[] = [];
  const forfeited: string[] = [];
  let added = 0;
  for (const r of file.results) {
    if (played.has(pairKey(r.date, r.home, r.away))) {
      alreadyThere.push(`${r.date} ${r.away} at ${r.home}`);
      continue;
    }
    if (forfeit.has(pairKey(r.date, r.home, r.away))) {
      forfeited.push(`${r.date} ${r.away} at ${r.home}`);
      continue;
    }
    const contestId = officialContestId(file, r.id);
    out.set(contestId, {
      contestId,
      date: r.date,
      homeId: teamId(r.home),
      homeSlug: r.home,
      awayId: teamId(r.away),
      awaySlug: r.away,
      homeScore: r.homeScore,
      awayScore: r.awayScore,
      site: 'home',
    });
    added += 1;
  }
  return {
    games: [...out.values()].sort((x, y) => x.date.localeCompare(y.date) || x.contestId.localeCompare(y.contestId)),
    added,
    alreadyThere,
    forfeited,
  };
}
