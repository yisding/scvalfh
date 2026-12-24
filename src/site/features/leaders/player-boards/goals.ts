/**
 * The player boards of a sport that counts goals (`Sport.stats.model` 'goals'): points, goals, Elo-adjusted points,
 * assists, saves and clean sheets.
 *
 * Elo-adjusted points (src/domain/ratings/adjusted-scoring.ts) are a player's points times their team's schedule factor,
 * so only a player whose team is past the Elo board's minimum is ranked: a factor from two games is mostly noise.
 */

import { notedKinds } from '../../../../domain/players/note-stats';
import type { GoalieStatKey } from '../../../../domain/players/player-stats-schema';
import { savePercent } from '../../../shared/players/stat-table';
import { num } from '../board-kit';
import { field, tenths, tracks, type PlayerBoardSpec, type PlayerEntry } from './board-spec';

/** The schedule factor as the × column prints it (two places). */
const printedFactor = (factor: number) => Math.round(factor * 100) / 100;

/**
 * A player's Elo-adjusted points: their points times the team's schedule factor AS PRINTED, so a reader
 * multiplying the row's Pts by its × gets its Adj.
 */
const adjustedPoints = (e: PlayerEntry): number | null => {
  const points = e.player.field?.points ?? null;
  return points === null || e.factor === null ? null : tenths(points * printedFactor(e.factor));
};

const keeper = (key: GoalieStatKey) => (e: PlayerEntry) => num(e.player.goalkeeping?.[key] ?? null);

export const GOAL_PLAYER_BOARDS: PlayerBoardSpec[] = [
  {
    id: 'most-points',
    title: 'Most points',
    navLabel: 'Points',
    statWord: 'points',
    who: ['player', 'players'],
    stat: { block: 'field', key: 'points' },
    columns: [
      { key: 'goals', label: 'G', title: 'Goals', cell: field('goals') },
      { key: 'assists', label: 'A', title: 'Assists', cell: field('assists') },
      { key: 'points', label: 'Pts', title: 'Points', cell: field('points') },
    ],
    rankedBy: 2,
    lead: 'Points are MaxPreps’: 2 per goal, 1 per assist.',
  },
  {
    id: 'player-goals',
    title: 'Most goals',
    navLabel: 'Goals',
    statWord: 'goals',
    who: ['player', 'players'],
    stat: { block: 'field', key: 'goals' },
    columns: [
      { key: 'gamesPlayed', label: 'GP', title: 'Games played', cell: field('gamesPlayed') },
      { key: 'goals', label: 'G', title: 'Goals', cell: field('goals') },
    ],
    rankedBy: 1,
    lead: 'Goals as the coach entered them.',
  },
  {
    id: 'adjusted-points',
    title: 'Most Elo-adjusted points',
    navLabel: 'Adjusted points',
    statWord: 'points',
    who: ['player', 'players'],
    stat: { block: 'field', key: 'points' },
    columns: [
      { key: 'points', label: 'Pts', title: 'Points', cell: field('points') },
      {
        key: 'factor',
        label: '×',
        title: 'Schedule factor',
        cell: (e) => ({ text: e.factor === null ? null : printedFactor(e.factor).toFixed(2) }),
      },
      {
        key: 'adjustedPoints',
        label: 'Adj',
        title: 'Elo-adjusted points',
        cell: (e) => {
          const v = adjustedPoints(e);
          return { text: v === null ? null : v.toFixed(1) };
        },
      },
    ],
    rankedBy: 2,
    lead: 'Points times the team’s schedule factor (the × column); above 1 is a harder schedule than average.',
    method:
      'The factor is how much harder the defenses the team met, and where, were than average, from their Elo ratings and the goals they have allowed. ' +
      'Season totals have no game-by-game split, so a player’s points are weighed like the team’s goals, and the factor covers all its counted games even where its totals lag.',
    value: adjustedPoints,
    adjusted: true,
  },
  {
    id: 'most-assists',
    title: 'Most assists',
    navLabel: 'Assists',
    statWord: 'assists',
    who: ['player', 'players'],
    stat: { block: 'field', key: 'assists' },
    columns: [
      { key: 'gamesPlayed', label: 'GP', title: 'Games played', cell: field('gamesPlayed') },
      { key: 'assists', label: 'A', title: 'Assists', cell: field('assists') },
    ],
    rankedBy: 1,
    lead: 'Assists as the coach entered them.',
  },
  {
    id: 'most-saves',
    title: 'Most saves',
    navLabel: 'Saves',
    statWord: 'saves',
    who: ['goalkeeper', 'goalkeepers'],
    stat: { block: 'goalkeeping', key: 'saves' },
    columns: [
      { key: 'gamesPlayed', label: 'GP', title: 'Games played', cell: keeper('gamesPlayed') },
      { key: 'saves', label: 'Sv', title: 'Saves', cell: keeper('saves') },
      {
        key: 'savePct',
        label: 'Sv%',
        title: 'Save percentage',
        cell: (e) => {
          const g = e.player.goalkeeping;
          const both = tracks(e.stats, { block: 'goalkeeping', key: 'goalsAgainst' });
          // Saves that include a game note's cover other games than the goals against: no Sv%.
          const mixed = notedKinds(e.stats, e.player).has('saves');
          return {
            text: both && !mixed && g && g.saves !== null && g.goalsAgainst !== null ? savePercent(g.saves, g.goalsAgainst) : null,
          };
        },
      },
    ],
    rankedBy: 1,
    lead: 'Sv% is saves over saves plus goals against, where the coach enters both.',
  },
  {
    id: 'most-clean-sheets',
    title: 'Most clean sheets',
    navLabel: 'Keeper clean sheets',
    statWord: 'clean sheets',
    who: ['goalkeeper', 'goalkeepers'],
    stat: { block: 'goalkeeping', key: 'shutouts' },
    columns: [
      { key: 'gamesPlayed', label: 'GP', title: 'Games played', cell: keeper('gamesPlayed') },
      { key: 'shutouts', label: 'CS', title: 'Clean sheets', cell: keeper('shutouts') },
    ],
    rankedBy: 1,
    lead: 'Games a keeper finished without conceding, which MaxPreps calls shutouts.',
  },
];
