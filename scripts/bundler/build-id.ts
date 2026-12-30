/**
 * The build ID (next.config.ts generateBuildId): the same for two builds that differ only in what a refresh brings.
 *
 * vinext writes the build's ID, and a token made from it, into every prerendered page. With a random ID, the default,
 * every page of every build is a new file, and a deploy uploads the files Cloudflare does not have: over 7,000 for each
 * site, once or twice a day in season and every few minutes while a tournament is on, for scores that are on a part of
 * them.
 *
 * What the ID is for sets what it is made from. A page left open across a deploy keeps its scripts and the layouts it
 * is in, and takes only the next page, for as long as the new build has the same ID; with another ID it loads the next
 * page in full. So the ID must differ when a script does, or anything a layout shows. It is made from every file the
 * site is built from (site-paths.mjs), but for:
 * - public/, whose files keep their own addresses;
 * - the RESULTS and the SEASON files, which refreshes write. Of these it takes only what the layouts read. Another score
 *   leaves the ID as it was.
 *
 * The root layout says that the snapshot is old, with its time, when it is: then the ID takes all of the snapshot.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { isStale } from '../../src/site/layout/stale';
import { dataFolder, isBuiltFrom, type SiteSport } from './site-paths.mjs';

interface EventFile {
  tournament: unknown;
  teams: { slug: string }[];
}
/** The dates (src/site/shell/RootShell.tsx) and the teams (the event's layout, EventLayout.tsx) of one event's file. */
const eventFacts = (e: EventFile) => [e.tournament, e.teams.map((t) => t.slug)];

/**
 * The files a refresh writes results to while an event is on, each with what a layout reads of it. A layout that comes
 * to read more needs it added here, or a page left open goes on showing the old (tests/operations/build-id.test.ts).
 */
export const RESULTS: readonly (readonly [file: RegExp, layoutFacts: (json: never) => unknown])[] = [
  [/^data\/field-hockey\/(festival|shootingstar|winterescape)\.json$/, eventFacts],
  [/^data\/field-hockey\/nitq\.json$/, (json: { sites: Record<string, EventFile> }) => Object.entries(json.sites).map(([site, e]) => [site, eventFacts(e)])],
  // The club league's pages are in the root layout alone, which reads nothing of it.
  [/^data\/volleyball\/ncva-[\w-]+\.json$/, () => null],
];

interface Snapshot {
  fetchedAt: string;
  teams: { slug: string; league: string; shortName: string }[];
}

/**
 * The files a sport's refresh writes, daily or weekly (the clubs' rosters), each with what a layout reads of it
 * (tests/operations/build-id.test.ts holds that to the layouts' imports). The teams: the nav follows a team's league, and
 * names the reader's own (src/site/shell/RootShell.tsx).
 */
export const SEASON: readonly (readonly [file: RegExp, layoutFacts: (json: never) => unknown])[] = [
  [/^data\/[\w-]+\/snapshot\.json$/, (json: Snapshot) => json.teams.map((t) => [t.slug, t.league, t.shortName])],
  [/^data\/[\w-]+\/(?:claims|snapshot\.meta|player-stats|player-index|club-player-index|jv|freshman|(?:team-|jv-|freshman-|club-)?rosters)\.json$/, () => null],
];

/**
 * The ID, or null (for a random one) where git cannot vouch for the files: no repository, or something not committed.
 * `origin` is the site's own, which the build writes into the scripts beside the code; `now` is the build's instant.
 */
export function buildId(root: string, sport: SiteSport, origin: string, now: string): string | null {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    if (git('status', '--porcelain') !== '') return null;
    const json = (file: string) => JSON.parse(readFileSync(path.join(root, file), 'utf8'));
    const snapshot = `${dataFolder(sport)}snapshot.json`;
    const old = isStale((json(snapshot) as Snapshot).fetchedAt, now);
    const hash = createHash('sha256').update(`${sport}\n${origin}\n${old}\n`);
    // `<mode> <hash> <stage>\t<path>`, a line per file in the commit.
    for (const line of git('ls-files', '--stage', '-z').split('\0').filter(Boolean)) {
      const file = line.slice(line.indexOf('\t') + 1);
      if (!isBuiltFrom(sport, file) || file.startsWith('public/')) continue;
      const results = file === snapshot && old ? undefined : [...RESULTS, ...SEASON].find(([pattern]) => pattern.test(file));
      hash.update(results ? `${file} ${JSON.stringify(results[1](json(file) as never))}\n` : `${line}\n`);
    }
    return hash.digest('hex').slice(0, 20);
  } catch {
    return null;
  }
}
