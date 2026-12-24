/**
 * A stored game and a league-schedule fixture (src/model/game.ts), with the game's invariants:
 *  1. a final game carries two numbers;
 *  2. a game that is not final carries none: a missing score is never 0-0;
 *  3. a decider exists exactly when the game is final;
 *  4. a shootout tally exists only when the decider is 'SO', which may carry none (an EAL 1 v 1 win, or a San Diego
 *     Section shootout win MaxPreps records as a level score marked W and L).
 */

import { z } from 'zod';
import { httpUrl } from '../../../core/schema-primitives';
import { GAME_SLUG_RE } from '../../games/game-slug';
import { isGameUrlSegment } from '../../games/game-urls';
import {
  contestId,
  dateOnly,
  decider,
  gameStatus,
  guid,
  id,
  officialSourceId,
  outcome,
  scorePair,
  sourceId,
} from './ids';

/** One team's box score of a game, as far as it bears on the result (src/model/game.ts BoxSide). */
const boxSide = z.object({
  goals: z.number().int().min(0).optional(),
  goalsAgainst: z.number().int().min(0).optional(),
  overtimeMinutes: z.number().min(0).optional(),
});

const gameSide = z.object({
  teamId: z.string().nullable(),
  slug: id.nullable(),
  name: z.string().min(1),
  city: z.string().optional(),
  score: z.number().int().min(0).nullable(),
  result: outcome.nullable(),
});

export const PostseasonTagSchema = z.object({
  kind: z.enum(['scval-crossover', 'bval-play-in', 'mcal-tournament', 'league-postseason', 'section-playoffs', 'outside-tournament', 'ccs', 'other']),
  leagueId: id.nullable(),
  via: z.enum(['config-pairing', 'contest-type-4', 'league-postseason-window', 'section-postseason-window', 'outside-tournament-window', 'ccs-window', 'maxpreps-bracket']),
});

export const GameBracketSchema = z.object({
  tournamentId: guid,
  bracketId: guid.nullable(),
  tournament: z.string().min(1).nullable(),
  name: z.string().min(1).nullable(),
  published: z.boolean(),
  matchupId: guid.nullable(),
  url: httpUrl.nullable(),
});

export const OfficialStampSchema = z.object({
  scheduledDate: dateOnly,
  division: id,
  source: officialSourceId,
  fixtureId: z.string().min(1),
  pass: z.enum(['same-date', 'same-date-swapped', 'rescheduled']),
  // The fixture's JV game, where the league's schedule gives one (SCVAL basketball).
  jv: z.object({ dateKey: dateOnly, time: z.string().regex(/^\d{2}:\d{2}$/, 'expected HH:MM').nullable() }).optional(),
});

export const backfillProvenance = z.object({
  rule: z.enum(['absent-fixture', 'score-pending', 'contradictory-result', 'off-schedule-date', 'phantom-tie']),
  sbliveGameId: z.string().min(1),
  maxpreps: scorePair.nullable(),
  note: z.string().min(1),
});

