/**
 * The teams a source gave nothing for, as a group's file or the snapshot records them, and the issue that says so. A run
 * stays green over them and keeps their previous rows, and one failure is most often the source's bad hour: on December
 * 29, 2026 si.com failed for 125 schools, and for none of them at the next run. A team that fails twice running needs a
 * person.
 */
import { readFileSync } from 'node:fs';

import { SPORT_ID } from '../../../src/catalog/sports/current';
import type { Snapshot } from '../../../src/model/snapshot';
import { git } from '../../lib/git';
import { codeBlock } from '../../lib/markdown';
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

/** The same of the results: a row for each team's schedule and si.com page. */
const failedFeeds = ({ sources }: Snapshot): Map<string, Read> =>
  new Map(
    sources
      .filter(({ kind, status }) => (kind === 'team-schedule' || kind === 'sblive-team-games') && (status === 'stale' || status === 'error'))
      .map(({ label, carriedFrom, error }) => [label, { fetchedAt: carriedFrom, error }]),
  );

const line = ([what, { fetchedAt, error }]: [string, Read]) => `${what}: ${error ?? 'not read'} (last read ${fetchedAt ? `${fetchedAt.slice(0, 16).replace('T', ' ')} UTC` : 'never'})`;

const failedTwice = (now: ReadonlyMap<string, Read>, before: ReadonlyMap<string, Read>) => [...now].filter(([what]) => before.has(what)).map(line);

/** A line for each team whose results failed at this run and the one before. */
export const resultsUnreadTwice = (now: Snapshot, before: Snapshot): string[] => failedTwice(failedFeeds(now), failedFeeds(before));

/**
 * After a run whose read of a group failed: a line for each team that failed at the run before as well, when the files were
 * as `base` has them. Null when the files record no failure at all: the read ended before it had written any.
 */
export function unreadTwice(group: Group, base: string): string[] | null {
  const files = filesOf(group).map((file) => ({ now: failedReads(readFileSync(file, 'utf8')), before: failedReads(git('show', `${base}:${file}`)) }));
  if (files.every(({ now }) => now.size === 0)) return null;
  return files.flatMap(({ now, before }) => failedTwice(now, before));
}

export const unreadTitleOf = (what: string) => `Data refresh could not read: ${SPORT_ID} ${what}`;

/** Of `teams`, or with null of a read that ended early. `wrote`: whether the run changed the file they are read from. */
export function unreadIssue(what: string, teams: readonly string[] | null, wrote: boolean, run: string): string {
  const said =
    teams === null
      ? `The ${SPORT_ID} refresh ended its read of the ${what} before it had written any. The site keeps showing the last ones committed.`
      : `The ${SPORT_ID} refresh could not read the ${what} of these teams, at two runs in a row. The site keeps showing what was last read of them.

${codeBlock(teams.join('\n'), 20_000)}${wrote ? '' : '\n\nThe last run changed nothing in the file, so these are the errors of the one before: either they came again, or the read ended before it wrote any. The log of its step says which.'}`;
  return `${said}

**The last run:** ${run}

What to do: docs/operations/runbook.md, “A sport's refresh”. The first refresh that reads them closes this issue.
`;
}
