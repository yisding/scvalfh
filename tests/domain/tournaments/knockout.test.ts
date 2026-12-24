import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { readKnockout, teamGames, wonOf, type KnockoutDivision } from '../../../src/domain/tournaments/knockout';
import type { PastGame } from '../../../src/domain/tournaments/past-results-schema';
import { readPastEditions } from '../../../src/store/tournaments/past-results';
import { readRankingEditions } from '../../../src/store/tournaments/ranking-results';

/**
 * What each knockout game was, worked out from the results (src/domain/tournaments/knockout.ts): the rules on made-up
 * divisions, then every archived division against the places its source states.
 */

type Row = [time: string, a: string, b: string, score: [number, number] | null, rest?: Partial<PastGame>];

/** Games on one day, in clock order: `['09:00', 'a1', 'b2', [2, 0]]`. Teams a1…: pool A's first. */
function division(rows: readonly Row[], over: Partial<KnockoutDivision> = {}): KnockoutDivision {
  const games = rows.map(([time, a, b, score, rest], i): PastGame => ({
    number: `B${i + 1}`,
    date: '2026-06-01',
    time,
    field: null,
    stage: 'bracket',
    label: null,
    pool: null,
    sides: [
      { team: a, label: a, seed: null },
      { team: b, label: b, seed: null },
    ],
    score,
    winner: score && score[0] !== score[1] ? (score[0] > score[1] ? 0 : 1) : null,
    ...rest,
  }));
  const keys = [...new Set(rows.flatMap(([, a, b]) => [a, b]))].sort();
  const pools = [...new Set(keys.map((k) => k[0]!))].map((p) => ({
    name: `Pool ${p.toUpperCase()}`,
    rows: keys.filter((k) => k[0] === p).map((team) => ({ team, w: null, l: null, t: null, pts: null, gd: null, gf: null, ga: null })),
  }));
  return { games, pools, placements: [], teams: keys.map((key) => ({ key, name: key, club: null })), ...over };
}

/** Two pools of four: semifinals, the final, and the games for 3rd, 5th and 7th. */
const TWO_POOLS: Row[] = [
  ['09:00', 'a1', 'b2', [2, 0]],
  ['09:00', 'b1', 'a2', [1, 3]],
  ['10:00', 'a3', 'b3', [0, 1]],
  ['10:00', 'a4', 'b4', [4, 1]],
  ['14:00', 'b2', 'b1', [2, 1]],
  ['15:00', 'a1', 'a2', [1, 0]],
];

const spans = (d: KnockoutDivision) => [...readKnockout(d).games.values()].map((g) => g.span?.join('–') ?? null);

