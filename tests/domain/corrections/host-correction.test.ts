/**
 * The fixture ledger’s hosts (src/domain/corrections/host-correction.ts): a contest played at the school MaxPreps lists
 * as the visitor has its sides swapped, one MaxPreps has at a neutral site goes to the school that hosted, and one played
 * at neither goes to a neutral site, in the pipeline and in the snapshot loader, with MaxPreps' version kept.
 */

import { describe, expect, it } from 'vitest';

import { LEDGER_VIEW, type HostCorrection } from '../../../src/domain/corrections/ledger';
import { applyHostCorrection, sidesWereSwapped, swapSides, unswapHost } from '../../../src/domain/corrections/host-correction';
import { schoolAddress } from '../../../src/catalog/schools/schools';
import { gameAddress } from '../../../src/store/season/venue';
import { GameSchema } from '../../../src/domain/snapshot/schema/game';
import { loadSnapshot } from '../../../src/domain/snapshot/snapshot-load';
import type { Game } from '../../../src/model/game';
import type { Snapshot } from '../../../src/model/snapshot';
import { game } from '../../support/game-builder';
import { final2026SnapshotRaw } from '../../support/helpers';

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

describe('applyHostCorrection: the note that the league’s schedule has the other school as host', () => {
  const ID = '00000000-0000-4000-8000-00000000a003';
  const noted = (home: string, away: string, site: Game['site'] = 'home'): Game => {
    const g = game({ home, away, hs: 1, as: 2, date: '2026-10-30', status: 'final' });
    return { ...g, contestId: ID, site, provenance: { ...g.provenance, hostConflict: 'the official schedule has Redwood hosting' } };
  };
  const cited = { source: 'Played at Redwood', url: null };

  it.each([
    { was: 'at the other school', listed: noted('tamalpais', 'redwood'), override: { home: 'redwood', ...cited }, home: 'redwood', site: 'home' },
    { was: 'at a neutral site', listed: noted('redwood', 'tamalpais', 'neutral'), override: { home: 'redwood', ...cited }, home: 'redwood', site: 'home' },
    { was: 'at the cited school already', listed: noted('redwood', 'tamalpais'), override: { home: 'redwood', ...cited }, home: 'redwood', site: 'home' },
    { was: 'at a host, and cited neutral', listed: noted('tamalpais', 'redwood'), override: { home: 'tamalpais', neutral: true as const, ...cited }, home: 'tamalpais', site: 'neutral' },
  ])('goes with the host settled, from a game stored $was', ({ listed, override, home, site }) => {
    const g = applyHostCorrection(listed, { [ID]: override });
    expect([g.home.slug, g.site]).toEqual([home, site]);
    expect(g.provenance).not.toHaveProperty('hostConflict');
    expect(applyHostCorrection(g, { [ID]: override })).toBe(g);
  });

  it('goes from a file that already holds the correction, which is otherwise unchanged', () => {
    const { hostConflict: note, ...provenance } = noted('tamalpais', 'redwood').provenance;
    const settled = applyHostCorrection({ ...noted('tamalpais', 'redwood'), provenance }, { [ID]: { home: 'redwood', ...cited } });
    const stored: Game = { ...settled, provenance: { ...settled.provenance, hostConflict: note } };
    expect(applyHostCorrection(stored, { [ID]: { home: 'redwood', ...cited } })).toEqual(settled);
  });

  it('stays on a game the ledger cites no host for', () => {
    const g = noted('tamalpais', 'redwood');
    expect(applyHostCorrection(g, {})).toBe(g);
  });
});

describe('applyHostCorrection: a host outside the registry', () => {
  const ID = '00000000-0000-4000-8000-00000000a004';
  const base = game({ home: 'tamalpais', away: 'redwood', hs: 1, as: 2, date: '2026-10-30', status: 'final', league: false });
  const outside: Game = { ...base, contestId: ID, away: { ...base.away, slug: null, teamId: '00000000-0000-4000-8000-0000000000c5', name: 'Clovis South' } };
  const override = { [ID]: { home: 'clovis-south', source: 'Played at Clovis South', url: null } };

  it('is named as the game’s slug names it, and gives the game no address of the visitor', () => {
    const g = applyHostCorrection(outside, override);
    expect([g.home.name, g.away.slug, g.home.score, g.away.score, g.site]).toEqual(['Clovis South', 'tamalpais', 2, 1, 'home']);
    expect(g.provenance.hostCorrection).toMatchObject({ maxprepsHome: 'tamalpais' });
    expect(gameAddress(g)).toBeNull();
    expect(applyHostCorrection(g, override)).toBe(g);
    expect(unswapHost(g)).toEqual(outside);
  });

  it('keeps its own side when MaxPreps has it first at a neutral site', () => {
    const listed: Game = { ...outside, home: outside.away, away: outside.home, site: 'neutral' };
    const g = applyHostCorrection(listed, override);
    expect([g.home.name, g.site, sidesWereSwapped(g)]).toEqual(['Clovis South', 'home', false]);
    expect(unswapHost(g)).toEqual(listed);
  });
});

