/**
 * Reading a snapshot: `loadSnapshot` is the one entry point for a file from disk. A v2 file written before a
 * later change (a league added, a rule changed, a key renamed) is upgraded in memory by
 * src/domain/snapshot/snapshot-migrate.ts first. A file with no `schemaVersion` is not a snapshot any more.
 */

import { formatIssues } from '../../core/schema-primitives';
import { SnapshotSchema } from './snapshot-invariants';
import {
  addConfiguredLeagues,
  hasLegacyChampionshipFlag,
  lacksConfiguredLeagues,
  needsRecordedResults,
  needsPlayoffGames,
  needsReclassification,
  rebuildPlayoffGames,
  recordStoredResults,
  reclassify,
  renameChampionshipFlag,
} from './snapshot-migrate';
import { addGameUrls, needsGameUrls } from '../games/game-urls';
import type { BoxEvidence } from '../results/box-evidence';
import type { Snapshot } from '../../model/snapshot';

/** Parse-or-throw (v2 only), with a readable message naming the first few failures. */
export function parseSnapshot(raw: unknown): Snapshot {
  const parsed = SnapshotSchema.safeParse(raw);
  if (!parsed.success) {
    const n = parsed.error.issues.length;
    throw new Error(
      `snapshot failed validation (${n} ${n === 1 ? 'issue' : 'issues'}):\n${formatIssues(parsed.error.issues)}`,
    );
  }
  return parsed.data;
}

/**
 * A v2 written before a configured league existed → addConfiguredLeagues; one whose games no longer classify
 * under the current rules or registry → reclassify; one whose games the current rules record differently →
 * recordStoredResults; one whose sections hold the championship flag under its old name → renameChampionshipFlag
 * (first of all); one written before game slugs → addGameUrls (src/domain/games/game-urls.ts, straight after the rename); then
 * parseSnapshot. Used by src/store/season/snapshot.ts and the pipeline's readPrevious.
 */
export function loadSnapshot(raw: unknown, evidence: { box?: BoxEvidence } = {}): Snapshot {
  // A section's championship flag under its name of before 2026-12-06: renamed first, so every step below (which
  // builds new sections from config) and the parse see one name.
  const v2 = hasLegacyChampionshipFlag(raw) ? renameChampionshipFlag(raw) : raw;
  // Slugs first, from the games as the file holds them: proxy.ts derives the same ones from the same file
  // (src/store/redirects/games.ts) without the upgrades below, and the two must agree on where each old URL leads.
  const located = needsGameUrls(v2) ? addGameUrls(v2) : v2;
  const complete = lacksConfiguredLeagues(located) ? addConfiguredLeagues(located) : located;
  const classified = needsReclassification(complete) ? reclassify(complete) : complete;
  // Then, with the tags current, every final as the current rules record it (src/domain/results/result.ts).
  const settled = needsRecordedResults(classified, evidence.box) ? recordStoredResults(classified, evidence.box) : classified;
  // Then `playoffs.games` from the (now current) tags: src/store/postseason/ccs-bracket.ts is its one derivation.
  const bracketed = needsPlayoffGames(settled) ? rebuildPlayoffGames(settled) : settled;
  // A game the steps above added (recordStoredResults lists the ledger's fixtures no feed lists that a file predates) has no slug yet.
  return parseSnapshot(needsGameUrls(bracketed) ? addGameUrls(bracketed) : bracketed);
}
