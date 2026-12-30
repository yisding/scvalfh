/**
 * Whether the copy of the volleyball league's rosters on disk may be committed over the one that is. It must differ in more
 * than its dates, no league may have answered short, and the whole suite must pass with it.
 *
 * Ties in clubs.json cite these rosters. A citation the new copy no longer backs is stored in it first, so that a player who
 * moved is a line for a person to read (report.ts) and not a failed test.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { validateData } from '../../../src/core/schema-primitives';
import { ClubRostersFileSchema } from '../../../src/ingest/club-rosters/club-rosters';
import { verdictOn, type Verdict } from '../../../src/ingest/club-rosters/club-rosters-change';
import { run } from '../../lib/command';
import { git } from '../../lib/git';

export type { Verdict };
export const COPY = 'data/volleyball/club-rosters.json';

/** Twice what the suite takes on GitHub's runners. */
export const SUITE_MINUTES = 25;

const read = (text: string) => validateData('club-rosters', ClubRostersFileSchema, JSON.parse(text));

/** Judges the copy against the one at `base`, with everything else as it is on disk. */
export function judge(base: string): Verdict {
  const unstored = run('pnpm', ['moved-club-ties:volleyball', '--write'], /./, 'the citations it no longer backs could not be stored');
  if (unstored !== null) return { kind: 'refused', line: unstored };

  const verdict = verdictOn(read(git('show', `${base}:${COPY}`)), read(readFileSync(COPY, 'utf8')));
  if (verdict.kind !== 'changed') return verdict;

  const failed = run('pnpm', ['test'], /^ *(FAIL|×) |^ *(Test Files|Tests) /, 'the whole suite fails with it', SUITE_MINUTES);
  return failed === null ? verdict : { kind: 'refused', line: failed };
}

/** Where a run keeps its verdict for the report. Nowhere on a person's machine. */
const note = () => (process.env.RUNNER_TEMP ? path.join(process.env.RUNNER_TEMP, 'club-rosters-verdict.json') : null);

export function noteVerdict(verdict: Verdict): void {
  console.log(`${verdict.kind}: ${verdict.line}`);
  const file = note();
  if (file !== null) writeFileSync(file, JSON.stringify(verdict));
}

/** The verdict of this run, or null when it ended before one. */
export function notedVerdict(): Verdict | null {
  const file = note();
  return file !== null && existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Verdict) : null;
}
