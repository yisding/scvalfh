/**
 * The archived editions the national club pages read (DESIGN §59): the tournaments family's own archive
 * (src/store/tournaments/archive.ts, DESIGN §58), so a club's page lists exactly the archived editions that have pages and
 * links each at the address the family gives it. That is every file of data/field-hockey/past-results/ and
 * data/field-hockey/ranking-results/, less the ones that are a live edition's own (`nitq-brighton-2027`: the registry's
 * edition wins the address, and only the live edition has pages).
 *
 * This module reads no file itself. The build's list comes from `archiveEditions()`, which is [] on the Worker and in
 * every other sport's build; the gates and tests pass the repository root to `readNationalArchive`, which reads through
 * the two readers beside this module (src/store/build-file.ts has the rules: read at build time, never imported).
 */

import { archiveEditionsOf } from '../../domain/tournaments/archive-editions';
import type { PastEdition } from '../../domain/tournaments/past-results-schema';
import { archiveEditions } from './archive';
import { readPastEditions } from './past-results';
import { readRankingEditions } from './ranking-results';

/** The archived editions with pages under `root` (a script's or test's repository root), oldest first. */
export function readNationalArchive(root: string): PastEdition[] {
  return archiveEditionsOf(readPastEditions(root), readRankingEditions(root)).map((e) => e.file);
}

let cached: readonly PastEdition[] | null = null;

/** Every archived edition with pages, oldest first: this build's, [] in another sport's build and on the Worker. */
export function nationalArchive(): readonly PastEdition[] {
  const editions = archiveEditions();
  if (editions.length === 0) return [];
  cached ??= editions.map((e) => e.file);
  return cached;
}
