/**
 * What a run says about itself (src/model/run-report.ts): each source's state, each league's health, the contests it
 * dropped, and the cross-checks against si.com, cifsshome.org and the reported standings.
 */

import { z } from 'zod';
import { httpUrl } from '../../../core/schema-primitives';
import { backfillProvenance } from './game';
import { contestId, dateOnly, gameStatus, id, officialSourceId, scorePair, sectionId, sourceId } from './ids';

export const SourceStatusSchema = z.object({
  id: sourceId,
  kind: z
    .enum([
      'bootstrap',
      'league-meta',
      'reported-standings',
      'team-schedule',
      'official-schedule',
      'official-revision-check',
      'standings-index',
      'sblive-scoreboard',
      'sblive-team-games',
      'ccs-calendar',
      'ccs-bracket',
      'tournament-bracket',
      'school-calendar',
      'cifss-scores',
      'sds-bracket-sheet',
      'league-schedule',
    ])
    .optional(),
  scope: z
    .object({
      section: sectionId.optional(),
      league: id.optional(),
      division: id.optional(),
      team: id.optional(),
    })
    .optional(),
  label: z.string(),
  url: httpUrl,
  status: z.enum(['ok', 'stale', 'error', 'skipped']),
  httpStatus: z.number().optional(),
  fetchedAt: z.string(),
  carriedFrom: z.string().optional(),
  upstreamModifiedOn: z.string().optional(),
  error: z.string().optional(),
  rowCount: z.number().optional(),
});

const divisionHealth = z.object({
  divisionId: id,
  meta: z.enum(['ok', 'error', 'mismatch', 'skipped']),
  reportedTable: z.enum(['ok', 'carried', 'missing', 'skipped']),
  reportedRows: z.number().int().min(0).nullable(),
  classification: z.enum(['contest-type', 'official-fixtures', 'membership', 'fallback-contest-type']),
  official: z
    .object({
      source: officialSourceId,
      total: z.number().int().min(0),
      matched: z.number().int().min(0),
      missingPast: z.number().int().min(0),
      carried: z.boolean(),
      revisedUpstream: z.boolean(),
    })
    .nullable(),
  countedFinals: z.number().int().min(0),
  previousCountedFinals: z.number().int().min(0).nullable(),
  backfilled: z.number().int().min(0),
  missingLeaguePast: z.number().int().min(0).optional(),
});

export const LeagueHealthSchema = z.object({
  leagueId: id,
  state: z.enum(['fresh', 'partial', 'frozen', 'degraded']),
  lastFreshAt: z.string().nullable(),
  reasons: z.array(z.string().min(1)),
  divisions: z.array(divisionHealth),
  teamFeeds: z.object({
    total: z.number().int().min(0),
    ok: z.number().int().min(0),
    carried: z.number().int().min(0),
    failed: z.number().int().min(0),
  }),
});

export const DroppedContestSchema = z.object({
  contestId: z.string().min(1),
  reason: z.enum(['ghost-team', 'excluded-by-config', 'tba-opponent', 'phantom-duplicate']),
  note: z.string().min(1),
  dateKey: dateOnly.nullable(),
  teams: z.array(z.string()),
});

export const SbliveCrossCheckSchema = z.object({
  sbliveFetchedAt: z.string(),
  compared: z.number().int().min(0),
  agreements: z.number().int().min(0),
  conflicts: z.array(
    z.object({
      contestId: z.string().min(1),
      dateKey: dateOnly,
      label: z.string().min(1),
      maxpreps: scorePair,
      sblive: scorePair,
      aligned: z.boolean(),
      maxprepsUrl: httpUrl.nullable(),
      sbliveUrl: httpUrl.nullable(),
      note: z.string().min(1),
    }),
  ),
  sbliveOnlyScored: z.array(
    z.object({
      contestId: z.string().min(1),
      dateKey: dateOnly,
      label: z.string().min(1),
      sblive: scorePair,
      aligned: z.boolean(),
      sbliveUrl: httpUrl.nullable(),
      maxprepsUrl: httpUrl.nullable(),
      status: gameStatus,
      note: z.string().min(1),
    }),
  ),
  backfilled: z.array(
    z.object({
      contestId,
      dateKey: dateOnly,
      label: z.string().min(1),
      rule: backfillProvenance.shape.rule,
      sblive: scorePair,
      maxpreps: scorePair.nullable(),
      sbliveUrl: httpUrl,
      maxprepsUrl: httpUrl.nullable(),
      note: z.string().min(1),
    }),
  ),
});

const cifssOnlyRow = z.object({
  contestId: z.string().min(1),
  dateKey: dateOnly,
  label: z.string().min(1),
  cifss: scorePair,
  pairKey: z.string().min(1),
  cifssDateKey: dateOnly,
  maxprepsUrl: httpUrl.nullable(),
  cifssUrl: httpUrl,
  note: z.string().min(1),
});

export const CifssCrossCheckSchema = z.object({
  cifssFetchedAt: z.string(),
  compared: z.number().int().min(0),
  agreements: z.number().int().min(0),
  conflicts: z.array(
    z.object({
      contestId,
      dateKey: dateOnly,
      label: z.string().min(1),
      maxpreps: scorePair,
      cifss: scorePair,
      cifssDateKey: dateOnly,
      maxprepsUrl: httpUrl.nullable(),
      cifssUrl: httpUrl,
      note: z.string().min(1),
    }),
  ),
  cifssOnlyScored: z.array(cifssOnlyRow),
  notOnMaxPreps: z.array(cifssOnlyRow),
});

export const crossCheckRow = z.object({
  slug: id,
  field: z.string(),
  ours: z.string(),
  theirs: z.string(),
  url: httpUrl,
  knownCause: z.string().optional(),
});

export const countsRow = z.object({
  teams: z.number().int().min(0),
  games: z.number().int().min(0),
  finals: z.number().int().min(0),
  leagueGames: z.number().int().min(0),
  backfilled: z.number().int().min(0),
});
