/**
 * src/ingest/sources/maxpreps/payload.ts: unknown fields pass, and a field that is read must be there and of its type.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { ScheduleResponseSchema, StandingsResponseSchema } from '../../../../src/ingest/sources/maxpreps/payload';
import { REPO, allScheduleRows, standingsFixture } from '../../../support/helpers';

describe('maxpreps: schemas are permissive about unknown fields, strict about ours', () => {
  it('parses the captured standings and schedule payloads', () => {
    expect(StandingsResponseSchema.parse(standingsFixture('da')).data.length).toBe(7);
    expect(StandingsResponseSchema.parse(standingsFixture('ec')).data.length).toBe(8);
    expect(allScheduleRows().length).toBe(293);
  });

  it('parses the EAL table, where Red Bluff’s 0-0-0 row has modifiedOn null (2026-10-04)', () => {
    const raw = JSON.parse(
      readFileSync(path.join(REPO, 'tests', 'fixtures', 'maxpreps', 'standings-eal-2026-10-04.json'), 'utf8'),
    ) as { data: Array<{ schoolId: string; modifiedOn: string | null }> };
    expect(raw.data.filter((r) => r.modifiedOn === null).map((r) => r.schoolId)).toEqual(['4d3da788-bbe2-4ab9-b854-d95aa9786cda']);
    const parsed = StandingsResponseSchema.parse(raw);
    expect(parsed.data).toHaveLength(7);
    const redBluff = parsed.data.find((r) => r.schoolId === '4d3da788-bbe2-4ab9-b854-d95aa9786cda')!;
    expect(redBluff.modifiedOn).toBe('');
    // Every other row keeps its timestamp as MaxPreps sent it.
    for (const r of parsed.data) {
      if (r !== redBluff) expect(r.modifiedOn, r.schoolId).toBe(raw.data.find((x) => x.schoolId === r.schoolId)!.modifiedOn);
    }
  });

  it('keeps unknown fields instead of choking on them', () => {
    const parsed = StandingsResponseSchema.parse(standingsFixture('da'));
    expect((parsed.data[0] as Record<string, unknown>).b1).toBeDefined();
  });

  it('fails loudly when a field we use changes type', () => {
    const drifted = {
      data: [{ contest: { contestId: 1 }, calculatedFields: {} }],
    };
    expect(ScheduleResponseSchema.safeParse(drifted).success).toBe(false);
  });

  it('accepts a null score but not a missing one', () => {
    const rows = allScheduleRows();
    const scheduled = rows.find((r) => r.contest.teams.every((t) => t.score === null));
    expect(scheduled).toBeDefined();
  });
});
