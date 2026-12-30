/**
 * The files a sport's refresh writes, in the groups they are committed or held back in, and what git says of them.
 *
 * Every function that compares takes the commit to compare the files on disk with: HEAD while a run has committed
 * nothing, and the commit under the run's own once it has.
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { DATA_DIR } from '../../../src/catalog/sports/current';
import { SECOND_LEVEL } from '../../../src/site/words/level-words';
import { git } from '../../lib/git';

/**
 * What a refresh reads beside the results. Each is committed whole or, when a test refuses it, held back whole. In the
 * order they are suspected: without either of the last two, the registry has to be built again to find out.
 */
export const GROUPS = ['jv', 'freshman', 'stats', 'rosters'] as const;
export type Group = (typeof GROUPS)[number];

/** A group in a sentence. */
export const WORDS: Readonly<Record<Group, string>> = {
  jv: `${SECOND_LEVEL.short} games`,
  freshman: 'freshman games',
  stats: 'player stats',
  rosters: 'rosters',
};

const FILES: Readonly<Record<Group, readonly string[]>> = {
  jv: ['jv.json'],
  freshman: ['freshman.json'],
  stats: ['player-stats.json'],
  rosters: ['rosters.json', 'jv-rosters.json', 'freshman-rosters.json'],
};

/** The groups the player registry is built from: a stat line can name a player no roster lists. */
export const REGISTRY_GROUPS: readonly Group[] = ['rosters', 'stats'];

/** Curated by hand, and what decides who is who in the registry. No refresh writes it. */
export const IDENTITY_FILE = 'data/player-identity.json';

/** The files the repository holds of those named. No sport has every file. */
const tracked = (...paths: string[]) => git('ls-files', '-z', '--', ...paths).split('\0').filter(Boolean);

export const filesOf = (group: Group): string[] => tracked(...FILES[group].map((file) => `${DATA_DIR}/${file}`));

/** The registry, and the lists `build-players` writes from it for the pages. */
const registryFiles = () => tracked('data/players.json', 'data/*/player-index.json', 'data/*/club-player-index.json', 'data/*/team-rosters.json');

/**
 * What a person files by player. A rebuild re-keys them: an ID the registry retired becomes the one that stayed, and a
 * name takes the roster's spelling. They go with the registry, or its records would point at no one.
 */
export const filedByPerson = () => tracked('data/player-accounts.json', 'data/commitments.json', 'data/*/clubs.json', 'data/*/club-people.json');

/** All that `build-players` may write. */
export const builtFiles = (): string[] => [...registryFiles(), ...filedByPerson()];

export const differs = (base: string, files: readonly string[]): boolean => files.length > 0 && git('diff', '--name-only', base, '--', ...files) !== '';

export const changedGroups = (base: string, among: readonly Group[] = GROUPS): Group[] => among.filter((group) => differs(base, filesOf(group)));

/** Puts files back as `base` has them. */
export function putBack(base: string, files: readonly string[]): void {
  if (files.length > 0) git('checkout', '--quiet', base, '--', ...files);
}

/** Keeps files as they are on disk now, and returns what puts them there again. */
export function keep(files: readonly string[]): () => void {
  const kept = files.map((file) => [file, readFileSync(file)] as const);
  return () => {
    for (const [file, bytes] of kept) writeFileSync(file, bytes);
  };
}
