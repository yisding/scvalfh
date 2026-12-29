import { hoursBetween } from '../../core/dates';

const STALE_AFTER_HOURS = 36;

/**
 * Whether a snapshot read at `at` is too old at `now` to pass without the notice (LastUpdated.tsx's `strip`). On its own
 * because the build ID asks too (scripts/bundler/build-id.ts): the notice is in the root layout, and comes with time
 * alone.
 */
export const isStale = (at: string, now: string): boolean => hoursBetween(at, now) > STALE_AFTER_HOURS;
