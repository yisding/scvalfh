#!/usr/bin/env tsx
/**
 * Read the NCVA events of src/domain/club-season/ncva-events.ts from TM2Sign into data/volleyball/ncva-<key>-<season>.json
 * (src/domain/club-season/ncva-event-schema.ts; DATA-SOURCES §1.18). Volleyball's build only.
 *
 *   pnpm fetch-ncva                                       every `current` event (still being played), whole
 *   pnpm fetch-ncva --event power-league --season archive one event; an archived one is read only when named
 *   pnpm fetch-ncva --rejoin                              rewrite every committed file's club slugs; reads nothing
 *   pnpm fetch-ncva --dry-run                             read and report, write nothing
 *     --status <file>           write what became of each event (NcvaRunStatus), after a failed run too
 *     --withdrawals <dir>       for a file written with a flag turned off, also write its withdrawal alone to <dir>
 *     --out <path>              write one event's file somewhere else (with --event)
 *     --fetched-at <iso>        stamp the file with this time (tests)
 *     --capture <file>          also save every answer read, in order (JSON)
 *     --replay <file>           read the answers from a capture: no request is made, and --out is required
 *     --allow-dropped-scores    write even when the read drops a scored match the committed file holds (a person has looked)
 *     --allow-losses            the same for standings lines, matches and team rows
 *
 * The read is the whole event, every time (src/ingest/ncva/ncva-read.ts): the event and its public flag, its age groups,
 * each kept age group's rounds, standings, pools and brackets and matches, and the event's groups, courts and team
 * rows, every list read page by page to its last page and held to the count the source gives. A day's read
 * (`filter[date]`) comes with the first tournament. Requests go through src/ingest/sources/http.ts's HttpClient with
 * POLITE_USER_AGENT, which names the volleyball site (so the entry refuses any other build), one at a time, each
 * start, a retry's too, a second after the one before (src/ingest/sources/tm2sign/requests.ts `pacedFetch`), as the roster fetch's.
 *
 * Which events: with no --event, the registry's `current` entries, the events still being played (the 2027 league).
 * An `archive` entry is a finished event, read once before it was archived; it is read again only when named, since a
 * re-read can only find the source's later edits (decided in building item 8: the refresh workflow,
 * .github/workflows/update-data-ncva.yml, runs `pnpm fetch-ncva` twice a day and must not re-read a finished season).
 *
 * What is written, and when (src/ingest/ncva/ncva-event.ts):
 *   - nothing for an event whose public flag has never been on: with no committed file and the flag off the run
 *     stops after one request and writes nothing; with the flag on and no age group the registry keeps listed yet,
 *     it stops after two and writes nothing either (src/ingest/ncva/ncva-read.ts);
 *   - a flag off (the event's or a round's) leaves the results it covers out of the file; the schedule and the
 *     teams stay. A flag that was on in the committed file and is off now ends the run with exit 3, the file
 *     written, so the refresh workflow can open an issue; with --withdrawals, the withdrawal alone is written too
 *     (`withdrawalOnly`: the committed file with just those results and standings taken out, nothing else of the
 *     read), which the workflow commits when the gate fails on the whole read (item 8's second review). A flag is
 *     read as a strict boolean (src/ingest/sources/tm2sign/), so a failed, empty, cut or malformed answer fails the read
 *     and is never taken for a flag turned off;
 *   - a read that would drop a scored match the committed file holds is refused (exit 1, nothing written), unless a
 *     flag turned off explains it (a result hidden, the match still listed) or --allow-dropped-scores is given;
 *   - a read that loses a standings line of an age group whose results are still public, or more matches or team rows
 *     than a live season loses (`lossAllowance`: 1 %, at least 5), is refused the same way unless --allow-losses is
 *     given; fewer lost matches or rows are written and listed in the log;
 *   - --replay builds from a capture only into --out, never a registered event's committed file (refused before
 *     anything is read); --capture saves the read's answers, on a dry run and a failure too, never over an event
 *     file (a committed one or this run's --out; refused the same way); neither --capture nor --status is taken inside
 *     the --withdrawals folder (refused the same way); a dry run writes no event file and never exits 3;
 *   - the file is written only when its content key (everything but `fetchedAt`) differs from the committed file's,
 *     whole or not at all (a temporary file beside it, renamed over it).
 * Each team's club slug comes from `clubSlugs` in data/volleyball/club-rosters.json (`tm2-<club name>` → a record of
 * data/volleyball/clubs.json): the fetch is build-only, so the pages never read that file. The run log reports the
 * shapes of team rows that are not one row a team (src/ingest/ncva/ncva-event.ts), clubs with no slug, each flag off, and
 * the sets with a side over 99 (`setPointsLegible`: a typing error at the source, kept as stated; a note, not a refusal).
 *
 * Exit: 0 done (written, unchanged, or nothing to write yet); 1 failed or refused (the committed file stays as it
 * was); 3 written, and a public flag that was on is now off.
 *
 * --status <file>: written at the end of every run that got past its flags, a failed one too, so the refresh workflow
 * never reads the log (whose names are the source's): `{ completed, events: [{ key, slot, season, eventId, file,
 * outcome, flagsTurnedOff, hidden, matches, scored, withdrawal }] }`. `outcome` is `private` (flag never on, nothing written),
 * `no-age-groups` (flag on, nothing kept yet, nothing written), `unchanged`, `written`, `refused` or `dry-run`;
 * `flagsTurnedOff` counts the flags that were on in the committed file and are off now; `hidden` names, by id only
 * (`event 2585`, `round 12345`), every flag off in the file as read (empty for `private` and `no-age-groups`, which have
 * no file); `matches` and `scored` count the file's matches; `withdrawal` is `{ matches, scored }` of the withdrawal
 * alone when --withdrawals wrote one, else null. `completed` is false when the run stopped on an error,
 * and `events` then holds the events finished before it. Nothing in it is the source's text but ids and counts.
 *
 * Node's built-in fetch ignores HTTPS_PROXY; behind a proxy run it with NODE_USE_ENV_PROXY=1 (Node 22.21+).
 */

