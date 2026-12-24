#!/usr/bin/env tsx
/**
 * Build data/<sport>/history-2025-26.json, last season's final standings and all-league teams, one entry per league, from the
 * leagues' own documents (DATA-SOURCES; src/ingest/history/). A league that published none we could read is `unavailable`,
 * with the reason. Run once a season, by hand: the documents come out once a year, and the committed file is the only place
 * last season's standings exist (MaxPreps' league pages always serve the current table).
 *
 *   pnpm build-history                      field hockey; SCVAL_SPORT=<sport> for another
 *   pnpm build-history --from <dir>         read SCVAL's documents from saved files (tests/fixtures/scval, or
 *                                           tests/fixtures/<sport>/scval-history)
 *   pnpm build-history --bval-from <dir> --retrieved-on YYYY-MM-DD
 *                                           the same for BVAL's; only who saved them knows the day they were read
 *   pnpm build-history --out <path>         write somewhere else
 *   pnpm build-history --dry-run
 *
 * Nothing is written, and the run exits 1, unless the file passes src/domain/history/history-schema.ts and no problem was found
 * (an unresolved school, a missing block). The output is record-only: the documents have no game-level data, so their finish
 * order is the only ordering that can be published honestly, and no points column is worked out.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { DATA_DIR, IS_FIELD_HOCKEY } from '../../src/catalog/sports/current';
import { isCalendarDate } from '../../src/core/schema-primitives';
import { stableStringify } from '../../src/core/stable-json';
import { HistorySchema } from '../../src/domain/history/history-schema';
import { buildFieldHockeyHistory } from '../../src/ingest/history/field-hockey';
import { buildOtherSportHistory } from '../../src/ingest/history/other-sports';
import { runCliIfMain } from '../lib/cli';
import { asPath, asText, readFlags, type FlagTable } from '../lib/flags';

interface Args {
  from: string | null;
  bvalFrom: string | null;
  retrievedOn: string;
  out: string;
  dryRun: boolean;
}

type Flags = Omit<Args, 'retrievedOn'> & { retrievedOn: string | null };

const FLAGS: FlagTable<Flags> = {
  '--from': { to: 'from', read: asPath },
  '--bval-from': { to: 'bvalFrom', read: asPath },
  '--retrieved-on': { to: 'retrievedOn', read: asText },
  '--out': { to: 'out', read: asPath },
  '--dry-run': { to: 'dryRun', is: true },
};

function parseArgs(argv: readonly string[]): Args {
  const defaults: Flags = { from: null, bvalFrom: null, retrievedOn: null, out: path.join(process.cwd(), DATA_DIR, 'history-2025-26.json'), dryRun: false };
  const { retrievedOn, ...args } = readFlags(argv, defaults, FLAGS);
  if (retrievedOn !== null && !isCalendarDate(retrievedOn)) {
    throw new Error(`--retrieved-on must be a date written YYYY-MM-DD, got "${retrievedOn}"`);
  }
  // Offline, the documents were read whenever the fixtures were saved; today would be a guess.
  if (args.bvalFrom && retrievedOn === null) {
    throw new Error('--bval-from needs --retrieved-on YYYY-MM-DD: the day those BVAL files were read');
  }
  return { ...args, retrievedOn: retrievedOn ?? new Date().toISOString().slice(0, 10) };
}

export async function main(argv: readonly string[]): Promise<number> {
  const { out, dryRun, ...inputs } = parseArgs(argv);
  const build = IS_FIELD_HOCKEY ? buildFieldHockeyHistory : buildOtherSportHistory;
  const { history, problems } = await build({ ...inputs, log: (line) => console.log(line), warn: (line) => console.warn(line) });

  // The schema's module does not load the committed file (src/store/history/history.ts does), so a broken committed
  // file cannot stop the rebuild that replaces it.
  const json = stableStringify(history);
  const parsed = HistorySchema.safeParse(JSON.parse(json));
  if (!parsed.success) {
    for (const i of parsed.error.issues.slice(0, 10)) problems.push(`schema: ${i.path.join('.') || '(root)'}: ${i.message}`);
  }

  if (problems.length) {
    console.error(`\nFAILED: ${problems.length} problem(s), nothing written:`);
    for (const p of problems) console.error(`  ${p}`);
    return 1;
  }
  if (dryRun) {
    console.log('\ndry run: valid, nothing written');
    return 0;
  }
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, json, 'utf8');
  console.log(`\nwrote ${path.relative(process.cwd(), out)}`);
  return 0;
}

runCliIfMain(import.meta.url, main);
