/**
 * Where the editor's ledger moves a league fixture (src/domain/corrections/ledger.ts): when and where it was played,
 * and the moves that name no fixture. The one module here that reads the ledger itself, and only as a default: the
 * pipeline passes the editor's own `moves` (tests/ingest/claims/boundary.test.ts holds the list of readers).
 */

import { LEDGER_VIEW, type FixtureMoves } from '../../../domain/corrections/ledger';
import type { OfficialFixture } from '../../../model/game';
import type { DivisionId, TeamSlug } from '../../../model/ids';

/**
 * When and where a fixture was played: the official date and sides, unless the ledger has a fixture linked to it
 * (LEDGER_VIEW.moves: a league game played on another date, maybe at the other school). Rule 2 searches MaxPreps and
 * si.com on this date.
 */
export function playedFixture(
  f: OfficialFixture,
  moves: FixtureMoves = LEDGER_VIEW.moves,
): { dateKey: string; homeSlug: TeamSlug | null; awaySlug: TeamSlug | null; source: string | null } {
  const move = moves[f.id];
  if (!move) return { dateKey: f.dateKey, homeSlug: f.homeSlug, awaySlug: f.awaySlug, source: null };
  const swapped = move.home === f.awaySlug;
  return {
    dateKey: move.dateKey,
    homeSlug: swapped ? f.awaySlug : f.homeSlug,
    awaySlug: swapped ? f.homeSlug : f.awaySlug,
    source: move.source,
  };
}

/**
 * The league fixtures the ledger moves (`moves`, by default the ledger's own), in the divisions
 * these fixtures were read for, that are none of them: a mistyped id (date or slug) passes assertLedger's shape check
 * but would never move anything. The official step warns of each (src/ingest/pipeline/steps/official-step.ts).
 */
export function unknownFixtureMoves(
  fixtures: readonly OfficialFixture[],
  moves: Readonly<Record<string, unknown>> = LEDGER_VIEW.moves,
): string[] {
  const ids = new Set(fixtures.map((f) => f.id));
  const divisions = new Set(fixtures.map((f) => f.division));
  return Object.keys(moves).filter((id) => divisions.has(id.split(':')[0] as DivisionId) && !ids.has(id));
}
