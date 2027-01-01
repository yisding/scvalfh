/**
 * What the results say that needs a person, an issue for each as long as it lasts: an official schedule revised upstream,
 * a league frozen at two runs in a row, and the teams whose results could not be read at two runs in a row. A single bad
 * run opens neither of the last two: it is most often the source's bad hour.
 *
 *   SCVAL_SPORT=soccer tsx scripts/refresh/data-issues.ts     after the fetch, before the commit
 *
 * Compares the results just read with the committed ones.
 */
import { readFileSync } from 'node:fs';

import { DATA_DIR, SPORT_ID } from '../../src/catalog/sports/current';
import { formatStamp } from '../../src/core/dates';
import { loadSnapshot } from '../../src/domain/snapshot/snapshot-load';
import type { Snapshot } from '../../src/model/snapshot';
import { runCliIfMain } from '../lib/cli';
import { git } from '../lib/git';
import { closeIssue, openTitles, writeIssue } from '../lib/issues';
import { differs } from './season/files';
import { resultsUnreadTwice, unreadIssue, unreadTitleOf } from './season/unread';

/** One thing looked at: what its issue says, or null when it is as it should be and has none. */
export interface DataState {
  title: string;
  body: string | null;
}

const issueOf = (said: string, run: string) => `${said}

**The last run:** ${run}

What to do: docs/operations/runbook.md, “A sport's refresh”. The first refresh that finds it over closes this issue.
`;

function revisedSchedules({ sources, season }: Snapshot, run: string): DataState[] {
  // A league can have two checks under one title: of its schedule, and of the page where it posts changes.
  const checks = Map.groupBy(sources.filter(({ kind }) => kind === 'official-revision-check'), ({ scope }) => {
    const league = season.leagues.find(({ id }) => id === scope?.league);
    // A one-division league's schedule is the league's; only a split league names the division.
    const division = league && league.divisions.length > 1 ? league.divisions.find(({ id }) => id === scope?.division) : undefined;
    return `Official schedule revised: ${[SPORT_ID, league?.shortName, division?.label].filter(Boolean).join(' ')}`;
  });
  return [...checks].flatMap(([title, rows]): DataState[] => {
    const revised = rows.filter(({ status }) => status === 'stale').map(({ error, url }) => `${error ?? 'The upstream document changed after our copy.'}\n\nChecked: ${url}`);
    if (revised.length > 0) return [{ title, body: issueOf(revised.join('\n\n'), run) }];
    // One that failed or was not made cannot say that it is over.
    return rows.every(({ status }) => status === 'ok') ? [{ title, body: null }] : [];
  });
}

function frozenLeagues(now: Snapshot, before: Snapshot, run: string): DataState[] {
  const frozenBefore = new Set(before.leagueHealth.filter(({ state }) => state === 'frozen').map(({ leagueId }) => leagueId));
  return now.leagueHealth.map(({ leagueId, state, lastFreshAt, reasons }) => {
    const name = now.season.leagues.find(({ id }) => id === leagueId)?.shortName ?? leagueId;
    const shown = lastFreshAt ? `The site shows ${name} as of ${formatStamp(lastFreshAt)}.` : `The site has shown nothing of ${name} this season.`;
    return {
      title: `League frozen: ${SPORT_ID} ${name}`,
      body: state === 'frozen' && frozenBefore.has(leagueId) ? issueOf([shown, ...reasons].join('\n\n'), run) : null,
    };
  });
}

export function dataStates(now: Snapshot, before: Snapshot, run: string): DataState[] {
  const unread = resultsUnreadTwice(now, before);
  return [
    ...revisedSchedules(now, run),
    ...frozenLeagues(now, before, run),
    { title: unreadTitleOf('results'), body: unread.length > 0 ? unreadIssue('results', unread, true, run) : null },
  ];
}

export function main(): number {
  const { FLAGS = '', RUN_URL = 'this run' } = process.env;
  const file = `${DATA_DIR}/snapshot.json`;
  // A run of some leagues carries the others frozen, and one out of season reads nothing.
  if (FLAGS.includes('--leagues') || !differs('HEAD', [file])) return 0;

  const states = dataStates(loadSnapshot(JSON.parse(readFileSync(file, 'utf8'))), loadSnapshot(JSON.parse(git('show', `HEAD:${file}`))), RUN_URL);
  const open = openTitles();
  for (const { title, body } of states) {
    if (body !== null) writeIssue(title, body);
    else if (open.has(title)) closeIssue(title, `No longer so: ${RUN_URL}.`);
  }
  return 0;
}

runCliIfMain(import.meta.url, main);
