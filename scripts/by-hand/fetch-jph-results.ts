#!/usr/bin/env tsx
/**
 * Capture Junior Premier Hockey's league seasons (src/domain/club-rating/jph-editions.ts; 2024's in
 * history-2023-24-editions.ts) into data/field-hockey/ranking-results/<id>.json, inputs to the national club rating
 * (DESIGN §68.3, DATA-SOURCES §1.16m).
 *
 *   pnpm fetch-jph-results                           every season in the list
 *   pnpm fetch-jph-results --edition <id>            one: jpil-2027 after each playing day of this winter's league
 *   pnpm fetch-jph-results --capture <dir>           also save the pages read
 *   pnpm fetch-jph-results --from <dir>              read saved pages instead of the network
 *   pnpm fetch-jph-results --captured-on YYYY-MM-DD  stamp the files with this day (default: today, UTC)
 *   pnpm fetch-jph-results --dry-run                 read and report, write no results file (--capture still saves its
 *                                                    pages)
 *
 * Two pages a competition, one request at a time, a second apart (src/ingest/sources/http.ts). A page the parser cannot
 * read, a competition under another name, or games outside the listed dates fails the run and writes nothing for that
 * edition.
 *
 * Run by hand: no workflow. Field hockey's alone. Node's built-in fetch ignores HTTPS_PROXY; behind a proxy run it with
 * NODE_USE_ENV_PROXY=1.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { HISTORY_2023_24_JPH_EDITIONS } from '../../src/domain/club-rating/history-2023-24-editions';
import { JPH_EDITIONS } from '../../src/domain/club-rating/jph-editions';
import { PastEditionSchema, RANKING_RESULTS_DIR } from '../../src/domain/tournaments/past-results-schema';
import { altiusMatchesUrl, altiusTeamsUrl, parseAltiusMatches, parseAltiusTeams } from '../../src/ingest/sources/altius';
import { HttpClient } from '../../src/ingest/sources/http';
import { stableStringify } from '../../src/core/stable-json';
import { runCliIfMain } from '../lib/cli';
import { assembleJphEdition, type JphPages } from '../../src/ingest/tournament-captures/jph-results';

const EDITIONS = [...HISTORY_2023_24_JPH_EDITIONS, ...JPH_EDITIONS];

/** The saved page's file name in a --capture or --from directory. */
export const jphPageFileName = (competition: number, page: 'matches' | 'teams') => `${competition}.${page}.html`;

export async function main(argv: readonly string[], fetchImpl: typeof fetch = globalThis.fetch): Promise<number> {
  const { values: args } = parseArgs({
    args: [...argv],
    options: {
      edition: { type: 'string' },
      capture: { type: 'string' },
      from: { type: 'string' },
      'captured-on': { type: 'string', default: new Date().toISOString().slice(0, 10) },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const editions = EDITIONS.filter((e) => args.edition === undefined || e.id === args.edition);
  if (editions.length === 0) throw new Error(`unknown edition ${args.edition}: expected one of ${EDITIONS.map((e) => e.id).join(', ')}`);
  const capturedOn = args['captured-on'];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(capturedOn)) throw new Error('--captured-on takes YYYY-MM-DD');

  const http = new HttpClient({ fetchImpl, concurrency: 1, spacingMs: 1000, onLog: (l) => console.log(l) });
  const read = async (competition: number, page: 'matches' | 'teams', url: string): Promise<string> => {
    const name = jphPageFileName(competition, page);
    if (args.from) return readFileSync(path.join(args.from, name), 'utf8');
    const { body } = await http.text(url);
    if (args.capture) {
      mkdirSync(args.capture, { recursive: true });
      writeFileSync(path.join(args.capture, name), body);
    }
    return body;
  };

  const outDir = path.resolve(import.meta.dirname, '..', '..', RANKING_RESULTS_DIR);
  for (const config of editions) {
    const pages = new Map<number, JphPages>();
    for (const { id } of config.competitions) {
      pages.set(id, {
        matches: parseAltiusMatches(await read(id, 'matches', altiusMatchesUrl(id))),
        teams: parseAltiusTeams(await read(id, 'teams', altiusTeamsUrl(id))),
      });
    }
    const edition = PastEditionSchema.parse(assembleJphEdition(config, pages, capturedOn));
    const games = edition.divisions.flatMap((d) => d.games);
    console.log(`${config.id}: ${edition.divisions.length} divisions, ${games.length} games (${games.filter((g) => g.score).length} with a score)`);
    if (args['dry-run']) continue;
    const out = path.join(outDir, `${config.id}.json`);
    const body = stableStringify(edition);
    if (existsSync(out) && readFileSync(out, 'utf8') === body) console.log(`${config.id}: unchanged`);
    else writeFileSync(out, body);
  }
  return 0;
}

runCliIfMain(import.meta.url, main);
