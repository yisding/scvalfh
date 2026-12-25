#!/usr/bin/env tsx
/**
 * Capture finished events of girls' club volleyball into data/volleyball/ranking-results/<id>.json, what the volleyball club
 * rating is built from (docs/design/volleyball-rating.md; DATA-SOURCES §1.20). Volleyball's alone, run by hand: no workflow.
 *
 *   pnpm fetch-volleyball-results --tm2sign 2136           an event of TM2Sign, the NCVA's and others', by its number there
 *   pnpm fetch-volleyball-results --sportwrench 2a3bf6edb  one of SportWrench, by the key in its page's address
 *   pnpm fetch-volleyball-results --aes PTAwMDAwNDE4Mjg90  one of Advanced Event Systems, by the key in its page's address
 *     --whole                    with --aes: every pool and bracket, not the Northern California teams' alone
 *     --capture <file>           also save every answer read (JSON)
 *     --replay <file>            read the answers from such a file: no request is made
 *     --captured-on YYYY-MM-DD   stamp the file with this day (default: today, UTC)
 *     --dry-run                  read and report, write no results file
 *
 * One request at a time, a second apart. An event is captured whole, once it is over, or again when more of a league has
 * been played: the file is replaced. Then `pnpm build-volleyball-rating`.
 *
 * Node's built-in fetch ignores HTTPS_PROXY; behind a proxy run it with NODE_USE_ENV_PROXY=1 (Node 22.21+).
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { HttpClient } from '../../src/ingest/sources/http';
import { pacedFetch } from '../../src/ingest/sources/tm2sign/requests';
import { readAesResults } from '../../src/ingest/volleyball-rating/aes-results';
import { REPO_ROOT, RESULTS_DIR } from '../../src/ingest/volleyball-rating/matches';
import { resultsText } from '../../src/ingest/volleyball-rating/results-schema';
import { readSportWrenchResults } from '../../src/ingest/volleyball-rating/sportwrench-results';
import { readTm2Results, type Get } from '../../src/ingest/volleyball-rating/tm2sign-results';
import { runCliIfMain } from '../lib/cli';

/** Every answer of one run, in the order asked. */
interface Capture {
  readAt: string;
  answers: { url: string; body: unknown }[];
}

export async function main(argv: readonly string[], seams: { fetchImpl?: typeof fetch; outDir?: string } = {}): Promise<number> {
  const { values: args } = parseArgs({
    args: [...argv],
    options: {
      tm2sign: { type: 'string' },
      sportwrench: { type: 'string' },
      aes: { type: 'string' },
      whole: { type: 'boolean', default: false },
      capture: { type: 'string' },
      replay: { type: 'string' },
      'captured-on': { type: 'string', default: new Date().toISOString().slice(0, 10) },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  if ([args.tm2sign, args.sportwrench, args.aes].filter((x) => x !== undefined).length !== 1) throw new Error('name one event: --tm2sign, --sportwrench or --aes');
  if (args.whole && args.aes === undefined) throw new Error('--whole goes with --aes: the other two are always read whole');
  const capturedOn = args['captured-on'];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(capturedOn)) throw new Error('--captured-on takes YYYY-MM-DD');

  const kept: Capture = args.replay ? (JSON.parse(readFileSync(args.replay, 'utf8')) as Capture) : { readAt: new Date().toISOString(), answers: [] };
  const answered = new Map(kept.answers.map((a) => [a.url, a.body]));
  const http = new HttpClient({ concurrency: 1, spacingMs: 0, onLog: (line) => console.log(line), fetchImpl: pacedFetch(seams.fetchImpl ?? globalThis.fetch) });
  const get: Get = async (url) => {
    if (args.replay) {
      if (!answered.has(url)) throw new Error(`the capture holds no answer for ${url}`);
      return answered.get(url);
    }
    const body = JSON.parse((await http.text(url, 'application/json')).body) as unknown;
    kept.answers.push({ url, body });
    return body;
  };

  let file;
  try {
    if (args.tm2sign !== undefined) file = await readTm2Results(get, Number(args.tm2sign), capturedOn);
    else if (args.sportwrench !== undefined) file = await readSportWrenchResults(get, args.sportwrench, capturedOn);
    else file = await readAesResults(get, args.aes!, capturedOn, { whole: args.whole });
  } finally {
    // A read that fails keeps its answers too: they say why.
    if (args.capture) writeFileSync(args.capture, JSON.stringify(kept));
  }

  const home = file.teams.filter(([code]) => code?.endsWith('NC')).length;
  console.log(`${file.id}: ${file.name} (${file.season}), ${file.teams.length} teams, ${home} with a Northern California code, ${file.matches.length} matches`);
  if (args['dry-run']) return 0;
  const out = path.join(seams.outDir ?? path.join(REPO_ROOT, RESULTS_DIR), `${file.id}.json`);
  writeFileSync(out, resultsText(file));
  console.log(`wrote ${path.relative(process.cwd(), out)}`);
  return 0;
}

runCliIfMain(import.meta.url, main);
