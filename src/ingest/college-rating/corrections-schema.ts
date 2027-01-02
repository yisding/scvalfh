/**
 * The Zod contract of data/field-hockey/college-corrections.json, kept by hand: college games that were played and that the
 * NCAA's boards have without a score, on another day or with the sides swapped (DATA-SOURCES §1.22). `pnpm
 * fetch-college-results` puts each in place of the board's row.
 */

import { z } from 'zod';

import { calendarDateKey, httpsUrl, slugId } from '../../core/schema-primitives';

const goals = z.number().int().min(0);

export const CollegeCorrectionsSchema = z.strictObject({
  checkedOn: calendarDateKey,
  games: z
    .array(
      z.strictObject({
        /** The row's id on the boards. */
        contestId: z.number().int(),
        /** The game as it was played: the day, the home side and the visitors by their ids at ncaa.com, and the goals of each. */
        date: calendarDateKey,
        home: slugId,
        away: slugId,
        score: z.tuple([goals, goals]),
        /** A shootout settled it. The score has one goal for that, as the boards do. */
        shootout: z.literal(true).optional(),
        /** What the board has wrong. */
        why: z.enum(['no score', 'day', 'sides']),
        /** The page that says so. */
        source: httpsUrl,
      }),
    )
    .refine((all) => new Set(all.map((g) => g.contestId)).size === all.length, 'a game is listed twice'),
});

export type CollegeCorrection = z.infer<typeof CollegeCorrectionsSchema>['games'][number];
