/**
 * The archived editions the national club pages read (DESIGN §59): every file of data/field-hockey/past-results/ and
 * data/field-hockey/ranking-results/ (the same schema, lib/past-results/schema.ts), less the ones that are a live
 * edition's own (`nitq-brighton-2027`: lib/tournaments/registry.ts names it, and only the live edition has pages).
 *
 * READ AT BUILD TIME, NEVER IMPORTED, as lib/past-results/past-results.ts reads its folder (its header has the rules):
 * node:fs from the project folder on the first call, inside a render, `generateStaticParams`, `generateMetadata` or the
 * sitemap; [] on the Worker and in every other sport's build (the literal `process.env.SCVAL_SPORT`, which the bundler
 * folds). Each file is validated against the schema; a bad one throws, so the build fails.
 *
 * `archiveEditionPath` and `archiveDivisionPath` are this module's stand-ins for the archive's own addresses under
 * /tournaments (DESIGN §58, written in parallel): MERGE NOTE, swap them for the archive module's helpers.
 *
 * No lib/data or lib/sources import (tests/data-boundary.test.ts, tests/build-only-boundary.test.ts).
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { validateData } from '../data-file';
import { onWorker } from '../on-worker';
import { PastEditionSchema, type PastDivision, type PastEdition } from '../past-results/schema';
import { editionOfArchiveId, editionPath, TOURNAMENT_SERIES } from '../tournaments/registry';

/** The folders read, relative to the project root, in this order. */
export const NATIONAL_ARCHIVE_DIRS = ['data/field-hockey/past-results', 'data/field-hockey/ranking-results'] as const;

/** Whether an archived edition has pages of its own: not when it is a live edition's (only the live one has pages). */
export function archiveEditionHasPages(e: Pick<PastEdition, 'id'>): boolean {
  return editionOfArchiveId(e.id) === undefined;
}

/** One file of a folder, validated, its file name its id. */
function readEdition(dir: string, f: string, text: string): PastEdition {
  const e = validateData('national-archive', PastEditionSchema, JSON.parse(text) as unknown);
  if (`${e.id}.json` !== f) throw new Error(`national-archive: ${dir}/${f} holds edition ${e.id}`);
  return e;
}

const jsonFiles = (folder: string, dir: string, root: string): string[] => {
  if (!existsSync(folder)) {
    throw new Error(`lib/national-clubs/archive.ts: cannot read ${dir}/ under ${root}. The archive is read at build time only, from the project folder.`);
  }
  return readdirSync(folder)
    .filter((n) => n.endsWith('.json'))
    .sort();
};

/**
 * The files under `root`, validated, ids unique, oldest first; a live edition's own file left out. Each folder is read
 * by its own literal path, as lib/past-results/past-results.ts reads its one, so the bundler's file trace stays inside
 * the two folders (a path built from a list matched every file of the project).
 */
export function readNationalArchive(root: string): PastEdition[] {
  const past = path.join(root, 'data/field-hockey/past-results');
  const ranking = path.join(root, 'data/field-hockey/ranking-results');
  const all = [
    ...jsonFiles(past, NATIONAL_ARCHIVE_DIRS[0], root).map((f) => readEdition(NATIONAL_ARCHIVE_DIRS[0], f, readFileSync(path.join(past, f), 'utf8'))),
    ...jsonFiles(ranking, NATIONAL_ARCHIVE_DIRS[1], root).map((f) => readEdition(NATIONAL_ARCHIVE_DIRS[1], f, readFileSync(path.join(ranking, f), 'utf8'))),
  ];
  const ids = new Set<string>();
  for (const e of all) {
    if (ids.has(e.id)) throw new Error(`national-archive: two editions are ${e.id}`);
    ids.add(e.id);
  }
  return all.filter(archiveEditionHasPages).sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
}

let cached: readonly PastEdition[] | null = null;

/** Every archived edition with pages, oldest first: read on the first call, [] in another sport's build and on the Worker. */
export function nationalArchive(): readonly PastEdition[] {
  if ((process.env.SCVAL_SPORT || 'field-hockey') !== 'field-hockey' || onWorker()) return [];
  cached ??= readNationalArchive(process.cwd());
  return cached;
}

// ---------------------------------------------------------------- addresses (MERGE NOTE: swap for DESIGN §58's)

/**
 * An archived edition's address: /tournaments/<series>/<edition>, `<edition>` the id without its `<series>-` prefix,
 * the series under its URL name where the registry gives one ('national-hockey-festival' is 'festival').
 */
export function archiveEditionPath(e: Pick<PastEdition, 'id' | 'series'>): string {
  const urlSeries = TOURNAMENT_SERIES.find((s) => s.archiveSeries === e.series)?.slug ?? e.series;
  const edition = e.id.startsWith(`${e.series}-`) ? e.id.slice(e.series.length + 1) : e.id;
  return editionPath(urlSeries, edition);
}

/** An archived division's address; a team's row on it is `#t-<team key>`. */
export function archiveDivisionPath(e: Pick<PastEdition, 'id' | 'series'>, d: Pick<PastDivision, 'slug'>): string {
  return `${archiveEditionPath(e)}/${d.slug}`;
}
