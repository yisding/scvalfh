#!/usr/bin/env tsx
/**
 * Capture USA Field Hockey's National Indoor Tournament Qualifier result sheets (PDFs, src/ingest/tournament-captures/nitq-sheets.ts) into
 * data/field-hockey/ranking-results/<id>.json, as inputs to the national club rating (DESIGN §53, DATA-SOURCES §1.16g).
 * The sites are listed in src/ingest/tournament-captures/nitq-editions.ts (NITQ_SHEET_SITES), with the one Regional Club Championship posted
 * the same way (HISTORY_SHEET_EDITIONS, src/ingest/tournament-captures/rating-history-editions.ts, DESIGN §71); qualifiers run on TourneyMachine are
 * captured by `pnpm fetch-past-results --set ranking` instead.
 *
 *   pnpm fetch-nitq-sheets                          every site in the list
 *   pnpm fetch-nitq-sheets --edition <id>           one
 *   pnpm fetch-nitq-sheets --capture <dir>          also save the PDFs read
 *   pnpm fetch-nitq-sheets --from <dir>             read saved PDFs instead of the network
 *   pnpm fetch-nitq-sheets --captured-on YYYY-MM-DD stamp the files with this day (default: today, UTC)
 *   pnpm fetch-nitq-sheets --dry-run                read and report, write nothing
 *
 * Needs `pdftotext` (Poppler) on the PATH. A sheet whose rows it cannot read, or whose crossover names no alias settles,
 * fails the run and writes nothing for that site. Node's built-in fetch ignores HTTPS_PROXY; behind a proxy run it with
 * NODE_USE_ENV_PROXY=1.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { PastEditionSchema } from '../../src/domain/tournaments/past-results-schema';
import { HttpClient } from '../../src/ingest/sources/http';
import { stableStringify } from '../../src/core/stable-json';
import { runCliIfMain } from '../lib/cli';
import { asPath, asText, readFlags, type FlagTable } from '../lib/flags';
import { NITQ_SHEET_SITES } from '../../src/domain/club-rating/nitq-editions';
import { type NitqSheetSite } from '../../src/domain/club-rating/capture-config';
import { HISTORY_SHEET_EDITIONS } from '../../src/domain/club-rating/history-editions';
import { assembleSheetEdition } from '../../src/ingest/tournament-captures/nitq-sheets';

const SHEET_EDITIONS: readonly NitqSheetSite[] = [...NITQ_SHEET_SITES, ...HISTORY_SHEET_EDITIONS];

const USAGE = 'Usage: pnpm fetch-nitq-sheets [--edition <id>] [--capture <dir>] [--from <dir>] [--captured-on YYYY-MM-DD] [--dry-run]';

interface Args {
  sites: NitqSheetSite[];
  capture: string | null;
  from: string | null;
  capturedOn: string;
  dryRun: boolean;
}

type Flags = Omit<Args, 'sites'> & { edition: string | null; help: boolean };

const FLAGS: FlagTable<Flags> = {
  '--edition': { to: 'edition', read: asText },
  '--capture': { to: 'capture', read: asPath },
  '--from': { to: 'from', read: asPath },
  '--captured-on': { to: 'capturedOn', read: asDay },
  '--dry-run': { to: 'dryRun', is: true },
  '--help': { to: 'help', is: true, last: true },
};

function asDay(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`--captured-on takes YYYY-MM-DD\n${USAGE}`);
  return value;
}

/** null when the run was only asked for its usage, which is then printed. */
function parseArgs(argv: readonly string[]): Args | null {
  const defaults: Flags = { edition: null, capture: null, from: null, capturedOn: new Date().toISOString().slice(0, 10), dryRun: false, help: false };
  const { edition, help, ...args } = readFlags(argv, defaults, FLAGS, USAGE);
  if (help) {
    console.log(USAGE);
    return null;
  }
  if (edition === null) return { ...args, sites: [...SHEET_EDITIONS] };
  const one = SHEET_EDITIONS.find((s) => s.id === edition);
  if (!one) throw new Error(`unknown sheet edition ${edition}: expected one of ${SHEET_EDITIONS.map((s) => s.id).join(', ')}`);
  return { ...args, sites: [one] };
}

/** A sheet's file name in a --capture or --from directory: the last part of its URL. */
export function sheetFileName(url: string): string {
  return decodeURIComponent(url.slice(url.lastIndexOf('/') + 1));
}

function pdfText(bytes: Uint8Array): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'nitq-sheet-'));
  try {
    const file = path.join(dir, 'sheet.pdf');
    writeFileSync(file, bytes);
    return execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function main(argv: readonly string[], fetchImpl: typeof fetch = globalThis.fetch): Promise<number> {
  const args = parseArgs(argv);
  if (!args) return 0;
  const http = new HttpClient({ fetchImpl, concurrency: 1, spacingMs: 1000, onLog: (l) => console.log(l) });
  const read = async (url: string): Promise<Uint8Array> => {
    const name = sheetFileName(url);
    if (args.from) return new Uint8Array(readFileSync(path.join(args.from, name)));
    const body = (await http.bytes(url)).body;
    if (args.capture) {
      mkdirSync(args.capture, { recursive: true });
      writeFileSync(path.join(args.capture, name), body);
    }
    return body;
  };

  const outDir = path.resolve(import.meta.dirname, '..', '..', 'data', 'field-hockey', 'ranking-results');
  for (const site of args.sites) {
    const texts = new Map<string, string>();
    for (const sheet of site.sheets) texts.set(sheet.url, pdfText(await read(sheet.url)));
    const edition = PastEditionSchema.parse(assembleSheetEdition(site, texts, args.capturedOn));
    const teams = edition.divisions.reduce((n, d) => n + d.teams.length, 0);
    const games = edition.divisions.reduce((n, d) => n + d.games.length, 0);
    console.log(`${site.id}: ${edition.divisions.length} divisions, ${teams} teams, ${games} games`);
    if (args.dryRun) continue;
    const out = path.join(outDir, `${site.id}.json`);
    mkdirSync(outDir, { recursive: true });
    const body = stableStringify(edition);
    if (existsSync(out) && readFileSync(out, 'utf8') === body) console.log(`${site.id}: unchanged`);
    else writeFileSync(out, body);
  }
  return 0;
}

runCliIfMain(import.meta.url, main);
