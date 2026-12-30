#!/usr/bin/env tsx
/**
 * Read a tournament of src/domain/tournaments/live-events.ts from TourneyMachine into data/field-hockey/<event>.json: divisions,
 * pools, standings, every game, and the placement games with the pool places that feed them (DESIGN §35, §37, §54).
 *
 *   pnpm fetch-festival                       check, and read the feed when it changed
 *   pnpm fetch-festival --event shootingstar  the same for Shooting Star Thanksgiving
 *   pnpm fetch-festival --event winterescape  the NFHCA Winter Escape Showcase, Sanford (DESIGN §54), read from
 *                                             TourneyMachine's HTML pages: its JSON feed is closed
 *                                             (src/ingest/sources/tourneymachine/pages-event.ts, DATA-SOURCES §1.16d, §1.16i).
 *                                             The NITQ's sites are read by scripts/refresh/fetch-nitq.ts (DESIGN §49.8).
 *   pnpm fetch-festival --playing             the same, on the event's days alone (the scheduled runs)
 *   pnpm fetch-festival --force               read the feed even when its version is the committed one
 *   pnpm fetch-festival --dry-run             fetch and report, write nothing
 *   pnpm fetch-festival --out <path>          write somewhere else
 *   pnpm fetch-festival --fetched-at <iso>    stamp the file with this time (tests)
 *   pnpm fetch-festival --capture <dir>       also save the raw bodies (tests/fixtures/tourneymachine)
 *
 * The version string TourneyMachine's own web app polls is read first, and the run stops there when it is the committed file's.
 * A feed older than that version (Cloudflare serves copies) keeps the committed `sourceVersion`, so the next run reads again.
 * The file is written only when something but `fetchedAt` changed; a feed that cannot be read faithfully fails the run (exit 1)
 * and leaves the committed file. Field hockey's alone: another build says so and stops (exit 0).
 *
 * The normalized file (src/ingest/sources/tourneymachine/feed-event.ts) is held to src/domain/tournaments/event-file-schema.ts and written only
 * when its content key (everything but `fetchedAt`) differs from the committed file's, so a run that finds nothing
 * new leaves nothing to commit. A feed the normalizer cannot read faithfully fails the run (exit 1) and the
 * committed file stays as it was.
 *
 * Field hockey's alone: another sport's build has no festival, so the script says so and stops (exit 0).
 * Node's built-in fetch ignores HTTPS_PROXY; behind a proxy run it with NODE_USE_ENV_PROXY=1 (Node 22.21+).
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { parseFetchedAtFlag } from '../../src/ingest/pipeline/cli-flags';
import { festivalEvent } from '../../src/domain/tournaments/live-events';
import type { FestivalEventInfo } from '../../src/domain/tournaments/live-events';
import { FestivalFileSchema, festivalContentKey } from '../../src/domain/tournaments/event-file-schema';
import type { FestivalFile } from '../../src/domain/tournaments/event-file-schema';
import { HttpClient } from '../../src/ingest/sources/http';
import { IS_FIELD_HOCKEY, SPORT_ID } from '../../src/catalog/sports/current';
import { unclaimedTeams } from '../../src/domain/tournaments/national-club-registry';
import { getNationalClubs } from '../../src/store/tournaments/national-clubs';
import { runCliIfMain } from '../lib/cli';
import { asPath, readFlags } from '../lib/flags';
import type { FlagTable } from '../lib/flags';
import { prepareCapture, saveCapture, validateAssembled, writeIfChanged } from '../../src/ingest/team-files/team-file';
import { festivalCounts, normalizeFestival } from '../../src/ingest/sources/tourneymachine/feed-event';
import {
  cachedCopyVersion,
  feedIsCurrent,
  parseLastUpdated,
} from '../../src/ingest/sources/tourneymachine/feed-version';
import {
  lastUpdatedUrl,
  tournamentResultsUrl,
  tmDivisionPageUrl,
  tmTournamentPageUrl,
} from '../../src/ingest/sources/tourneymachine/requests';
import { normalizeFestivalPages } from '../../src/ingest/sources/tourneymachine/pages-event';
import { parseTmTournamentPage } from '../../src/ingest/sources/tourneymachine/pages';
import { isOn } from './tournament-versions';

const USAGE =
  'Usage: pnpm fetch-festival [--event festival|shootingstar|winterescape] [--playing] [--force] [--dry-run] [--out <path>] [--fetched-at <iso>] [--capture <dir>]';

interface Args {
  event: FestivalEventInfo;
  out: string;
  playing: boolean;
  force: boolean;
  dryRun: boolean;
  fetchedAt: string | null;
  capture: string | null;
  help: boolean;
}

/** The command line (see USAGE). */
const FLAGS: FlagTable<Args> = {
  '--event': { to: 'event', read: asEvent },
  '--out': { to: 'out', read: asPath },
  '--playing': { to: 'playing', is: true },
  '--force': { to: 'force', is: true },
  '--dry-run': { to: 'dryRun', is: true },
  '--fetched-at': { to: 'fetchedAt', read: parseFetchedAtFlag },
  '--capture': { to: 'capture', read: asPath },
  '--help': { to: 'help', is: true },
};

