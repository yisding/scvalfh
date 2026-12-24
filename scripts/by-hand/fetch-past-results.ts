#!/usr/bin/env tsx
/**
 * Capture finished TourneyMachine tournaments (src/ingest/tournament-captures/past-results-editions.ts) into
 * data/field-hockey/past-results/<id>.json, the archive /club-results prints (DESIGN §44, DATA-SOURCES §1.16c).
 *
 *   pnpm fetch-past-results                          every edition in the list
 *   pnpm fetch-past-results --edition <id>           one
 *   pnpm fetch-past-results --capture <dir>          also save the pages read (tests/fixtures/past-results)
 *   pnpm fetch-past-results --from <dir>             read saved pages instead of the network
 *   pnpm fetch-past-results --captured-on YYYY-MM-DD stamp the files with this day (default: today, UTC)
 *   pnpm fetch-past-results --dry-run                read and report, write nothing
 *   pnpm fetch-past-results --set ranking            the ranking-results list instead (below)
 *
 * Two lists, each written to its own folder:
 *   - `past` (the default): src/ingest/tournament-captures/past-results-editions.ts → data/field-hockey/past-results/, the archive
 *     /club-results prints.
 *   - `ranking`: src/ingest/tournament-captures/ranking-results-editions.ts, rating-history-editions.ts, nitq-editions.ts and
 *     nif-editions.ts, and src/domain/club-rating/club-event-editions.ts (clubs' own tournaments, §68.1) →
 *     data/field-hockey/ranking-results/, events kept as inputs to a national club rating (DESIGN §50, §53, §55); the
 *     site prints them as tournament editions with no club ties (§58).
 *
 * A finished event's JSON feed is gone (DATA-SOURCES §1.16b), so this reads the two public pages that still answer:
 * the tournament page once, then each division's page, through src/ingest/sources/http.ts (one request at a time, a second
 * apart). A page the parser cannot read, a champion who is not one of the division's teams, or a club or joint map
 * naming a team the pages do not print fails the run and writes nothing for that edition.
 *
 * Results of a finished event do not change, so there is no workflow: run it by hand when an edition is added.
 * Field hockey's alone. Node's built-in fetch ignores HTTPS_PROXY; behind a proxy run it with NODE_USE_ENV_PROXY=1.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { PastEditionSchema } from '../../src/domain/tournaments/past-results-schema';
import { HttpClient } from '../../src/ingest/sources/http';
import {
  parseTmDivisionPage,
  parseTmTournamentPage,
  type TmPageDivision,
} from '../../src/ingest/sources/tourneymachine/pages';
import { tmDivisionPageUrl, tmTournamentPageUrl } from '../../src/ingest/sources/tourneymachine/requests';
import { stableStringify } from '../../src/core/stable-json';
import { runCliIfMain } from '../lib/cli';
import { CLUB_EVENT_TM_EDITIONS } from '../../src/domain/club-rating/club-event-editions';
import { TM_EDITIONS } from '../../src/ingest/tournament-captures/past-results-editions';
import { NIF_TM_EDITIONS } from '../../src/domain/club-rating/nif-editions';
import { NITQ_TM_EDITIONS } from '../../src/domain/club-rating/nitq-editions';
import { HISTORY_TM_EDITIONS } from '../../src/domain/club-rating/history-editions';
import { type TmEditionConfig } from '../../src/domain/club-rating/capture-config';
import { RANKING_TM_EDITIONS } from '../../src/ingest/tournament-captures/ranking-results-editions';
import { assembleTmEdition, keptTmDivisions } from '../../src/ingest/tournament-captures/past-results-tm';

const USAGE =
  'Usage: pnpm fetch-past-results [--set past|ranking] [--edition <id>] [--capture <dir>] [--from <dir>] [--captured-on YYYY-MM-DD] [--dry-run]';

/** Each list of editions and the folder, under data/field-hockey/, its files are written to. */
export const EDITION_SETS = {
  past: { editions: TM_EDITIONS, folder: 'past-results' },
  ranking: { editions: [...RANKING_TM_EDITIONS, ...HISTORY_TM_EDITIONS, ...NITQ_TM_EDITIONS, ...NIF_TM_EDITIONS, ...CLUB_EVENT_TM_EDITIONS], folder: 'ranking-results' },
} as const satisfies Record<string, { editions: readonly TmEditionConfig[]; folder: string }>;
type SetName = keyof typeof EDITION_SETS;

