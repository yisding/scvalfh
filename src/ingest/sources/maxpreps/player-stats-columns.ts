/**
 * Which columns of a MaxPreps stats table are read, by sport and group, and the key each becomes. Per-game and
 * percentage columns are left out on purpose: they are arithmetic on the counts, and recomputing them is safer than
 * trusting a rounded string. A column in no list here is reported by the parse (./player-stats.ts).
 */

import { SPORT } from '../../../catalog/sports/current';
import type { FieldStatKey, GoalieStatKey } from '../../../domain/players/player-stats-schema';

/** MaxPreps column name → our key, for the "Field Stats" group. */
export const FIELD_COLUMNS = {
  GamesPlayed: 'gamesPlayed',
  FieldMinutesPlayed: 'minutes',
  Goals: 'goals',
  Assists: 'assists',
  Points: 'points',
  Steals: 'steals',
  Shots: 'shots',
  ShotsOnGoal: 'shotsOnGoal',
  GameWinningGoal: 'gameWinningGoals',
} as const satisfies Record<string, FieldStatKey>;

/** MaxPreps column name → our key, for the "Goaltending Stats" group, which in soccer is named "Goaltending". */
export const GOALIE_COLUMNS = {
  GamesPlayed: 'gamesPlayed',
  MinutesPlayed: 'minutes',
  OvertimeMinutesPlayed: 'overtimeMinutes',
  OpponentShotsOnGoal: 'opponentShotsOnGoal',
  GoalsAgainst: 'goalsAgainst',
  Saves: 'saves',
  ShutOuts: 'shutouts',
  Win: 'wins',
  Loss: 'losses',
  Tie: 'ties',
} as const satisfies Record<string, GoalieStatKey>;

/**
 * Read for nothing: arithmetic on the counts above (see the header), and soccer's counts this site does not show
 * (corner kicks, penalty kicks, cards).
 */
export const DERIVED_COLUMNS = new Set([
  'GoalsPerGame',
  'AssistsPerGame',
  'PointsPerGame',
  'ShotsPerGame',
  'ShotsOnGoalPerGame',
  'ShotsOnGoalPercentage',
  'SavesPerGame',
  'SavePercentage',
  'GoalsAgainstAverage',
  'CornerKicks',
  'PenaltyKicksMade',
  'PenaltyKicksAttempted',
  'YellowCards',
  'RedCards',
  'OpponentPenaltyKickSaves',
  'OpponentPenaltyKickAttempts',
]);

/**
 * Basketball (`Sport.stats.model` 'basketball'): MaxPreps column name → our key, for the "Shooting" group's
 * two subgroups and the "Totals" group [V] Palo Alto 2025-26, read 2026-11-10. All three tables carry
 * GamesPlayed, MinutesPlayed and Points, which must agree, as a 'goals' sport's two field subgroups must.
 * Two-point field goals (TwoPointsMade, TwoPointAttempts) are field goals less three-pointers and are dropped
 * with the other arithmetic.
 */
export const BASKETBALL_SHOOTING_COLUMNS = {
  GamesPlayed: 'gamesPlayed',
  MinutesPlayed: 'minutes',
  Points: 'points',
  FieldGoalsMade: 'fieldGoalsMade',
  FieldGoalAttempts: 'fieldGoalAttempts',
  ThreePointsMade: 'threePointsMade',
  ThreePointAttempts: 'threePointAttempts',
  FreeThrowsMade: 'freeThrowsMade',
  FreeThrowAttempts: 'freeThrowAttempts',
} as const satisfies Record<string, FieldStatKey>;

export const BASKETBALL_TOTALS_COLUMNS = {
  GamesPlayed: 'gamesPlayed',
  MinutesPlayed: 'minutes',
  Points: 'points',
  OffensiveRebounds: 'offensiveRebounds',
  DefensiveRebounds: 'defensiveRebounds',
  Rebounds: 'rebounds',
  Assists: 'assists',
  Steals: 'steals',
  BlockedShots: 'blocks',
  Turnovers: 'turnovers',
  PersonalFouls: 'personalFouls',
} as const satisfies Record<string, FieldStatKey>;

/** Basketball's arithmetic columns, dropped like DERIVED_COLUMNS. */
export const BASKETBALL_DERIVED_COLUMNS = new Set([
  'FieldGoalPercentage',
  'PointsPerShot',
  'AdjustedFGPercentage',
  'ThreePointPercentage',
  'FreeThrowPercentage',
  'TwoPointsMade',
  'TwoPointAttempts',
  'TwoPointPercentage',
]);