/** The NITQ is a season of tournaments, read from their HTML pages by scripts/refresh/fetch-nitq.ts (DESIGN §49.8). */
function asEvent(id: string): FestivalEventInfo {
  if (id === 'nitq') throw new Error(`the NITQ's sites are read by pnpm fetch-nitq, not fetch-festival\n${USAGE}`);
  return festivalEvent(id);
}

function parseArgs(argv: readonly string[]): Args {
  const defaults: Args = { event: festivalEvent('festival'), out: '', playing: false, force: false, dryRun: false, fetchedAt: null, capture: null, help: false };
  const args = readFlags(argv, defaults, FLAGS, USAGE);
  if (!args.out) args.out = path.resolve(import.meta.dirname, '..', '..', 'data', 'field-hockey', `${args.event.dataName}.json`);
  return args;
}

/**
 * The committed file, when it exists and validates whole; null otherwise (a file that does not validate is
 * replaced, never compared against, and said so).
 */
function readPrevious(out: string): FestivalFile | null {
  if (!existsSync(out)) return null;
  const label = path.relative(process.cwd(), out);
  try {
    const parsed = FestivalFileSchema.safeParse(JSON.parse(readFileSync(out, 'utf8')));
    if (parsed.success) return parsed.data;
    console.warn(`fetch-festival: the previous ${label} does not validate; it will be replaced`);
  } catch (err) {
    console.warn(`fetch-festival: the previous ${label} cannot be read (${(err as Error).message}); it will be replaced`);
  }
  return null;
}

/**
 * Check the version, read the feed when it changed, normalize, validate, write when the content changed.
 * `fetchImpl` is the test seam (HttpClient's).
 */
