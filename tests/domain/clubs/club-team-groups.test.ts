/**
 * The grouping of a club page's players by club team (src/domain/clubs/club-team-groups.ts; docs/MULTI-SPORT.md, "One club
 * page", item 6): pure, on made-up rows and teams, so the rule holds for any build that feeds it its own teams.
 */
import { describe, expect, it } from 'vitest';

import { groupByTeam, type GroupingTeam, type GroupingTie } from '../../../src/domain/clubs/club-team-groups';

const tie = (key: string, status: GroupingTie['status'] = 'current'): GroupingTie => ({ key, status });
const team = (key: string, age: number | null, members: string[]): GroupingTeam => ({ key, age, members });

describe('groupByTeam', () => {
  it('lists a player on this season’s team and last season’s under both, and nowhere else', () => {
    const g = groupByTeam([tie('ana'), tie('bea'), tie('cy')], [team('2026-27 16 Red', 16, ['ana']), team('2025-26 15 Red', 15, ['ana', 'bea', 'cy'])]);
    expect(g.grouped).toBe(true);
    expect(g.teams.map((t) => t.key)).toEqual(['2026-27 16 Red', '2025-26 15 Red']);
    expect(g.teams[0].members).toEqual(['ana']);
    expect(g.teams[1].members).toEqual(['ana', 'bea', 'cy']);
    expect(g.rest).toEqual([]);
    expect(g.onTeam).toBe(3);
  });

  it('counts a row once however many teams or listings name it', () => {
    // Two listings of one player cite one team: the team's list holds her row once, as a team page's list does.
    const g = groupByTeam([tie('ana'), tie('bea')], [team('16 Red', 16, ['ana']), team('16 Blue', 16, ['ana'])]);
    expect(g.counted).toBe(2);
    expect(g.onTeam).toBe(1);
    expect(g.grouped).toBe(false);
  });

  it('lists a row with no cited team under the club, when grouped', () => {
    const g = groupByTeam([tie('ana'), tie('bea'), tie('cy'), tie('di')], [team('17 Gold', 17, ['ana', 'bea', 'cy'])]);
    expect(g.grouped).toBe(true);
    expect(g.rest).toEqual(['di']);
  });

  it('groups at two thirds of the current rows and not below', () => {
    const teams = [team('16 Red', 16, ['a', 'b'])];
    expect(groupByTeam([tie('a'), tie('b'), tie('c')], teams).grouped).toBe(true);
    expect(groupByTeam([tie('a'), tie('b'), tie('c'), tie('d')], teams).grouped).toBe(false);
    // Not grouped: every row is listed under the club, as before.
    expect(groupByTeam([tie('a'), tie('b'), tie('c'), tie('d')], teams).rest).toEqual(['a', 'b', 'c', 'd']);
  });

  it('counts current rows only, and a past row on a team still goes under it', () => {
    // A past tie is not on a team this season: it does not count for the share, but its team's list holds it.
    const rows = [tie('a'), tie('b'), tie('old', 'past'), tie('maybe', 'unknown'), tie('gone', 'past')];
    const g = groupByTeam(rows, [team('15 Red', 15, ['a', 'b', 'old'])]);
    expect(g.counted).toBe(2);
    expect(g.onTeam).toBe(2);
    expect(g.grouped).toBe(true);
    expect(g.rest).toEqual(['maybe', 'gone']);
    // With no current row at all, every row is counted.
    const past = groupByTeam([tie('old', 'past'), tie('gone', 'past')], [team('15 Red', 15, ['old'])]);
    expect(past.counted).toBe(2);
    expect(past.grouped).toBe(false);
  });

  it('keeps a team no row is on, and ignores rows of another club on a team’s list', () => {
    const g = groupByTeam([tie('a')], [team('18 Gold', 18, []), team('16 Red', 16, ['a', 'other-club-row'])]);
    expect(g.teams.map((t) => t.key)).toEqual(['18 Gold', '16 Red']);
    expect(g.teams[0].members).toEqual([]);
    expect(g.counted).toBe(1);
    expect(g.onTeam).toBe(1);
    expect(g.rest).toEqual([]);
  });

  it('keeps a varsity row and a JV row apart: each is its own key', () => {
    const g = groupByTeam([tie('lg-p1'), tie('jv-lg-p2'), tie('jv-lg-p3')], [team('14 Red', 14, ['lg-p1', 'jv-lg-p2'])]);
    expect(g.grouped).toBe(true);
    expect(g.rest).toEqual(['jv-lg-p3']);
  });

  it('runs teams oldest first, then in the order given, and keeps the rows’ order', () => {
    const teams = [team('14 Blue', 14, []), team('none', null, []), team('18 Red', 18, []), team('14 Red', 14, []), team('17 Gold', 17, [])];
    const g = groupByTeam([tie('z'), tie('y'), tie('x')], teams);
    expect(g.teams.map((t) => t.key)).toEqual(['18 Red', '17 Gold', '14 Blue', '14 Red', 'none']);
    expect(g.rest).toEqual(['z', 'y', 'x']);
    // The same input gives the same output, and the input is not reordered.
    expect(groupByTeam([tie('z'), tie('y'), tie('x')], teams)).toEqual(g);
    expect(teams.map((t) => t.key)).toEqual(['14 Blue', 'none', '18 Red', '14 Red', '17 Gold']);
  });

  it('groups nothing for a club with no row', () => {
    const g = groupByTeam([], [team('16 Red', 16, [])]);
    expect(g.grouped).toBe(false);
    expect(g.rest).toEqual([]);
  });
});
