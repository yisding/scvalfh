/**
 * BVAL's record against the placed teams, held to the table it is printed beside: where it separates two teams, a
 * reader who walks the finished table from first place down finds the same team ahead at the first difference. A lower
 * tie is read before it is settled, so the walk may read only the part of its order that is certain
 * (src/domain/standings/seed-one.ts). Random complete seasons, in the three sports whose by-laws have the step.
 */
import { afterAll, describe, expect, it, vi } from 'vitest';

import type { Game } from '../../../src/model/game';
import type { Standing } from '../../../src/model/standings';

afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

function rng(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 0x100000000;
  };
}

/** A sport's scores, close enough to leave many teams level. */
const SCORES: Record<string, ReadonlyArray<[number, number]>> = {
  basketball: [[51, 50], [52, 50], [50, 51], [50, 52]],
  soccer: [[1, 0], [2, 0], [0, 1], [0, 2], [0, 0]],
  volleyball: [[3, 0], [3, 2], [0, 3], [2, 3]],
};

describe.each([
  ['basketball', 'mt-hamilton', '2027-01-06'],
  ['soccer', 'santa-teresa', '2027-01-06'],
  ['volleyball', 'santa-teresa', '2026-09-15'],
])('%s, %s', (sport, division, date) => {
  it('two teams the walk separates are in the order the finished table gives', async () => {
    vi.stubEnv('SCVAL_SPORT', sport);
    vi.resetModules();
    const { computeStandings } = await import('../../../src/domain/standings/engine');
    const { teamsInDivision } = await import('../../../src/catalog/teams/teams');
    const { game } = await import('../../support/game-builder');
    const slugs = teamsInDivision(division).map((t) => t.slug);
    // One built game a pair and score, reused in every season: only who won what differs.
    const built = slugs.flatMap((home) =>
      slugs.filter((away) => away !== home).map((away) => SCORES[sport].map(([hs, as]) => game({ home, away, hs, as, date }))));

    let separated = 0;
    for (let seed = 1; seed <= 1500; seed++) {
      const r = rng(seed);
      const games = built.map((options) => options[Math.floor(r() * options.length)]);
      const rows = computeStandings(games).filter((x) => x.division === division);
      for (const [a, b] of pairsTheWalkSeparated(rows)) {
        separated += 1;
        const others = rows.filter((x) => x !== a && x !== b);
        const places = [...new Set(others.map((x) => x.computed.place))].sort((p, q) => p - q);
        const first = places
          .map((place) => others.filter((x) => x.computed.place === place).map((x) => pointsFrom(games, a, x) - pointsFrom(games, b, x)))
          .find((differences) => differences.some((d) => d !== 0));
        expect(first, `seed ${seed}: ${a.slug} over ${b.slug}`).toHaveLength(1);
        expect(first![0], `seed ${seed}: ${a.slug} over ${b.slug}`).toBeGreaterThan(0);
      }
    }
    expect(separated).toBeGreaterThan(100);
  });
});

/** The ties of exactly two teams that 'record-vs-placed' decided, the team placed ahead first. */
function pairsTheWalkSeparated(rows: readonly Standing[]): Array<[Standing, Standing]> {
  const walked = rows.filter((x) => x.tiebreak.resolvedBy === 'record-vs-placed');
  return walked.flatMap((a): Array<[Standing, Standing]> => {
    const level = rows.filter((x) => x !== a && x.computed.pts === a.computed.pts);
    return level.length === 1 && level[0].computed.place > a.computed.place ? [[a, level[0]]] : [];
  });
}

/** The points `team` took from `other` at 3-1-0, which orders wins and losses as the winning percentage does. */
function pointsFrom(games: readonly Game[], team: Standing, other: Standing): number {
  return games.reduce((n, g) => {
    const [mine, theirs] =
      g.home.teamId === team.teamId && g.away.teamId === other.teamId ? [g.home, g.away]
        : g.away.teamId === team.teamId && g.home.teamId === other.teamId ? [g.away, g.home]
          : [null, null];
    if (!mine || !theirs) return n;
    return n + (mine.score! > theirs.score! ? 3 : mine.score === theirs.score ? 1 : 0);
  }, 0);
}