describe('readKnockout', () => {
  it('reads the bracket back from the final and names what every other game was for', () => {
    const d = division(TWO_POOLS);
    const k = readKnockout(d);
    expect(k.tree?.rounds).toEqual([[{ game: 0, winner: 0 }, { game: 1, winner: 1 }], [{ game: 5, winner: 0 }]]);
    expect([0, 1, 2, 3, 4, 5].map((i) => k.games.get(i)!.span)).toEqual([
      [1, 4],
      [1, 4],
      [5, 6],
      [7, 8],
      [3, 4],
      [1, 2],
    ]);
    expect(k.games.get(5)!.round).toBe(0);
    expect(k.games.get(0)!.round).toBe(1);
    expect(k.games.get(4)!.round).toBeNull();
  });

  it('puts a feeder beside the side it fed, whatever order the games came in', () => {
    const d = division([TWO_POOLS[1]!, TWO_POOLS[0]!, ...TWO_POOLS.slice(2)]);
    // The final is a1 v a2: a1's semifinal is the first slot.
    expect(readKnockout(d).tree!.rounds[0]!.map((s) => s!.game)).toEqual([1, 0]);
  });

  it('names no order for the teams left out when their pool places do not give one', () => {
    // Both of these are 3rd against 4th.
    const d = division([TWO_POOLS[0]!, TWO_POOLS[1]!, ['10:00', 'a3', 'b4', [0, 1]], ['10:00', 'a4', 'b3', [4, 1]], TWO_POOLS[4]!, TWO_POOLS[5]!]);
    expect(spans(d).filter((s) => s === null)).toHaveLength(2);
  });

  it('gives a level game to the side that played on, and a level final to nobody', () => {
    const rows: Row[] = [...TWO_POOLS];
    rows[0] = ['09:00', 'a1', 'b2', [1, 1]];
    rows[5] = ['15:00', 'a1', 'a2', [0, 0]];
    const k = readKnockout(division(rows));
    expect(k.games.get(0)!.winner).toBe(0);
    expect(k.games.get(5)!.winner).toBeNull();
    expect(k.tree!.rounds[1]![0]!.winner).toBeNull();
  });

  it('gives a level final to the champion the source states, and to a shoot-out’s stated winner', () => {
    const rows: Row[] = [...TWO_POOLS];
    rows[5] = ['15:00', 'a1', 'a2', [0, 0]];
    expect(readKnockout(division(rows, { placements: [{ place: 1, team: 'a2' }] })).games.get(5)!.winner).toBe(1);
    rows[5] = ['15:00', 'a1', 'a2', [0, 0], { winner: 0 }];
    expect(readKnockout(division(rows)).games.get(5)!.winner).toBe(0);
  });

  it('settles a level game among the losers by whom each side met next', () => {
    const d = division([
      // Quarterfinals: 1sts win.
      ['09:00', 'a1', 'b2', [2, 0]],
      ['09:00', 'b1', 'a2', [2, 0]],
      ['09:00', 'c1', 'd2', [2, 0]],
      ['09:00', 'd1', 'c2', [2, 0]],
      // Their losers: b2 v a2 level, d2 beats c2; then a2 meets d2, so a2 won the shoot-out.
      ['11:00', 'b2', 'a2', [1, 1]],
      ['11:00', 'd2', 'c2', [1, 0]],
      ['12:00', 'a1', 'b1', [1, 0]],
      ['12:00', 'c1', 'd1', [1, 0]],
      ['14:00', 'a2', 'd2', [1, 0]],
      ['14:00', 'b2', 'c2', [1, 0]],
      ['15:00', 'b1', 'd1', [1, 0]],
      ['16:00', 'a1', 'c1', [1, 0]],
    ]);
    const k = readKnockout(d);
    expect(k.games.get(4)).toEqual({ span: [5, 8], round: null, winner: 1, roundRobin: false });
    expect(k.games.get(8)!.span).toEqual([5, 6]);
    expect(k.games.get(9)!.span).toEqual([7, 8]);
    expect(k.games.get(10)!.span).toEqual([3, 4]);
  });

  it('draws no bracket from one-off games between pools', () => {
    const d = division([
      ['09:00', 'a1', 'b1', [2, 0]],
      ['09:00', 'a2', 'b2', [2, 0]],
      ['09:00', 'a3', 'b3', [2, 0]],
    ]);
    expect(readKnockout(d).tree).toBeNull();
    expect(spans(d)).toEqual([null, null, null]);
  });

  it('reads no game between pools as a knockout game unless its source calls it a crossover', () => {
    const cross = (label: string) =>
      division([['08:00', 'a1', 'c1', [3, 0], { stage: 'crossover', label }], ...TWO_POOLS], { placements: [{ place: 1, team: 'a1' }] });
    expect(readKnockout(cross('Pool A v Pool C')).tree!.rounds).toHaveLength(2);
    expect(readKnockout(cross('Pool A v Pool C')).games.has(0)).toBe(false);
    expect(readKnockout(cross('Crossover 1')).tree!.rounds).toHaveLength(3);
    expect(readKnockout(cross('Crossover 1')).tree!.rounds[0]).toEqual([{ game: 0, winner: 0 }, null, null, null]);
  });

  it('finds no final where the stated champion lost its last game, or the stated second was not in it', () => {
    expect(readKnockout(division(TWO_POOLS, { placements: [{ place: 1, team: 'a2' }] })).tree).toBeNull();
    const placements = [
      { place: 1, team: 'a1' },
      { place: 2, team: 'b2' },
    ];
    expect(readKnockout(division(TWO_POOLS, { placements })).tree).toBeNull();
  });

  it('gives no name that a stated place contradicts', () => {
    const d = division(TWO_POOLS, { placements: [{ place: 7, team: 'a3' }] });
    expect(readKnockout(d).games.get(2)!.span).toBeNull();
  });

  it('leaves out a forfeit nobody is given, and counts one that has a winner', () => {
    const rows: Row[] = [...TWO_POOLS];
    rows[3] = ['10:00', 'a4', 'b4', null];
    expect(readKnockout(division(rows)).games.has(3)).toBe(false);
    rows[3] = ['10:00', 'a4', 'b4', null, { winner: 1 }];
    expect(readKnockout(division(rows)).games.get(3)).toEqual({ span: [7, 8], round: null, winner: 1, roundRobin: false });
  });

  it('leaves a level game of a round robin for places a tie, whatever places its two sides are given', () => {
    const placing = { stage: 'placement' as const };
    const d = division(
      [
        ['09:00', 'a1', 'b1', [2, 0], { stage: 'final' }],
        ['09:00', 'a2', 'b2', [3, 0], placing],
        ['11:00', 'a2', 'b3', [2, 2], placing],
        ['13:00', 'b2', 'b3', [0, 1], placing],
      ],
      { placements: [{ place: 1, team: 'a1' }, { place: 2, team: 'b1' }, { place: 3, team: 'a2' }, { place: 4, team: 'b3' }, { place: 5, team: 'b2' }] },
    );
    const { games } = readKnockout(d);
    expect(games.get(2)).toMatchObject({ winner: null, roundRobin: true });
    expect(games.get(1)).toMatchObject({ winner: 0, roundRobin: true });
    // Two teams that meet once are not one.
    const once = division(d.games.slice(0, 2).map((g, i): Row => [`${10 + i}:00`, g.sides[0].team!, g.sides[1].team!, [1, 1], { stage: 'placement' }]), { placements: d.placements });
    expect(readKnockout(once).games.get(1)).toMatchObject({ winner: 0, roundRobin: false });
  });
});

