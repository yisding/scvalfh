/**
 * The Zod contract of one captured volleyball event (data/volleyball/ranking-results/<id>.json, written by
 * `pnpm fetch-volleyball-results`): the finished girls' matches the volleyball club rating is built from
 * (docs/design/volleyball-rating.md). One line a team and one line a match, so a year of club volleyball stays small.
 *
 * - No person is in it. A team is its USA Volleyball code and its printed names; no player, coach or official is read.
 * - A team keeps its own printed name only when it is Northern California's or has no code to be known by.
 * - Only what was played: a match with no set score is not written, and neither is a boys' or an adults' division.
 */

import { z } from 'zod';

import { calendarDateKey, slugId } from '../../core/schema-primitives';
import { clubSeasonOf } from './club-season';

const text = z.string().min(1);

/** Where the results were read: TM2Sign (the NCVA's), Advanced Event Systems, SportWrench, or VBSchedule. */
export const RESULT_SOURCES = ['tm2sign', 'aes', 'sportwrench', 'vbschedule'] as const;

/** A set as the source prints it, a typing error too (`19-252`; ./matches.ts reads past it), the first team's points first. */
const SETS = /^\d{1,3}-\d{1,3}( \d{1,3}-\d{1,3}){0,4}$/;

/** [USA Volleyball code or null, team name or null, club name or null]. */
export const ResultTeamSchema = z.tuple([text.nullable(), text.nullable(), text.nullable()]);

/** [day, index of the division, index of the first team, index of the second team, set scores]. */
export const ResultMatchSchema = z.tuple([
  calendarDateKey,
  z.number().int().min(0),
  z.number().int().min(0),
  z.number().int().min(0),
  z.string().regex(SETS, 'expected set scores like 25-20 23-25 15-10'),
]);

export const VolleyballResultsSchema = z
  .object({
    id: slugId,
    name: text,
    source: z.enum(RESULT_SOURCES),
    /** The event's public page or answer at the source. */
    url: z.string().regex(/^https:\/\//),
    /** The club season, named for the years it spans: 2025-26. */
    season: z.string().regex(/^\d{4}-\d{2}$/),
    capturedOn: calendarDateKey,
    /**
     * True where some of the event's matches are missing: at AES, all but the pools and brackets with a Northern California
     * team; at SportWrench, those with no result yet; at TM2Sign, the rounds whose results are switched off.
     */
    partial: z.boolean(),
    divisions: z.array(text).min(1),
    teams: z.array(ResultTeamSchema).min(1),
    matches: z.array(ResultMatchSchema),
  })
  .superRefine((f, ctx) => {
    const problem = (message: string, path: (string | number)[]) => ctx.addIssue({ code: 'custom', message, path });
    f.teams.forEach(([code, name], i) => {
      if (code === null && name === null) problem('a team needs a code or a name', ['teams', i]);
    });
    f.matches.forEach(([date, division, a, b], i) => {
      if (division >= f.divisions.length) problem(`no division ${division}`, ['matches', i, 1]);
      if (a >= f.teams.length || b >= f.teams.length) problem('no such team', ['matches', i]);
      if (a === b) problem('a team against itself', ['matches', i]);
      if (clubSeasonOf(date) !== f.season) problem(`${date} is not in ${f.season}`, ['matches', i, 0]);
    });
  });
export type VolleyballResults = z.infer<typeof VolleyballResultsSchema>;

/** The file's text: the event's facts, then one team and one match a line, so a diff reads as matches. */
export function resultsText(file: VolleyballResults): string {
  const { teams, matches, ...head } = file;
  const facts = JSON.stringify(head, null, 2).replace(/\n}$/, '');
  const lines = (rows: readonly unknown[]) => (rows.length === 0 ? '[]' : `[\n${rows.map((r) => `    ${JSON.stringify(r)}`).join(',\n')}\n  ]`);
  return `${facts},\n  "teams": ${lines(teams)},\n  "matches": ${lines(matches)}\n}\n`;
}
