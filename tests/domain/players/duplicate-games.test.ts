/**
 * A team's season stats hold each of its games once (src/domain/players/duplicate-games.ts): a game MaxPreps lists as
 * two contests, a contest that is no game, a game the players' lines leave out. The stats fetch reads the box scores that
 * takes (scripts/refresh/fetch-player-stats.ts finalsBySlug). The ledger's own duplicates are named in
 * src/domain/corrections/; these are made up.
 */
import { describe, expect, it } from 'vitest';

import { finalsBySlug } from '../../../scripts/refresh/fetch-player-stats';
import {
  UNCOUNTED_CONTESTS,
  uncountedContests,
  unreadDuplicate,
  withMissedGame,
  withoutDuplicateGames,
  withoutUncountedContests,
} from '../../../src/domain/players/duplicate-games';
import {
  FIELD_STAT_KEYS,
  GOALIE_STAT_KEYS,
  TeamPlayerStatsSchema,
  type BoxScore,
  type PlayerStatLine,
  type TeamPlayerStats,
} from '../../../src/domain/players/player-stats-schema';
import { getTeamBySlug } from '../../../src/catalog/teams/teams';
import { LEDGER, LEDGER_VIEW } from '../../../src/domain/corrections/ledger';
import { game } from '../../support/game-builder';
import { boxScore, statLine, teamStats } from '../../support/player-stats-builder';

const DUPLICATES = { second: 'first' };

const nulls = (keys: readonly string[]) => Object.fromEntries(keys.map((k) => [k, null]));
function line(fullName: string, jersey: string, field: Record<string, number> | null, goalkeeping: Record<string, number> | null = null): PlayerStatLine {
  return {
    careerId: null,
    careerUrl: null,
    athleteId: null,
    fullName,
    shortName: fullName,
    jersey,
    onRoster: true,
    field: field && ({ ...nulls(FIELD_STAT_KEYS), ...field } as PlayerStatLine['field']),
    goalkeeping: goalkeeping && ({ ...nulls(GOALIE_STAT_KEYS), ...goalkeeping } as PlayerStatLine['goalkeeping']),
  };
}
function box(contestId: string, players: BoxScore['players']): BoxScore {
  return { contestId, rowKey: 'a', tracked: { field: ['goals', 'assists'], goalkeeping: ['saves'] }, players, warnings: [] };
}

/** The one game entered on both contests: Ana 2 goals and an assist, Bea a goal, Cai in goal with 5 saves. */
const THE_GAME: BoxScore['players'] = [
  { name: 'Ana', jersey: '1', field: { goals: 2, assists: 1 }, goalkeeping: null },
  { name: 'Bea', jersey: '2', field: { goals: 1, assists: 0 }, goalkeeping: null },
  { name: 'Cai', jersey: '3', field: null, goalkeeping: { saves: 5 } },
];
/** Another game: Ana a goal. */
const OTHER = box('other', [{ name: 'Ana', jersey: '1', field: { goals: 1 }, goalkeeping: null }]);

/** The season as MaxPreps adds it up: `other`, and the one game twice. */
function team(over: Partial<TeamPlayerStats> = {}): TeamPlayerStats {
  const t: TeamPlayerStats = {
    slug: 'palo-alto',
    teamId: getTeamBySlug('palo-alto')!.id,
    name: 'Palo Alto',
    maxprepsTeamId: null,
    statsUrl: null,
    status: 'ok',
    lastUpdated: null,
    tracked: { field: ['gamesPlayed', 'goals', 'assists'], goalkeeping: ['gamesPlayed', 'saves'] },
    totals: { field: { gamesPlayed: 3, goals: 7, assists: 2 }, goalkeeping: { gamesPlayed: 3, saves: 10 } },
    players: [
      line('Ana', '1', { gamesPlayed: 3, goals: 5, assists: 2 }),
      line('Bea', '2', { gamesPlayed: 2, goals: 2, assists: 0 }),
      line('Cai', '3', null, { gamesPlayed: 2, saves: 10 }),
      line('Dee', '4', { gamesPlayed: 3, goals: 0, assists: 0 }),
      line('Eve', '5', { gamesPlayed: 2, goals: 0, assists: 0 }),
    ],
    games: [box('first', THE_GAME), OTHER, box('second', THE_GAME)],
    warnings: [],
    fetchedAt: null,
    error: null,
    ...over,
  };
  expect(TeamPlayerStatsSchema.safeParse(t).error?.issues ?? []).toEqual([]);
  return t;
}