describe('applyHostCorrection: a host for a game MaxPreps has at a neutral site', () => {
  const ID = '00000000-0000-4000-8000-00000000a002';
  const neutral: Game = { ...game({ home: 'tamalpais', away: 'redwood', hs: 1, as: 2, date: '2026-10-30', status: 'final', league: false }), contestId: ID, site: 'neutral' };
  const at = (home: string) => ({ [ID]: { home, source: 'Played there', url: null } });

  it('puts the game at the school listed first, sides unchanged, and keeps MaxPreps’ neutral site', () => {
    const g = applyHostCorrection(neutral, at('tamalpais'));
    expect([g.home.slug, g.away.slug, g.home.score, g.away.score, g.site]).toEqual(['tamalpais', 'redwood', 1, 2, 'home']);
    expect(g.provenance.hostCorrection).toEqual({ maxprepsHome: 'tamalpais', maxprepsNeutral: true, source: 'Played there', url: null });
    expect(gameAddress(neutral)).toBeNull();
    expect(gameAddress(g)?.address).toEqual(schoolAddress('tamalpais'));
  });

  it('swaps the sides for the school listed second, and keeps MaxPreps’ neutral site', () => {
    const g = applyHostCorrection(neutral, at('redwood'));
    expect([g.home.slug, g.away.slug, g.home.score, g.away.score, g.site]).toEqual(['redwood', 'tamalpais', 2, 1, 'home']);
    expect(g.provenance.hostCorrection).toEqual({ maxprepsHome: 'tamalpais', maxprepsNeutral: true, source: 'Played there', url: null });
  });

  it.each(['tamalpais', 'redwood'])('at %s: changes nothing a second time, and unswapHost gives MaxPreps’ version back', (home) => {
    const once = applyHostCorrection(neutral, at(home));
    expect(applyHostCorrection(once, at(home))).toBe(once);
    expect(unswapHost(once)).toEqual(neutral);
    expect(sidesWereSwapped(once)).toBe(home === 'redwood');
  });

  it('keeps MaxPreps’ neutral site through the stored file’s schema', () => {
    const stored = JSON.parse(JSON.stringify(applyHostCorrection(neutral, at('redwood')))) as unknown;
    expect(GameSchema.parse(stored).provenance.hostCorrection).toMatchObject({ maxprepsNeutral: true });
  });
});

