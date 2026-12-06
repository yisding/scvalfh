/**
 * The fixture ledger’s hosts (lib/results/host-correction.ts): a contest played at the school MaxPreps lists as
 * the visitor has its sides swapped, in the pipeline and in the snapshot loader, with MaxPreps' host kept.
 */

import { describe, expect, it } from 'vitest';

import { LEDGER_VIEW } from '../lib/fixtures/ledger';
import { applyHostCorrection, swapSides } from '../lib/results/host-correction';
import { schoolAddress } from '../lib/schools/schools';
import { gameAddress } from '../lib/schools/venue';
import { loadSnapshot } from '../lib/snapshot/snapshot-load';
import type { Game } from '../lib/types';
import { game } from './game-builder';
import { final2026SnapshotRaw } from './helpers';

const FINAL = '8f8d3fe5-f112-4d22-a5a6-44e027ada681';

describe('swapSides', () => {
  it('mirrors every side-keyed fact and is its own inverse', () => {
    const g: Game = {
      ...game({ home: 'tamalpais', away: 'redwood', hs: 1, as: 2, date: '2026-10-30', status: 'final' }),
      contestTypes: { home: 0, away: 4 },
      forfeitBy: null,
      shootout: { home: 3, away: 2 },
      result: { winner: 'away', ending: 'regulation', certainty: 'reported' },
    };
    const withEvidence: Game = {
      ...g,
      provenance: {
        ...g.provenance,
        cifssScore: { home: 1, away: 3, url: 'https://example.org/' },
        adjudicated: { maxpreps: { home: 0, away: 2, homeResult: 'L', awayResult: 'W' }, by: ['si.com'] },
        resultCorrection: { maxpreps: { home: 1, away: 0, otPeriods: 1 }, source: 'a report', url: null },
      },
    };
    const s = swapSides(withEvidence);
    expect([s.home.slug, s.away.slug]).toEqual(['redwood', 'tamalpais']);
    expect([s.home.score, s.away.score]).toEqual([2, 1]);
    expect(s.site).toBe('home');
    expect(s.contestTypes).toEqual({ home: 4, away: 0 });
    expect(s.shootout).toEqual({ home: 2, away: 3 });
    expect(s.result?.winner).toBe('home');
    expect(s.provenance.cifssScore).toEqual({ home: 3, away: 1, url: 'https://example.org/' });
    expect(s.provenance.adjudicated?.maxpreps).toEqual({ home: 2, away: 0, homeResult: 'W', awayResult: 'L' });
    expect(s.provenance.resultCorrection?.maxpreps).toEqual({ home: 0, away: 1, otPeriods: 1 });
    expect(swapSides(s)).toEqual(withEvidence);
  });
});

describe('applyHostCorrection', () => {
  const listed = { ...game({ home: 'tamalpais', away: 'redwood', hs: 1, as: 2, date: '2026-10-30', status: 'final' }), contestId: FINAL };
  const overrides = { [FINAL]: { home: 'redwood', source: 'Moved to Redwood', url: null } };

  it('puts the game at the named school and records MaxPreps’ host and the citation', () => {
    const g = applyHostCorrection(listed, overrides);
    expect([g.home.slug, g.away.slug, g.home.score, g.away.score]).toEqual(['redwood', 'tamalpais', 2, 1]);
    expect(g.provenance.hostCorrection).toEqual({ maxprepsHome: 'tamalpais', source: 'Moved to Redwood', url: null });
  });

  it('changes nothing a second time, without a cited host, or when the named school is neither side', () => {
    const once = applyHostCorrection(listed, overrides);
    expect(applyHostCorrection(once, overrides)).toBe(once);
    expect(applyHostCorrection(listed, {})).toBe(listed);
    expect(applyHostCorrection(listed, { [FINAL]: { home: 'marin-catholic', source: 'x', url: null } })).toBe(listed);
  });
});

describe('the ledger’s hosts, against the snapshot as the 2026 season ended', () => {
  // tests/fixtures/field-hockey-2026-final: a host the ledger records for a later season's game is not in it.
  const raw = final2026SnapshotRaw() as { games: Game[] };
  const stored = new Set(raw.games.map((g) => g.contestId));
  const hosts = Object.entries(LEDGER_VIEW.hosts).filter(([id]) => stored.has(id));

  it('each names one of its contest’s two schools', () => {
    expect(hosts.length).toBeGreaterThan(0);
    for (const [id, o] of hosts) {
      const g = raw.games.find((x) => x.contestId === id)!;
      expect([g.home.slug, g.away.slug], id).toContain(o.home);
    }
  });

  it('each loads at the school the ledger names, with MaxPreps’ host kept and the host’s own address', () => {
    const loaded = loadSnapshot(raw).games;
    for (const [id, o] of hosts) {
      const g = loaded.find((x) => x.contestId === id)!;
      expect([g.home.slug, g.site], id).toEqual([o.home, 'home']);
      expect(g.provenance.hostCorrection?.maxprepsHome, id).toBe(g.away.slug);
      expect(gameAddress(g)?.address, id).toEqual(schoolAddress(o.home));
    }
  });
});
