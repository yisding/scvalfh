/**
 * The watch: while a tournament is played, asks TourneyMachine every minute whether its scores have changed, some 30 bytes
 * a tournament, and starts its refresh when they have. So a score waits a minute at most, not for the next of the
 * workflow's ten-minute lines. It reads no score and writes no file: the refresh does what it always did.
 *
 * watch-tournaments.yml runs it, and the refresh timer keeps that running (workers/refresh-timer/). It ends when no
 * tournament is played any more, or before GitHub would end it, and the timer then starts the next.
 * docs/operations/refreshes.md, "The timer".
 *
 *   GH_TOKEN=… tsx scripts/refresh/watch-tournaments.ts
 */

import { setTimeout as wait } from 'node:timers/promises';

import { BRANCH, each, github, runsSince, start } from '../../workers/refresh-timer/github';
import { isPlaying, TIMED_REFRESHES, type TimedRefresh } from '../../workers/refresh-timer/schedule';
import { runCliIfMain } from '../lib/cli';
import { changeTitle, committedTournaments, isOn, lastUpdatedUrl } from './tournament-versions';

const MINUTE = 60_000;

/** How long one watch lasts at most: a job of GitHub's may last six hours. */
export const WATCH_MINUTES = 5 * 60;

/** How many looks may fail one after another before the watch does, so that someone hears of it. */
export const FAILED_LOOKS = 30;

/**
 * How long one version of a tournament is taken as read once a run was started for it. A run can bring nothing (a cached
 * copy of the feed older than the version, a version with no new score), and is then made again, but no sooner.
 */
const RETRY_MINUTES = 10;

/** How far back a run may have been created and still be under way: its jobs' time limits, and a wait behind another. */
const LONGEST_RUN_MINUTES = 60;

/** TourneyMachine's stamp of a tournament, or null when it cannot be read: the lines still start a run then. */
async function upstreamVersion(id: string): Promise<string | null> {
  try {
    const res = await fetch(lastUpdatedUrl(id), {
      headers: { 'User-Agent': 'scvalfh/1.0 (NorCal girls field hockey scoreboard; unofficial fan site; +https://github.com/yisding/scvalfh; tournament watch)' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`TourneyMachine answered ${res.status}`);
    const version: unknown = await res.json();
    if (typeof version !== 'string' || version === '') throw new Error('TourneyMachine answered no version');
    return version;
  } catch (e) {
    console.warn(`${id}: could not read its version: ${String(e)}`);
    return null;
  }
}

/** Starts a run when the scores of a tournament being played have changed since the committed file was read. */
async function startChanged(refresh: TimedRefresh, now: number, token: string): Promise<void> {
  const { workflow, inputs, watch } = refresh;
  if (!watch || !isPlaying(refresh, now)) return;
  const file = await github(`contents/${watch}?ref=${BRANCH}`, token, { accept: 'application/vnd.github.raw' });
  const played = committedTournaments(await file.text()).filter((t) => isOn(t, now));
  const versions = await Promise.all(played.map(async (t) => ({ committed: t.version, now: await upstreamVersion(t.id) })));
  const changed = versions.flatMap((v) => (v.now !== null && v.now !== v.committed ? [v.now] : []));
  if (changed.length === 0) return;
  const change = changeTitle(changed);
  const runs = await runsSince(workflow, new Date(now - LONGEST_RUN_MINUTES * MINUTE), token);
  // One under way may be reading it already; the next look compares again.
  if (runs.some((run) => run.status !== 'completed')) return;
  // Version by version: a run that could read only some of the qualifiers' sites leaves the others changed.
  const recent = runs.filter((run) => Date.parse(run.created_at) >= now - RETRY_MINUTES * MINUTE);
  if (changed.every((v) => recent.some((run) => run.display_title.includes(changeTitle([v]))))) return;
  await start(workflow, { ...inputs, change }, token);
  console.log(`${new Date(now).toISOString().slice(0, 16)} ${workflow}: ${change}, started`);
}

/** One look at every tournament being played. One that fails does not stop the others. */
export const look = (now: number, token: string): Promise<void> => each(TIMED_REFRESHES, (r) => startChanged(r, now, token));

export async function main(): Promise<number> {
  const token = process.env.GH_TOKEN;
  if (!token) throw new Error('GH_TOKEN is not set');
  const end = Date.now() + WATCH_MINUTES * MINUTE;
  let failed = 0;
  for (let now = Date.now(); now < end; now = Date.now()) {
    if (!TIMED_REFRESHES.some((r) => isPlaying(r, now))) {
      console.log('no tournament is being played');
      return 0;
    }
    try {
      await look(now, token);
      failed = 0;
    } catch (e) {
      console.warn(String(e));
      if (++failed === FAILED_LOOKS) throw new Error(`${FAILED_LOOKS} looks failed one after another`, { cause: e });
    }
    await wait(Math.max(0, now + MINUTE - Date.now()));
  }
  console.log(`${WATCH_MINUTES / 60} hours are up: the timer starts the next watch`);
  return 0;
}

runCliIfMain(import.meta.url, main);