interface Args {
  set: SetName;
  editions: TmEditionConfig[];
  capture: string | null;
  from: string | null;
  capturedOn: string;
  dryRun: boolean;
}

function parseArgs(argv: readonly string[]): Args | null {
  const args: Args = {
    set: 'past',
    editions: [],
    capture: null,
    from: null,
    capturedOn: new Date().toISOString().slice(0, 10),
    dryRun: false,
  };
  let edition: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${flag} needs a value\n${USAGE}`);
      return v;
    };
    if (flag === '--edition') edition = value();
    else if (flag === '--set') {
      const v = value();
      if (!Object.hasOwn(EDITION_SETS, v)) throw new Error(`--set takes ${Object.keys(EDITION_SETS).join(' or ')}\n${USAGE}`);
      args.set = v as SetName;
    } else if (flag === '--capture') args.capture = path.resolve(value());
    else if (flag === '--from') args.from = path.resolve(value());
    else if (flag === '--captured-on') {
      const v = value();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(`--captured-on takes YYYY-MM-DD\n${USAGE}`);
      args.capturedOn = v;
    } else if (flag === '--dry-run') args.dryRun = true;
    else if (flag === '--help') {
      console.log(USAGE);
      return null;
    } else throw new Error(`unknown flag ${flag}\n${USAGE}`);
  }
  const list = EDITION_SETS[args.set].editions;
  if (edition !== null) {
    const one = list.find((e) => e.id === edition);
    if (!one) throw new Error(`unknown ${args.set} edition ${edition}: expected one of ${list.map((e) => e.id).join(', ')}`);
    args.editions = [one];
  } else args.editions = [...list];
  return args;
}

/** The saved page's file name in a --capture or --from directory. */
export function pageFileName(editionId: string, divisionId: string | null): string {
  return divisionId ? `${editionId}.division-${divisionId}.html` : `${editionId}.tournament.html`;
}

export async function main(argv: readonly string[], fetchImpl: typeof fetch = globalThis.fetch): Promise<number> {
  const args = parseArgs(argv);
  if (!args) return 0;
  const http = new HttpClient({ fetchImpl, concurrency: 1, spacingMs: 1000, onLog: (l) => console.log(l) });
  const read = async (editionId: string, divisionId: string | null, url: string): Promise<string> => {
    const name = pageFileName(editionId, divisionId);
    if (args.from) return readFileSync(path.join(args.from, name), 'utf8');
    const body = (await http.text(url)).body;
    if (args.capture) {
      mkdirSync(args.capture, { recursive: true });
      writeFileSync(path.join(args.capture, name), body);
    }
    return body;
  };

  const outDir = path.resolve(import.meta.dirname, '..', '..', 'data', 'field-hockey', EDITION_SETS[args.set].folder);
  for (const config of args.editions) {
    const tournamentUrl = tmTournamentPageUrl(config.tournamentId);
    const tournament = parseTmTournamentPage(await read(config.id, null, tournamentUrl));
    const pages = new Map<string, TmPageDivision>();
    for (const d of keptTmDivisions(config, tournament.divisions)) {
      pages.set(d.id, parseTmDivisionPage(await read(config.id, d.id, tmDivisionPageUrl(config.tournamentId, d.id))));
    }
    const edition = PastEditionSchema.parse(assembleTmEdition(config, tournament, pages, args.capturedOn, tournamentUrl));
    const teams = edition.divisions.reduce((n, d) => n + d.teams.length, 0);
    const games = edition.divisions.reduce((n, d) => n + d.games.length, 0);
    const scored = edition.divisions.reduce((n, d) => n + d.games.filter((g) => g.score).length, 0);
    console.log(`${config.id}: ${edition.divisions.length} divisions, ${teams} teams, ${games} games (${scored} with a score)`);
    if (args.dryRun) continue;
    const out = path.join(outDir, `${config.id}.json`);
    mkdirSync(outDir, { recursive: true });
    const body = stableStringify(edition);
    if (existsSync(out) && readFileSync(out, 'utf8') === body) console.log(`${config.id}: unchanged`);
    else writeFileSync(out, body);
  }
  return 0;
}

runCliIfMain(import.meta.url, main);
