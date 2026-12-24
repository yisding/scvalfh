/**
 * A standings row and the tiebreaks that ordered it (src/model/standings.ts).
 */

import { z } from 'zod';
import { id, outcome, record3 } from './ids';

const tiebreakStage = z.enum([
  'points',
  'head-to-head',
  'division-wins',
  'h2h-goals-against',
  'h2h-goal-diff',
  'division-goals-against',
  'record-vs-higher-placed',
  'record-vs-lower-placed',
  'h2h-win-pct',
  'record-above-tie',
  'draw-number',
  'ccs-points',
  'coin-flip',
  'record-vs-placed',
  'coaches-vote',
  'h2h-sets-won',
  'h2h-set-ratio',
  'set-points',
  'second-meeting',
  'no-rule',
  'play-in',
]);

const playoffStatus = z.enum([
  'aq',
  'play-in',
  'at-large',
  'out',
  'no-aq-route',
  'bye',
  'tournament',
  'below-line',
  'selection',
  'no-postseason',
]);

const computedRecord = z
  .object({
    gp: z.number().int().min(0),
    w: z.number().int().min(0),
    l: z.number().int().min(0),
    t: z.number().int().min(0),
    winPct: z.number().min(0).max(1),
    pts: z.number().int().min(0),
    gf: z.number().int().min(0),
    ga: z.number().int().min(0),
    gd: z.number().int(),
    streak: z.object({ count: z.number().int().min(1), result: outcome }).nullable(),
    last5: z.array(outcome).max(5),
    homeRecord: record3,
    awayRecord: record3,
    neutralRecord: record3,
    place: z.number().int().min(1),
  })
  .refine((r) => r.gp === r.w + r.l + r.t, 'gp does not equal w + l + t')
  .refine((r) => r.gd === r.gf - r.ga, 'gd is not gf - ga');

// The points column (w·win + t·tie + l·loss under the team's league) is checked at snapshot level.

const reportedRecord = z.object({
  conferenceWins: z.number(),
  conferenceLosses: z.number(),
  conferenceTies: z.number(),
  overallWins: z.number(),
  overallLosses: z.number(),
  overallTies: z.number(),
  conferencePoints: z.number(),
  conferencePointsAgainst: z.number(),
  points: z.number(),
  pointsAgainst: z.number(),
  conferenceContestsPlayed: z.number(),
  overallContestsPlayed: z.number(),
  conferenceStandingPlacement: z.number().nullable(),
  conferenceWinningPercentage: z.number(),
  winningPercentage: z.number(),
  streak: z.number(),
  streakResult: outcome.nullable(),
  homeWins: z.number(), homeLosses: z.number(), homeTies: z.number(),
  awayWins: z.number(), awayLosses: z.number(), awayTies: z.number(),
  neutralWins: z.number(), neutralLosses: z.number(), neutralTies: z.number(),
  modifiedOn: z.string(),
});

export const StandingSchema = z.object({
  teamId: z.string().min(1),
  slug: id,
  division: id,
  computed: computedRecord,
  overall: computedRecord,
  reported: reportedRecord.nullable(),
  mismatch: z.boolean(),
  mismatchDetail: z.string().optional(),
  tiebreak: z.object({
    resolvedBy: tiebreakStage,
    note: z.string().min(1),
    tiedWith: z.array(z.string()),
    shared: z.boolean(),
  }),
  playoffStatus,
  hasReportedResults: z.boolean(),
});
