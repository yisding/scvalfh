/**
 * The Zod contract of one season of college field hockey (data/field-hockey/college-results/<year>.json, written by `pnpm
 * fetch-college-results`): every finished game of the NCAA's three divisions, which the college ranking is built from
 * (DESIGN §83). One line a school and one line a game.
 *
 * No person is in it: no player, coach or official is read.
 */

import { z } from 'zod';

import { calendarDateKey, slugId } from '../../core/schema-primitives';
import { DIVISIONS } from '../../domain/college-rating/divisions';

const text = z.string().min(1);

/** [id at ncaa.com, name on its scoreboard, division that season, conference's id at ncaa.com or null]. */
const SchoolSchema = z.tuple([slugId, text, z.enum(DIVISIONS), slugId.nullable()]);

/**
 * [day, home school, visiting school, home goals, visitors' goals, 1 for a national semifinal or final, at a site chosen beforehand,
 * 1 if a shootout settled it, and nothing otherwise]. The goals of a shootout's winner have one more for it than it scored.
 */
const GameSchema = z.tuple([calendarDateKey, slugId, slugId, z.number().int().min(0), z.number().int().min(0), z.union([z.literal(0), z.literal(1)]), z.literal(1).optional()]);

export type ResultSchool = z.infer<typeof SchoolSchema>;
export type ResultGame = z.infer<typeof GameSchema>;

export const CollegeResultsSchema = z
  .strictObject({
    /** The year of the fall it was played in. */
    season: z.number().int().min(2021),
    source: z.literal('https://www.ncaa.com/scoreboard/fieldhockey'),
    capturedOn: calendarDateKey,
    /** By id. */
    schools: z.array(SchoolSchema).min(1),
    /** By day, then home school. */
    games: z.array(GameSchema).min(1),
  })
  .superRefine((f, ctx) => {
    const problem = (message: string, path: (string | number)[]) => ctx.addIssue({ code: 'custom', message, path });
    const schools = new Set(f.schools.map(([slug]) => slug));
    if (schools.size !== f.schools.length) problem('a school is listed twice', ['schools']);
    const seen = new Set<string>();
    f.games.forEach(([date, home, away, hs, as, , shootout], i) => {
      if (!schools.has(home) || !schools.has(away)) problem('a game names a school that is not listed', ['games', i]);
      if (home === away) problem('a school cannot play itself', ['games', i]);
      if (shootout && hs === as) problem('a shootout has a winner', ['games', i]);
      if (Number(date.slice(0, 4)) !== f.season) problem(`${date} is not in the fall of ${f.season}`, ['games', i]);
      const key = `${date} ${[home, away].sort().join(' ')}`;
      if (seen.has(key)) problem(`${key} is listed twice`, ['games', i]);
      seen.add(key);
    });
  });

export type CollegeResults = z.infer<typeof CollegeResultsSchema>;

/** The file's text: a line a school and a line a game. Throws on results that break the contract. */
export function resultsText(results: CollegeResults): string {
  const { schools, games, ...head } = CollegeResultsSchema.parse(results);
  const lines = (rows: readonly unknown[]) => rows.map((row) => `    ${JSON.stringify(row)}`).join(',\n');
  return `${JSON.stringify(head, null, 2).slice(0, -2)},\n  "schools": [\n${lines(schools)}\n  ],\n  "games": [\n${lines(games)}\n  ]\n}\n`;
}
