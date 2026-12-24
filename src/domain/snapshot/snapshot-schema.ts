/**
 * The Zod contract of a stored snapshot (schema version 2): the shapes only, one file per model file in ./schema/, put
 * together here and proved equal to src/model/snapshot.ts in both directions at compile time.
 *
 * Its job is to fail the scheduled run rather than ship a fake scoreline. Ids (league, division, slug) are validated
 * strings here; ./snapshot-invariants.ts checks them against the config and the registry, in one `superRefine` whose
 * every failure is a named issue with a path. ./snapshot-load.ts is the entry point for a file from disk. Held by
 * tests/domain/snapshot/snapshot-schema.test.ts.
 */

import { z } from 'zod';
import { httpUrl } from '../../core/schema-primitives';
import type { Snapshot } from '../../model/snapshot';
import { GAME_SLUG_RE } from '../games/game-slug';
import { isGameUrlSegment } from '../games/game-urls';
import { GameSchema, OfficialFixtureSchema } from './schema/game';
import { PlayoffsSchema } from './schema/postseason';
import {
  CifssCrossCheckSchema,
  DroppedContestSchema,
  LeagueHealthSchema,
  SbliveCrossCheckSchema,
  SourceStatusSchema,
  countsRow,
  crossCheckRow,
} from './schema/run-report';
import { SeasonSchema } from './schema/season';
import { TeamSchema } from './schema/team';
import { StandingSchema } from './schema/standings';

export const SnapshotObject = z.object({
  schemaVersion: z.literal(2),
  fetchedAt: z.string().min(20),
  season: SeasonSchema,
  teams: z.array(TeamSchema),
  games: z.array(GameSchema),
  standings: z.array(StandingSchema),
  playoffs: PlayoffsSchema.nullable(),
  sources: z.array(SourceStatusSchema),
  leagueHealth: z.array(LeagueHealthSchema),
  dropped: z.array(DroppedContestSchema),
  crossCheck: z.array(crossCheckRow),
  sbliveCrossCheck: SbliveCrossCheckSchema.optional(),
  cifssCrossCheck: CifssCrossCheckSchema.optional(),
  officialFixtures: z.array(OfficialFixtureSchema).optional(),
  supersededGames: z.record(z.string(), z.string()),
  contentRemovals: z
    .array(
      z.object({
        contestId: z.string().min(1),
        dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        slugs: z.array(z.string().min(1)),
        removedAt: z.string().min(20),
        slug: z.string().regex(GAME_SLUG_RE).optional(),
        aliases: z.array(z.string().refine(isGameUrlSegment)).min(1).optional(),
      }),
    )
    .optional(),
  officialStandingsPdfUrl: httpUrl.nullable().optional(),
  counts: z.object({
    teams: z.number().int(),
    games: z.number().int(),
    finals: z.number().int(),
    pending: z.number().int(),
    leagueGames: z.number().int(),
    mismatches: z.number().int(),
    byLeague: z.record(z.string(), countsRow),
  }),
});

export type SnapshotOutput = z.infer<typeof SnapshotObject>;

// Compile-time proof that the schema and the hand-written types agree, in both directions.
const _schemaMatchesType = (s: SnapshotOutput): Snapshot => s;

const _typeMatchesSchema = (s: Snapshot): SnapshotOutput => s;

void _schemaMatchesType;

void _typeMatchesSchema;
