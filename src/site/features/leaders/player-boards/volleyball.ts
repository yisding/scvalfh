/** Volleyball's player boards (`Sport.stats.model` 'volleyball'): four per-set rates, then two season totals. */

import { hittingPercent } from '../../../../domain/players/stat-rates';
import { threeDecimals } from '../../../shared/players/stat-table';
import { field, type PlayerBoardSpec } from './board-spec';
import { boardsOver } from './per-appearance';

const { rateBoard, totalBoard } = boardsOver({ key: 'setsPlayed', label: 'SP', title: 'Sets played', noun: 'sets' });

export const VOLLEYBALL_PLAYER_BOARDS: PlayerBoardSpec[] = [
  rateBoard({
    id: 'kills-per-set', title: 'Most kills per set', navLabel: 'Kills', statWord: 'kills', key: 'kills',
    column: { key: 'kills', label: 'K', title: 'Kills', cell: field('kills') },
    per: { label: 'K/S', title: 'Kills per set' },
  }),
  rateBoard({
    id: 'aces-per-set', title: 'Most aces per set', navLabel: 'Aces', statWord: 'aces', key: 'aces',
    column: { key: 'aces', label: 'A', title: 'Aces', cell: field('aces') },
    per: { label: 'A/S', title: 'Aces per set' },
  }),
  rateBoard({
    id: 'digs-per-set', title: 'Most digs per set', navLabel: 'Digs', statWord: 'digs', key: 'digs',
    column: { key: 'digs', label: 'D', title: 'Digs', cell: field('digs') },
    per: { label: 'D/S', title: 'Digs per set' },
  }),
  rateBoard({
    id: 'assists-per-set', title: 'Most assists per set', navLabel: 'Assists', statWord: 'assists', key: 'assists',
    column: { key: 'assists', label: 'Ast', title: 'Assists', cell: field('assists') },
    per: { label: 'Ast/S', title: 'Assists per set' },
  }),
  totalBoard({
    id: 'most-kills', title: 'Most kills', navLabel: 'Total kills', statWord: 'kills', key: 'kills',
    column: { key: 'kills', label: 'K', title: 'Kills', cell: field('kills') },
    extra: {
      key: 'hittingPct',
      label: 'Hit%',
      title: 'Hitting percentage',
      cell: (e) => {
        const v = hittingPercent(e.player.field?.kills, e.player.field?.attackErrors, e.player.field?.attackAttempts);
        return { text: v === null ? null : threeDecimals(v) };
      },
    },
    lead: 'Kills as the coach entered them, for the season; Hit% is kills less errors over attempts, where the coach enters all three.',
  }),
  totalBoard({
    id: 'most-blocks', title: 'Most solo blocks', navLabel: 'Blocks', statWord: 'solo blocks', key: 'soloBlocks',
    column: { key: 'soloBlocks', label: 'BS', title: 'Solo blocks', cell: field('soloBlocks') },
    extra: { key: 'blockAssists', label: 'BA', title: 'Block assists', cell: field('blockAssists') },
    lead: 'Solo blocks as the coach entered them, for the season, with block assists beside them.',
  }),
];
