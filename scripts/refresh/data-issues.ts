/**
 * What a refresh read that needs a person, one issue each: an official schedule revised upstream (a stale
 * `official-revision-check` source row), and a league frozen in this run AND the previous one, with the published reasons.
 *
 *   GH_TOKEN=… pnpm exec tsx scripts/refresh/data-issues.ts     after the fetch, before the commit
 *
 * Compares the results just read with the committed ones. No committed ones count as no league frozen before.
 */

import { readFileSync } from 'node:fs';

import { plural } from '../../src/core/words';
import type { SnapshotMeta } from '../../src/ingest/pipeline/contract';
import { TIME_ZONE } from '../../src/core/time-zone';
import { loadSnapshot } from '../../src/domain/snapshot/snapshot-load';
import type { Snapshot } from '../../src/model/snapshot';
import { runCliIfMain } from '../lib/cli';
import { git } from '../lib/git';
import { writeIssue } from '../lib/issues';
import { DATA_DIR } from '../../src/catalog/sports/current';

export interface DataIssue {
  title: string;
  body: string;
}

/** What is read of the previous run's meta: its league states. */
export type PreviousMeta = { leagues: ReadonlyArray<Pick<SnapshotMeta['leagues'][number], 'id' | 'state'>> };

export function buildDataIssues(
  snapshot: Snapshot,
  meta: Pick<SnapshotMeta, 'fetchedAt'>,
  prevMeta: PreviousMeta | null,
): DataIssue[] {
  const leagues = new Map(snapshot.season.leagues.map((l) => [l.id, l]));
  const out: DataIssue[] = [];

  for (const row of snapshot.sources) {
    if (row.kind !== 'official-revision-check' || row.status !== 'stale') continue;
    const league = row.scope?.league === undefined ? undefined : leagues.get(row.scope.league);
    if (!league) continue;
    // A one-division league's schedule is the league's; only a split league names the division.
    const division = league.divisions.length > 1
      ? league.divisions.find((d) => d.id === row.scope?.division)
      : undefined;
    out.push({
      title: `Official schedule revised: ${league.shortName}${division ? ` ${division.label}` : ''}`,
      body: `${row.error ?? 'The upstream document changed after our bundled copy.'}\n\nChecked: ${row.url}\nRun: ${meta.fetchedAt}`,
    });
  }

  const prevFrozen = new Set((prevMeta?.leagues ?? []).filter((l) => l.state === 'frozen').map((l) => l.id));
  for (const h of snapshot.leagueHealth) {
    if (h.state !== 'frozen' || !prevFrozen.has(h.leagueId)) continue;
    const name = leagues.get(h.leagueId)?.shortName ?? h.leagueId;
    const since = h.lastFreshAt ? frozenSince(h.lastFreshAt) : 'the start of the season';
    out.push({
      title: `${name} frozen since ${since}`,
      body: `${h.reasons.join('\n\n') || 'Frozen.'}\n\nRun: ${meta.fetchedAt}`,
    });
  }
  return out;
}

/**
 * The frozen-league title's stamp, e.g. "Oct 1, 8:00 PM" in Pacific time. The title is the key an
 * open issue is found by, so it keeps the exact format the issues have always
 * been opened with, not src/core/dates's formatStamp: a new format would miss every issue already open
 * and open a duplicate beside it.
 */
function frozenSince(lastFreshAt: string): string {
  return new Date(lastFreshAt).toLocaleString('en-US', {
    timeZone: TIME_ZONE,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** The league states of a meta file's text, or null when it is unreadable or has none. */
export function readPreviousMeta(text: string): PreviousMeta | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const leagues = (raw as { leagues?: unknown } | null)?.leagues;
  return Array.isArray(leagues) ? { leagues: leagues as PreviousMeta['leagues'] } : null;
}

export function main(): number {
  const metaFile = `${DATA_DIR}/snapshot.meta.json`;
  const committed = git('ls-files', '--', metaFile) ? git('show', `HEAD:${metaFile}`) : '';
  const snapshot = loadSnapshot(JSON.parse(readFileSync(`${DATA_DIR}/snapshot.json`, 'utf8')));
  const meta = JSON.parse(readFileSync(metaFile, 'utf8')) as SnapshotMeta;
  const issues = buildDataIssues(snapshot, meta, readPreviousMeta(committed));
  for (const { title, body } of issues) writeIssue(title, body);
  console.log(`${plural(issues.length, 'issue')} opened or updated`);
  return 0;
}

runCliIfMain(import.meta.url, main);
