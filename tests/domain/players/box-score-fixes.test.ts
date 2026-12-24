/**
 * What an entry of the box scores entered under the wrong game does (src/domain/players/box-score-fixes.ts), over built
 * teams: made-up players, made-up entries. The entries themselves are tests/domain/corrections/box-scores.test.ts's.
 */
import { describe, expect, it } from 'vitest';

import type { BoxScoreFix } from '../../../src/domain/corrections/box-scores';
import type { JvTeam } from '../../../src/domain/levels/level-file-schema';
import { listedBoxScore, withBoxScoreFixes, withJvBoxScoreFixes } from '../../../src/domain/players/box-score-fixes';
import { TeamPlayerStatsSchema, type BoxScore, type TeamPlayerStats } from '../../../src/domain/players/player-stats-schema';
import { boxScore, statLine, teamStats } from '../../support/player-stats-builder';

const why = 'It is the other game’s';
const entry = (over: object): BoxScoreFix => ({ team: 'palo-alto', contestId: 'wrong', rowKey: 'k-wrong', why, ...over }) as BoxScoreFix;

const RIGHT = boxScore('right', [
  { name: 'Ana', jersey: '1', field: { goals: 2, assists: 1 }, goalkeeping: null },
  { name: 'Cai', jersey: '3', field: null, goalkeeping: { saves: 5 } },
]);
const OTHER = boxScore('other', [{ name: 'Ana', jersey: '1', field: { goals: 1 }, goalkeeping: null }]);

/** Three games: `right`, `other`, and `wrong`, whose box score is `lines`; the season is all three added up. */
function season(lines: BoxScore['players']): TeamPlayerStats {
  const sum = (name: string, kind: 'field' | 'goalkeeping', stat: string) =>
    [...RIGHT.players, ...OTHER.players, ...lines].reduce((n, l) => n + (l.name === name ? ((l[kind] as Record<string, number> | null)?.[stat] ?? 0) : 0), 0);
  const goals = { Ana: sum('Ana', 'field', 'goals'), Bea: sum('Bea', 'field', 'goals') };
  const assists = { Ana: sum('Ana', 'field', 'assists'), Bea: sum('Bea', 'field', 'assists') };
  const saves = sum('Cai', 'goalkeeping', 'saves');
  return teamStats({
    tracked: { field: ['gamesPlayed', 'goals', 'assists'], goalkeeping: ['gamesPlayed', 'saves'] },
    totals: { field: { gamesPlayed: 3, goals: goals.Ana + goals.Bea, assists: assists.Ana + assists.Bea }, goalkeeping: { gamesPlayed: 3, saves } },
    players: [
      statLine('Ana', '1', { gamesPlayed: 3, goals: goals.Ana, assists: assists.Ana }),
      statLine('Bea', '2', { gamesPlayed: 2, goals: goals.Bea, assists: assists.Bea }),
      statLine('Cai', '3', null, { gamesPlayed: 3, saves }),
    ],
    games: [RIGHT, OTHER, boxScore('wrong', lines)],
  });
}
const ids = (t: { games?: BoxScore[] }) => t.games!.map((g) => g.contestId);

