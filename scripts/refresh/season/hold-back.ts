/**
 * What becomes of a refresh whose files a check refuses. A source that posts something odd must not cost the day's
 * results, nor what the other sources posted: so the one group of files the check refuses is found, by trying without
 * each, and only that one goes back to what is committed.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { SPORT_ID } from '../../../src/catalog/sports/current';
import { changedGroups, filesOf, keep, putBack, WORDS, type Group } from './files';

/** Checks the files as they are on disk: null when they pass, or why not. */
export type Check = () => string | null;

/**
 * Whether `check` passes in the end. When it refuses this run's files, tries without each group that changed, in the
 * order given, and holds back the first it passes without; when it passes without none, holds back all of them.
 */
export function holdBackRefused(check: Check, among: readonly Group[], base: string): boolean {
  const why = check();
  if (why === null) return true;

  const changed = changedGroups(base, among);
  for (const group of changed) {
    console.log(`refused: trying without this run's ${WORDS[group]}`);
    const bringBack = keep(filesOf(group));
    putBack(base, filesOf(group));
    if (check() === null) {
      hold(group, why);
      return true;
    }
    bringBack();
  }

  for (const group of changed) {
    putBack(base, filesOf(group));
    hold(group, why);
  }
  // Without the only one was tried just now.
  return changed.length > 1 && check() === null;
}

/** Where a run notes why it held a group back, for its report (report.ts). None on a person's machine. */
const note = (group: Group) => (process.env.RUNNER_TEMP ? path.join(process.env.RUNNER_TEMP, 'held-back', `${group}.txt`) : null);

export function hold(group: Group, why: string): void {
  const file = note(group);
  if (file !== null) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `${why}\n`);
  }
  annotate('error', `Held back (${SPORT_ID} ${WORDS[group]})`, why);
}

/** Why this run held a group back, or null when it did not. */
export function heldBack(group: Group): string | null {
  const file = note(group);
  return file !== null && existsSync(file) ? readFileSync(file, 'utf8').trim() : null;
}

/** A line on the run's page. */
export function annotate(level: 'warning' | 'error', title: string, text: string): void {
  const line = text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  console.log(`::${level} title=${title}::${line}`);
}