describe('withoutDuplicateGames', () => {
  it('takes the second box score off each line and the team’s totals, and drops it', () => {
    const before = team();
    const stored = structuredClone(before);
    const after = withoutDuplicateGames(before, DUPLICATES);
    expect(after.players).toEqual([
      line('Ana', '1', { gamesPlayed: 2, goals: 3, assists: 1 }),
      line('Bea', '2', { gamesPlayed: 1, goals: 1, assists: 0 }),
      line('Cai', '3', null, { gamesPlayed: 1, saves: 5 }),
      // Not in the box score, but in all three contests the team has, so in this one.
      line('Dee', '4', { gamesPlayed: 2, goals: 0, assists: 0 }),
      // In two of the three, and nothing says which: as MaxPreps has it.
      line('Eve', '5', { gamesPlayed: 2, goals: 0, assists: 0 }),
    ]);
    // Games played is the team's own count, not the sum of the lines.
    expect(after.totals).toEqual({ field: { gamesPlayed: 2, goals: 4, assists: 1 }, goalkeeping: { gamesPlayed: 2, saves: 5 } });
    expect(after.games!.map((g) => g.contestId)).toEqual(['first', 'other']);
    expect(TeamPlayerStatsSchema.safeParse(after).success).toBe(true);
    expect(before, 'the argument is not changed').toEqual(stored);
    // Once the second contest is gone nothing more comes off.
    expect(withoutDuplicateGames(after, DUPLICATES)).toBe(after);
  });

  it('is the same object for a team with no duplicate’s box score', () => {
    const t = team();
    expect(withoutDuplicateGames(t, {})).toBe(t);
    const none = team({ games: undefined });
    expect(withoutDuplicateGames(none, DUPLICATES)).toBe(none);
  });

  it('gives the game kept the only box score there is, counted once already', () => {
    const t = team({ games: [OTHER, box('second', THE_GAME)] });
    const after = withoutDuplicateGames(t, DUPLICATES);
    expect(after.players).toBe(t.players);
    expect(after.totals).toBe(t.totals);
    expect(after.games).toEqual([OTHER, box('first', THE_GAME)]);
  });

  it('leaves every line as MaxPreps has it when they do not hold the box score', () => {
    const [ana, ...rest] = team().players;
    for (const players of [
      // Fewer goals in the season than in the game.
      [line('Ana', '1', { gamesPlayed: 3, goals: 1, assists: 2 }), ...rest],
      // No season line, or two that could be hers.
      rest,
      [ana, ana, ...rest],
    ]) {
      const t = team({ players });
      const after = withoutDuplicateGames(t, DUPLICATES);
      expect(after.players).toBe(t.players);
      expect(after.totals).toBe(t.totals);
      expect(after.games!.map((g) => g.contestId)).toEqual(['first', 'other']);
    }
  });

  it('tells two players of one name apart by number', () => {
    const t = team();
    const after = withoutDuplicateGames({ ...t, players: [...t.players, line('Ana', '9', { gamesPlayed: 1, goals: 0, assists: 0 })] }, DUPLICATES);
    expect(after.players[0].field!.goals).toBe(3);
    expect(after.players[5].field!.gamesPlayed).toBe(1);
  });
});

describe('withoutUncountedContests', () => {
  it('takes a contest that is no game off the season, its game played with it, and drops its box score', () => {
    const after = withoutUncountedContests(team(), new Set(['second']));
    expect(after.players[0]).toEqual(line('Ana', '1', { gamesPlayed: 2, goals: 3, assists: 1 }));
    expect(after.totals).toEqual({ field: { gamesPlayed: 2, goals: 4, assists: 1 }, goalkeeping: { gamesPlayed: 2, saves: 5 } });
    expect(after.games!.map((g) => g.contestId)).toEqual(['first', 'other']);
    const t = team();
    expect(withoutUncountedContests(t, new Set(['elsewhere']))).toBe(t);
  });

  it('is every rejected contest but a duplicate row, which its fixture’s rule has, and one that was played', () => {
    const view = { rejected: { scrimmage: 'why', second: 'why', played: 'why' }, duplicates: DUPLICATES };
    expect([...uncountedContests(view, { played: 'why' })]).toEqual(['scrimmage']);
    for (const id of Object.keys(LEDGER.rejected)) expect(UNCOUNTED_CONTESTS.has(id), id).toBe(true);
    for (const id of Object.keys(LEDGER_VIEW.duplicates)) expect(UNCOUNTED_CONTESTS.has(id), id).toBe(false);
  });
});