import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

import { parseFetchedAtFlag } from '../../src/ingest/pipeline/cli-flags';
import { NCVA_EVENTS, ncvaEvent } from '../../src/domain/club-season/ncva-events';
import type { NcvaEventInfo, NcvaSeasonSlot } from '../../src/domain/club-season/ncva-events';
import { ncvaFilePath, ncvaSeasonOf } from '../../src/domain/club-season/ncva-event-files';
import {
  NcvaEventFileSchema,
  formatNcvaEventFile,
  isScored,
  ncvaContentKey,
  setPointsLegible,
} from '../../src/domain/club-season/ncva-event-schema';
import type { NcvaEventFile } from '../../src/domain/club-season/ncva-event-schema';
import { HttpClient } from '../../src/ingest/sources/http';
import { SPORT_ID } from '../../src/catalog/sports/current';
import { runCliIfMain } from '../lib/cli';
import { asPath, asText, readFlags } from '../lib/flags';
import type { FlagTable } from '../lib/flags';
import { assembleEventFile, decideWrite, rejoinClubs, withdrawalOnly } from '../../src/ingest/ncva/ncva-event';
import type { NcvaReport } from '../../src/ingest/ncva/ncva-event';
import { readEventWhole } from '../../src/ingest/ncva/ncva-read';
import type { Tm2Get } from '../../src/ingest/ncva/ncva-read';
import { TM2_SPACING_MS, pacedFetch, tm2signJson } from '../../src/ingest/sources/tm2sign/requests';

