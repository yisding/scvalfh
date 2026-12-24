/**
 * src/ingest/official/carry.ts: one division's document unread, and what it gave last time put back.
 */

import { describe, expect, it } from 'vitest';

import { carryOfficialForward } from '../../../src/ingest/official/carry';
import type { OfficialFixture, OfficialStamp } from '../../../src/model/game';
import { game } from '../../support/helpers';

/** The widened stamp the legacy matcher writes for a De Anza / El Camino fixture. */
const stamp = (
  division: string,
  scheduledDate: string,
  away: string,
  home: string,
  pass: OfficialStamp['pass'] = 'same-date',
): OfficialStamp => ({
  scheduledDate,
  division,
  source: 'scval-pdf',
  fixtureId: `${division}:${scheduledDate}:${away}@${home}`,
  pass,
});

describe('scval-pdf: DATA-SOURCES §5.1 per-division carry-forward', () => {
  const fixture = (
    division: OfficialFixture['division'],
    dateKey: string,
    away: string,
    home: string,
  ): OfficialFixture => ({
    id: `${division}:${dateKey}:${away}@${home}`,
    league: 'scval',
    division,
    dateKey,
    time: null,
    awayName: away.toUpperCase(),
    homeName: home.toUpperCase(),
    awaySlug: away as OfficialFixture['awaySlug'],
    homeSlug: home as OfficialFixture['homeSlug'],
    source: 'scval-pdf',
  });

  /** A De Anza game and an El Camino game, each already carrying an `official` marker. */
  const previousGames = [
    {
      ...game({ home: 'los-altos', away: 'cupertino', hs: 2, as: 1, date: '2026-09-23' }),
      official: stamp('de-anza', '2026-09-23', 'cupertino', 'los-altos'),
    },
    {
      ...game({ home: 'lynbrook', away: 'saratoga', hs: 0, as: 3, date: '2026-09-24' }),
      official: stamp('el-camino', '2026-09-24', 'saratoga', 'lynbrook'),
    },
  ];
  /** The SAME two contests (same contestIds) as a fresh run produces them: no `official`. */
  const freshGames = () => previousGames.map(({ official, ...g }) => (void official, g));

  const previous = {
    officialFixtures: [
      fixture('de-anza', '2026-09-16', 'homestead', 'cupertino'),
      fixture('el-camino', '2026-10-05', 'mitty', 'presentation'),
    ],
    games: previousGames,
  };

  it('restores ONLY the failed division when the other grid was read', () => {
    const res = carryOfficialForward(['de-anza'], previous, freshGames());
    expect(res.fixtures.map((f) => f.division)).toEqual(['de-anza']);
    expect(res.carried).toBe(1);
    const byDivision = new Map(res.games.map((g) => [g.leagueDivision, g.official]));
    // De Anza's unmatched fixtures and markers survive one failed PDF …
    expect(byDivision.get('de-anza')).toEqual(stamp('de-anza', '2026-09-23', 'cupertino', 'los-altos'));
    // … and El Camino, which WAS read this run, keeps exactly what this run said about it.
    expect(byDivision.get('el-camino')).toBeUndefined();
  });

  it('restores both when neither grid could be read', () => {
    const res = carryOfficialForward(['de-anza', 'el-camino'], previous, freshGames());
    expect(res.fixtures).toHaveLength(2);
    expect(res.carried).toBe(2);
  });

  it('does nothing when both grids were read', () => {
    const fresh = freshGames();
    const res = carryOfficialForward([], previous, fresh);
    expect(res.fixtures).toEqual([]);
    expect(res.carried).toBe(0);
    expect(res.games.every((g) => g.official === undefined)).toBe(true);
  });

  it('never overwrites a marker this run produced', () => {
    const thisRun = freshGames().map((g) =>
      g.leagueDivision === 'de-anza'
        ? { ...g, official: stamp('de-anza', '2026-09-21', 'cupertino', 'los-altos') }
        : g,
    );
    const res = carryOfficialForward(['de-anza'], previous, thisRun);
    expect(res.carried).toBe(0);
    expect(res.games.find((g) => g.leagueDivision === 'de-anza')?.official?.scheduledDate).toBe(
      '2026-09-21',
    );
  });
});
