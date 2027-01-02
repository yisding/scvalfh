#!/usr/bin/env tsx
/**
 * Captures a season of college field hockey, the NCAA's three divisions, into data/field-hockey/college-results/<year>.json:
 * what the college ranking is built from (DESIGN §83; DATA-SOURCES §1.22). Run by hand: no workflow.
 *
 *   pnpm fetch-college-results --season 2026 --boards <folder>
 *     --boards <folder>          where the answers are kept (d1-2026-08-28.json): a day that is there is not asked for again.
 *                                The last week's are not kept, as their scores may still be coming in.
 *     --captured-on YYYY-MM-DD   stamp the file with this day (default: today, UTC)
 *     --dry-run                  read and report, write no results file
 *
 * One request at a time, a second apart: about 340 for a whole season. The games of college-corrections.json replace the
 * boards' own, and what is left without a score is printed. Then `pnpm build-college-rating`.
 *
 * Node's built-in fetch ignores HTTPS_PROXY; behind a proxy run it with NODE_USE_ENV_PROXY=1 (Node 22.21+).
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { isCalendarDate } from '../../src/core/schema-primitives';
import { DIVISIONS, type Division } from '../../src/domain/college-rating/divisions';
import type { CollegeCorrection } from '../../src/ingest/college-rating/corrections-schema';
import { COLLEGE_RESULTS_DIR, REPO_ROOT, readCollegeCorrections } from '../../src/ingest/college-rating/files';
import { crossovers, isComplete, seasonDays, seasonResults } from '../../src/ingest/college-rating/results';
import { resultsText } from '../../src/ingest/college-rating/results-schema';
import { HttpClient } from '../../src/ingest/sources/http';
import { NCAA_USER_AGENT, boardUrl, parseBoard, type NcaaContest } from '../../src/ingest/sources/ncaa';
import { runCliIfMain } from '../lib/cli';

/** How long after a day its scores may still change. */
const SETTLES_MS = 7 * 86_400_000;

export async function main(argv: readonly string[], seams: { fetchImpl?: typeof fetch; outDir?: string; spacingMs?: number; corrections?: readonly CollegeCorrection[] } = {}): Promise<number> {
  const { values: args } = parseArgs({
    args: [...argv],
    options: {
      season: { type: 'string' },
      boards: { type: 'string' },
      'captured-on': { type: 'string', default: new Date().toISOString().slice(0, 10) },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const season = Number(args.season);
  if (!Number.isInteger(season) || season < 2021) throw new Error('--season takes the year of a fall, 2021 or later');
  const capturedOn = args['captured-on'];
  if (!isCalendarDate(capturedOn)) throw new Error('--captured-on takes YYYY-MM-DD');
  if (args.boards === undefined) throw new Error('--boards names the folder the answers are kept in');
  mkdirSync(args.boards, { recursive: true });

  const http = new HttpClient({
    concurrency: 1,
    spacingMs: seams.spacingMs ?? 1000,
    userAgent: NCAA_USER_AGENT,
    onLog: (line) => console.log(line),
    fetchImpl: seams.fetchImpl,
  });
  const settled = new Date(Date.parse(capturedOn) - SETTLES_MS).toISOString().slice(0, 10);
  let asked = 0;
  const boards: [Division, NcaaContest[]][] = [];
  for (const division of DIVISIONS) {
    for (const date of seasonDays(season).filter((d) => d <= capturedOn)) {
      const file = path.join(args.boards, `${division}-${date}.json`);
      const kept = date <= settled && existsSync(file);
      if (!kept) asked += 1;
      const answer: unknown = JSON.parse(kept ? readFileSync(file, 'utf8') : (await http.text(boardUrl(division, date), 'application/json')).body);
      // Read first: an answer that is not a board is not kept.
      boards.push([division, parseBoard(answer)]);
      if (!kept && date <= settled) writeFileSync(file, JSON.stringify(answer));
    }
  }

  const { results, skipped } = seasonResults(season, boards, capturedOn, seams.corrections ?? readCollegeCorrections());
  for (const line of skipped) console.log(line);
  // The rounds without a host go by their names on the boards (results.ts): under another name they would be read as home games.
  if (capturedOn > seasonDays(season).at(-1)! && !isComplete(results)) throw new Error(`${season} is over, and the boards do not name two semifinals and a final in each division`);
  if (results.games.length === 0) {
    console.log(`${season}: no game is over yet; nothing to write`);
    return 0;
  }
  const teams = DIVISIONS.map((d) => `${d} ${results.schools.filter(([, , division]) => division === d).length}`).join(', ');
  console.log(
    `${season}: ${results.schools.length} schools (${teams}), ${results.games.length} games, ${crossovers(results).length} between divisions, through ${results.games.at(-1)![0]}; ${asked} requests`,
  );
  const text = resultsText(results);
  if (args['dry-run']) return 0;
  const out = path.join(seams.outDir ?? path.join(REPO_ROOT, COLLEGE_RESULTS_DIR), `${season}.json`);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, text);
  console.log(`wrote ${path.relative(process.cwd(), out)}`);
  return 0;
}

runCliIfMain(import.meta.url, main);