describe('a box score that is another game’s', () => {
  it('comes off the season once and off its game, and the games played stay', () => {
    const before = season(RIGHT.players);
    const stored = structuredClone(before);
    const { team, misfiled } = withBoxScoreFixes(before, [entry({ copyOf: 'right' })]);
    expect(misfiled).toEqual(['wrong']);
    expect(ids(team)).toEqual(['right', 'other']);
    expect(team.players).toEqual([
      statLine('Ana', '1', { gamesPlayed: 3, goals: 3, assists: 1 }),
      statLine('Bea', '2', { gamesPlayed: 2, goals: 0, assists: 0 }),
      statLine('Cai', '3', null, { gamesPlayed: 3, saves: 5 }),
    ]);
    expect(team.totals).toEqual({ field: { gamesPlayed: 3, goals: 3, assists: 1 }, goalkeeping: { gamesPlayed: 3, saves: 5 } });
    expect(TeamPlayerStatsSchema.safeParse(team).success).toBe(true);
    expect(before, 'the argument is not changed').toEqual(stored);
  });

  it('need not equal its source: what comes off is what was entered', () => {
    const { team } = withBoxScoreFixes(season([{ name: 'Ana', jersey: '1', field: { goals: 3, assists: 0 }, goalkeeping: null }]), [entry({ copyOf: 'right' })]);
    expect(team.players[0].field).toMatchObject({ goals: 3, assists: 1 });
  });

  it('loses only the stats named, where the rest is the game’s own', () => {
    const { team, misfiled } = withBoxScoreFixes(season([{ name: 'Ana', jersey: '1', field: { goals: 4, assists: 1 }, goalkeeping: null }]), [
      entry({ copyOf: 'right', stats: ['assists'] }),
    ]);
    expect(misfiled).toEqual([]);
    expect(team.players[0].field).toMatchObject({ gamesPlayed: 3, goals: 7, assists: 1 });
    expect(team.totals.field).toEqual({ gamesPlayed: 3, goals: 7, assists: 1 });
    const box = team.games!.find((g) => g.contestId === 'wrong')!;
    expect(box.tracked.field).toEqual(['goals']);
    expect(box.players).toEqual([{ name: 'Ana', jersey: '1', field: { goals: 4 }, goalkeeping: null }]);
    expect(box.uncounted, 'what a rate leaves the game out of').toEqual(['assists']);
    expect(team.games!.filter((g) => g.contestId !== 'wrong').every((g) => g.uncounted === undefined)).toBe(true);
    expect(TeamPlayerStatsSchema.safeParse(team).success).toBe(true);
  });
});

describe('a box score with another game’s added to it', () => {
  const both: BoxScore['players'] = [
    { name: 'Ana', jersey: '1', field: { goals: 3, assists: 1 }, goalkeeping: null },
    { name: 'Bea', jersey: '2', field: { goals: 1, assists: 1 }, goalkeeping: null },
    { name: 'Cai', jersey: '3', field: null, goalkeeping: { saves: 5 } },
  ];

  it('keeps what is left of each line, without the lines nothing is left of, and the season counts the other game once', () => {
    const { team, misfiled } = withBoxScoreFixes(season(both), [entry({ includes: ['right'] })]);
    expect(misfiled).toEqual([]);
    expect(team.games!.find((g) => g.contestId === 'wrong')!.players).toEqual([
      { name: 'Ana', jersey: '1', field: { goals: 1, assists: 0 }, goalkeeping: null },
      { name: 'Bea', jersey: '2', field: { goals: 1, assists: 1 }, goalkeeping: null },
    ]);
    expect(team.games!.find((g) => g.contestId === 'right')).toEqual(RIGHT);
    expect(team.players.map((p) => p.field?.goals ?? p.goalkeeping?.saves)).toEqual([4, 1, 5]);
    expect(team.totals).toEqual({ field: { gamesPlayed: 3, goals: 5, assists: 2 }, goalkeeping: { gamesPlayed: 3, saves: 5 } });
  });

  it('is dropped where nothing is left of any line, each game it adds up being counted once', () => {
    const sum: BoxScore['players'] = [{ name: 'Ana', jersey: '1', field: { goals: 3, assists: 1 }, goalkeeping: null }, RIGHT.players[1]];
    const { team, misfiled } = withBoxScoreFixes(season(sum), [entry({ includes: ['right', 'other'] })]);
    expect(misfiled).toEqual(['wrong']);
    expect(ids(team)).toEqual(['right', 'other']);
    expect(team.totals).toMatchObject({ field: { goals: 3, assists: 1 }, goalkeeping: { saves: 5 } });
  });

  it('stays as it is where it does not hold all of the other', () => {
    const t = season([{ name: 'Ana', jersey: '1', field: { goals: 1, assists: 1 }, goalkeeping: null }]);
    expect(withBoxScoreFixes(t, [entry({ includes: ['right'] })])).toEqual({ team: t, misfiled: [] });
  });
});

