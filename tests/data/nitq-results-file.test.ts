/**
 * USA Field Hockey's National Indoor Tournament Qualifiers kept as inputs to the national club rating
 * (data/field-hockey/ranking-results/nitq-*.json, src/domain/club-rating/nitq-editions.ts, DESIGN §53, DATA-SOURCES §1.16g):
 * every qualifier listed is captured whole, after it ended, with its U-16 and U-19 divisions alone, and the rating
 * reads every one.
 */

import { describe, expect, it } from 'vitest';

import { HISTORY_2023_24_TM_EDITIONS } from '../../src/domain/club-rating/history-2023-24-editions';
import { RATED_EVENTS } from '../../src/domain/club-rating/rated-events';
import {
  NITQ_SHEET_SITES,
  NITQ_TM_EDITIONS,
  nitqDivisions,
} from '../../src/domain/club-rating/nitq-editions';
import { parseSheet, teamNames } from '../../src/ingest/tournament-captures/nitq-sheets';
import { readRankingEditions } from '../../src/store/tournaments/ranking-results';
import { REPO } from '../support/helpers';

const qualifiers = readRankingEditions(REPO).filter((e) => e.series.startsWith('nitq-'));
/** The 2023-24 season's qualifiers are listed with that season (§76.1), the rest in nitq-editions.ts. */
const past = HISTORY_2023_24_TM_EDITIONS.filter((c) => c.series.startsWith('nitq-'));
const tmEditions = [...NITQ_TM_EDITIONS, ...past];

describe('reading a result sheet', () => {
  const sheet = [
    '                   National Indoor Tournament Qualifier Game-By-Game Results',
    'Time       Court   Game              Team 1                         G         vs        G               Team 2                Pool A',
    ' 9:00 AM     1       1            Alpha Purple                      0         vs        3        Next Level u19 Blue        Pool A    1   Next Level u19 Blue',
    '10:00 AM     2       5         Next Level u19 Blue                  3         vs        0          Alpha Purple',
    '12:30 PM     1      15            NL Blue                           1         vs        1          ALPHA PURPLE           *crossover games',
  ].join('\n');

  it('reads each game row, its clock in 24 hours, and leaves the pool rosters beside it', () => {
    expect(parseSheet(sheet)).toEqual([
      { time: '09:00', court: '1', number: '1', teams: ['Alpha Purple', 'Next Level u19 Blue'], score: [0, 3] },
      { time: '10:00', court: '2', number: '5', teams: ['Next Level u19 Blue', 'Alpha Purple'], score: [3, 0] },
      { time: '12:30', court: '1', number: '15', teams: ['NL Blue', 'ALPHA PURPLE'], score: [1, 1] },
    ]);
  });

  it('reads a crossover printed after its pool place, and skips rows naming no team: unfilled, by place alone, or an empty slot', () => {
    const rows = [
      '11:00 AM     1       13    A4 - MID-JERSEY KNIGHTS WHITE         4          vs          7      F4 - PA REVS NICKEL        *crossover games',
      '11:00 AM     1       14                 A4                     2          vs          1                 F4',
      ' 1:00 PM     1       21                    0                        0         vs          3   U16 Souderton Strikers Black      Pool B',
      ' 4:30 PM    1        35                                          0          vs          0                                   Pool D',
      ' 7:00 PM    2        46                                                     vs',
    ].join('\n');
    expect(parseSheet(rows)).toEqual([
      { time: '11:00', court: '1', number: '13', teams: ['MID-JERSEY KNIGHTS WHITE', 'PA REVS NICKEL'], score: [4, 7] },
    ]);
  });

  it('marks the games below a "DAY TWO BEGINS" line as the second day’s', () => {
    const rows = [
      ' 3:00 PM      1         8         X-Calibur                 0         vs      12              WC Eagles',
      '                             DAY TWO BEGINS | POOL PLAY CONTINUES',
      '4:00 PM      1         19         WC EAGLES          6        vs               1               MAYHEM        1st, 2nd',
    ].join('\n');
    expect(parseSheet(rows)).toEqual([
      { time: '15:00', court: '1', number: '8', teams: ['X-Calibur', 'WC Eagles'], score: [0, 12] },
      { day: 2, time: '16:00', court: '1', number: '19', teams: ['WC EAGLES', 'MAYHEM'], score: [6, 1] },
    ]);
  });

  it('settles a crossover’s shorter name only by an alias, and another letter case by itself', () => {
    const games = parseSheet(sheet);
    expect(() => teamNames(games)).toThrow(/"NL Blue" is printed once/);
    const names = teamNames(games, { 'NL Blue': 'Next Level u19 Blue' });
    expect(names.get('NL Blue')).toBe('Next Level u19 Blue');
    expect(names.get('ALPHA PURPLE')).toBe('Alpha Purple');
    expect(() => teamNames(games, { 'NL Blue': 'Next Level Blue' })).toThrow(/no team of the sheet/);
    expect(() => teamNames(games, { 'NL Blue': 'Next Level u19 Blue', 'NL Grey': 'Alpha Purple' })).toThrow(/does not print: NL Grey/);
  });

  it('gives every spelling of one name in another letter case the same team: the most printed', () => {
    const game = (a: string, b: string) => ({
      time: '09:00',
      court: '1',
      number: '1',
      teams: [a, b] as [string, string],
      score: [0, 0] as [number, number],
    });
    const games = [
      ...Array.from({ length: 2 }, () => game('Alpha', 'Beta')),
      ...Array.from({ length: 3 }, () => game('ALPHA', 'Beta')),
      ...Array.from({ length: 4 }, () => game('alpha', 'Beta')),
      game('AlPhA', 'B'),
    ];
    const names = teamNames(games, { B: 'ALPHA' });
    expect(['Alpha', 'ALPHA', 'alpha', 'AlPhA', 'B'].map((n) => names.get(n))).toEqual(['alpha', 'alpha', 'alpha', 'alpha', 'alpha']);
  });
});

