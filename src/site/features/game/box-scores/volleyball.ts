/**
 * Volleyball's box score on the game page (`Sport.stats.model` 'volleyball'), most kills first. Its score is sets won,
 * which no entry adds up to, so there is no note beside it.
 */

import { count, type BoxColumn, type LineBox } from './line-tables';

const ATTACK: readonly BoxColumn[] = [
  { key: 'kills', label: 'K', title: 'Kills', ...count('kills') },
  { key: 'attackErrors', label: 'E', title: 'Attack errors', ...count('attackErrors') },
  { key: 'attackAttempts', label: 'TA', title: 'Attack attempts', ...count('attackAttempts') },
  { key: 'aces', label: 'A', title: 'Aces', ...count('aces') },
  { key: 'serveErrors', label: 'SE', title: 'Serve errors', ...count('serveErrors') },
];
const MORE: readonly BoxColumn[] = [
  { key: 'soloBlocks', label: 'BS', title: 'Solo blocks', ...count('soloBlocks') },
  { key: 'blockAssists', label: 'BA', title: 'Block assists', ...count('blockAssists') },
  { key: 'digs', label: 'D', title: 'Digs', ...count('digs') },
  { key: 'assists', label: 'Ast', title: 'Assists', ...count('assists') },
  { key: 'receptions', label: 'R', title: 'Serve receptions', ...count('receptions') },
];
export const VOLLEYBALL_BOX: LineBox = {
  first: ATTACK,
  second: MORE,
  firstCaption: 'attacking and serving',
  secondCaption: 'blocks, digs, assists and serve receive',
  order: ['kills', 'digs', 'assists'],
};
