/**
 * Volleyball's stat tables on the team page (`Sport.stats.model` 'volleyball'), most kills first. Its rates are per set
 * played, not per game.
 */

import { ATTACKS, hittingPercent, overAttemptedGames } from '../../../../domain/players/stat-rates';
import { byTotals, perAppearance, totalOf, type LineModel } from './line-tables';

const perSet = (key: string) => perAppearance(key, 'setsPlayed');

export const VOLLEYBALL_LINE: LineModel = {
  order: byTotals('kills', 'digs', 'assists', 'setsPlayed'),
  tables: [
    {
      id: 'attacking', kicker: 'Attacking', captionWords: 'attacking',
      columns: [
        { key: 'setsPlayed', label: 'SP', title: 'Sets played', ...totalOf('setsPlayed') },
        { key: 'kills', label: 'K', title: 'Kills', ...totalOf('kills') },
        { key: 'killsPerSet', label: 'K/S', title: 'Kills per set', ...perSet('kills') },
        { key: 'attackErrors', label: 'E', title: 'Attack errors', ...totalOf('attackErrors') },
        {
          key: 'hittingPercent', label: 'Hit%', title: 'Hitting percentage',
          needs: ['kills', 'attackErrors', 'attackAttempts'],
          value: (f) => hittingPercent(f.kills, f.attackErrors, f.attackAttempts),
          over: (p, team) => overAttemptedGames(p, team, ATTACKS),
          derived: true, digits: 3,
        },
      ],
    },
    {
      id: 'serving', kicker: 'Serving', captionWords: 'serving',
      columns: [
        { key: 'aces', label: 'A', title: 'Aces', ...totalOf('aces') },
        { key: 'acesPerSet', label: 'A/S', title: 'Aces per set', ...perSet('aces') },
        { key: 'serveAttempts', label: 'SA', title: 'Serve attempts', ...totalOf('serveAttempts') },
        { key: 'serveErrors', label: 'SE', title: 'Serve errors', ...totalOf('serveErrors') },
      ],
    },
    {
      id: 'defense', kicker: 'Blocking and digs', captionWords: 'blocking and digs',
      columns: [
        { key: 'soloBlocks', label: 'BS', title: 'Solo blocks', ...totalOf('soloBlocks') },
        { key: 'blockAssists', label: 'BA', title: 'Block assists', ...totalOf('blockAssists') },
        { key: 'digs', label: 'D', title: 'Digs', ...totalOf('digs') },
        { key: 'digsPerSet', label: 'D/S', title: 'Digs per set', ...perSet('digs') },
      ],
    },
    {
      id: 'passing', kicker: 'Setting and serve receive', captionWords: 'assists and serve receive',
      columns: [
        { key: 'assists', label: 'Ast', title: 'Assists', ...totalOf('assists') },
        { key: 'assistsPerSet', label: 'Ast/S', title: 'Assists per set', ...perSet('assists') },
        { key: 'receptions', label: 'R', title: 'Serve receptions', ...totalOf('receptions') },
        { key: 'receptionErrors', label: 'RE', title: 'Serve reception errors', ...totalOf('receptionErrors') },
      ],
    },
  ],
};
