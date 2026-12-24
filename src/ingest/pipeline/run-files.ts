/**
 * The files beside a run: the previous snapshot and its claims file, read before it; snapshot.json, snapshot.meta.json
 * and claims.json, written after it, in that order; and the player-stats file whose box scores the results stage reads.
 * The steps themselves touch no file. Held by tests/ingest/claims/run-files.test.ts and
 * tests/ingest/pipeline/run.test.ts.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { DATA_DIR, SPORT_ID } from '../../catalog/sports/current';
import { SEASON_YEAR } from '../../catalog/sports/current-season';
import { stableStringify } from '../../core/stable-json';
import { boxEvidenceFrom, type BoxEvidence } from '../../domain/results/box-evidence';
import { loadSnapshot } from '../../domain/snapshot/snapshot-load';
import type { Game } from '../../model/game';
import type { Snapshot } from '../../model/snapshot';
import { claimsFileText, claimsPathOf, readClaimsFile } from '../claims/file';
import type { ClaimsFile } from '../claims/types';
import { CONSOLE_SINK, type LogSink } from './context';
import { RunAbort, type PipelineResult } from './contract';

/** The box-score evidence of this sport's player-stats file, or undefined when it is missing or unreadable. */
export function boxEvidenceOnDisk(): BoxEvidence | undefined {
  try {
    return boxEvidenceFrom(JSON.parse(readFileSync(path.join(process.cwd(), DATA_DIR, 'player-stats.json'), 'utf8')) as unknown);
  } catch {
    return undefined;
  }
}

/**
 * The previous snapshot at `file` through loadSnapshot (an older file brought up to the current config).
 *
 * null, and the run starts from nothing, when there is no file, or when the file is another season's: the first run
 * after the season object changes (src/catalog/sports/<sport>.ts `year`) finds the finished season's snapshot there, and none
 * of it is this season's to carry or to compare with.
 *
 * A file of this season that cannot be loaded stops the run (RunAbort, so nothing is written and the file stays): a
 * run without it would carry no league forward when a source fails and could not see a final that went missing, and
 * would publish the result as if nothing were wrong. `--discard-previous` (`discard`) starts from nothing instead,
 * for a file known to be beyond repair.
 */
export function readPrevious(file: string, sink: LogSink = CONSOLE_SINK, discard = false): Snapshot | null {
  if (!existsSync(file)) return null;
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as unknown;
    const year = (raw as { season?: { year?: unknown } } | null)?.season?.year;
    if (typeof year === 'string' && year !== SEASON_YEAR) {
      sink.log(`previous: ${file} is the ${year} season's and this run is ${SEASON_YEAR}'s, so it starts from nothing`);
      return null;
    }
    return loadSnapshot(raw);
  } catch (err) {
    const why = (err as Error).message.split('\n')[0];
    if (discard) {
      sink.warn(`WARN previous snapshot ${file} could not be loaded and --discard-previous was given, so nothing is carried: ${why}`);
      return null;
    }
    throw new RunAbort(
      `previous snapshot ${file} could not be loaded: ${why}. Without it the run would carry nothing forward and could not tell a result that went missing. Repair the file, or pass --discard-previous to start from nothing.`,
    );
  }
}

/**
 * The claims file beside the previous snapshot when it was written by the same run for the same sport (its
 * fetchedAt and sport match), else undefined: the context then seeds the claims from the snapshot.
 */
export function previousClaims(file: string | null, previous: Snapshot, sink: LogSink): ClaimsFile | undefined {
  const rel = (p: string) => path.relative(process.cwd(), p);
  const claims = file ? readClaimsFile(file, (line) => sink.warn(line)) : null;
  if (claims && claims.fetchedAt === previous.fetchedAt && claims.sport === SPORT_ID) return claims;
  if (file && claims) sink.log(`claims: ${rel(file)} does not match the previous snapshot; seeded from it`);
  else sink.log(`claims: no claims file beside the previous snapshot; seeded from it`);
  return undefined;
}

/**
 * The stored games of the other levels, in the files beside the snapshot at `out` (jv.json and, where the build has one,
 * freshman.json); null with no JV file there, as beside a run written outside data/.
 */
export function levelGamesBeside(out: string): Game[] | null {
  const gamesOf = (name: string): Game[] | null => {
    const file = path.join(path.dirname(out), name);
    return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as { games: Game[] }).games : null;
  };
  const jv = gamesOf('jv.json');
  return jv && [...jv, ...(gamesOf('freshman.json') ?? [])];
}

export function metaPathOf(out: string): string {
  return out.replace(/\.json$/, '') + '.meta.json';
}

/**
 * Writes snapshot.json, snapshot.meta.json and the claims file beside them (stable, key-sorted JSON), in that
 * order. Returns the meta path.
 */
export function writeOutputs(out: string, result: PipelineResult): string {
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, stableStringify(result.snapshot), 'utf8');
  const metaPath = metaPathOf(out);
  writeFileSync(metaPath, stableStringify(result.meta), 'utf8');
  writeFileSync(claimsPathOf(out), claimsFileText(result.claims), 'utf8');
  return metaPath;
}