describe('withMissedGame', () => {
  const FIRST = boxScore('one', [
    { name: 'Ana', jersey: '1', field: { goals: 2, assists: 1 }, goalkeeping: null },
    { name: 'Cai', jersey: '3', field: null, goalkeeping: { saves: 5 } },
  ]);
  const LAST = boxScore('two', [
    { name: 'Ana', jersey: '1', field: { goals: 1, assists: 0 }, goalkeeping: null },
    { name: 'Bea', jersey: '2', field: { goals: 1 }, goalkeeping: null },
  ]);
  /** A season of FIRST and LAST whose lines hold FIRST alone. No line counts games played. */
  const behind = (over: Partial<TeamPlayerStats> = {}) =>
    teamStats({
      tracked: { field: ['goals', 'assists'], goalkeeping: ['saves'] },
      totals: { field: { goals: 4, assists: 1 }, goalkeeping: { saves: 5 } },
      players: [statLine('Ana', '1', { goals: 2, assists: 1 }), statLine('Bea', '2', { goals: 0, assists: 0 }), statLine('Cai', '3', null, { saves: 5 })],
      games: [FIRST, LAST],
      ...over,
    });

  it('adds the one box score every line is short by, and leaves the totals, which count it', () => {
    const t = behind();
    const after = withMissedGame(t);
    expect(after.players).toEqual([
      statLine('Ana', '1', { goals: 3, assists: 1 }),
      statLine('Bea', '2', { goals: 1, assists: 0 }),
      statLine('Cai', '3', null, { saves: 5 }),
    ]);
    expect(after.totals).toBe(t.totals);
    expect(after.games).toBe(t.games);
    expect(withMissedGame(after), 'nothing is short any more').toBe(after);
  });

  it('changes nothing where the totals are behind too, where no one game is what is missing, and where games played are counted', () => {
    const [ana, bea, cai] = behind().players;
    for (const t of [
      behind({ totals: { field: { goals: 2, assists: 1 }, goalkeeping: { saves: 5 } } }),
      behind({ players: [ana, statLine('Bea', '2', { goals: 1, assists: 0 }), cai] }),
      behind({ players: [statLine('Ana', '1', { goals: 5, assists: 1 }), bea, cai] }),
      behind({ players: [ana, cai] }),
      // Two box scores alike: either could be the one left out.
      behind({ games: [FIRST, LAST, { ...LAST, contestId: 'three' }], players: [statLine('Ana', '1', { goals: 3, assists: 1 }), statLine('Bea', '2', { goals: 1, assists: 0 }), cai], totals: { field: { goals: 6, assists: 1 }, goalkeeping: { saves: 5 } } }),
      behind({ games: undefined }),
      behind({ tracked: { field: ['gamesPlayed', 'goals', 'assists'], goalkeeping: ['saves'] }, players: [statLine('Ana', '1', { gamesPlayed: 1, goals: 2, assists: 1 }), bea, cai] }),
    ]) {
      expect(withMissedGame(t)).toBe(t);
    }
  });
});

describe('unreadDuplicate', () => {
  const [first, second] = [box('first', THE_GAME), box('second', THE_GAME)];

  it('names a contest of a pair that was not read, when both have stats entered', () => {
    expect(unreadDuplicate([OTHER, second], ['first'], DUPLICATES)).toBe('first');
    expect(unreadDuplicate([OTHER, first], ['second'], DUPLICATES)).toBe('second');
    expect(unreadDuplicate([], ['first', 'second'], DUPLICATES)).not.toBeNull();
    // Kept from an earlier run, but its row has moved since.
    expect(unreadDuplicate([first, second], ['second'], DUPLICATES)).toBe('second');
  });

  it('is null when both were read, when only one has stats entered, and for any other game', () => {
    expect(unreadDuplicate([first, second], [], DUPLICATES)).toBeNull();
    expect(unreadDuplicate([OTHER], ['first'], DUPLICATES)).toBeNull();
    expect(unreadDuplicate([first, second], ['other'], DUPLICATES)).toBeNull();
  });
});

describe('fetch-player-stats finalsBySlug', () => {
  it('reads the second contest of a final too, for the teams that played it', () => {
    const played = { ...game({ home: 'palo-alto', away: 'saratoga', hs: 3, as: 0, status: 'final' }), contestId: 'first' };
    const other = { ...game({ home: 'los-altos', away: 'saratoga', hs: 1, as: 0, status: 'final' }), contestId: 'other' };
    const finals = finalsBySlug([played, other], { ...DUPLICATES, 'not-played-second': 'not-played' });
    expect([...finals.get('palo-alto')!].sort()).toEqual(['first', 'second']);
    expect([...finals.get('saratoga')!].sort()).toEqual(['first', 'other', 'second']);
    expect([...finals.get('los-altos')!]).toEqual(['other']);
  });
});
