/**
 * The tournaments run by clubs and by the coaches' association that the national club rating reads (src/domain/club-rating/club-event-editions.ts, DESIGN §68.1,
 * DATA-SOURCES §1.16m): each is captured after it ended, tied to no club of the site, and rated in the divisions its
 * file holds, an indoor event as indoor.
 */

import { describe, expect, it } from 'vitest';

import { CLUB_EVENT_RATED, CLUB_EVENT_TM_EDITIONS } from '../../src/domain/club-rating/club-event-editions';
import { readRankingEditions } from '../../src/store/tournaments/ranking-results';
import { RATED_EVENTS } from '../../src/domain/club-rating/rated-events';
import { REPO } from '../support/helpers';

/** The games TourneyMachine never scored: one of the 2025 Winter Escape's 216, and finals and placing games of indoor days. */
const UNSCORED: Readonly<Record<string, number>> = {
  'winter-escape-2025': 1,
  'hcrp-holiday-hockey-2026': 3,
  'shooting-star-easter-2026': 1,
  'hcrp-fall-classic-2026': 1,
  'hcrp-blizzard-bash-2026': 1,
  'hcrp-winterfest-2026': 3,
  'nook-winter-series-2026-12-12': 2,
};

const files = CLUB_EVENT_TM_EDITIONS.map((c) => readRankingEditions(REPO).find((e) => e.id === c.id)!);

describe('tournaments run by clubs and the coaches’ association', () => {
  it('are captured whole after they ended, from the TourneyMachine tournament listed, with the organizer’s page quoted', () => {
    for (const [i, e] of files.entries()) {
      const c = CLUB_EVENT_TM_EDITIONS[i]!;
      expect(e.resultsUrl, c.id).toContain(c.tournamentId);
      expect(e.capturedOn > (e.end ?? e.start), c.id).toBe(true);
      expect(e.sources, c.id).toHaveLength(2);
      expect(e.divisions.every((d) => d.teams.every((t) => t.club === null))).toBe(true);
      expect(e.divisions.flatMap((d) => d.games).filter((g) => g.score === null).length, c.id).toBe(UNSCORED[c.id] ?? 0);
    }
  });

  it('are rated in every division their file holds, an indoor tournament as indoor and another as a showcase', () => {
    for (const [i, r] of CLUB_EVENT_RATED.entries()) {
      expect(RATED_EVENTS).toContainEqual(r);
      expect(files[i]!.divisions.map((d) => d.name).sort()).toEqual(Object.keys(r.divisions).sort());
      expect(r.role, r.id).toBe(files[i]!.kind === 'indoor-tournament' ? 'indoor' : 'showcase');
    }
  });

  it('hold the 2025 Winter Escape: one open division of 108 teams, beside last season’s 2026 edition', () => {
    const [d, ...more] = files.find((f) => f.id === 'winter-escape-2025')!.divisions;
    expect(more).toEqual([]);
    expect([d!.name, d!.format, d!.teams.length, d!.games.length]).toEqual(['OPEN DIVISION', '11v11', 108, 216]);
    for (const id of ['winter-escape-2025', 'winter-escape-2026']) expect(RATED_EVENTS.find((r) => r.id === id)!.divisions).toEqual({ 'OPEN DIVISION': 'open' });
  });

  it('hold the Cape Ann Winter Classic: 40 teams, 80 games, no U-12', () => {
    const e = files.find((f) => f.id === 'cape-ann-winter-classic-2026')!;
    expect(e.divisions.map((d) => [d.name, d.teams.length, d.games.length])).toEqual([
      ['U14', 12, 24],
      ['U16', 16, 32],
      ['U19', 12, 24],
    ]);
  });

  it('hold three more of December 2026, from U-14 up (§72.1)', () => {
    const held = (id: string) => files.find((f) => f.id === id)!.divisions.map((d) => [d.name, d.teams.length, d.games.length]);
    expect(held('h2o-holiday-hockey-2026')).toEqual([['U14', 8, 16], ['U16', 8, 16]]);
    expect(held('hcrp-holiday-hockey-2026')).toEqual([['U14', 7, 15], ['U16', 7, 15], ['U19', 6, 13]]);
    const series = held('premier-sticks-winter-series-2026-12-19');
    expect(series.map(([name]) => name).every((n) => /^U1[469] /.test(String(n)))).toBe(true);
    expect([series.length, series.reduce((n, d) => n + Number(d[2]), 0)]).toEqual([8, 100]);
  });

  it('hold the 17 of autumn 2026 taken in by the rule, 966 scored games, 7v7 where the organizer’s page says so (§81.3)', () => {
    const added = CLUB_EVENT_TM_EDITIONS.map((c) => c.id).slice(-17);
    const held = files.filter((f) => added.includes(f.id));
    expect(held.flatMap((f) => f.divisions.flatMap((d) => d.games)).filter((g) => g.score !== null)).toHaveLength(966);
    const format = (id: string) => Object.fromEntries(held.find((f) => f.id === id)!.divisions.map((d) => [d.name, d.format]));
    expect(format('surf-sand-fall-showcase-2026')).toEqual({ 'U-14': '7v7', 'U-16': '7v7', 'U-19': '7v7', 'U-16 (11v11)': '11v11', 'U-19 (11v11)': '11v11' });
    expect(format('hcrp-fall-fest-2026')).toEqual({ U14: '7v7', U16: '7v7' });
    expect(new Set(Object.values(format('nook-winter-series-2026-12-05')))).toEqual(new Set(['indoor']));
  });

  it('hold the spring United Club League: two flights an age group, each a round robin of nine (§81.7)', () => {
    const e = files.find((f) => f.id === 'united-club-league-2026')!;
    expect(e.divisions.map((d) => [d.name, d.format, d.teams.length, d.games.length]).sort()).toEqual(
      ['U14', 'U16', 'U19'].flatMap((age) => ['Competitive', 'Elite'].map((flight) => [`UCL - ${flight} ${age}`, '11v11', 9, 36])).sort(),
    );
    for (const d of e.divisions) expect(new Set(d.games.map((g) => g.sides.map((s) => s.team).sort().join(' v '))).size, d.name).toBe(36);
  });

  it('hold the Pumpkin Classic’s U-14 alone, of the three ages TourneyMachine lists as one division (§76.10)', () => {
    const [d, ...more] = files.find((f) => f.id === 'pumpkin-classic-2026')!.divisions;
    expect(more).toEqual([]);
    expect([d!.name, d!.format, d!.teams.length, d!.games.length, d!.placements]).toEqual(['U14', '11v11', 24, 60, []]);
    expect(d!.pools.map((p) => [p.name, p.rows.length])).toEqual([
      ['Pool A - Witch', 6],
      ['Pool B - Ghost', 6],
      ['Pool C - Vampire', 6],
      ['Pool D - Mummy', 6],
    ]);
    // "Texas Pride Red" is a U-10 and a U-12 team too: each team here played its own pool once round, and its row says so.
    for (const row of d!.pools.flatMap((p) => p.rows)) {
      const goals = d!.games.filter((g) => g.sides.some((s) => s.team === row.team)).map((g) => (g.sides[0].team === row.team ? g.score! : [g.score![1], g.score![0]]));
      expect([goals.filter(([a, b]) => a! > b!).length, goals.filter(([a, b]) => a! < b!).length, goals.filter(([a, b]) => a === b).length], row.team).toEqual([row.w, row.l, row.t]);
      expect(goals, row.team).toHaveLength(5);
    }
    expect(d!.teams.filter((t) => /^U1[02]\b/.test(t.name))).toEqual([]);
  });
});