export async function main(argv: readonly string[], fetchImpl: typeof fetch = globalThis.fetch): Promise<number> {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  if (!IS_FIELD_HOCKEY) {
    console.log(`fetch-festival: SCVAL_SPORT=${SPORT_ID} has no festival (field hockey's alone), so there is nothing to fetch. Nothing written.`);
    return 0;
  }
  const capture = prepareCapture(args);
  const previous = readPrevious(args.out);
  const fetchedAt = args.fetchedAt ?? new Date().toISOString();
  if (args.playing && previous !== null && !isOn(previous.tournament, Date.parse(fetchedAt))) {
    const { startDate, endDate } = previous.tournament;
    console.log(`fetch-festival: not being played (${startDate} to ${endDate}); nothing fetched, nothing written`);
    return 0;
  }
  // HttpClient returns no headers; the feed's Last-Modified is read on the way through.
  const lastModified = new Map<string, string | null>();
  const http = new HttpClient({
    onLog: (line) => console.log(line),
    fetchImpl: async (input, init) => {
      const res = await fetchImpl(input, init);
      lastModified.set(String(input), res.headers.get('last-modified'));
      return res;
    },
  });

  const id = args.event.tournamentId;
  const check = await http.text(lastUpdatedUrl(id), 'application/json');
  if (capture) saveCapture(capture, 'last-updated.json', check.body);
  const version = parseLastUpdated(check.body);
  if (!args.force && previous !== null && previous.sourceVersion === version) {
    console.log(`fetch-festival: unchanged upstream (${version}, as of ${previous.fetchedAt}); nothing fetched, nothing written`);
    return 0;
  }
  console.log(`fetch-festival: upstream version ${version}${previous ? ` (committed: ${previous.sourceVersion})` : ''}`);

  if (args.event.source === 'pages') {
    // The pages are server-rendered on each request (no cached copy older than the version to guard against), so the
    // file takes the version just read. The tournament page names the divisions; each division page holds the rest.
    const tournamentHtml = (await http.text(tmTournamentPageUrl(id), 'text/html')).body;
    if (capture) saveCapture(capture, 'tournament.html', tournamentHtml);
    const divisionHtml: Record<string, string> = {};
    for (const d of parseTmTournamentPage(tournamentHtml).divisions) {
      // A division the event leaves out whole (a showcase session) is not asked for.
      if (args.event.skipDivisions.some((re) => re.test(d.name))) continue;
      divisionHtml[d.id] = (await http.text(tmDivisionPageUrl(id, d.id), 'text/html')).body;
      if (capture) saveCapture(capture, `division-${d.id}.html`, divisionHtml[d.id]);
    }
    const venue = args.event.venue;
    if (!venue) throw new Error(`fetch-festival: ${args.event.id} is read from pages and needs its venue in src/domain/tournaments/live-events.ts`);
    const file = normalizeFestivalPages(
      { tournamentId: id, tournamentHtml, divisionHtml },
      {
        fetchedAt,
        sourceVersion: version,
        infoUrl: args.event.infoUrl,
        venue,
        defaultFormat: args.event.defaultFormat,
        skipDivisions: args.event.skipDivisions,
        previous,
      },
    );
    return finish(args, previous, file);
  }

  const url = tournamentResultsUrl(id);
  const feed = await http.text(url, 'application/json');
  if (capture) saveCapture(capture, 'tournament-results.json', feed.body);
  const made = lastModified.get(url) ?? null;
  const current = feedIsCurrent(made, version);
  if (!current) {
    // A copy older than the version may still be newer than the committed file: then it is written, stamped with
    // its own time (cachedCopyVersion), so the next run reads the feed again and a later copy is compared with
    // what was published. A copy no newer than what the committed file holds cannot add anything and could take
    // results away (a --force run, or two cached copies arriving out of order), so the committed file is kept whole.
    if (previous && !feedIsCurrent(made, previous.sourceVersion)) {
      console.log(
        `fetch-festival: the feed read is a cached copy from ${made}, no newer than the committed ` +
          `${previous.sourceVersion}; the committed file is kept as it is, and the next run reads the feed again`,
      );
      return 0;
    }
    console.log(
      `fetch-festival: the feed read is a cached copy from ${made}, older than ${version}; ` +
        'the file is stamped with the copy\'s time, so the next run reads the feed again',
    );
  }
  const file = normalizeFestival(JSON.parse(feed.body) as unknown, {
    fetchedAt,
    sourceVersion: current ? version : (cachedCopyVersion(made) ?? previous?.sourceVersion ?? 'unverified'),
    infoUrl: args.event.infoUrl,
    skipDivisions: args.event.skipDivisions,
    crossoverGames: args.event.crossoverGames,
    dropTeamsWithoutGames: args.event.dropTeamsWithoutGames,
    defaultFormat: args.event.defaultFormat,
    siteNames: args.event.siteNames,
  });
  return finish(args, previous, file);
}

/** Validate the normalized file, report it, and write it when its content changed. */
function finish(args: Args, previous: FestivalFile | null, file: FestivalFile): number {
  const validated = validateAssembled(FestivalFileSchema, file);
  if (validated === null) return 1;

  const { games, finals } = festivalCounts(validated);
  const live = validated.games.filter((g) => g.status === 'live').length;
  console.log(
    `fetch-festival: ${validated.divisions.length} divisions, ${validated.teams.length} teams, ` +
      `${finals} of ${games} games final${live ? `, ${live} live` : ''}`,
  );
  for (const { team, club } of unclaimedTeams(getNationalClubs(), args.event.dataName, validated.teams.map((t) => t.name))) {
    console.warn(`fetch-festival: no club at this event claims "${team}", which starts as ${club}'s teams do (data/field-hockey/national-clubs.json)`);
  }
  return writeIfChanged({
    out: args.out,
    dryRun: args.dryRun,
    whole: previous,
    contentKey: festivalContentKey,
    validated,
    file: validated,
    exitCode: 0,
  });
}

runCliIfMain(import.meta.url, (argv) => main(argv));
