/**
 * What the JV and freshman lists share (src/site/features/levels/list-steps.ts): a list's days, the hub's two windows
 * and its row cap, a team's next game and a list's counts. The levels' own pages are tested over the committed files
 * (tests/refresh/jv-hub.test.ts, tests/refresh/freshman-pages.test.ts); these are the rules both rest on, over built
 * games.
 */
import { describe, expect, it } from 'vitest';

import {
  cappedDays,
  groupByDay,
  hasSideInLeague,
  hubWindow,
  listCounts,
  nextGameLabel,
  sideShortName,
} from '../../../../src/site/features/levels/list-steps';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import type { Game } from '../../../../src/model/game';
import { game } from '../../../support/game-builder';

const final = (date: string, home = 'los-gatos', away = 'santa-clara'): Game => game({ home, away, date, hs: 2, as: 1 });
const toCome = (date: string, home = 'los-gatos', away = 'santa-clara'): Game => game({ home, away, date });
const ids = (games: readonly Game[]) => games.map((g) => g.contestId);
const rowsOf = (games: readonly Game[]) => games.map((g) => g.contestId);

describe('a side and its league', () => {
  it('names a registry school by its short name and any other side as the source did', () => {
    const g = final('2026-09-09');
    expect(sideShortName(g.home)).toBe(getTeamBySlug('los-gatos')!.shortName);
    expect(sideShortName({ ...g.away, slug: null, name: 'Somewhere Prep' })).toBe('Somewhere Prep');
  });

  it('a game is a league’s when either side is one of its schools', () => {
    const g = final('2026-09-09');
    const league = getTeamBySlug('los-gatos')!.league;
    expect(hasSideInLeague(g, league)).toBe(true);
    expect(hasSideInLeague({ ...g, home: { ...g.home, slug: null }, away: { ...g.away, slug: null } }, league)).toBe(false);
  });
});

describe('groupByDay and cappedDays', () => {
  it('puts each day’s games under its date, in the order the days first appear, and hands each day to the row builder', () => {
    const a = final('2026-09-09');
    const b = final('2026-09-11');
    const c = final('2026-09-09', 'saratoga', 'palo-alto');
    const days = groupByDay([a, b, c], rowsOf);
    expect(days.map((d) => d.dateKey)).toEqual(['2026-09-09', '2026-09-11']);
    expect(days[0].label).toBe('Wed Sep 9');
    expect([...days[0].rows].sort()).toEqual([a.contestId, c.contestId].sort());
    expect(days[1].rows).toEqual([b.contestId]);
  });

  it('keeps whole days up to the cap, and always the first day however long it is', () => {
    const day = (dateKey: string, n: number) => ({ dateKey, rows: Array.from({ length: n }, (_, i) => i) });
    expect(cappedDays([day('a', 5), day('b', 5), day('c', 5)], 12).map((d) => d.dateKey)).toEqual(['a', 'b']);
    expect(cappedDays([day('a', 20), day('b', 1)], 12).map((d) => d.dateKey)).toEqual(['a']);
    expect(cappedDays([day('a', 6), day('b', 6), day('c', 1)], 12).map((d) => d.dateKey)).toEqual(['a', 'b']);
    expect(cappedDays([], 12)).toEqual([]);
  });
});

describe('hubWindow', () => {
  const old = final('2026-09-01');
  const older = final('2026-08-25');
  const recent = final('2026-09-08');
  const tomorrow = toCome('2026-09-10');
  const far = toCome('2026-10-01');
  const farSameDay = toCome('2026-10-01', 'saratoga', 'palo-alto');
  const postponed: Game = { ...toCome('2026-09-11'), status: 'postponed' };

  it('takes the last week’s finals and the coming week’s games', () => {
    const w = hubWindow([older, old, recent, tomorrow, postponed, far], '2026-09-09', 7);
    expect(ids(w.finals)).toEqual(ids([older, old, recent]));
    expect(ids(w.latest)).toEqual(ids([recent]));
    // A postponed game is not one to come; the window's far edge is exclusive.
    expect(ids(w.next)).toEqual(ids([tomorrow]));
    const edge = toCome('2026-09-16');
    expect(ids(hubWindow([tomorrow, edge], '2026-09-09', 7).next)).toEqual(ids([tomorrow]));
  });

  it('falls back to the latest day with a final and the next day with a game when the week has none', () => {
    const w = hubWindow([older, old, far, farSameDay], '2026-09-20', 7);
    expect(ids(w.latest)).toEqual(ids([old]));
    expect(ids(w.next)).toEqual(ids([far, farSameDay]));
  });

  it('is empty on both sides for a league with no games', () => {
    expect(hubWindow([], '2026-09-09', 7)).toEqual({ finals: [], latest: [], next: [] });
  });
});

describe('a team’s next game and a list’s counts', () => {
  it('words the next game from the team’s side: at an away game, vs a home or neutral one', () => {
    const away = toCome('2026-09-12', 'santa-clara', 'los-gatos');
    const home = toCome('2026-09-15', 'los-gatos', 'saratoga');
    const id = away.away.teamId as string;
    expect(nextGameLabel([home, away], id, '2026-09-09')).toBe(`Sat Sep 12 at ${getTeamBySlug('santa-clara')!.shortName}`);
    expect(nextGameLabel([home, away], id, '2026-09-13')).toBe(`Tue Sep 15 vs ${getTeamBySlug('saratoga')!.shortName}`);
    expect(nextGameLabel([{ ...away, site: 'neutral' }], id, '2026-09-09')).toBe(`Sat Sep 12 vs ${getTeamBySlug('santa-clara')!.shortName}`);
    expect(nextGameLabel([home, away], id, '2026-09-16')).toBeNull();
    expect(nextGameLabel([final('2026-09-12')], id, '2026-09-09')).toBeNull();
  });

  it('counts finals, games to come and days passed with no score, which together are the whole list', () => {
    const games = [final('2026-09-01'), toCome('2026-09-05'), toCome('2026-09-09'), toCome('2026-09-20')];
    expect(listCounts(games, '2026-09-09')).toEqual({ played: 1, noScore: 1, toCome: 2 });
  });
});