const REPO = path.resolve(import.meta.dirname, '..', '..');
const USAGE =
  'Usage: pnpm fetch-ncva [--event <key> --season current|archive] [--rejoin] [--dry-run] [--out <path>] [--fetched-at <iso>] [--capture <file>] [--status <file>] [--withdrawals <dir>] [--replay <file> --out <path>] [--allow-dropped-scores] [--allow-losses]\n' +
  '  --capture <file>  save every answer of the read to <file> (a dry run saves it too)\n' +
  '  --replay <file>   build from a saved capture, no request; needs --out, never a committed event file\'s path, so a capture never replaces one\n' +
  '  --capture <file>  never an event file\'s path (a committed one, or this run\'s --out)\n' +
  '  --status <file>   write what became of each event (JSON), never an event file\'s path\n' +
  '  --withdrawals <dir>  a file written with a flag turned off also goes there as its withdrawal alone (never the event files\' folder)\n' +
  '  with no --event: the current events (the ones still played); with --rejoin, every registered event';

/** Exit 3: written, and a public flag that was on is now off (the workflow opens an issue). */
export const EXIT_FLAG_TURNED_OFF = 3;

/**
 * A line of the log as one line: every control character (a line break, a carriage return, an escape, C1 controls,
 * the Unicode line and paragraph separators) is a space. The log carries the source's names (teams, clubs, rounds), and
 * on a GitHub runner a line that starts with `::` is a workflow command: a name with a line break in it must never
 * start a line of its own (item 8's review, S3).
 */
export function oneLine(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ');
}
const log = (text: string): void => console.log(oneLine(text));
const logError = (text: string): void => console.error(oneLine(text));

/** `event 2585` or `round 12345` from a flag line (`round 12345 (League 2, age group 12192)`): ids only, never a name. */
function flagId(flag: string): string {
  return /^(?:event|round) \d+/.exec(flag)?.[0] ?? 'a flag';
}

interface Args {
  events: NcvaEventInfo[];
  out: string | null;
  rejoin: boolean;
  dryRun: boolean;
  fetchedAt: string | null;
  capture: string | null;
  replay: string | null;
  status: string | null;
  withdrawals: string | null;
  allowDroppedScores: boolean;
  allowLosses: boolean;
  help: boolean;
}

type Flags = Args & { event: string | null; season: string | null };

const FLAGS: FlagTable<Flags> = {
  '--event': { to: 'event', read: asText },
  '--season': { to: 'season', read: asText },
  '--out': { to: 'out', read: asPath },
  '--rejoin': { to: 'rejoin', is: true },
  '--dry-run': { to: 'dryRun', is: true },
  '--fetched-at': { to: 'fetchedAt', read: (value) => new Date(parseFetchedAtFlag(value)).toISOString().replace(/\.000Z$/, 'Z') },
  '--capture': { to: 'capture', read: asPath },
  '--replay': { to: 'replay', read: asPath },
  '--status': { to: 'status', read: asPath },
  '--withdrawals': { to: 'withdrawals', read: asPath },
  '--allow-dropped-scores': { to: 'allowDroppedScores', is: true },
  '--allow-losses': { to: 'allowLosses', is: true },
  '--help': { to: 'help', is: true },
};

function parseArgs(argv: readonly string[]): Args {
  const { event, season, ...args } = readFlags<Flags>(
    argv,
    {
      event: null,
      season: null,
      events: [...NCVA_EVENTS],
      out: null,
      rejoin: false,
      dryRun: false,
      fetchedAt: null,
      capture: null,
      replay: null,
      status: null,
      withdrawals: null,
      allowDroppedScores: false,
      allowLosses: false,
      help: false,
    },
    FLAGS,
    USAGE,
  );
  if ((event === null) !== (season === null)) throw new Error(`--event and --season go together\n${USAGE}`);
  if (event !== null) {
    if (season !== 'current' && season !== 'archive') throw new Error(`--season is current or archive, not ${season}\n${USAGE}`);
    args.events = [ncvaEvent(event, season as NcvaSeasonSlot)];
  } else if (!args.rejoin) {
    // A read with no --event: the events still played. A finished (archive) event is read only when named.
    args.events = NCVA_EVENTS.filter((e) => e.season === 'current');
  }
  if (args.out !== null && args.events.length !== 1) throw new Error(`--out needs one event (--event and --season)\n${USAGE}`);
  if (args.capture !== null && args.replay !== null) throw new Error(`--capture and --replay do not go together\n${USAGE}`);
  if (args.rejoin && (args.capture !== null || args.replay !== null || args.status !== null || args.withdrawals !== null)) throw new Error(`--rejoin reads nothing: no --capture, --replay, --status or --withdrawals\n${USAGE}`);
  // A capture is a past read (or a cut fixture): built into the committed file's place it could replace a whole
  // season with what it holds, so it is written only where --out says.
  if (args.replay !== null && args.out === null && !args.help) throw new Error(`--replay needs --out: a capture never replaces the committed file\n${USAGE}`);
  return args;
}

