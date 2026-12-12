#!/usr/bin/env tsx
/**
 * Read the NCVA events of lib/ncva/events.ts from TM2Sign into their files, `data/volleyball/ncva-<key>-<season>.json`
 * (lib/ncva/schema.ts; DATA-SOURCES §1.18; docs/MULTI-SPORT.md, "Club volleyball on the volleyball build"):
 *
 *   pnpm fetch-ncva                                   read every registered event whole, write what changed
 *   pnpm fetch-ncva --event power-league --season archive   one event (both flags, or neither)
 *   pnpm fetch-ncva --rejoin                          rewrite the committed files' club slugs from clubSlugs; reads nothing
 *   pnpm fetch-ncva --dry-run                         read and report, write nothing
 *     --out <path>              write one event's file somewhere else (with --event)
 *     --fetched-at <iso>        stamp the file with this time (tests)
 *     --capture <file>          also save every answer read, in order, to <file> (JSON)
 *     --replay <file>           read the answers from a capture instead of the source: no request is made
 *     --allow-dropped-scores    write even when the read drops a scored match the committed file holds (a person has looked)
 *
 * The read is the whole event, every time (scripts/lib/ncva-read.ts): the event and its public flag, its age groups,
 * each kept age group's rounds, standings, pools and brackets and matches, and the event's groups, courts and team
 * rows, every list read page by page to its last page and held to the count the source gives. A day's read
 * (`filter[date]`) comes with the first tournament. Requests go through lib/sources/http.ts's HttpClient with
 * POLITE_USER_AGENT, which names the volleyball site (so the entry refuses any other build), one at a time, each
 * start, a retry's too, a second after the one before (lib/sources/tm2sign.ts `pacedFetch`), as the roster fetch's.
 *
 * What is written, and when (scripts/lib/ncva-event.ts):
 *   - nothing for an event whose public flag has never been on: with no committed file and the flag off the run
 *     stops after one request and writes nothing;
 *   - a flag off (the event's or a round's) leaves the results it covers out of the file; the schedule and the
 *     teams stay. A flag that was on in the committed file and is off now ends the run with exit 3, the file
 *     written, so the refresh workflow can open an issue;
 *   - a read that would drop a scored match the committed file holds is refused (exit 1, nothing written), unless a
 *     flag turned off explains it (a result hidden, the match still listed) or --allow-dropped-scores is given;
 *   - a read that loses a standings line of an age group whose results are still public, or more matches or team rows
 *     than a live season loses (`lossAllowance`: 1 %, at least 5), is refused the same way unless --allow-losses is
 *     given; fewer lost matches or rows are written and listed in the log;
 *   - --replay builds from a capture only into --out, never a registered event's committed file (refused before
 *     anything is read); --capture saves the read's answers, on a dry run and a failure too, never over an event
 *     file (a committed one or this run's --out; refused the same way); a dry run writes no event file and never exits 3;
 *   - the file is written only when its content key (everything but `fetchedAt`) differs from the committed file's,
 *     whole or not at all (a temporary file beside it, renamed over it).
 * Each team's club slug comes from `clubSlugs` in data/volleyball/club-rosters.json (`tm2-<club name>` → a record of
 * data/volleyball/clubs.json): the fetch is build-only, so the pages never read that file. The run log reports the
 * shapes of team rows that are not one row a team (scripts/lib/ncva-event.ts), clubs with no slug, each flag off, and
 * the sets with a side over 99 (`setPointsLegible`: a typing error at the source, kept as stated; a note, not a refusal).
 *
 * Exit: 0 done (written, unchanged, or nothing to write yet); 1 failed or refused (the committed file stays as it
 * was); 3 written, and a public flag that was on is now off.
 *
 * Node's built-in fetch ignores HTTPS_PROXY; behind a proxy run it with NODE_USE_ENV_PROXY=1 (Node 22.21+).
 */

