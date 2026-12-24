/**
 * A contest's place in a published bracket (`Game.bracket`), read from the ids and names on its row, and the check
 * every address taken from the feed passes before it can become a link.
 */

import { GUID_RE } from '../../../domain/games/game-id';
import type { GameBracket } from '../../../model/game';
import type { ScheduleRow } from './payload';
import { TBA_TEAM_ID } from './tba-rows';

/**
 * A MaxPreps GUID that names something: not null, not the all-zero GUID (TBA_TEAM_ID), which the feed puts in
 * `contest.tournamentId` and `tournamentBracketId` on every row outside a bracket (every 2026 crossover,
 * Tournament of Champions and EAL row, and 2025's Super Regional rows, read 2026-10-29).
 */
export function isRealGuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && value !== TBA_TEAM_ID && GUID_RE.test(value);
}

/**
 * `Game.bracket` from the row's tournament fields (src/model/game.ts GameBracket), or undefined when the contest is
 * in no bracket. The two team feeds carry one copy each; they agreed on every 2025 CCS row read, but should
 * they disagree the copy that says `bracketIsPublished true` wins (a bracket is published once, for both
 * teams), else the first copy, and the run log says which names differed.
 */
export function bracketOf(row: ScheduleRow, copies: readonly ScheduleRow[], warnings: string[]): GameBracket | undefined {
  const withBracket = [row, ...copies.filter((r) => r !== row)].filter((r) => isRealGuid(r.contest.tournamentId));
  if (withBracket.length === 0) return undefined;
  const chosen = withBracket.find((r) => r.calculatedFields.bracketIsPublished === true) ?? withBracket[0];
  const names = new Set(withBracket.map((r) => r.calculatedFields.bracketName?.trim() || null));
  if (names.size > 1) {
    warnings.push(`contest ${row.contest.contestId}: feeds disagree on bracketName (${[...names].join(' vs ')})`);
  }
  const c = chosen.contest;
  const cf = chosen.calculatedFields;
  return {
    tournamentId: c.tournamentId as string,
    bracketId: isRealGuid(c.tournamentBracketId) ? c.tournamentBracketId : null,
    tournament: cf.tournamentName?.trim() || null,
    name: cf.bracketName?.trim() || null,
    published: cf.bracketIsPublished === true,
    matchupId: isRealGuid(cf.bracketMatchupID) ? cf.bracketMatchupID : null,
    url: httpUrlOrNull(cf.tournamentCanonicalUrl ?? null, c.contestId, 'tournamentCanonicalUrl', warnings),
  };
}

/**
 * A third-party URL, or null.
 *
 * These three strings come straight out of the MaxPreps JSON and end up in an `href` on a
 * prerendered page, and React does not filter a URL scheme — so a `javascript:` or `data:` value
 * upstream would be emitted verbatim into a clickable link. The zod contract refuses one
 * (`httpUrl`); this drops it to null with a warning first, because one bad row must not take a
 * whole run down with it (DATA-SOURCES §5.1).
 */
export function httpUrlOrNull(
  value: string | null | undefined,
  contestId: string,
  field: string,
  warnings: string[],
): string | null {
  if (!value) return null;
  if (/^https?:\/\/\S+$/i.test(value)) return value;
  warnings.push(`contest ${contestId}: ${field} is not an http(s) URL — dropped (${value.slice(0, 60)})`);
  return null;
}
