/**
 * What a committed data file says wrote it (`builtBy`). These are names, not paths: every file under data/ already
 * carries them, and a refresh that wrote a different one would change, commit and deploy files whose data did not move.
 * They kept their first spelling when the scripts moved into folders, and they keep it if a script moves again.
 */
export const BUILT_BY = {
  history: 'scripts/build-history.ts',
  players: 'scripts/build-players.ts',
  rosters: 'scripts/fetch-rosters.ts',
  playerStats: 'scripts/fetch-player-stats.ts',
  priorPlayers: 'scripts/fetch-prior-players.ts',
  jv: 'scripts/fetch-jv.ts',
  freshman: 'scripts/fetch-jv.ts --level freshman',
} as const;
