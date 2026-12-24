/**
 * What src/catalog throws when the configuration contradicts itself or is asked for a league, a division or a draw
 * number it does not have. The fault is ours, not a source's: a refresh reports it as a run it refused to make rather
 * than as a crash, and tells the two apart by this class (scripts/refresh/fetch-data.ts).
 */
export class ConfigError extends Error {
  override name = 'ConfigError';
}
