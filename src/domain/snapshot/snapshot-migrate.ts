/**
 * A stored snapshot brought up to the current code, in memory. Every upgrade is v2 → v2 and none bumps
 * `schemaVersion`: each is keyed on what the file holds, so a file written before a change loads as if it had been
 * written after it, and the next refresh writes it that way. Pure: no I/O, no clock.
 *
 * MIGRATIONS is the whole list, in the order it is applied, one module of ./migrations/ each. An upgrade runs only when
 * its own test says the file needs it, reads what the ones before it left, and returns JSON that is not parsed yet
 * (./snapshot-load.ts parses the last one's). A file with no `schemaVersion` is no snapshot and fails there.
 * Held by tests/domain/snapshot/snapshot-migrate.test.ts, and each upgrade by its own test in ./migrations/ there.
 */

import { addGameUrls, needsGameUrls } from '../games/game-urls';
import type { BoxEvidence } from '../results/box-evidence';
import { hasLegacyChampionshipFlag, renameChampionshipFlag } from './migrations/championship-flag';
import { addConfiguredLeagues, lacksConfiguredLeagues } from './migrations/configured-leagues';
import { needsPlayoffGames, rebuildPlayoffGames } from './migrations/playoff-games';
import { needsReclassification, reclassify } from './migrations/reclassify';
import { needsRecordedResults, recordStoredResults } from './migrations/recorded-results';
import { applySchoolFacts, hasOldSchoolFacts } from './migrations/school-facts';

/** What an upgrade may read beside the file. */
export interface MigrationEvidence {
  box?: BoxEvidence;
}

interface Migration {
  needed: (raw: unknown, evidence: MigrationEvidence) => boolean;
  upgrade: (raw: unknown, evidence: MigrationEvidence) => unknown;
}

const MIGRATIONS: readonly Migration[] = [
  // The championship flag under its old name: first, so every step below (which builds new sections from config) and
  // the parse see one name.
  { needed: hasLegacyChampionshipFlag, upgrade: renameChampionshipFlag },
  // Game slugs, from the games as the file holds them: proxy.ts derives the same ones from the same file
  // (src/store/redirects/games.ts) without the upgrades below, and the two must agree on where each old URL leads.
  { needed: needsGameUrls, upgrade: addGameUrls },
  // The leagues configured since.
  { needed: lacksConfiguredLeagues, upgrade: addConfiguredLeagues },
  // Each team's mascot and city as its school's row has them.
  { needed: hasOldSchoolFacts, upgrade: applySchoolFacts },
  // Every game as it classifies now.
  { needed: needsReclassification, upgrade: reclassify },
  // Then, with the tags current, every final as the current rules record it (src/domain/results/result.ts).
  { needed: (raw, { box }) => needsRecordedResults(raw, box), upgrade: (raw, { box }) => recordStoredResults(raw, box) },
  // Then `playoffs.games` from the now current tags: src/store/postseason/ccs-bracket.ts is its one derivation.
  { needed: needsPlayoffGames, upgrade: rebuildPlayoffGames },
  // A game the steps above added (a fixture of the corrections ledger that no feed lists) has no slug yet.
  { needed: needsGameUrls, upgrade: addGameUrls },
];

/** The file with every upgrade it needs; the same object when it needs none. */
export function migrateSnapshot(raw: unknown, evidence: MigrationEvidence = {}): unknown {
  return MIGRATIONS.reduce((file, m) => (m.needed(file, evidence) ? m.upgrade(file, evidence) : file), raw);
}
