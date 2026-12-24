/**
 * Reading a snapshot: `loadSnapshot` is the one entry point for a file from disk. It brings a file written before a
 * later change up to date (./snapshot-migrate.ts) and then holds it to the contract (./snapshot-invariants.ts).
 */

import { formatIssues } from '../../core/schema-primitives';
import type { Snapshot } from '../../model/snapshot';
import { SnapshotSchema } from './snapshot-invariants';
import { migrateSnapshot, type MigrationEvidence } from './snapshot-migrate';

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
 * A file from disk, upgraded and parsed: the site's (src/store/season/snapshot.ts) and the pipeline's `readPrevious`.
 */
export function loadSnapshot(raw: unknown, evidence: MigrationEvidence = {}): Snapshot {
  return parseSnapshot(migrateSnapshot(raw, evidence));
}
