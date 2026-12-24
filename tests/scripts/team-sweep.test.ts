/**
 * One read of every registry team (scripts/lib/team-sweep.ts): what each team's row becomes, and how the run is reported. The
 * scripts themselves are held over captures in tests/data/rosters-file.test.ts and player-stats-file.test.ts.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { reportLeagues, sweepTeams, type SweepScope } from '../../scripts/lib/team-sweep';
import { TEAMS } from '../../src/catalog/teams/teams';

interface Row {
  slug: string;
  status: string;
  error: string | null;
  players: string[];
  url: string;
}
const row = (slug: string, status: string, players: string[] = []): Row => ({ slug, status, error: null, players, url: 'old' });
const scval = TEAMS.filter((t) => t.league === 'scval').map((t) => t.slug);
const other = TEAMS.find((t) => t.league === 'bval')!.slug;

/** Reads every team as `now`, but for the teams in `failing`. */
const sweep = (scope: SweepScope<Row>, failing: readonly string[] = []) =>
  sweepTeams<Row, { slug: string; url: string }>(scope, {
    base: (team) => ({ slug: team.slug, url: 'new' }),
    pending: (team) => row(team.slug, 'pending'),
    read: async (team, base) => {
      if (failing.includes(team.slug)) throw new Error('no answer');
      return { ...base, status: 'ok', error: null, players: ['now'] };
    },
    failed: (base, error) => ({ ...base, status: 'error', error, players: [] }),
  });
const scope = (over: Partial<SweepScope<Row>> & { rows?: Row[] } = {}): SweepScope<Row> => ({
  leagues: ['scval'],
  dropped: new Set(),
  previous: { rows: new Map((over.rows ?? []).map((r) => [r.slug, r])), dropped: [] },
  ...over,
});

afterEach(() => vi.restoreAllMocks());

describe('sweepTeams', () => {
  it('gives every registry team a row in registry order, and reads only the run’s leagues', async () => {
    const rows = await sweep(scope({ rows: [row(other, 'empty')] }));
    expect(rows.map((r) => r.slug)).toEqual(TEAMS.map((t) => t.slug));
    expect(rows.filter((r) => r.players[0] === 'now').map((r) => r.slug)).toEqual(scval);
    expect(rows.find((r) => r.slug === other)).toEqual(row(other, 'empty'));
    expect(rows.filter((r) => r.status === 'pending')).toHaveLength(TEAMS.length - scval.length - 1);
  });

  it('carries whatever was once read for a team that fails, and nothing that never was', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const [a, b, c, d] = scval;
    const rows = await sweep(scope({ rows: [row(a, 'ok', ['then']), row(b, 'empty'), row(c, 'error')], dropped: new Set([d]) }), [a, b, c, d]);
    const of = (slug: string) => rows.find((r) => r.slug === slug);
    expect(of(a)).toEqual({ slug: a, status: 'carried-forward', error: 'no answer', players: ['then'], url: 'new' });
    expect(of(b)?.status).toBe('carried-forward');
    expect(of(c)?.status).toBe('error');
    expect(of(d)?.status).toBe('error');
    expect(warn.mock.calls.flat()).toEqual([
      `WARN ${a}: no answer`,
      `WARN ${b}: no answer`,
      `WARN ${c}: no answer`,
      `WARN ${d}: no answer (its previous row was dropped: nothing to carry forward)`,
    ]);
  });
});

describe('reportLeagues', () => {
  it('fails the run for a covered team that failed or an uncovered one whose row was dropped, and counts both', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const clean = scope({ rows: [row(other, 'ok')] });
    expect(reportLeagues(await sweep(clean), clean)).toEqual({ failures: '0 team(s) failed this run', exitCode: 0 });
    expect(log.mock.calls[0]).toEqual(['']);
    expect(reportLeagues(await sweep(clean, [scval[0]]), clean)).toEqual({ failures: '1 team(s) failed this run', exitCode: 1 });
    const lost = scope({ dropped: new Set([other]) });
    expect(reportLeagues(await sweep(lost), lost)).toEqual({
      failures: '0 team(s) failed this run · 1 team(s) outside it now pending: previous row dropped',
      exitCode: 1,
    });
  });
});