describe('wonOf', () => {
  /** Two knockouts of a division: the pools' first two places in one, their last two in the other. */
  const SPLIT: Row[] = [
    ['09:00', 'a1', 'b2', [2, 0]],
    ['09:00', 'b1', 'a2', [1, 0]],
    ['09:00', 'a3', 'b4', [2, 0]],
    ['09:00', 'b3', 'a4', [1, 0]],
    ['14:00', 'a1', 'b1', [1, 0]],
    ['14:00', 'a3', 'b3', [1, 0]],
  ];

  it('is lower in the knockout no pool winner played in, where pool winners played another', () => {
    const d = division(SPLIT);
    expect(['a1', 'b2'].map((t) => wonOf(d, t))).toEqual(['whole', 'whole']);
    expect(['a3', 'a4'].map((t) => wonOf(d, t))).toEqual(['lower', 'lower']);
  });

  it('is part of a division, one of whose pools’ winners was in another knockout or in none', () => {
    const d = division(SPLIT);
    expect(wonOf({ ...d, games: d.games.filter((g) => !g.sides.some((s) => s.team === 'a1' || s.team === 'b1')) }, 'a3')).toBe('part');
    expect(wonOf({ ...d, games: d.games.filter((g) => !g.sides.some((s) => s.team === 'b1')) }, 'a1')).toBe('part');
  });

  it('is the whole where one seeding of the division put another pool’s winner below every team of the knockout', () => {
    const d = division(SPLIT);
    const place: Record<string, number> = { a1: 1, b2: 2, a3: 3, b4: 4, b1: 5, a2: 6, b3: 7, a4: 8 };
    const seeded = (seeds: Record<string, number>) => ({
      ...d,
      games: d.games.slice(0, 4).map((g) => ({ ...g, sides: g.sides.map((s) => ({ ...s, seed: seeds[s.team!] ?? null })) as typeof g.sides })),
    });
    expect(wonOf(seeded(place), 'a1')).toBe('whole');
    expect(wonOf(seeded({ ...place, b1: 1 }), 'a1')).toBe('part');
  });
});

describe('teamGames', () => {
  it('lists a team’s games in the order it played them', () => {
    const d = division([...TWO_POOLS].reverse());
    expect(teamGames(d, 'a1').map((i) => d.games[i]!.time)).toEqual(['09:00', '15:00']);
  });
});

describe('every archived division', () => {
  const root = path.resolve(import.meta.dirname, '..', '..', '..');
  const divisions = [...readPastEditions(root), ...readRankingEditions(root)].flatMap((e) => e.divisions.map((d) => ({ id: `${e.id} ${d.name}`, d, tm: /tourneymachine/.test(e.resultsUrl ?? '') })));

  it('is read the same without the places its source states, but for the champion, and agrees with them', () => {
    const wrong: string[] = [];
    for (const { id, d } of divisions) {
      const place = new Map(d.placements.map((p) => [p.team, p.place]));
      // Only the champion is told: every other name must come out right from the results alone.
      const k = readKnockout({ ...d, placements: d.placements.filter((p) => p.place === 1) });
      for (const [i, g] of k.games) {
        if (!g.span) continue;
        const [first, last] = g.span;
        const at = d.games[i]!.sides.map((s) => place.get(s.team!));
        if (at.some((p) => p !== undefined && (p < first || p > last))) wrong.push(`${id} ${d.games[i]!.number}: ${at.join(', ')} outside ${first}–${last}`);
        if (last - first === 1 && g.winner !== null && at[g.winner] !== undefined && at[g.winner] !== first) wrong.push(`${id} ${d.games[i]!.number}: the winner finished ${at[g.winner]}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('has no champion of TourneyMachine’s that won one part of its division (DATA-SOURCES §1.16h)', () => {
    // Other sources state who won, however the division was played: the Cal Cup's cup winners.
    expect(divisions.filter(({ d, tm }) => tm && d.placements.some((p) => p.place === 1 && wonOf(d, p.team) !== 'whole')).map(({ id }) => id)).toEqual([]);
  });

  it('names no team twice in one round of a bracket', () => {
    for (const { id, d } of divisions) {
      for (const round of readKnockout(d).tree?.rounds ?? []) {
        const teams = round.flatMap((s) => (s ? d.games[s.game]!.sides.map((x) => x.team) : []));
        expect(new Set(teams).size, id).toBe(teams.length);
      }
    }
  });
});
