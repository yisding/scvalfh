/**
 * The clubs list's "Win rate" order (src/site/features/tournaments/event/ClubSort.tsx,
 * club-index-view.ts byWinRate), on both events: (W + ½T) ÷ games played, highest first, then more games, then
 * A–Z, clubs that have not played last; every row carries its A–Z place and its win-rate place in its group, and the
 * record behind the rate is its teams' pool games alone (DESIGN §74.5).
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { buildClubIndexView, byTeams, byWinRate, winRateOf, type ClubRowModel } from '../../../../src/site/features/tournaments/event/club-index-view';
import { eventModel } from '../../../../src/site/features/tournaments/event/model/build-model';
import { getFestival } from '../../../../src/store/tournaments/live-event-files';
import { festivalRoutes } from '../../../support/tournament-routes';

// Both events' club indexes, at /tournaments/<series>/<edition>/clubs (DESIGN §57), through the real route files.
const FESTIVAL_CLUBS = renderToStaticMarkup(await festivalRoutes('festival').Clubs());
const STAR_CLUBS = renderToStaticMarkup(await festivalRoutes('shootingstar').Clubs());

const row = (slug: string, w: number, l: number, t: number): ClubRowModel =>
  ({ slug, name: slug, ...winRateOf({ w, l, t }), winRank: -1 }) as ClubRowModel;

describe('winRateOf', () => {
  it('counts a tie as half a win, and has no rate before a game', () => {
    expect(winRateOf({ w: 3, l: 1, t: 0 }).winRate).toBe(0.75);
    expect(winRateOf({ w: 1, l: 1, t: 2 }).winRate).toBe(0.5);
    expect(winRateOf({ w: 2, l: 0, t: 1 }).winRateWords).toBe('83% win rate');
    expect(winRateOf({ w: 0, l: 0, t: 0 })).toEqual({ winRate: null, winRateWords: null, played: 0 });
  });
});

describe('byWinRate', () => {
  it('orders by rate, then more games played, then A–Z, and puts clubs that have not played last', () => {
    const rows = [row('a-none', 0, 0, 0), row('b-half', 1, 1, 0), row('c-all', 2, 0, 0), row('d-all', 5, 0, 0), row('e-half', 1, 1, 0), row('f-none', 0, 0, 0)];
    expect(byWinRate(rows).map((r) => r.slug)).toEqual(['d-all', 'c-all', 'b-half', 'e-half', 'a-none', 'f-none']);
    expect(rows.map((r) => r.winRank)).toEqual([4, 2, 1, 0, 3, 5]);
    expect(rows.map((r) => r.slug)).toEqual(['a-none', 'b-half', 'c-all', 'd-all', 'e-half', 'f-none']);
  });
});

describe('byTeams', () => {
  it('orders by most teams, then A–Z', () => {
    const rows = ['a', 'b', 'c', 'd'].map((slug, i) => ({ slug, teams: Array.from({ length: [1, 3, 1, 3][i]! }) }) as unknown as ClubRowModel);
    expect(byTeams(rows).map((r) => r.slug)).toEqual(['b', 'd', 'a', 'c']);
    expect(rows.map((r) => r.teamsRank)).toEqual([2, 0, 3, 1]);
  });
});

describe.each([
  ['festival', FESTIVAL_CLUBS],
  ['shootingstar', STAR_CLUBS],
] as const)('the %s clubs list', (event, html) => {
  const view = buildClubIndexView(eventModel(event));

  it('offers the A–Z, Win rate and Teams orders', () => {
    expect(html).toContain('aria-label="Order of the clubs"');
    expect(html).toMatch(/>A–Z<\/button>/);
    expect(html).toMatch(/>Win rate<\/button>/);
    expect(html).toMatch(/>Teams<\/button>/);
  });

  it('gives every row its team-count place: a permutation of its group, team counts never rising', () => {
    const lists = html.split('data-fest-club-list=""').slice(1);
    view.groups.forEach((group, g) => {
      const ranks = [...lists[g]!.matchAll(/data-teams-rank="(\d+)"/g)].slice(0, group.clubs.length).map((r) => Number(r[1]));
      expect(ranks).toEqual(group.clubs.map((c) => c.teamsRank));
      expect([...ranks].sort((a, b) => a - b)).toEqual(group.clubs.map((_, i) => i));
      const counts = [...group.clubs].sort((a, b) => a.teamsRank - b.teamsRank).map((c) => c.teams.length);
      for (let i = 1; i < counts.length; i++) expect(counts[i]!).toBeLessThanOrEqual(counts[i - 1]!);
    });
  });

  it('writes every row A–Z with its A–Z place and its win-rate place, a permutation of its group', () => {
    const lists = html.split('data-fest-club-list=""').slice(1);
    expect(lists.length).toBe(view.groups.length);
    view.groups.forEach((group, g) => {
      const rows = [...lists[g]!.matchAll(/data-fest-club="([^"]+)" data-az="(\d+)" data-win-rank="(\d+)" data-teams-rank="\d+"/g)].slice(0, group.clubs.length);
      expect(rows.map((r) => r[1])).toEqual(group.clubs.map((c) => c.slug));
      expect(rows.map((r) => Number(r[2]))).toEqual(group.clubs.map((_, i) => i));
      expect(rows.map((r) => Number(r[3])).sort((a, b) => a - b)).toEqual(group.clubs.map((_, i) => i));
      // In win-rate order the rates never rise, and the clubs that have not played come last.
      const ordered = [...group.clubs].sort((a, b) => a.winRank - b.winRank);
      const rates = ordered.map((c) => c.winRate);
      const played = rates.filter((r): r is number => r !== null);
      expect(rates.slice(0, played.length).every((r) => r !== null)).toBe(true);
      for (let i = 1; i < played.length; i++) expect(played[i]!).toBeLessThanOrEqual(played[i - 1]!);
    });
  });

  it('adds up a club’s record from its teams’ pool games: no final, crossover or exhibition game is in it', () => {
    const { games, teams } = getFestival(event);
    const pool = games.filter((g) => g.kind === 'pool' && g.status === 'final' && !g.exhibition);
    expect(pool.length).toBeLessThan(games.length);
    for (const club of view.groups.flatMap((g) => g.clubs)) {
      const slugs = club.teams.map((t) => t.slug);
      const ids = new Set(teams.filter((t) => slugs.includes(t.slug)).map((t) => t.id));
      const r = { w: 0, l: 0, t: 0 };
      for (const g of pool) {
        g.sides.forEach((side, i) => {
          if (!ids.has(side.teamId!)) return;
          const [own, other] = [g.score![i]!, g.score![1 - i]!];
          r[own > other ? 'w' : own < other ? 'l' : 't'] += 1;
        });
      }
      expect(club.record, club.slug).toBe(r.w + r.l + r.t > 0 ? `${r.w}-${r.l}-${r.t}` : null);
    }
  });

  it('prints each played club’s win rate beside its record', () => {
    const club = view.groups.flatMap((g) => g.clubs).find((c) => c.winRateWords !== null)!;
    expect(html).toContain(`${club.record} in pool games · ${club.winRateWords}`);
  });
});