describe('the qualifier files', () => {
  it('are the lists’, each from its TourneyMachine tournament or USA Field Hockey’s result sheets', () => {
    expect(qualifiers.map((e) => e.id).sort()).toEqual([...tmEditions, ...NITQ_SHEET_SITES].map((c) => c.id).sort());
    for (const c of tmEditions) expect(qualifiers.find((e) => e.id === c.id)!.resultsUrl, c.id).toContain(c.tournamentId);
    for (const site of NITQ_SHEET_SITES) {
      const e = qualifiers.find((q) => q.id === site.id)!;
      expect(e.sources.map((s) => s.url).slice(0, site.sheets.length), site.id).toEqual(site.sheets.map((s) => s.url));
      for (const d of e.divisions)
        for (const g of d.games) expect(g.date, `${site.id} ${d.name}`).toBe(site.sheets.find((s) => s.division === d.name)!.date);
    }
  });

  it('keep a sheet’s printed names, each game side tied to the team its pool games name', () => {
    const meadowbrook = qualifiers.find((e) => e.id === 'nitq-meadowbrook-2026')!;
    const u16 = meadowbrook.divisions.find((d) => d.name === 'U-16 Girls')!;
    expect(u16.teams).toHaveLength(24);
    expect(u16.games).toHaveLength(48);
    const game14 = u16.games.find((g) => g.number === '14')!;
    expect(game14.sides.map((s) => s.label)).toEqual(['NL Blue', 'S. MD Eliminators']);
    const name = (key: string | null) => u16.teams.find((t) => t.key === key)!.name;
    expect(game14.sides.map((s) => name(s.team))).toEqual(['Next Level u16 Blue', 'Southern Maryland Eliminators']);
    expect(game14.score).toEqual([3, 3]);
  });

  it('were read after the qualifier ended, every pool game scored: a qualifier is captured once it has finished', () => {
    for (const e of qualifiers) {
      expect(e.capturedOn > (e.end ?? e.start), e.id).toBe(true);
      for (const d of e.divisions) {
        expect(d.games.length, `${e.id} ${d.name}`).toBeGreaterThan(0);
        // A few crossovers TourneyMachine never scored (Lock Haven 2025's "Pool A 4th Place" v "Pool F 4th Place",
        // Fitchburg's last bracket games) stay unscored, and the rating skips them. A forfeit its scorer noted has a
        // winner and no score (§76.1).
        const unscored = d.games.filter((g) => g.score === null && !/forfeit$/i.test(g.label ?? ''));
        expect(
          unscored.filter((g) => g.stage !== 'bracket').map((g) => g.number),
          `${e.id} ${d.name}`,
        ).toEqual([]);
        expect(unscored.length, `${e.id} ${d.name}`).toBeLessThanOrEqual(4);
      }
    }
  });

  it('hold the U-16 and U-19 girls’ divisions the rating reads, tied to no club of the site', () => {
    for (const e of qualifiers) {
      expect(e.kind, e.id).toBe('national-event');
      expect(e.divisions.map((d) => d.name).sort(), e.id).toEqual(Object.keys(past.some((c) => c.id === e.id) ? RATED_EVENTS.find((r) => r.id === e.id)!.divisions : nitqDivisions(e.id)).sort());
      expect(e.divisions.every((d) => d.teams.every((t) => t.club === null))).toBe(true);
      expect(
        e.sources.some((s) => s.url.startsWith('https://www.usafieldhockey.com/events/')),
        e.id,
      ).toBe(true);
    }
  });

  it('are all rated, as indoor events', () => {
    for (const e of qualifiers) expect(RATED_EVENTS.find((r) => r.id === e.id)?.role, e.id).toBe('indoor');
  });
});
