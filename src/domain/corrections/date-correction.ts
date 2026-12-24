/**
 * The corrections ledger's day on a game (./ledger.ts LEDGER_VIEW.dates): a contest played on another day than MaxPreps
 * lists, or at another time of its day. MaxPreps' own date and start and the citation are kept in
 * `provenance.dateCorrection`, which the game page prints.
 *
 * Applied twice, to the same effect, as a host is (./host-correction.ts): when the pipeline resolves a MaxPreps contest
 * and when a stored file is loaded (../snapshot/migrations/recorded-results.ts). A stored game keeps the URL it was
 * published at until the next run names it for its day (../games/game-urls.ts). Pure.
 */

import { datesAtLocal, toLocalTimestamp } from '../../core/dates';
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
 * `game` on the day its fixture cites, and the citation: at the start the fixture gives, or, with none, at a time-TBA
 * local midnight and its UTC instant, consistent with every other time-TBA row. The result, sides and flags are
 * untouched; a league stamp whose own day the game has left reads 'rescheduled'. The same object with no override, where
 * this one is already applied, or where MaxPreps no longer has the start the override is for (`from`). With no start of its own the day alone says so: a school's calendar or a bracket
 * may since have given the game a time.
 */
export function applyDateCorrection(game: Game, override: DateCorrection | undefined): Game {
  if (!override) return game;
  const applied = game.provenance.dateCorrection;
  if (override.from !== undefined && !(applied?.maxprepsDateLocal ?? game.dateLocal).startsWith(override.from)) return game;
  const when =
    override.time === undefined
      ? { dateLocal: `${override.dateKey}T00:00:00`, dateUtc: pacificMidnightUtc(override.dateKey), dateKey: override.dateKey, isTimeTba: true }
      : datesAtLocal(override.dateKey, override.time);
  const there = override.time === undefined ? game.dateKey === when.dateKey : game.dateLocal === when.dateLocal && !game.isTimeTba;
  if (applied && there && applied.source === override.source) return game;
  const { official } = game;
  return {
    ...game,
    ...when,
    isDateTba: false,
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