/**
 * What became of one event in a run: `private` (its flag never on) and `no-age-groups` (none the registry keeps) wrote nothing.
 */
export type NcvaOutcome = 'private' | 'no-age-groups' | 'unchanged' | 'written' | 'refused' | 'dry-run';
export interface NcvaEventStatus {
  key: string;
  slot: NcvaSeasonSlot;
  season: string;
  eventId: number;
  /** The event file's path, from the repository's root (or --out's, from it). */
  file: string;
  outcome: NcvaOutcome;
  /** Flags on in the committed file and off now. */
  flagsTurnedOff: number;
  /** Every flag off in the file as read, by id only (`event 2585`, `round 12345`). */
  hidden: string[];
  matches: number;
  scored: number;
  /** The withdrawal alone's counts, when --withdrawals wrote it (a file written with a flag turned off); else null. */
  withdrawal: { matches: number; scored: number } | null;
}
export interface NcvaRunStatus {
  completed: boolean;
  events: NcvaEventStatus[];
}

/** Every public flag off in a file, by id only: `event <id>`, then `round <id>` in file order. */
export function hiddenFlags(file: NcvaEventFile): string[] {
  return [...(file.event.resultsPublic ? [] : [`event ${file.event.id}`]), ...file.rounds.filter((r) => !r.resultsPublic).map((r) => `round ${r.id}`)];
}

/** A capture: every answer of one run, in the order asked, and when the read began. */
export interface NcvaCapture {
  readAt: string;
  answers: Array<{ url: string; body: unknown }>;
}

/** A `get` that answers from a capture, each address as it was answered (in order, for an address asked twice). */
export function replayGet(capture: NcvaCapture): Tm2Get {
  const queue = new Map<string, unknown[]>();
  for (const a of capture.answers) queue.set(a.url, [...(queue.get(a.url) ?? []), a.body]);
  return async (url) => {
    const left = queue.get(url);
    if (!left || left.length === 0) throw new Error(`fetch-ncva: the capture holds no answer for ${url}`);
    return left.shift();
  };
}

/** The committed file at `out`: null when there is none; a file that does not validate stops the run. */
function readPrevious(out: string): NcvaEventFile | null {
  if (!existsSync(out)) return null;
  const parsed = NcvaEventFileSchema.safeParse(JSON.parse(readFileSync(out, 'utf8')));
  if (!parsed.success) {
    throw new Error(`the committed ${path.relative(process.cwd(), out)} does not validate (${parsed.error.issues[0]?.message}): fix or remove it by hand`);
  }
  return parsed.data;
}

/** club-rosters.json's `clubSlugs`: the one thing read from it. */
function readClubSlugs(): Record<string, string> {
  const raw = JSON.parse(readFileSync(path.join(REPO, 'data', 'volleyball', 'club-rosters.json'), 'utf8')) as { clubSlugs?: Record<string, string> };
  return raw.clubSlugs ?? {};
}