describe('applyHostCorrection: a neutral site', () => {
  // A contest of no fixture, so nothing of this sport's ledger (a final's fixed site) reads it.
  const ID = '00000000-0000-4000-8000-00000000a001';
  const listed = { ...game({ home: 'tamalpais', away: 'redwood', hs: 1, as: 2, date: '2026-10-30', status: 'final', league: false }), contestId: ID };
  const neutral = { [ID]: { home: 'tamalpais', neutral: true as const, source: 'Played at Marin Catholic', url: null } };

  it('keeps MaxPreps’ sides, sets the site, records MaxPreps’ host and the citation, and drops the host’s address', () => {
    const g = applyHostCorrection(listed, neutral);
    expect([g.home.slug, g.away.slug, g.home.score, g.away.score, g.site]).toEqual(['tamalpais', 'redwood', 1, 2, 'neutral']);
    expect(g.result).toEqual(listed.result);
    expect(g.provenance.hostCorrection).toEqual({ maxprepsHome: 'tamalpais', neutral: true, source: 'Played at Marin Catholic', url: null });
    expect(gameAddress(listed)?.address).toEqual(schoolAddress('tamalpais'));
    expect(gameAddress(g)).toBeNull();
  });

  it('changes nothing a second time, at a site MaxPreps already has neutral, or when the cited host is not MaxPreps’', () => {
    const once = applyHostCorrection(listed, neutral);
    expect(applyHostCorrection(once, neutral)).toBe(once);
    const already: Game = { ...listed, site: 'neutral' };
    expect(applyHostCorrection(already, neutral)).toBe(already);
    expect(applyHostCorrection(listed, { [ID]: { ...neutral[ID], home: 'redwood' } })).toBe(listed);
  });

  it('names a school outside the registry as the game’s slug does', () => {
    const outside: Game = { ...listed, home: { ...listed.home, slug: null, name: 'Clovis South' } };
    const g = applyHostCorrection(outside, { [ID]: { ...neutral[ID], home: 'clovis-south' } });
    expect([g.site, g.provenance.hostCorrection?.maxprepsHome]).toEqual(['neutral', 'clovis-south']);
  });

  it('is undone by unswapHost, back to the game as MaxPreps lists it', () => {
    expect(unswapHost(applyHostCorrection(listed, neutral))).toEqual(listed);
  });

  it('moves the game from its teams’ home and away records to their neutral ones when a stored file loads', () => {
    // A decided final between two registry teams of the season's last snapshot, cited neutral for this test only.
    const raw = final2026SnapshotRaw() as Snapshot;
    const g = raw.games.find((x) => x.status === 'final' && x.site === 'home' && x.home.slug && x.away.slug && x.home.score !== x.away.score && !LEDGER_VIEW.hosts[x.contestId])!;
    const hosts = LEDGER_VIEW.hosts as Record<string, HostCorrection>;
    hosts[g.contestId] = { home: g.home.slug!, neutral: true, source: 'Played at a third school', url: null };
    try {
      const row = (s: Snapshot, slug: string | null) => s.standings.find((r) => r.slug === slug)!.overall;
      const loaded = loadSnapshot(raw);
      expect(loaded.games.find((x) => x.contestId === g.contestId)?.site).toBe('neutral');
      const home = [row(raw, g.home.slug), row(loaded, g.home.slug)];
      const away = [row(raw, g.away.slug), row(loaded, g.away.slug)];
      const n = (r: { w: number; l: number; t: number }) => r.w + r.l + r.t;
      expect(n(home[1].homeRecord)).toBe(n(home[0].homeRecord) - 1);
      expect(n(home[1].neutralRecord)).toBe(n(home[0].neutralRecord) + 1);
      expect(n(away[1].awayRecord)).toBe(n(away[0].awayRecord) - 1);
      expect(n(away[1].neutralRecord)).toBe(n(away[0].neutralRecord) + 1);
    } finally {
      delete hosts[g.contestId];
    }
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

  it('each loads at the school the ledger names, with MaxPreps’ host kept and the host’s own address, or at a neutral site', () => {
    const loaded = loadSnapshot(raw).games;
    for (const [id, o] of hosts) {
      const g = loaded.find((x) => x.contestId === id)!;
      expect([g.home.slug, g.site], id).toEqual([o.home, o.neutral ? 'neutral' : 'home']);
      // The first side is MaxPreps' own at a neutral site, whose game has neither school's address, and at a host it
      // lists first at a neutral site; any other host is the school it lists as the visitor.
      const listed = raw.games.find((x) => x.contestId === id)!;
      if (!listed.provenance.hostCorrection) expect(g.provenance.hostCorrection?.maxprepsHome, id).toBe(listed.home.slug);
      expect(sidesWereSwapped(g), id).toBe(g.provenance.hostCorrection!.maxprepsHome !== o.home);
      if (!o.neutral) expect(gameAddress(g)?.address, id).toEqual(schoolAddress(o.home));
    }
  });

  it('the league’s schedule or the NFHS Network settles six of the season’s hosts, and no note of a conflict stays', () => {
    const loaded = new Map(loadSnapshot(raw).games.map((g) => [g.contestId, g]));
    const at = (id: string) => {
      const g = loaded.get(id)!;
      return `${g.dateKey} ${g.away.slug} at ${g.home.slug}${g.provenance.hostCorrection?.maxprepsNeutral ? ', neutral on MaxPreps' : ''}`;
    };
    const ids = [
      '24446b20-3b1e-40fc-926a-458bfa25793f',
      'b9712828-109d-4478-b28c-982757cda10f',
      'b2f8f4da-c65e-4baa-bc4a-215ded98f9cb',
      '601ffe30-7e13-4bac-92f0-d03c53bac7ea',
      '2119e9ab-c2d5-4277-8dec-83eb27304c76',
      '63a2895d-a116-4b15-b12d-3222e24bb3c4',
    ];
    expect(ids.map(at)).toEqual([
      '2026-08-26 tamalpais at convent-sacred-heart',
      '2026-09-03 carmel at hollister',
      '2026-09-30 archie-williams at marin-catholic, neutral on MaxPreps',
      '2026-10-05 otay-ranch at eastlake',
      '2026-10-19 carmel at monterey',
      '2026-10-19 tamalpais at marin-catholic, neutral on MaxPreps',
    ]);
    const noted = ids.filter((id) => raw.games.find((g) => g.contestId === id)!.provenance.hostConflict);
    expect(noted.length).toBeGreaterThan(0);
    for (const id of ids) expect(loaded.get(id)!.provenance, id).not.toHaveProperty('hostConflict');
  });
});
