/**
 * src/domain/players/varsity-league-play.ts: which JV and freshman players a team's varsity box scores hold in league
 * games, and the line a person reads for each.
 */
import { describe, expect, it } from 'vitest';

import { describeVarsityLeaguePlay, varsityLeaguePlay, type SquadRow } from '../../../src/domain/players/varsity-league-play';
import type { BoxScore, PlayerStatLine } from '../../../src/domain/players/player-stats-schema';

const row = (fullName: string, over: Partial<SquadRow> = {}): SquadRow => ({
  key: fullName, playerId: `p-${fullName}`, careerId: null, fullName, listedAs: null, sourceName: null, jersey: null, level: 'jv', ...over,
});
const line = (name: string, over: { jersey?: string | null; inGoal?: boolean } = {}) => ({ name, jersey: over.jersey ?? null, field: {}, goalkeeping: over.inGoal ? {} : null });
const box = (contestId: string, ...players: ReturnType<typeof line>[]) => ({ contestId, players }) as unknown as BoxScore;
const season = (fullName: string, careerId: string) => ({ fullName, careerId }) as unknown as PlayerStatLine;

/** Contests l1 and l2 are league games, l2 the earlier; any other is not. */
const LEAGUE: Record<string, { dateKey: string; slug: string }> = {
  l1: { dateKey: '2026-09-29', slug: '2026-09-29-a-at-b' },
  l2: { dateKey: '2026-09-22', slug: '2026-09-22-b-at-a' },
};
const play = (o: { boxes: BoxScore[]; varsity?: SquadRow[]; lower: SquadRow[]; seasons?: PlayerStatLine[] }) =>
  varsityLeaguePlay({ players: o.seasons ?? [], games: o.boxes }, o.varsity ?? [], o.lower, (id) => LEAGUE[id]).map((p) => [p.player.fullName, p.games.map((g) => g.slug)]);

describe('varsityLeaguePlay', () => {
  it('a JV or freshman player in a varsity league game, with each game by date', () => {
    const lower = [row('Ann Lee'), row('Bea Ortiz', { level: 'freshman' }), row('Cal Diaz')];
    expect(play({ boxes: [box('l1', line('Bea Ortiz'), line('Ann Lee')), box('l2', line('Ann Lee'))], lower })).toEqual([
      ['Ann Lee', ['2026-09-22-b-at-a', '2026-09-29-a-at-b']],
      ['Bea Ortiz', ['2026-09-29-a-at-b']],
    ]);
  });

  it('not one whose varsity games are all outside the league', () => {
    expect(play({ boxes: [box('nonleague', line('Ann Lee'))], lower: [row('Ann Lee')] })).toEqual([]);
  });

  it('not a line the varsity squad answers to, by name, by the list’s spelling or by a short form', () => {
    const lower = [row('Ann Lee'), row('Ada Smith')];
    const varsity = [row('Ann Lee', { key: 'v1', level: 'varsity' }), row('Alexandra Smith', { key: 'v2', level: 'varsity', listedAs: 'Ada Smith' }), row('Dee Park', { key: 'v3', level: 'varsity' })];
    expect(play({ boxes: [box('l1', line('Ann Lee'), line('Ada Smith'), line('D. Park'))], varsity, lower: [...lower, row('Dot Park')] })).toEqual([]);
  });

  it('by the career a season line of that name has, where the squad spells the name another way', () => {
    const lower = [row('Katherine Moss', { careerId: 'c1' })];
    expect(play({ boxes: [box('l1', line('Kit Moss'))], seasons: [season('Kit Moss', 'c1')], lower })).toEqual([['Katherine Moss', ['2026-09-29-a-at-b']]]);
    expect(play({ boxes: [box('l1', line('Kit Moss'))], lower })).toEqual([]);
  });

  it('by any spelling the squad has, whatever its case and accents, or a short form', () => {
    expect(play({ boxes: [box('l1', line('ZOE NUNEZ'))], lower: [row('Zoé Núñez')] })).toHaveLength(1);
    expect(play({ boxes: [box('l1', line('Zo Nunez'))], lower: [row('Zoé Núñez', { sourceName: 'Zo Nunez' })] })).toHaveLength(1);
    expect(play({ boxes: [box('l1', line('Z. Nunez', { jersey: '4' }))], lower: [row('Zoé Núñez', { jersey: '4' })] })).toHaveLength(1);
  });

  it('nobody, for a name two of them have', () => {
    expect(play({ boxes: [box('l1', line('Ann Lee'))], lower: [row('Ann Lee', { key: 'a' }), row('Ann Lee', { key: 'b', level: 'freshman' })] })).toEqual([]);
  });
});

describe('describeVarsityLeaguePlay', () => {
  const found = varsityLeaguePlay({ players: [], games: [box('l1', line('Ann Lee', { inGoal: true })), box('l2', line('Ann Lee'))] }, [], [row('Ann Lee', { playerId: 'p1' })], (id) => LEAGUE[id])[0];

  it('names the team, the player, the squad and each game, and where the player was in goal', () => {
    expect(describeVarsityLeaguePlay({ slug: 'a', league: 'scval' }, found)).toBe('a / Ann Lee (p1, JV): 2 varsity league games: 2026-09-22-b-at-a, 2026-09-29-a-at-b (in goal)');
  });

  it('says so where the league lets a player move back down', () => {
    expect(describeVarsityLeaguePlay({ slug: 'a', league: 'pcal' }, found)).toMatch(/; the league lets a player move back down \(PCAL By-Laws §16\.2\.1\)$/);
  });
});