function printReport(label: string, r: NcvaReport): void {
  const c = r.counts;
  log(
    `${label}: ${c.ageGroups} age groups, ${c.rounds} rounds, ${c.groups} groups, ${c.pools} pools and ${c.brackets} brackets, ` +
      `${c.courts} courts at ${c.sites} sites, ${c.teams} teams on ${c.teamRows} rows (${c.teamsWithoutCode} with no code, ${c.teamsWithClubSlug} with a club record), ` +
      `${c.matches} matches (${c.scoredMatches} scored), ${c.standings} standings lines`,
  );
  for (const s of r.splitCodes) {
    log(`  one code, two teams: ${s.code} is on rows ${s.rows.map((x) => `${x.id} "${x.name}" (club_team_id ${x.clubTeamId}, ${x.matches} matches)`).join(', ')}: each row a team of its own`);
  }
  for (const s of r.reentered) {
    log(`  one team, two rows in one age group: ${s.code} in ${s.ageGroupId}: ${s.rows.map((x) => `${x.id} "${x.name}" (club_team_id ${x.clubTeamId}, ${x.matches} matches)`).join(', ')}`);
  }
  for (const s of r.oneSlotTwoCodes) {
    log(`  one club_team_id, two codes: ${s.clubTeamId} on ${s.rows.map((x) => `${x.id} ${x.code} "${x.name}" (age group ${x.ageGroupId})`).join(', ')}: two teams until a person joins them`);
  }
  for (const s of r.renamedRows) log(`  rows of one team named two ways: ${s.slug}: ${s.names.join(' / ')}${s.clubs.length > 1 ? ` (club ${s.clubs.join(' / ')})` : ''}`);
  if (r.unmappedClubs.length > 0) {
    log(`  clubs a kept row names with no record in clubSlugs (${r.unmappedClubs.length}; rows each): ${r.unmappedClubs.map((u) => `${u.club} (${u.rows})`).join(', ')}`);
  }
  for (const f of r.flagsOff) log(`  public flag off: ${f}`);
  for (const c of r.contestedFormerSlugs) {
    log(`  former slug ${c.slug} would go to ${c.teams.join(', ')}: kept by none of them; a person decides which team an old address finds`);
  }
  if (r.outsideRows.length > 0) log(`  work teams of an age group the file does not keep (their id kept, no team): ${r.outsideRows.join(', ')}`);
  if (r.resultsLeftOut > 0) log(`  ${r.resultsLeftOut} matches' results left out (their flag is off)`);
}

/** The most links one path may pass through: past it the path is a loop, or a chain too long to say where it lands. */
const MAX_LINKS = 40;

/**
 * Where a write to `p` would land: the path walked a name at a time from the root, every link followed whether or not
 * its target exists yet (a folder this run makes later turns a dangling link, or a link to a folder not yet there, into
 * a live one), a name that is not there kept as it is. Throws when it passes through more than `MAX_LINKS` links, so a
 * path that cannot be placed is refused, never taken as written.
 */
function realPath(p: string): string {
  const parts = (abs: string) => abs.slice(path.parse(abs).root.length).split(path.sep);
  const from = path.isAbsolute(p) ? p : `${process.cwd()}${path.sep}${p}`;
  let at = path.parse(from).root;
  const rest = parts(from);
  let links = 0;
  while (rest.length > 0) {
    const name = rest.shift()!;
    if (name === '' || name === '.') continue;
    if (name === '..') {
      at = path.dirname(at);
      continue;
    }
    const next = path.join(at, name);
    let link: string | null = null;
    try {
      if (lstatSync(next).isSymbolicLink()) link = readlinkSync(next);
    } catch {
      // Not there (yet): a plain name.
    }
    if (link === null) {
      at = next;
      continue;
    }
    links += 1;
    if (links > MAX_LINKS) throw new Error(`${p} passes through more than ${MAX_LINKS} links: where it lands cannot be told`);
    if (path.isAbsolute(link)) at = path.parse(link).root;
    rest.unshift(...parts(path.isAbsolute(link) ? link : `${path.sep}${link}`));
  }
  return at;
}

/** Whether two paths name one file (resolved, and as realpaths). */
function samePath(a: string, b: string): boolean {
  return path.resolve(a) === path.resolve(b) || realPath(a) === realPath(b);
}

