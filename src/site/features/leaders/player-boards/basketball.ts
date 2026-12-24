/** Basketball's player boards (`Sport.stats.model` 'basketball'): three per-game rates, then three season totals. */

import { shootingPercent } from '../../../../domain/players/stat-rates';
import { oneDecimal } from '../../../shared/players/stat-table';
import { field, type PlayerBoardSpec } from './board-spec';
import { boardsOver } from './per-appearance';

const { rateBoard, totalBoard } = boardsOver({ key: 'gamesPlayed', label: 'GP', title: 'Games played', noun: 'games' });

export const BASKETBALL_PLAYER_BOARDS: PlayerBoardSpec[] = [
  rateBoard({
    id: 'points-per-game', title: 'Most points per game', navLabel: 'Points', statWord: 'points', key: 'points',
    column: { key: 'points', label: 'PTS', title: 'Points', cell: field('points') },
    per: { label: 'PPG', title: 'Points per game' },
  }),
  rateBoard({
    id: 'rebounds-per-game', title: 'Most rebounds per game', navLabel: 'Rebounds', statWord: 'rebounds', key: 'rebounds',
    column: { key: 'rebounds', label: 'REB', title: 'Rebounds', cell: field('rebounds') },
    per: { label: 'RPG', title: 'Rebounds per game' },
  }),
  rateBoard({
    id: 'assists-per-game', title: 'Most assists per game', navLabel: 'Assists', statWord: 'assists', key: 'assists',
    column: { key: 'assists', label: 'AST', title: 'Assists', cell: field('assists') },
    per: { label: 'APG', title: 'Assists per game' },
  }),
  totalBoard({
    id: 'most-steals', title: 'Most steals', navLabel: 'Steals', statWord: 'steals', key: 'steals',
    column: { key: 'steals', label: 'STL', title: 'Steals', cell: field('steals') },
    lead: 'Steals as the coach entered them, for the season.',
  }),
  totalBoard({
    id: 'most-blocks', title: 'Most blocks', navLabel: 'Blocks', statWord: 'blocks', key: 'blocks',
    column: { key: 'blocks', label: 'BLK', title: 'Blocks', cell: field('blocks') },
    lead: 'Blocked shots as the coach entered them, for the season.',
  }),
  totalBoard({
    id: 'most-three-pointers', title: 'Most three-pointers made', navLabel: 'Three-pointers', statWord: 'three-pointers', key: 'threePointsMade',
    column: { key: 'threePointsMade', label: '3PM', title: 'Three-pointers made', cell: field('threePointsMade') },
    extra: {
      key: 'threePointPct',
      label: '3P%',
      title: 'Three-point percentage',
      cell: (e) => {
        const v = shootingPercent(e.player.field?.threePointsMade, e.player.field?.threePointAttempts);
        return { text: v === null ? null : oneDecimal(v) };
      },
    },
    lead: 'Three-pointers made, for the season; 3P% is made over attempted, where the coach enters both.',
  }),
];
