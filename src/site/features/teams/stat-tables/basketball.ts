/** Basketball's stat tables on the team page (`Sport.stats.model` 'basketball'), most points first. */

import { FIELD_GOALS, FREE_THROWS, THREE_POINTERS, overAttemptedGames, shootingPercent, type Attempted } from '../../../../domain/players/stat-rates';
import { byTotals, perAppearance, totalOf, type LineColumn, type LineModel } from './line-tables';

const rate = (key: string) => perAppearance(key, 'gamesPlayed');

const pct = (of: Attempted): Pick<LineColumn, 'needs' | 'value' | 'over' | 'derived'> => ({
  needs: [...of.made, of.attempts],
  value: (f) => shootingPercent(f[of.made[0]], f[of.attempts]),
  over: (p, team) => overAttemptedGames(p, team, of),
  derived: true,
});

export const BASKETBALL_LINE: LineModel = {
  order: byTotals('points', 'rebounds', 'assists', 'gamesPlayed'),
  tables: [
    {
      id: 'scoring', kicker: 'Scoring', captionWords: 'scoring',
      columns: [
        { key: 'gamesPlayed', label: 'GP', title: 'Games played', ...totalOf('gamesPlayed') },
        { key: 'points', label: 'PTS', title: 'Points', ...totalOf('points') },
        { key: 'pointsPerGame', label: 'PPG', title: 'Points per game', ...rate('points') },
        { key: 'threePointsMade', label: '3PM', title: 'Three-pointers made', ...totalOf('threePointsMade') },
      ],
    },
    {
      id: 'shooting', kicker: 'Shooting', captionWords: 'shooting percentages',
      columns: [
        { key: 'fieldGoalPercent', label: 'FG%', title: 'Field goal percentage', ...pct(FIELD_GOALS) },
        { key: 'threePointPercent', label: '3P%', title: 'Three-point percentage', ...pct(THREE_POINTERS) },
        { key: 'freeThrowPercent', label: 'FT%', title: 'Free throw percentage', ...pct(FREE_THROWS) },
        { key: 'freeThrowsMade', label: 'FTM', title: 'Free throws made', ...totalOf('freeThrowsMade') },
      ],
    },
    {
      id: 'rebounds', kicker: 'Rebounds and assists', captionWords: 'rebounds and assists',
      columns: [
        { key: 'rebounds', label: 'REB', title: 'Rebounds', ...totalOf('rebounds') },
        { key: 'reboundsPerGame', label: 'RPG', title: 'Rebounds per game', ...rate('rebounds') },
        { key: 'assists', label: 'AST', title: 'Assists', ...totalOf('assists') },
        { key: 'assistsPerGame', label: 'APG', title: 'Assists per game', ...rate('assists') },
      ],
    },
    {
      id: 'defense', kicker: 'Defense and more', captionWords: 'steals, blocks, turnovers and fouls',
      columns: [
        { key: 'steals', label: 'STL', title: 'Steals', ...totalOf('steals') },
        { key: 'blocks', label: 'BLK', title: 'Blocks', ...totalOf('blocks') },
        { key: 'turnovers', label: 'TO', title: 'Turnovers', ...totalOf('turnovers') },
        { key: 'personalFouls', label: 'PF', title: 'Personal fouls', ...totalOf('personalFouls') },
        { key: 'minutes', label: 'MIN', title: 'Minutes', ...totalOf('minutes') },
      ],
    },
  ],
};
