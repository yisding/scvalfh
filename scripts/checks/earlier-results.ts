/**
 * Puts one tournament's results back to an earlier state, for check-kept-pages.yml to build the site with: the event
 * whose results changed last, as they were at its oldest version among the last commits that differs in results alone, so
 * the two builds have one key (keptPagesKey). Real results of the site's own, so every rule of the data holds for them; only
 * the time they were read is today's.
 *
 * Changes the file, commits nothing, and prints which event it took. Exits 1 when no version will do.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

import { loadFestival } from '../../src/domain/tournaments/event-file-schema';
import { loadNitqSeason } from '../../src/domain/tournaments/nitq-schema';
import { RESULTS } from '../bundler/build-id';
import { type EventFile, eventsOf, RESULTS_FILES, sharedFacts } from '../bundler/kept-pages';
import { runCliIfMain } from '../lib/cli';

/** How many commits back to look: about two game days. */
const COMMITS = 60;

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const isSeason = (file: string) => file.endsWith('/nitq.json');

/** `now` with one event as it was; the file's own shape kept. */
const withEvent = (file: string, now: unknown, key: string, event: EventFile): unknown =>
  isSeason(file) ? { ...(now as object), sites: { ...(now as { sites: object }).sites, [key.slice('nitq/'.length)]: event } } : event;

/** What the build ID and the key take of a results file. */
const facts = (file: string, json: unknown): string => JSON.stringify([RESULTS.find(([pattern]) => pattern.test(file))![1](json as never), sharedFacts(eventsOf(file, json))]);

/** Each event of a results file as it was at a commit; none where the file was not there yet, or had another shape. */
function eventsAt(commit: string, file: string): Map<string, EventFile> {
  try {
    return new Map(eventsOf(file, JSON.parse(git('show', `${commit}:${file}`))));
  } catch {
    return new Map();
  }
}

/** The file today with one event as it was, or null: the same results, other facts, or one the site no longer reads. */
export function putBack(file: string, now: unknown, key: string, event: EventFile | undefined): unknown {
  const today = eventsOf(file, now).find(([k]) => k === key)?.[1];
  if (!event || !today) return null;
  const earlier = { ...event, fetchedAt: today.fetchedAt };
  if (JSON.stringify(today) === JSON.stringify(earlier)) return null;
  try {
    const json = withEvent(file, now, key, earlier);
    if (facts(file, json) !== facts(file, now)) return null;
    if (isSeason(file)) loadNitqSeason(json);
    else loadFestival(json);
    return json;
  } catch {
    return null;
  }
}

export function main(): number {
  const now = new Map(RESULTS_FILES.map((file) => [file, JSON.parse(readFileSync(file, 'utf8')) as unknown]));
  const commits = git('log', `-${COMMITS}`, '--format=%H', '--', ...RESULTS_FILES).split('\n').filter(Boolean);
  for (const [i, commit] of commits.entries()) {
    for (const file of RESULTS_FILES) {
      for (const [key, event] of eventsAt(commit, file)) {
        let json = putBack(file, now.get(file), key, event);
        if (json === null) continue;
        // This event's results changed last. The further back, the more of its pages differ.
        let at = commit;
        for (const older of commits.slice(i + 1)) {
          const before = putBack(file, now.get(file), key, eventsAt(older, file).get(key));
          if (before === null) break;
          [json, at] = [before, older];
        }
        writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
        console.log(`${key} as it was at ${at.slice(0, 8)}`);
        return 0;
      }
    }
  }
  throw new Error(`no results of the last ${COMMITS} commits differ from today's in results alone`);
}

runCliIfMain(import.meta.url, main);