/**
 * Basketball groups that are read for nothing: "Game Stats" and "Per 32" are per-game and per-32-minute
 * arithmetic on the totals, and "Misc Totals" holds ratios and a few counts (charges, deflections, technical
 * fouls, double-doubles) this site does not show. Named here so they are skipped silently; any OTHER group
 * still leaves an "ignored stats group" warning, in every sport.
 */
export const BASKETBALL_SKIPPED_GROUPS = new Set(['Game Stats', 'Misc Totals', 'Per 32']);

/**
 * Volleyball (`Sport.stats.model` 'volleyball'): MaxPreps column name → our key, one map per group of the
 * rollup [V] Los Gatos and Pioneer 2026, read 2026-11-14. Every group carries MatchGamesPlayed (the column head
 * reads "SP", sets played), which must agree across them, as a 'goals' sport's two field subgroups must.
 */
const VOLLEYBALL_SETS = { MatchGamesPlayed: 'setsPlayed' } as const;

export const VOLLEYBALL_GROUP_COLUMNS = {
  Attacking: { ...VOLLEYBALL_SETS, AttacksKills: 'kills', AttacksAttempts: 'attackAttempts', AttacksErrors: 'attackErrors' },
  Serving: { ...VOLLEYBALL_SETS, ServingAces: 'aces', TotalServes: 'serveAttempts', ServingErrors: 'serveErrors' },
  Blocking: { ...VOLLEYBALL_SETS, BlocksSolo: 'soloBlocks', BlocksAssists: 'blockAssists' },
  Digging: { ...VOLLEYBALL_SETS, Digs: 'digs' },
  'Ball Handling': { ...VOLLEYBALL_SETS, Assists: 'assists' },
  'Serve Receiving': { ...VOLLEYBALL_SETS, ServingReceivedSuccess: 'receptions', ServingReceivedErrors: 'receptionErrors' },
} as const satisfies Record<string, Record<string, FieldStatKey>>;

/**
 * Volleyball's columns that are read for nothing: the per-set and per-match rates and the percentages are
 * arithmetic on the counts (TotalBlocks is solo blocks plus half the block assists), and the rest are counts
 * this site does not show (service points, blocking, digging and ball-handling errors, ball-handling attempts).
 */
export const VOLLEYBALL_DERIVED_COLUMNS = new Set([
  'KillsPerGame',
  'KillPercentage',
  'HittingPercentage',
  'AcesPerGame',
  'ServingAcePercentage',
  'ServingPercentage',
  'ServingPoints',
  'TotalBlocks',
  'BlocksPerGame',
  'BlocksPerMatch',
  'BlocksErrors',
  'DigsErrors',
  'DigsPerGame',
  'DigsPerMatch',
  'AssistsPerGame',
  'BallHandlingAttempt',
  'AssistsErrors',
  'ReceptionsPerGame',
  'ServingReceivesPerMatch',
]);

/** Minutes can be fractional; every other kept stat is a whole count. */
export const FRACTIONAL = new Set(['minutes', 'overtimeMinutes']);

type GroupSpec = { kind: 'field' | 'goalkeeping'; columns: Readonly<Record<string, string>> };

export const BASKETBALL = SPORT.stats.model === 'basketball';

const VOLLEYBALL = SPORT.stats.model === 'volleyball';

export const GROUPS: Readonly<Record<string, GroupSpec>> = BASKETBALL
  ? {
      Shooting: { kind: 'field', columns: BASKETBALL_SHOOTING_COLUMNS },
      Totals: { kind: 'field', columns: BASKETBALL_TOTALS_COLUMNS },
    }
  : VOLLEYBALL
    ? Object.fromEntries(
        Object.entries(VOLLEYBALL_GROUP_COLUMNS).map(([name, columns]) => [name, { kind: 'field' as const, columns }]),
      )
    : {
        'Field Stats': { kind: 'field', columns: FIELD_COLUMNS },
        'Goaltending Stats': { kind: 'goalkeeping', columns: GOALIE_COLUMNS },
        Goaltending: { kind: 'goalkeeping', columns: GOALIE_COLUMNS },
      };

export const SKIPPED_GROUPS: ReadonlySet<string> = BASKETBALL ? BASKETBALL_SKIPPED_GROUPS : new Set();

export const DERIVED: ReadonlySet<string> = BASKETBALL ? BASKETBALL_DERIVED_COLUMNS : VOLLEYBALL ? VOLLEYBALL_DERIVED_COLUMNS : DERIVED_COLUMNS;

/** The count of appearances a merged player's two records may share, so it is the larger and never the sum. */
export const APPEARANCES_KEY = VOLLEYBALL ? 'setsPlayed' : 'gamesPlayed';