describe('an entry', () => {
  it('reads every box score as stored, whatever another entry does to it', () => {
    const t = season(RIGHT.players);
    const entries = [entry({ includes: ['other'], contestId: 'right', rowKey: 'k-right' }), entry({ copyOf: 'right' })];
    const one = withBoxScoreFixes(t, entries).team;
    const two = withBoxScoreFixes(t, [...entries].reverse()).team;
    expect(one).toEqual(two);
    expect(one.players[0].field).toMatchObject({ goals: 2, assists: 1 });
  });

  it('ends with the box score it was written for, and without the game it repeats; another team’s or level’s is no matter', () => {
    const t = season(RIGHT.players);
    for (const fix of [
      entry({ copyOf: 'right', rowKey: 'corrected' }),
      entry({ copyOf: 'gone' }),
      entry({ includes: ['gone'] }),
      entry({ copyOf: 'right', team: 'los-altos' }),
      entry({ copyOf: 'right', level: 'jv' }),
    ]) {
      expect(withBoxScoreFixes(t, [fix]).team).toBe(t);
    }
  });

  it('drops the box score from its game though the season’s lines do not hold it, and leaves them as MaxPreps has them', () => {
    const t = season(RIGHT.players);
    const behind = { ...t, players: t.players.map((p) => ({ ...p, field: p.field && { ...p.field, goals: 0 } })) };
    const { team } = withBoxScoreFixes(behind, [entry({ copyOf: 'right' })]);
    expect(ids(team)).toEqual(['right', 'other']);
    expect(team.players).toBe(behind.players);
    expect(team.totals).toBe(behind.totals);
    const some = withBoxScoreFixes(behind, [entry({ copyOf: 'right', stats: ['goals'] })]).team.games!.find((g) => g.contestId === 'wrong')!;
    expect([some.tracked.field, some.uncounted], 'a rate stays over the games the season has').toEqual([['assists'], undefined]);
  });

  it('is found among a team’s box scores while it holds', () => {
    const { games } = season(RIGHT.players);
    expect(listedBoxScore('palo-alto', games!, [entry({ copyOf: 'right' })])).toBe('wrong');
    for (const fix of [entry({ copyOf: 'right', rowKey: 'corrected' }), entry({ copyOf: 'right', team: 'los-altos' }), entry({ copyOf: 'right', level: 'jv' })]) {
      expect(listedBoxScore('palo-alto', games!, [fix])).toBeUndefined();
    }
  });
});

describe('withJvBoxScoreFixes', () => {
  it('applies a JV entry to that school’s JV box scores, names the game left with none, and leaves every other school the same object', () => {
    const jv = (slug: string, boxScores?: BoxScore[]) => ({ slug, ...(boxScores ? { boxScores } : {}) }) as unknown as JvTeam;
    const fixes = [entry({ level: 'jv', includes: ['right'] }), entry({ team: 'gunn', level: 'jv', copyOf: 'right' })];
    const { team, misfiled } = withJvBoxScoreFixes(jv('palo-alto', season(RIGHT.players).games), fixes);
    expect(team.boxScores!.map((b) => b.contestId)).toEqual(['right', 'other']);
    expect(misfiled).toEqual(['wrong']);
    const more = withJvBoxScoreFixes(jv('palo-alto', season([...RIGHT.players, { name: 'Bea', jersey: '2', field: { goals: 1 }, goalkeeping: null }]).games), fixes);
    expect([more.team.boxScores!.length, more.misfiled]).toEqual([3, []]);
    for (const other of [jv('los-altos', season(RIGHT.players).games), jv('gunn')]) {
      const same = withJvBoxScoreFixes(other, fixes);
      expect([same.team === other, same.misfiled]).toEqual([true, []]);
    }
    const varsity = jv('palo-alto', season(RIGHT.players).games);
    expect(withJvBoxScoreFixes(varsity, [entry({ copyOf: 'right' })]).team, 'a varsity entry').toBe(varsity);
  });
});
