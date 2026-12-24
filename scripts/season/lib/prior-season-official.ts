/**
 * Last season's results a league published and MaxPreps lacks or has wrong, for scripts/season/fetch-prior-season.ts:
 * `data/<sport>/official/<league>-results-<season>.json`, transcribed by hand from the league's own site. One so far,
 * the AAA's girls soccer (2025-26): its schools report few of their late games to MaxPreps.
 *
 * `results` are added to the MaxPreps games under the id `<publisher>-<row id>` ("cifsf-3531958"); MaxPreps' own row
 * wins where it has one by now. `shootouts` are games MaxPreps scores by the shootout, set to the level score they had
 * (src/domain/ratings/ratings.ts counts a shootout as level). `leftOut` is the record of what was read and not used, and why.
 */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { z } from 'zod';

import type { PriorGame } from '../../../src/domain/history/prior-season-schema';
import { dateKey } from '../../../src/core/schema-primitives';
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
  shootouts: z.array(
    z.strictObject({
      /** MaxPreps' contest id. */
      contestId: z.string().min(1),
      date: dateKey,
      home: z.string().min(1),
      away: z.string().min(1),
      /** Each side's goals before the shootout. */
      score: z.number().int().min(0),
      site: z.enum(['home', 'neutral']),
    }),
  ),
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
 * `games` (MaxPreps') with `file`'s results added and its shootouts levelled, in the file's order (date, then contest
 * id). `alreadyThere` names the results MaxPreps has by now, which are not added. Throws on a school that is not one of
 * `teams` and on a shootout whose contest is not among the games.
 */
export function withOfficialResults(
  games: readonly PriorGame[],
  file: OfficialPriorResults,
  teams: readonly Pick<Team, 'id' | 'slug'>[],
): { games: PriorGame[]; added: number; alreadyThere: string[] } {
  const idOf = new Map<string, string>(teams.map((t) => [t.slug, t.id]));
  const teamId = (slug: string) => {
    const id = idOf.get(slug);
    if (id === undefined) throw new Error(`${file.league} results ${file.season}: ${slug} is not a registry team`);
    return id;
  };
  const out = new Map(games.map((g) => [g.contestId, g]));
  for (const s of file.shootouts) {
    const g = out.get(s.contestId);
    if (!g || g.date !== s.date || g.homeSlug !== s.home || g.awaySlug !== s.away) {
      throw new Error(`${file.league} results ${file.season}: no ${s.date} ${s.away} at ${s.home} with contest id ${s.contestId}`);
    }
    out.set(s.contestId, { ...g, homeScore: s.score, awayScore: s.score, site: s.site });
  }
  const played = new Set(games.map((g) => pairKey(g.date, g.homeSlug, g.awaySlug)));
  const alreadyThere: string[] = [];
  let added = 0;
  for (const r of file.results) {
    if (played.has(pairKey(r.date, r.home, r.away))) {
      alreadyThere.push(`${r.date} ${r.away} at ${r.home}`);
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
  };
}