export const GameSchema = z
  .object({
    contestId,
    slug: z.string().regex(GAME_SLUG_RE, 'a game slug is <YYYY-MM-DD>-<words>').optional(),
    aliases: z.array(z.string().refine(isGameUrlSegment, 'an alias is a game slug or a legacy id param')).min(1).optional(),
    dateLocal: z.string().min(10),
    dateUtc: z.string().min(10),
    dateKey: dateOnly,
    isDateTba: z.boolean(),
    isTimeTba: z.boolean(),
    home: gameSide,
    away: gameSide,
    site: z.enum(['home', 'away', 'neutral']),
    status: gameStatus,
    isLeague: z.boolean(),
    leagueDivision: id.nullable(),
    contestTypes: z.object({
      home: z.number().int().nullable(),
      away: z.number().int().nullable(),
    }),
    countsFor: id.nullable(),
    postseason: PostseasonTagSchema.nullable(),
    otPeriods: z.number().int().min(0),
    isOt: z.boolean(),
    isForfeit: z.boolean(),
    forfeitBy: z.enum(['home', 'away']).nullable(),
    decider: decider.nullable(),
    shootout: z.object({ home: z.number().int(), away: z.number().int() }).nullable(),
    result: z
      .object({
        winner: z.enum(['home', 'away']).nullable(),
        ending: z.enum(['regulation', 'overtime', 'shootout', 'forfeit', 'unstated']),
        certainty: z.enum(['confirmed', 'reported', 'inferred', 'disputed']),
        basis: z.string().min(1).optional(),
      })
      .optional(),
    bracket: GameBracketSchema.optional(),
    venue: z.object({
      text: z.string().nullable(),
      name: z.string().optional(),
      address: z
        .object({
          street: z.string(),
          city: z.string(),
          region: z.string(),
          postalCode: z.string(),
        })
        .optional(),
    }),
    timeConfirmed: z.boolean().optional(),
    official: OfficialStampSchema.optional(),
    urls: z.object({
      maxpreps: httpUrl.nullable(),
      sblive: httpUrl.optional(),
      cifsds: httpUrl.optional(),
      nfhsStream: httpUrl.nullable(),
      goFan: httpUrl.nullable(),
    }),
    provenance: z.object({
      scores: sourceId,
      schedule: sourceId,
      scoreConflict: z
        .object({
          sblive: z.object({ home: z.number(), away: z.number() }),
          note: z.string(),
        })
        .optional(),
      backfill: backfillProvenance.optional(),
      cifssScore: z.object({ home: z.number().int(), away: z.number().int(), url: httpUrl }).optional(),
      shootoutSource: z
        .object({ source: z.enum(['sblive', 'cifss']), score: z.object({ home: z.number().int(), away: z.number().int() }) })
        .optional(),
      boxScore: z.object({ home: boxSide.optional(), away: boxSide.optional() }).optional(),
      overtimeEvidence: z.literal('box-score').optional(),
      adjudicated: z
        .object({
          maxpreps: z.object({ home: z.number().int(), away: z.number().int(), homeResult: outcome.nullable(), awayResult: outcome.nullable() }),
          by: z.array(z.string().min(1)).min(1),
        })
        .optional(),
      resultCorrection: z
        .object({
          maxpreps: z.object({ home: z.number().int(), away: z.number().int(), otPeriods: z.number().int().min(0) }).nullable(),
          certainty: z.literal('reported').optional(),
          source: z.string().min(1),
          url: httpUrl.nullable(),
        })
        .optional(),
      sectionSheet: z.object({ rule: z.enum(['absent-game', 'score-pending']), note: z.string().min(1) }).optional(),
      reportedWinner: z
        .object({ certainty: z.literal('reported').optional(), source: z.string().min(1), url: httpUrl.nullable() })
        .optional(),
      fetchedAt: z.string(),
      maxprepsModifiedOn: z.string().optional(),
      contentChangedAt: z.string().min(20).optional(),
      leagueFlagConflict: z.string().optional(),
      hostConflict: z.string().optional(),
      hostCorrection: z
        .object({
          maxprepsHome: z.string().min(1),
          neutral: z.literal(true).optional(),
          maxprepsNeutral: z.literal(true).optional(),
          source: z.string().min(1),
          url: httpUrl.nullable(),
        })
        .optional(),
      resultConflict: z.string().optional(),
      classificationNote: z.string().optional(),
      dateCorrection: z
        .object({ maxprepsDateLocal: z.string().min(10), maxprepsTimeTba: z.boolean(), source: z.string().min(1) })
        .optional(),
      overtimeNote: z.string().min(1).optional(),
    }),
  })
  // 1. A final game must have two numbers.
  .refine(
    (g) => g.status !== 'final' || (g.home.score !== null && g.away.score !== null),
    'final game with a null score',
  )
  // 2. A non-final game must have no numbers — this is the never-0-0 rule, enforced.
  .refine(
    (g) => g.status === 'final' || (g.home.score === null && g.away.score === null),
    'non-final game carrying a score',
  )
  // 3. A decider exists only on a final.
  .refine((g) => (g.decider !== null) === (g.status === 'final'), 'decider/status mismatch')
  // 4. Shootout data only with decider === 'SO' (an EAL 1 v 1 win is 'SO' with no stored tally).
  .refine((g) => g.shootout === null || g.decider === 'SO', 'shootout data without decider SO')
  .refine((g) => g.isOt === g.otPeriods > 0, 'isOt/otPeriods mismatch')
  // A recorded result only on a final.
  .refine((g) => g.result === undefined || g.status === 'final', 'a result on a game that is not final')
  .refine((g) => g.dateKey === g.dateLocal.slice(0, 10), 'dateKey does not match dateLocal');

export const OfficialFixtureSchema = z.object({
  id: z.string().min(1),
  league: id,
  division: id,
  dateKey: dateOnly,
  time: z.string().regex(/^\d{2}:\d{2}$/, 'expected HH:MM').nullable(),
  awayName: z.string().min(1),
  homeName: z.string().min(1),
  awaySlug: id.nullable(),
  homeSlug: id.nullable(),
  source: officialSourceId,
  // The fixture's JV game, where the league's schedule gives one (SCVAL basketball).
  jv: z.object({ dateKey: dateOnly, time: z.string().regex(/^\d{2}:\d{2}$/, 'expected HH:MM').nullable() }).optional(),
});