import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { parseFetchedAtFlag } from '../lib/cli-flags';
import { NCVA_EVENTS, ncvaEvent, type NcvaEventInfo, type NcvaSeasonSlot } from '../lib/ncva/events';
import { ncvaFilePath, ncvaSeasonOf } from '../lib/ncva/ncva';
import { NcvaEventFileSchema, formatNcvaEventFile, isScored, ncvaContentKey, setPointsLegible, type NcvaEventFile } from '../lib/ncva/schema';
import { HttpClient } from '../lib/sources/http';
import { TM2_SPACING_MS, pacedFetch, tm2signJson } from '../lib/sources/tm2sign';
import { SPORT_ID } from '../lib/sports/current';
import { runCliIfMain } from './cli';
import { assembleEventFile, decideWrite, rejoinClubs, type NcvaReport } from './lib/ncva-event';
import { readEventWhole, type Tm2Get } from './lib/ncva-read';

const REPO = path.resolve(import.meta.dirname, '..');
const USAGE =
  'Usage: pnpm fetch-ncva [--event <key> --season current|archive] [--rejoin] [--dry-run] [--out <path>] [--fetched-at <iso>] [--capture <file>] [--replay <file> --out <path>] [--allow-dropped-scores] [--allow-losses]\n' +
  '  --capture <file>  save every answer of the read to <file> (a dry run saves it too)\n' +
  '  --replay <file>   build from a saved capture, no request; needs --out, never a committed event file\'s path, so a capture never replaces one\n' +
  '  --capture <file>  never an event file\'s path (a committed one, or this run\'s --out)';

/** Exit 3: written, and a public flag that was on is now off (the workflow opens an issue). */
export const EXIT_FLAG_TURNED_OFF = 3;

interface Args {
  events: NcvaEventInfo[];
  out: string | null;
  rejoin: boolean;
  dryRun: boolean;
  fetchedAt: string | null;
  capture: string | null;
  replay: string | null;
  allowDroppedScores: boolean;
  allowLosses: boolean;
  help: boolean;
}

function parseArgs(argv: readonly string[]): Args {
  const args: Args = { events: [...NCVA_EVENTS], out: null, rejoin: false, dryRun: false, fetchedAt: null, capture: null, replay: null, allowDroppedScores: false, allowLosses: false, help: false };
  let key: string | null = null;
  let season: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${flag} needs a value\n${USAGE}`);
      return v;
    };
    if (flag === '--event') key = value();
    else if (flag === '--season') season = value();
    else if (flag === '--out') args.out = path.resolve(value());
    else if (flag === '--rejoin') args.rejoin = true;
    else if (flag === '--dry-run') args.dryRun = true;
    else if (flag === '--fetched-at') args.fetchedAt = new Date(parseFetchedAtFlag(value())).toISOString().replace(/\.000Z$/, 'Z');
    else if (flag === '--capture') args.capture = path.resolve(value());
    else if (flag === '--replay') args.replay = path.resolve(value());
    else if (flag === '--allow-dropped-scores') args.allowDroppedScores = true;
    else if (flag === '--allow-losses') args.allowLosses = true;
    else if (flag === '--help') args.help = true;
    else throw new Error(`unknown flag ${flag}\n${USAGE}`);
  }
  if ((key === null) !== (season === null)) throw new Error(`--event and --season go together\n${USAGE}`);
  if (key !== null) {
    if (season !== 'current' && season !== 'archive') throw new Error(`--season is current or archive, not ${season}\n${USAGE}`);
    args.events = [ncvaEvent(key, season as NcvaSeasonSlot)];
  }
  if (args.out !== null && args.events.length !== 1) throw new Error(`--out needs one event (--event and --season)\n${USAGE}`);
  if (args.capture !== null && args.replay !== null) throw new Error(`--capture and --replay do not go together\n${USAGE}`);
  if (args.rejoin && (args.capture !== null || args.replay !== null)) throw new Error(`--rejoin reads nothing: no --capture or --replay\n${USAGE}`);
  // A capture is a past read (or a cut fixture): built into the committed file's place it could replace a whole
  // season with what it holds, so it is written only where --out says.
  if (args.replay !== null && args.out === null && !args.help) throw new Error(`--replay needs --out: a capture never replaces the committed file\n${USAGE}`);
  return args;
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
  console.log(
    `${label}: ${c.ageGroups} age groups, ${c.rounds} rounds, ${c.groups} groups, ${c.pools} pools and ${c.brackets} brackets, ` +
      `${c.courts} courts at ${c.sites} sites, ${c.teams} teams on ${c.teamRows} rows (${c.teamsWithoutCode} with no code, ${c.teamsWithClubSlug} with a club record), ` +
      `${c.matches} matches (${c.scoredMatches} scored), ${c.standings} standings lines`,
  );
  for (const s of r.splitCodes) {
    console.log(`  one code, two teams: ${s.code} is on rows ${s.rows.map((x) => `${x.id} "${x.name}" (club_team_id ${x.clubTeamId}, ${x.matches} matches)`).join(', ')}: each row a team of its own`);
  }
  for (const s of r.reentered) {
    console.log(`  one team, two rows in one age group: ${s.code} in ${s.ageGroupId}: ${s.rows.map((x) => `${x.id} "${x.name}" (club_team_id ${x.clubTeamId}, ${x.matches} matches)`).join(', ')}`);
  }
  for (const s of r.oneSlotTwoCodes) {
    console.log(`  one club_team_id, two codes: ${s.clubTeamId} on ${s.rows.map((x) => `${x.id} ${x.code} "${x.name}" (age group ${x.ageGroupId})`).join(', ')}: two teams until a person joins them`);
  }
  for (const s of r.renamedRows) console.log(`  rows of one team named two ways: ${s.slug}: ${s.names.join(' / ')}${s.clubs.length > 1 ? ` (club ${s.clubs.join(' / ')})` : ''}`);
  if (r.unmappedClubs.length > 0) {
    console.log(`  clubs a kept row names with no record in clubSlugs (${r.unmappedClubs.length}; rows each): ${r.unmappedClubs.map((u) => `${u.club} (${u.rows})`).join(', ')}`);
  }
  for (const f of r.flagsOff) console.log(`  public flag off: ${f}`);
  for (const c of r.contestedFormerSlugs) {
    console.log(`  former slug ${c.slug} would go to ${c.teams.join(', ')}: kept by none of them; a person decides which team an old address finds`);
  }
  if (r.outsideRows.length > 0) console.log(`  work teams of an age group the file does not keep (their id kept, no team): ${r.outsideRows.join(', ')}`);
  if (r.resultsLeftOut > 0) console.log(`  ${r.resultsLeftOut} matches' results left out (their flag is off)`);
}

