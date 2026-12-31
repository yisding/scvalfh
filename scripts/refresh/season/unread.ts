/**
 * The teams a source gave nothing for, as a group's file records them. A run stays green over them and keeps their
 * previous rows, and one failure is most often the source's bad hour: on December 29, 2026 si.com failed for 125 schools,
 * and for none of them at the next run. A team that fails twice running needs a person.
 */
import { readFileSync } from 'node:fs';

import { git } from '../../lib/git';
import { filesOf, type Group } from './files';

/** How a read went, in the words the files share (src/ingest/team-files/team-scope.ts). */
interface Read {
  status?: string;
  /** When the rows on file were read. */
  fetchedAt?: string | null;
  error?: string | null;
}

/** A stats file has one read a team, on the team itself; a level's file has one a source, or the league's own page. */
interface GroupFile {
  league?: Read;
  teams: readonly (Read & { name: string; maxpreps?: Read; sblive?: Read })[];
}

function failedReads(text: string): Map<string, Read> {
  const { league, teams } = JSON.parse(text) as GroupFile;
  const reads: [string, Read | undefined][] = [
    ['the league’s page', league],
    ...teams.flatMap((team): [string, Read | undefined][] => [
      [`${team.name}, MaxPreps`, team.maxpreps ?? team],
      [`${team.name}, si.com`, team.sblive],
    ]),
  ];
  return new Map(reads.filter((entry): entry is [string, Read] => entry[1]?.status === 'error' || entry[1]?.status === 'carried-forward'));
}

const line = ([what, { fetchedAt, error }]: [string, Read]) => `${what}: ${error ?? 'not read'} (last read ${fetchedAt ? `${fetchedAt.slice(0, 16).replace('T', ' ')} UTC` : 'never'})`;

/**
 * After a run whose read of a group failed: a line for each team that failed at the run before as well, when the files were
 * as `base` has them. Null when the files record no failure at all: the read ended before it had written any.
 */
export function unreadTwice(group: Group, base: string): string[] | null {
  const files = filesOf(group).map((file) => ({ now: failedReads(readFileSync(file, 'utf8')), before: failedReads(git('show', `${base}:${file}`)) }));
  if (files.every(({ now }) => now.size === 0)) return null;
  return files.flatMap(({ now, before }) => [...now].filter(([what]) => before.has(what)).map(line));
}
