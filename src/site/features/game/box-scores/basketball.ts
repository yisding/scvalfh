/** Basketball's box score on the game page (`Sport.stats.model` 'basketball'), most points first. */

import type { FieldStatKey } from '../../../../domain/players/player-stats-schema';
import type { Entries } from './entries';
import { count, madeOf, type BoxColumn, type BoxLine, type LineBox } from './line-tables';

const SCORING: readonly BoxColumn[] = [
  { key: 'points', label: 'PTS', title: 'Points', ...count('points') },
  { key: 'fieldGoals', label: 'FG', title: 'Field goals made-attempted', ...madeOf('fieldGoalsMade', 'fieldGoalAttempts') },
  { key: 'threePointers', label: '3PT', title: 'Three-pointers made-attempted', ...madeOf('threePointsMade', 'threePointAttempts') },
  { key: 'freeThrows', label: 'FT', title: 'Free throws made-attempted', ...madeOf('freeThrowsMade', 'freeThrowAttempts') },
  { key: 'personalFouls', label: 'PF', title: 'Personal fouls', ...count('personalFouls') },
];
const MORE: readonly BoxColumn[] = [
  { key: 'rebounds', label: 'REB', title: 'Rebounds', ...count('rebounds') },
  { key: 'assists', label: 'AST', title: 'Assists', ...count('assists') },
  { key: 'steals', label: 'STL', title: 'Steals', ...count('steals') },
  { key: 'blocks', label: 'BLK', title: 'Blocks', ...count('blocks') },
  { key: 'turnovers', label: 'TO', title: 'Turnovers', ...count('turnovers') },
];

/** The note under a basketball side whose entered points are not its score, or null. */
function pointsNote(box: Entries, score: number | null): string | null {
  if (score === null || !box.tracked.field.includes('points' as FieldStatKey)) return null;
  const credited = box.players.reduce((sum, p) => sum + ((p.field as BoxLine | null)?.points ?? 0), 0);
  if (credited === score) return null;
  return credited < score
    ? `The entries add up to ${credited} of the ${score} points on the scoreboard.`
    : `The entries add up to ${credited} points, more than the ${score} on the scoreboard.`;
}

export const BASKETBALL_BOX: LineBox = {
  first: SCORING,
  second: MORE,
  secondCaption: 'rebounds, assists and defense',
  order: ['points', 'rebounds', 'assists'],
  scoreNote: pointsNote,
};
