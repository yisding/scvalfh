/**
 * Who data/<sport>/player-index.json calls gone (src/ingest/player-registry/player-index-build.ts): the people something is
 * filed under whom no roster of the season lists, so that what is filed under them is reported as roster drift.
 */

import { describe, expect, it } from 'vitest';

import { buildPlayerIndex } from '../../../src/ingest/player-registry/player-index-build';
import type { PlayersFile } from '../../../src/ingest/player-registry/registry-schema';
import { build, jv, named, row, stat } from '../../support/registry-rows';

/** A roster row as MaxPreps serves one: with the id of its season. */
const listed = (name: string, careerId: string, over: Partial<Parameters<typeof row>[0]> = {}) => row({ name, careerIds: [careerId], obs: { athleteId: `a-${careerId}` }, ...over });

/** The gone people of field hockey's index, each as her name and team. */
function gone(file: PlayersFile, filed: ReadonlySet<string> | null = null) {
  const index = buildPlayerIndex(file, 'field-hockey', 'test', null, filed);
  return index.gone.map(([id, team]) => [file.players.find((p) => p.id === id)?.name, team]);
}

describe('the people no roster lists any more', () => {
  const teammate = listed('Uma Hale', 'c2');
  const september = build([listed('Ada Stone', 'c1'), stat('A. Stone', 'c1'), teammate]);

  it('a player whose row every source dropped is gone', () => {
    expect(gone(september)).toEqual([]);
    expect(gone(build([teammate], { previous: september }))).toEqual([['Ada Stone', 'alpha']]);
  });

  it('a player only the stat sheet still names is gone too: a line of it is no roster row', () => {
    const now = build([stat('A. Stone', 'c1'), teammate], { previous: september });
    const [ada] = now.players.filter((p) => p.id === named(september, 'Ada Stone')[0].id);
    expect(ada.stints.some((s) => s.gone)).toBe(false);
    expect(gone(now).map(([, team]) => team)).toEqual(['alpha']);
    // Only someone something is filed under is anybody's to look at.
    expect(gone(now, new Set([ada.id]))).toHaveLength(1);
    expect(gone(now, new Set([named(now, 'Uma Hale')[0].id]))).toEqual([]);
  });

  it('a player on any list of the season is not: another squad’s page, or the school’s own', () => {
    expect(gone(build([listed('Ada Stone', 'c1', { level: 'jv' }), stat('A. Stone', 'c1'), teammate], { previous: september }))).toEqual([]);
    expect(gone(build([jv('Ada Stone'), stat('Ada Stone', 'c1'), teammate], { previous: september }))).toEqual([]);
  });
});
