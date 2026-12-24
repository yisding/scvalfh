/**
 * A refresh over a configuration that contradicts itself is an abort, not a crash: scripts/refresh/fetch-data.ts says
 * the previous snapshot is kept, names the fault, and exits 1. It knows such a fault by its class (ConfigError), so the
 * two tables are broken here for real, each by listing its first entry twice.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { main } from '../../scripts/refresh/fetch-data';

afterEach(() => {
  vi.doUnmock('../../src/catalog/leagues/table');
  vi.doUnmock('../../src/catalog/teams/table');
  vi.restoreAllMocks();
  vi.resetModules();
});

/** What the script prints to stderr, and its exit code, with no source to read: the config fails before any request. */
async function refresh(): Promise<{ code: number; stderr: string }> {
  vi.resetModules();
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const code = await main(['--dry-run', '--fixtures', 'no-such-corpus']);
  return { code, stderr: error.mock.calls.flat().join('\n') };
}

describe('fetch-data on a broken configuration', () => {
  it('aborts on a league listed twice', async () => {
    vi.doMock('../../src/catalog/leagues/table', async (original) => {
      const { LEAGUE_TABLE } = await original<typeof import('../../src/catalog/leagues/table')>();
      return { LEAGUE_TABLE: [...LEAGUE_TABLE, LEAGUE_TABLE[0]] };
    });
    expect(await refresh()).toEqual({
      code: 1,
      stderr: 'ABORT (previous snapshot kept): src/catalog/leagues/leagues.ts: duplicate league id: scval',
    });
  });

  it('aborts on a team listed twice', async () => {
    vi.doMock('../../src/catalog/teams/table', async (original) => {
      const { TEAM_TABLE } = await original<typeof import('../../src/catalog/teams/table')>();
      return { TEAM_TABLE: [...TEAM_TABLE, TEAM_TABLE[0]] };
    });
    const { code, stderr } = await refresh();
    expect(code).toBe(1);
    expect(stderr).toMatch(/^ABORT \(previous snapshot kept\): src\/catalog\/teams\/teams\.ts: duplicate id: /);
  });

  it('aborts on two teams that share a spelling', async () => {
    vi.doMock('../../src/catalog/teams/table', async (original) => {
      const { TEAM_TABLE } = await original<typeof import('../../src/catalog/teams/table')>();
      const [first, second, ...rest] = TEAM_TABLE;
      return { TEAM_TABLE: [first, { ...second, aliases: [first.name] }, ...rest] };
    });
    expect((await refresh()).stderr).toMatch(/^ABORT \(previous snapshot kept\): src\/catalog\/teams\/teams\.ts: alias ".+" \(.+\) maps to both /);
  });

  it('calls any other failure a failure', async () => {
    const { code, stderr } = await refresh();
    expect(code).toBe(1);
    expect(stderr).toMatch(/^FAILED: /);
  });
});
