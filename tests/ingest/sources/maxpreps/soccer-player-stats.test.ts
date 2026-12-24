/**
 * MaxPreps' soccer stat sheet through the goals sports' parser (src/ingest/sources/maxpreps/player-stats.ts,
 * SCVAL_SPORT=soccer). It differs from field hockey's in three ways: the goalkeepers' group is named "Goaltending", a
 * coach can enter steals, which the site shows for field hockey alone, and it counts corner kicks, penalty kicks and
 * cards. The sheet is built here, in MaxPreps' column names, with made-up players.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

type Table = { columns: Array<[string, string | null]>; rows: string[][] };

let m: {
  source: typeof import('../../../../src/ingest/sources/maxpreps/player-stats');
  season: typeof import('../../../../src/catalog/sports/current-season');
  schema: typeof import('../../../../src/domain/players/player-stats-schema');
};
beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'soccer');
  vi.resetModules();
  m = {
    source: await import('../../../../src/ingest/sources/maxpreps/player-stats'),
    season: await import('../../../../src/catalog/sports/current-season'),
    schema: await import('../../../../src/domain/players/player-stats-schema'),
  };
}, 120_000);
afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const group = (name: string, ...tables: Table[]) => ({
  name,
  subgroups: tables.map(({ columns, rows }) => ({
    name: '',
    stats: {
      columns: [{ name: 'Jersey', overallValue: null }, { name: 'Name', overallValue: null }, ...columns.map(([n, overallValue]) => ({ name: n, overallValue }))],
      rows: rows.map(([jersey, player, ...values]) => ({
        columns: [
          { value: jersey, href: null },
          { value: player, href: `https://www.maxpreps.com/athletes/x/?careerid=${player.replace(/\W/g, '').toLowerCase()}` },
          ...values.map((value) => ({ value, href: null })),
        ],
      })),
    },
  })),
});
const sheet = () => ({
  status: 200,
  data: {
    teamId: 't',
    sportSeasonId: m.season.SPORT_SEASON_ID,
    groups: [
      group(
        'Field Stats',
        { columns: [['GamesPlayed', '4'], ['Goals', '3'], ['Assists', '1'], ['Points', '7'], ['Steals', '9']], rows: [['7', 'A. Player', '4', '2', '1', '5', '6'], ['9', 'B. Player', '4', '1', '0', '2', '3']] },
        { columns: [['Shots', '8'], ['CornerKicks', '5'], ['PenaltyKicksMade', '1'], ['PenaltyKicksAttempted', '1'], ['YellowCards', '2'], ['RedCards', '0']], rows: [['7', 'A. Player', '6', '4', '1', '1', '1', '0'], ['9', 'B. Player', '2', '1', '0', '0', '1', '0']] },
      ),
      group('Goaltending', {
        columns: [['GamesPlayed', '4'], ['Saves', '12'], ['GoalsAgainst', '3'], ['ShutOuts', '2'], ['OpponentPenaltyKickSaves', '1'], ['OpponentPenaltyKickAttempts', '2']],
        rows: [['1', 'C. Keeper', '4', '12', '3', '2', '1', '2']],
      }),
    ],
  },
});

describe('a soccer stat sheet', () => {
  it('gives the goalkeepers, from the group soccer names "Goaltending"', () => {
    const page = m.source.parsePlayerStats(sheet())!;
    expect(page.tracked.goalkeeping).toEqual(['gamesPlayed', 'saves', 'goalsAgainst', 'shutouts']);
    expect(page.players.find((p) => p.jersey === '1')).toMatchObject({ field: null, goalkeeping: { gamesPlayed: 4, saves: 12, goalsAgainst: 3, shutouts: 2, wins: null } });
  });

  it('is read whole though its coach enters steals, which soccer’s line does not hold', () => {
    const page = m.source.parsePlayerStats(sheet())!;
    expect(page.tracked.field).toEqual(['gamesPlayed', 'goals', 'assists', 'points', 'shots']);
    expect(page.totals.field).toEqual({ gamesPlayed: 4, goals: 3, assists: 1, points: 7, shots: 8 });
    expect(Object.keys(page.players[0].field!)).toEqual([...m.schema.FIELD_STAT_KEYS]);
  });

  it('knows every column, so it warns about none', () => {
    expect(m.source.parsePlayerStats(sheet())!.warnings).toEqual([]);
  });
});
