/**
 * A contest played on another day than MaxPreps lists: its fixture in the ledger names the day and cites a source
 * for it (src/domain/corrections/ledger.ts LEDGER_VIEW.dates). MaxPreps' own date and the citation are kept in
 * `provenance.dateCorrection`, which the game page prints.
 *
 * Applied twice, to the same effect, as a host is (./host-correction.ts): by the pipeline when it resolves a MaxPreps
 * contest, and by the snapshot loader to a stored file (src/domain/snapshot/snapshot-migrate.ts), so an edit to the ledger
 * reaches the committed data without a refetch. A stored game keeps the URL it was published at until the next run
 * names it for its day (src/domain/games/game-urls.ts). Pure.
 */

import { toLocalTimestamp } from '../../core/dates';
import type { DateCorrection } from './ledger';
import type { Game } from '../../model/game';

/**
 * The UTC instant of midnight, America/Los_Angeles, on a date key: the `dateUtc` every time-TBA row
 * carries (MaxPreps stores such a row at local midnight, e.g. '2026-09-29T00:00:00' ↔ '2026-09-29T07:00:00Z').
 * Midnight is never inside a DST jump in this zone (the clocks change at 2 AM), so one of the two offsets fits.
 */
export function pacificMidnightUtc(dateKey: string): string {
  for (const hours of [7, 8]) {
    const iso = `${dateKey}T0${hours}:00:00Z`;
    if (toLocalTimestamp(iso) === `${dateKey}T00:00:00`) return iso;
  }
  throw new Error(`date-correction: no Pacific midnight for ${dateKey}`);
}

/**
 * `game` on the day its fixture cites: the date key, a time-TBA local midnight and its UTC instant, consistent with
 * every other time-TBA row, and the citation. The result, sides and flags are untouched; a league stamp whose own day
 * the game has left reads 'rescheduled'. The same object with no override, or where this one is already applied.
 */
export function applyDateCorrection(game: Game, override: DateCorrection | undefined): Game {
  if (!override) return game;
  const applied = game.provenance.dateCorrection;
  if (applied && game.dateKey === override.dateKey && applied.source === override.source) return game;
  const { official } = game;
  return {
    ...game,
    dateLocal: `${override.dateKey}T00:00:00`,
    dateUtc: pacificMidnightUtc(override.dateKey),
    dateKey: override.dateKey,
    isDateTba: false,
    isTimeTba: true,
    ...(official && official.scheduledDate !== override.dateKey ? { official: { ...official, pass: 'rescheduled' as const } } : {}),
    provenance: {
      ...game.provenance,
      // What MaxPreps had: an earlier correction of the same game holds it.
      dateCorrection: {
        maxprepsDateLocal: applied?.maxprepsDateLocal ?? game.dateLocal,
        maxprepsTimeTba: applied?.maxprepsTimeTba ?? game.isTimeTba,
        source: override.source,
      },
    },
  };
}