/** Whether `p` is the folder `dir` or inside it (resolved, and as realpaths). */
function isInside(p: string, dir: string): boolean {
  const within = (a: string, d: string) => {
    const rel = path.relative(d, a);
    return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
  };
  return within(path.resolve(p), path.resolve(dir)) || within(realPath(p), realPath(dir));
}

/**
 * Write an event file whole or not at all: the text goes to a temporary file beside `out`, then is renamed over it,
 * so a failed write leaves the file as it was (and no temporary file). `write` is the test seam.
 */
export function writeEventFile(out: string, file: NcvaEventFile, write: (p: string, text: string) => void = (p, text) => writeFileSync(p, text, 'utf8')): void {
  mkdirSync(path.dirname(out), { recursive: true });
  const text = formatNcvaEventFile(file);
  const temp = path.join(path.dirname(out), `.${path.basename(out)}.${process.pid}.${Date.now()}.tmp`);
  try {
    write(temp, text);
    renameSync(temp, out);
  } catch (err) {
    rmSync(temp, { force: true });
    throw err;
  }
}

function writeFile(out: string, file: NcvaEventFile): void {
  writeEventFile(out, file);
  log(`wrote ${path.relative(process.cwd(), out)}`);
}

/**
 * The run (see the header). `fetchImpl` is the test seam (HttpClient's); `sleep` and `now` pace it in a test.
 * Returns the exit code.
 */