/** A path as the file system names it: its realpath where it exists, else its folder's realpath and its name. */
function realPath(p: string): string {
  const resolved = path.resolve(p);
  try {
    return realpathSync(resolved);
  } catch {
    try {
      return path.join(realpathSync(path.dirname(resolved)), path.basename(resolved));
    } catch {
      return resolved;
    }
  }
}

/** Whether two paths name one file (resolved, and as realpaths). */
function samePath(a: string, b: string): boolean {
  return path.resolve(a) === path.resolve(b) || realPath(a) === realPath(b);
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
  console.log(`wrote ${path.relative(process.cwd(), out)}`);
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
  const clubSlugs = seams.clubSlugs ?? readClubSlugs();

  if (args.rejoin) {
    for (const info of args.events) {
      const out = outOf(info);
      const previous = readPrevious(out);
      if (previous === null) {
        console.log(`fetch-ncva: no ${path.relative(process.cwd(), out)} to rejoin`);
        continue;
      }
      const next = rejoinClubs(previous, clubSlugs);
      const linked = next.teams.filter((t) => t.clubSlug !== null).length;
      if (ncvaContentKey(next) === ncvaContentKey(previous)) console.log(`fetch-ncva: ${info.key} ${ncvaSeasonOf(info)}: club slugs unchanged (${linked} teams linked)`);
      else if (args.dryRun) console.log(`fetch-ncva: ${info.key} ${ncvaSeasonOf(info)}: club slugs would change (${linked} teams linked); dry run, nothing written`);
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
    const http = new HttpClient({ concurrency: 1, spacingMs: 0, onLog: (line) => console.log(line), fetchImpl: paced, ...(seams.sleep ? { sleep: seams.sleep } : {}) });
    get = async (url) => {
      requests += 1;
      const body = await tm2signJson(http, url);
      if (args.capture) saved.answers.push({ url, body });
      if (requests % 50 === 0) console.log(`fetch-ncva: ${requests} requests`);
      return body;
    };
  }

  let code = 0;
  try {
    for (const info of args.events) {
      const season = ncvaSeasonOf(info);
      const label = `fetch-ncva: ${info.key} ${season} (event ${info.eventId})`;
      const out = outOf(info);
      const previous = readPrevious(out);
      const started = Date.now();
      const read = await readEventWhole(get, info, { stopIfPrivate: previous === null });
      if (read.kind === 'private') {
        console.log(`${label}: the event's public flag is off and has never been on here: nothing written`);
        continue;
      }
      const fetchedAt = args.fetchedAt ?? (capture ? capture.readAt.replace(/\.\d{3}Z$/, 'Z') : new Date(started).toISOString().replace(/\.\d{3}Z$/, 'Z'));
      const { file, report } = assembleEventFile({ read, info, season, clubSlugs, fetchedAt, previous });
      printReport(label, report);
      // Sets with a side over 99 (a typing error at the source): kept as stated, printed by no page; a note, never a refusal.
      const illegible = file.matches.filter((m) => m.points.some((p) => !setPointsLegible(p)));
      if (illegible.length > 0) {
        const sets = illegible.reduce((n, m) => n + m.points.filter((p) => !setPointsLegible(p)).length, 0);
        console.log(`${label}: ${sets} sets with a side over 99 (kept as the source states them; no page prints their points), matches ${illegible.map((m) => m.id).join(', ')}`);
      }
      if (!capture) console.log(`${label}: ${requests} requests so far, ${((Date.now() - started) / 1000).toFixed(0)} s for this event`);
      const decision = decideWrite(previous, file, { allowDroppedScores: args.allowDroppedScores, allowLosses: args.allowLosses });
      if (decision.action === 'refuse') {
        for (const r of decision.reasons) console.error(`FAILED: ${label}: ${r}`);
        console.error(`FAILED: ${label}: nothing written`);
        code = 1;
        continue;
      }
      for (const f of decision.flagsTurnedOff) console.log(`::warning title=NCVA public flag turned off::${label}: ${f} was public and is not now; its results are left out`);
      if (decision.action === 'unchanged') {
        console.log(`${label}: no shown fact changed since ${previous!.fetchedAt}: nothing written`);
      } else if (args.dryRun) {
        console.log(`${label}: would write ${file.matches.filter(isScored).length} scored matches; dry run, nothing written`);
      } else {
        if (decision.droppedScored.length > 0) console.log(`${label}: ${decision.droppedScored.length} scored matches dropped (--allow-dropped-scores)`);
        const { matches, teamRows, standings } = decision.losses;
        if (matches.length > 0) console.log(`${label}: ${matches.length} matches gone since the committed file: ${matches.join(', ')}`);
        if (teamRows.length > 0) console.log(`${label}: ${teamRows.length} team rows gone since the committed file: ${teamRows.join(', ')}`);
        if (standings.length > 0) console.log(`${label}: ${standings.length} standings lines gone (--allow-losses): ${standings.join(', ')}`);
        writeFile(out, file);
        // Exit 3 says a file was written with a flag turned off; a dry run writes nothing, so it never ends 3.
        if (decision.flagsTurnedOff.length > 0 && code === 0) code = EXIT_FLAG_TURNED_OFF;
      }
    }
  } finally {
    if (args.capture) {
      mkdirSync(path.dirname(args.capture), { recursive: true });
      writeFileSync(args.capture, JSON.stringify(saved));
      console.log(`fetch-ncva: ${saved.answers.length} answers saved to ${args.capture}`);
    }
    if (!capture) console.log(`fetch-ncva: ${requests} requests`);
  }
  return code;
}

runCliIfMain(import.meta.url, (argv) => {
  if (SPORT_ID !== 'volleyball') {
    throw new Error(`run it as pnpm fetch-ncva (SCVAL_SPORT=volleyball; this is ${SPORT_ID}): the requests name the build's site in their User-Agent, and the files are the volleyball build's`);
  }
  return main(argv);
});
