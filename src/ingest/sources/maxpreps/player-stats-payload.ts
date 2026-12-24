/**
 * What MaxPreps' stats calls answer: groups of tables, each a list of columns and rows of cells that line up with it. A
 * team whose coach has entered no stats answers HTTP 400 "No data was found for this request.", which is "publishes no
 * stats" and not a failure (`isNoDataAnswer`).
 */

import { z } from 'zod';

const CellSchema = z.looseObject({
  value: z.string().nullable(),
  href: z.string().nullable().optional(),
  caption: z.string().nullable().optional(),
});

const ColumnSchema = z.looseObject({
  name: z.string(),
  header: z.string().optional(),
  overallValue: z.string().nullable().optional(),
});

const SubgroupSchema = z.looseObject({
  name: z.string(),
  stats: z.looseObject({
    columns: z.array(ColumnSchema),
    rows: z.array(z.looseObject({ columns: z.array(CellSchema) })),
  }),
});

export const PlayerStatsResponseSchema = z.looseObject({
  status: z.union([z.number(), z.string()]).optional(),
  message: z.unknown().optional(),
  data: z
    .looseObject({
      teamId: z.string(),
      sportSeasonId: z.string(),
      groups: z.array(z.looseObject({ name: z.string(), subgroups: z.array(SubgroupSchema) })),
      lastUpdated: z.looseObject({ timeStamp: z.string().nullable().optional() }).nullable().optional(),
    })
    .nullable(),
});

const NO_DATA = /^no data was found for this request\.?$/i;

/** The envelope's `message`, or its first `errors` entry. */
export function describe(envelope: { message?: unknown; errors?: unknown }): string {
  if (typeof envelope.message === 'string') return envelope.message;
  if (Array.isArray(envelope.errors) && typeof envelope.errors[0] === 'string') return envelope.errors[0];
  return '(no message)';
}

/** MaxPreps' answer for a team whose coach has entered no stats [V] 2026-10-02. */
export function isNoDataAnswer(envelope: { message?: unknown; errors?: unknown }): boolean {
  return NO_DATA.test(describe(envelope).trim());
}