export async function main(
  argv: readonly string[],
  fetchImpl: typeof fetch = globalThis.fetch,
  seams: { sleep?: (ms: number) => Promise<void>; now?: () => number; repo?: string; clubSlugs?: Record<string, string> } = {},
): Promise<number> {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  const repo = seams.repo ?? REPO;
  const outOf = (info: NcvaEventInfo) => args.out ?? path.join(repo, ncvaFilePath(info));
  // Before anything is read: a replay never writes a committed event file, and a capture never lands on an event
  // file (a committed one, or this run's output), since it is saved on a dry run and a failure too.
  const committed = NCVA_EVENTS.map((info) => path.join(repo, ncvaFilePath(info)));
  if (args.replay !== null && args.out !== null && committed.some((c) => samePath(args.out!, c))) {
    throw new Error(`--replay --out ${args.out} is a committed event file: a capture never replaces one\n${USAGE}`);
  }
  if (args.capture !== null && [...committed, ...args.events.map(outOf)].some((c) => samePath(args.capture!, c))) {
    throw new Error(`--capture ${args.capture} is an event file's path: a capture is saved beside the event files, never over one\n${USAGE}`);
  }
  if (args.status !== null && [...committed, ...args.events.map(outOf), ...(args.capture ? [args.capture] : [])].some((c) => samePath(args.status!, c))) {
    throw new Error(`--status ${args.status} is an event file's or the capture's path: the status is written beside them, never over one\n${USAGE}`);
  }
  if (args.withdrawals !== null && [...committed, ...args.events.map(outOf)].some((c) => samePath(args.withdrawals!, path.dirname(c)))) {
    throw new Error(`--withdrawals ${args.withdrawals} is the event files' folder: a withdrawal alone is written beside them, never over one\n${USAGE}`);
  }
  // Nor is the status or the capture written inside the withdrawals' folder, where it could land on a withdrawal alone.
  for (const [flag, file] of [['--status', args.status], ['--capture', args.capture]] as const) {
    if (args.withdrawals !== null && file !== null && isInside(file, args.withdrawals)) {
      throw new Error(`${flag} ${file} is inside the --withdrawals folder ${args.withdrawals}: it is written beside the withdrawals, never among them\n${USAGE}`);
    }
  }
  const clubSlugs = seams.clubSlugs ?? readClubSlugs();

  if (args.rejoin) {
    for (const info of args.events) {
      const out = outOf(info);
      const previous = readPrevious(out);
      if (previous === null) {
        log(`fetch-ncva: no ${path.relative(process.cwd(), out)} to rejoin`);
        continue;
      }
      const next = rejoinClubs(previous, clubSlugs);
      const linked = next.teams.filter((t) => t.clubSlug !== null).length;
      if (ncvaContentKey(next) === ncvaContentKey(previous)) log(`fetch-ncva: ${info.key} ${ncvaSeasonOf(info)}: club slugs unchanged (${linked} teams linked)`);
      else if (args.dryRun) log(`fetch-ncva: ${info.key} ${ncvaSeasonOf(info)}: club slugs would change (${linked} teams linked); dry run, nothing written`);
      else writeFile(out, next);
    }
    return 0;
  }

  const capture: NcvaCapture | null = args.replay ? (JSON.parse(readFileSync(args.replay, 'utf8')) as NcvaCapture) : null;
  const saved: NcvaCapture = { readAt: new Date().toISOString(), answers: [] };
  let requests = 0;
  let get: Tm2Get;
  if (capture) {
    get = replayGet(capture);
  } else {
    // Every attempt paced a second apart (the client's own gate would space only the first try of each address).
    const paced = pacedFetch(fetchImpl, { spacingMs: TM2_SPACING_MS, ...(seams.sleep ? { sleep: seams.sleep } : {}), ...(seams.now ? { now: seams.now } : {}) });
    const http = new HttpClient({ concurrency: 1, spacingMs: 0, onLog: (line) => log(line), fetchImpl: paced, ...(seams.sleep ? { sleep: seams.sleep } : {}) });
    get = async (url) => {
      requests += 1;
      const body = await tm2signJson(http, url);
      if (args.capture) saved.answers.push({ url, body });
      if (requests % 50 === 0) log(`fetch-ncva: ${requests} requests`);
      return body;
    };
  }

  let code = 0;
  const statuses: NcvaEventStatus[] = [];
  let completed = false;
  try {
    for (const info of args.events) {
      const season = ncvaSeasonOf(info);
      const label = `fetch-ncva: ${info.key} ${season} (event ${info.eventId})`;
      const out = outOf(info);
      const status = (outcome: NcvaOutcome, file: NcvaEventFile | null, flagsTurnedOff = 0, withdrawal: NcvaEventFile | null = null): void => {
        statuses.push({
          key: info.key,
          slot: info.season,
          season,
          eventId: info.eventId,
          file: path.relative(repo, out),
          outcome,
          flagsTurnedOff,
          hidden: file === null ? [] : hiddenFlags(file),
          matches: file?.matches.length ?? 0,
          scored: file?.matches.filter(isScored).length ?? 0,
          withdrawal: withdrawal === null ? null : { matches: withdrawal.matches.length, scored: withdrawal.matches.filter(isScored).length },
        });
      };
      const previous = readPrevious(out);
      const started = Date.now();
      const read = await readEventWhole(get, info, { stopIfPrivate: previous === null });
      if (read.kind === 'private') {
        log(`${label}: the event's public flag is off and has never been on here: nothing written`);
        status('private', null);
        continue;
      }
      if (read.kind === 'no-age-groups') {
        log(
          `${label}: the event's public flag is on, but it lists no age group of ${info.ages.min} to ${info.ages.max} yet (${read.divisions.length} age groups listed): nothing written`,
        );
        status('no-age-groups', null);
        continue;
      }
      const fetchedAt = args.fetchedAt ?? (capture ? capture.readAt.replace(/\.\d{3}Z$/, 'Z') : new Date(started).toISOString().replace(/\.\d{3}Z$/, 'Z'));
      const { file, report } = assembleEventFile({ read, info, season, clubSlugs, fetchedAt, previous });
      printReport(label, report);
      // Sets with a side over 99 (a typing error at the source): kept as stated, printed by no page; a note, never a refusal.
      const illegible = file.matches.filter((m) => m.points.some((p) => !setPointsLegible(p)));
      if (illegible.length > 0) {
        const sets = illegible.reduce((n, m) => n + m.points.filter((p) => !setPointsLegible(p)).length, 0);
        log(`${label}: ${sets} sets with a side over 99 (kept as the source states them; no page prints their points), matches ${illegible.map((m) => m.id).join(', ')}`);
      }
      if (!capture) log(`${label}: ${requests} requests so far, ${((Date.now() - started) / 1000).toFixed(0)} s for this event`);
      const decision = decideWrite(previous, file, { allowDroppedScores: args.allowDroppedScores, allowLosses: args.allowLosses });
      if (decision.action === 'refuse') {
        for (const r of decision.reasons) logError(`FAILED: ${label}: ${r}`);
        logError(`FAILED: ${label}: nothing written`);
        status('refused', file);
        code = 1;
        continue;
      }
      // Ids only on this line. No workflow command is printed here: the refresh workflow prints this log with commands
      // stopped, and its own ::warning, built from the status (ids and counts), follows the log (item 8's second review).
      if (decision.flagsTurnedOff.length > 0) {
        log(`${label}: ${decision.flagsTurnedOff.length} public flag(s) turned off (${decision.flagsTurnedOff.map(flagId).join(', ')}); their results are left out`);
      }
      for (const f of decision.flagsTurnedOff) log(`${label}: ${f} was public and is not now; its results are left out`);
      if (decision.action === 'unchanged') {
        log(`${label}: no shown fact changed since ${previous!.fetchedAt}: nothing written`);
        status('unchanged', file);
      } else if (args.dryRun) {
        log(`${label}: would write ${file.matches.filter(isScored).length} scored matches; dry run, nothing written`);
        status('dry-run', file, decision.flagsTurnedOff.length);
      } else {
        if (decision.droppedScored.length > 0) log(`${label}: ${decision.droppedScored.length} scored matches dropped (--allow-dropped-scores)`);
        const { matches, teamRows, standings } = decision.losses;
        if (matches.length > 0) log(`${label}: ${matches.length} matches gone since the committed file: ${matches.join(', ')}`);
        if (teamRows.length > 0) log(`${label}: ${teamRows.length} team rows gone since the committed file: ${teamRows.join(', ')}`);
        if (standings.length > 0) log(`${label}: ${standings.length} standings lines gone (--allow-losses): ${standings.join(', ')}`);
        writeFile(out, file);
        // The withdrawal alone, beside the status: what the workflow commits if the gate fails on the whole read.
        let withdrawal: NcvaEventFile | null = null;
        if (decision.flagsTurnedOff.length > 0 && args.withdrawals !== null && previous !== null) {
          withdrawal = withdrawalOnly(previous, file);
          writeEventFile(path.join(args.withdrawals, path.basename(out)), withdrawal);
          log(`${label}: the withdrawal alone (${withdrawal.matches.filter(isScored).length} scored matches) written to ${path.join(args.withdrawals, path.basename(out))}`);
        }
        status('written', file, decision.flagsTurnedOff.length, withdrawal);
        // Exit 3 says a file was written with a flag turned off; a dry run writes nothing, so it never ends 3.
        if (decision.flagsTurnedOff.length > 0 && code === 0) code = EXIT_FLAG_TURNED_OFF;
      }
    }
    completed = true;
  } finally {
    if (args.status) {
      mkdirSync(path.dirname(args.status), { recursive: true });
      writeFileSync(args.status, `${JSON.stringify({ completed, events: statuses } satisfies NcvaRunStatus, null, 2)}\n`);
    }
    if (args.capture) {
      mkdirSync(path.dirname(args.capture), { recursive: true });
      writeFileSync(args.capture, JSON.stringify(saved));
      log(`fetch-ncva: ${saved.answers.length} answers saved to ${args.capture}`);
    }
    if (!capture) log(`fetch-ncva: ${requests} requests`);
  }
  return code;
}

runCliIfMain(import.meta.url, (argv) => {
  if (SPORT_ID !== 'volleyball') {
    throw new Error(`run it as pnpm fetch-ncva (SCVAL_SPORT=volleyball; this is ${SPORT_ID}): the requests name the build's site in their User-Agent, and the files are the volleyball build's`);
  }
  return main(argv);
});
