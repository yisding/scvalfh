/**
 * The archived editions the national club pages read (DESIGN §59): the tournaments family's own archive
 * (lib/tournaments/archive.ts, DESIGN §58), so a club's page lists exactly the archived editions that have pages and
 * links each at the address the family gives it. That is every file of data/field-hockey/past-results/ and
 * data/field-hockey/ranking-results/, less the ones that are a live edition's own (`nitq-brighton-2027`: the registry's
 * edition wins the address, and only the live edition has pages).
 *
 * This module reads no file itself. The build's list comes from `archiveEditions()`, which is [] on the Worker and in
 * every other sport's build; the gates and tests pass the repository root to `readNationalArchive`, which reads through
 * lib/past-results' two readers (their headers have the rules: read at build time, never imported).
 *
 * No lib/data or lib/sources import (tests/data-boundary.test.ts, tests/build-only-boundary.test.ts).
 */

import { readPastEditions } from '../past-results/past-results';
import { readRankingEditions } from '../past-results/ranking-results';
import type { PastDivision, PastEdition } from '../past-results/schema';
import { archiveEditions, archiveEditionsOf } from '../tournaments/archive';
import { archiveAddress } from '../tournaments/registry';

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

/** An archived edition's address: /tournaments/<series>/<edition>, where lib/tournaments/registry.ts puts its file. */
export function archiveEditionPath(e: Pick<PastEdition, 'id' | 'series'>): string {
  return archiveAddress(e).path;
}

/** An archived division's address; a team's row on it is `#t-<team key>`. */
export function archiveDivisionPath(e: Pick<PastEdition, 'id' | 'series'>, d: Pick<PastDivision, 'slug'>): string {
  return `${archiveEditionPath(e)}/${d.slug}`;
}
