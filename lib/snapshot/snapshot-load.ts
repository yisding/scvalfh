/**
 * Reading a snapshot: `loadSnapshot` is the one entry point for a file from disk. A v1 file (no
 * `schemaVersion`) is upgraded in memory by lib/snapshot/snapshot-migrate.ts first, and so is a v2 file
 * written before a configured league existed (the "league added" upgrade).
 */

import { formatIssues } from '../schema-primitives';
import { SnapshotSchema } from './snapshot-invariants';
import {
  addConfiguredLeagues,
  hasLegacyChampionshipFlag,
  isSnapshotV1,
  lacksConfiguredLeagues,
  migrateV1ToV2,
  needsRecordedResults,
  needsPlayoffGames,
  needsReclassification,
  rebuildPlayoffGames,
  recordStoredResults,
  reclassify,
  renameChampionshipFlag,
} from './snapshot-migrate';
import { addGameUrls, needsGameUrls } from '../game-urls';
import type { BoxEvidence } from '../results/box-evidence';
import type { Snapshot } from '../types';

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
 * v1 (no schemaVersion) → migrateV1ToV2; a v2 written before a configured league existed →
 * addConfiguredLeagues; a v2 whose games no longer classify under the current rules or registry →
 * reclassify; one whose games the current rules record differently → recordStoredResults; one whose sections hold
 * the championship flag under its old name → renameChampionshipFlag (straight after the v1 step); one
 * written before game slugs → addGameUrls (lib/game-urls.ts, straight after the v1 step); then parseSnapshot. Used by lib/data.ts and the pipeline's readPrevious.
 */
export function loadSnapshot(raw: unknown, evidence: { box?: BoxEvidence } = {}): Snapshot {
  const upgraded = isSnapshotV1(raw) ? migrateV1ToV2(raw) : raw;
  // A section's championship flag under its name of before 2026-12-06: renamed first, so every step below (which
  // builds new sections from config) and the parse see one name.
  const v2 = hasLegacyChampionshipFlag(upgraded) ? renameChampionshipFlag(upgraded) : upgraded;
  // Slugs first, from the games as the file holds them: proxy.ts derives the same ones from the same file
  // (lib/game-aliases.ts) without the upgrades below, and the two must agree on where each old URL leads.
  const located = needsGameUrls(v2) ? addGameUrls(v2) : v2;
  const complete = lacksConfiguredLeagues(located) ? addConfiguredLeagues(located) : located;
  const classified = needsReclassification(complete) ? reclassify(complete) : complete;
  // Then, with the tags current, every final as the current rules record it (lib/results/result.ts).
  const settled = needsRecordedResults(classified, evidence.box) ? recordStoredResults(classified, evidence.box) : classified;
  // Then `playoffs.games` from the (now current) tags: lib/postseason/ccs-bracket.ts is its one derivation.
  const bracketed = needsPlayoffGames(settled) ? rebuildPlayoffGames(settled) : settled;
  // A game the steps above added (recordStoredResults lists the ledger's fixtures no feed lists that a file predates) has no slug yet.
  return parseSnapshot(needsGameUrls(bracketed) ? addGameUrls(bracketed) : bracketed);
}
