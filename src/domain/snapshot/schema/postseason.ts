/**
 * The section postseason (src/model/postseason.ts): the CCS calendar and playoffs, and a tournament's bracket.
 */

import { z } from 'zod';
import { httpUrl } from '../../../core/schema-primitives';
import { GameSchema } from './game';
import { dateOnly, guid } from './ids';

const ccsEventKind = z.enum([
  'entries-due',
  'seeding',
  'first-round',
  'second-round',
  'quarterfinals',
  'semifinals',
  'finals',
  'evaluation',
  'other',
]);

export const CcsCalendarEventSchema = z.object({
  date: dateOnly,
  summary: z.string().min(1),
  kind: ccsEventKind,
  uid: z.string().nullable(),
  detail: z.string().nullable(),
});

const bracketSide = z.object({
  teamId: guid.nullable(),
  name: z.string().min(1).nullable(),
  seed: z.number().int().min(1).nullable(),
  score: z.number().int().min(0).nullable(),
  from: guid.nullable(),
});

/** One published bracket of a MaxPreps tournament page (src/model/postseason.ts TournamentBracket). */
export const TournamentBracketSchema = z
  .object({
    event: z.enum(['ccs', 'cif']),
    tournament: z.string(),
    bracketId: guid,
    name: z.string().min(1),
    url: httpUrl,
    matchups: z
      .array(
        z.object({
          id: guid,
          round: z.string().min(1),
          roundDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD'),
          next: guid.nullable(),
          contestId: guid.nullable(),
          dateLocal: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/, 'expected YYYY-MM-DDTHH:MM:SS').nullable(),
          bye: z.boolean(),
          winner: z.union([z.literal(0), z.literal(1)]).nullable(),
          site: z.string().min(1).nullable(),
          sides: z.tuple([bracketSide, bracketSide]),
        }),
      )
      .min(1),
  })
  .superRefine((b, ctx) => {
    // The tree is whole: every link names a matchup of this bracket, and exactly one game is the last.
    const ids = new Set(b.matchups.map((m) => m.id));
    if (ids.size !== b.matchups.length) ctx.addIssue({ code: 'custom', message: 'a matchup id repeats' });
    if (b.matchups.filter((m) => m.next === null).length !== 1) ctx.addIssue({ code: 'custom', message: 'expected exactly one last matchup' });
    b.matchups.forEach((m, i) => {
      for (const link of [m.next, m.sides[0].from, m.sides[1].from]) {
        if (link !== null && !ids.has(link)) ctx.addIssue({ code: 'custom', path: ['matchups', i], message: `links to ${link}, which is not in the bracket` });
      }
    });
  });

export const PlayoffsSchema = z.object({
  keyDates: z.object({
    entriesDue: z.string(),
    seedingMeeting: z.string(),
    // The first playoff day where it is before the quarterfinals (basketball); absent elsewhere.
    firstRound: dateOnly.optional(),
    secondRound: dateOnly.optional(),
    quarterfinals: dateOnly,
    semifinals: dateOnly,
    finals: dateOnly,
    // A round some divisions play later (soccer); absent for field hockey.
    semifinalsLast: dateOnly.optional(),
    finalsLast: dateOnly.optional(),
    evaluationMeeting: z.string(),
    endOfLeagueSeason: dateOnly,
  }),
  ccsCalendar: z.array(CcsCalendarEventSchema).optional(),
  keyDatesConfirmed: z.boolean().optional(),
  format: z.object({
    elimination: z.literal('single'),
    ccsDivisions: z.array(
      z.object({
        name: z.enum(['Division 1', 'Division 2']),
        seeds: z.tuple([z.number(), z.number()]),
      }),
    ),
    // Numbers only: one key per CCS-ladder league, plus atLarge and total (checked against config).
    autoQualifiers: z
      .object({ atLarge: z.number().int().min(0).nullable(), total: z.number().int().min(0).nullable() })
      .catchall(z.number().int().min(0).nullable()),
    highSeedHostsThrough: z.enum(['quarterfinals', 'semifinals']).nullable(),
  }),
  bracketPublished: z.boolean(),
  // Per CCS division, when the run read a recognised tournament page or carried one (src/ingest/sources/ccs.ts
  // readTournamentPage).
  divisionsPublished: z.object({ 'Division 1': z.boolean(), 'Division 2': z.boolean() }).optional(),
  bracketUrl: httpUrl.nullable(),
  // The published brackets read whole from MaxPreps' tournament pages (src/model/postseason.ts TournamentBracket).
  brackets: z.array(TournamentBracketSchema).optional(),
  games: z.array(GameSchema),
});
