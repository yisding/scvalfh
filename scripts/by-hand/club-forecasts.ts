#!/usr/bin/env tsx
/**
 * Freezes the national club rating's forecasts of games before they are played, and scores them after (DESIGN §72.3).
 *
 *   pnpm club-forecasts                       freeze every listed event's games of the next 14 days
 *   pnpm club-forecasts --event <id>          one event of src/ingest/club-rating/forecast-events.ts
 *   pnpm club-forecasts --days 3              only the games of the next 3 days
 *   pnpm club-forecasts --dry-run             report, write nothing
 *   pnpm club-forecasts --score               how the frozen forecasts did, once their events are rated;
 *                                             writes nothing
 *
 * Run it a day or two before an event, once its schedule is up and the newest results are captured, and commit the
 * files it writes, data/field-hockey/club-rating/forecasts/<event>.json, before the first game: the commit is what
 * dates them. Run it again during an event for the games whose teams have become known. A frozen game is never frozen
 * again.
 *
 * A TourneyMachine event's schedule is read from its public pages, one request at a time, a second apart. Node's
 * built-in fetch ignores HTTPS_PROXY; behind a proxy run it with NODE_USE_ENV_PROXY=1.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { UPCOMING_EVENTS, type UpcomingEvent } from '../../src/ingest/club-rating/forecast-events';
import { HttpClient } from '../../src/ingest/sources/http';
import { parseTmDivisionPage, parseTmTournamentPage } from '../../src/ingest/sources/tourneymachine/pages';
import { tmDivisionPageUrl, tmTournamentPageUrl } from '../../src/ingest/sources/tourneymachine/requests';
import { runCliIfMain } from '../lib/cli';
import { poolChecks, seasonPriors } from '../../src/ingest/club-rating/build';
import { seasonOf } from '../../src/domain/club-rating/rated-events';
import { FORECAST_DIR, freeze, readForecastLogs, scoreLog } from '../../src/ingest/club-rating/forecast-log';
import { readRatedGames, readScheduledGames, REPO_ROOT, type RatedGame } from '../../src/ingest/club-rating/games';
import { makeResolver, readIdentity } from '../../src/ingest/club-rating/identity';

/** The games a TourneyMachine event's pages list with both teams named and no score. */
async function tmSchedule({ event: ev, tournamentId }: UpcomingEvent, read: (url: string) => Promise<string>): Promise<RatedGame[]> {
  const { divisions } = parseTmTournamentPage(await read(tmTournamentPageUrl(tournamentId!)));
  const missing = Object.keys(ev.divisions).filter((name) => !divisions.some((d) => d.name === name));
  if (missing.length > 0) throw new Error(`${ev.id} has no division ${missing.join(', ')}: it lists ${divisions.map((d) => d.name).join(', ')}`);
  const out: RatedGame[] = [];
  for (const d of divisions) {
    const age = ev.divisions[d.name];
    if (!age) continue;
    for (const g of parseTmDivisionPage(await read(tmDivisionPageUrl(tournamentId!, d.id))).games) {
      const [a, b] = g.sides;
      if (g.score || !a.teamId || !b.teamId) continue;
      out.push({
        event: ev.id,
        role: ev.kinds?.[d.name] ?? ev.role,
        season: seasonOf(g.date),
        age,
        date: g.date,
        teams: [a.name, b.name],
        score: [0, 0],
        ...(ev.seededPools ? { seeded: true } : {}),
      });
    }
  }
  return out;
}

function score(): number {
  const results = readRatedGames();
  const scored = readForecastLogs(REPO_ROOT).map((log) => ({ event: log.event, ...scoreLog(log, results) }));
  const line = (label: string, frozen: number, played: number, checks: Parameters<typeof poolChecks>[0]) => {
    const r = poolChecks(checks);
    const did =
      played === 0
        ? 'none played and captured yet'
        : `${played} played: winner ${(r.hit * 100).toFixed(1)}% of ${r.decisive}, margin RMSE ${r.rmse.toFixed(3)}, odds log loss ${r.odds!.logLoss.toFixed(3)} (coin flip ${r.odds!.coinLoss.toFixed(3)})`;
    console.log(`${label.padEnd(30)} ${String(frozen).padStart(4)} frozen, ${did}`);
  };
  for (const s of scored) {
    line(s.event, s.frozen, s.played, s.results);
    if (s.missing.length > 0) console.log(`  not in the results, so not scored: ${s.missing.join(', ')} (renamed? RENAMED_TEAMS in src/ingest/club-rating/forecast-log.ts)`);
  }
  const sum = (of: (s: (typeof scored)[number]) => number) => scored.reduce((n, s) => n + of(s), 0);
  if (scored.length !== 1) line('all', sum((s) => s.frozen), sum((s) => s.played), scored.flatMap((s) => s.results));
  return 0;
}

export async function main(argv: readonly string[], fetchImpl: typeof fetch = globalThis.fetch): Promise<number> {
  const { values: args } = parseArgs({
    args: [...argv],
    options: {
      event: { type: 'string' },
      days: { type: 'string', default: '14' },
      'dry-run': { type: 'boolean', default: false },
      score: { type: 'boolean', default: false },
    },
  });
  if (args.score) return score();
  const days = Number(args.days);
  if (!Number.isInteger(days) || days < 1) throw new Error('--days takes a whole number of days');
  const events = UPCOMING_EVENTS.filter((u) => args.event === undefined || u.event.id === args.event);
  if (events.length === 0) throw new Error(`unknown event ${args.event}: expected one of ${UPCOMING_EVENTS.map((u) => u.event.id).join(', ')}`);

  const http = new HttpClient({ fetchImpl, concurrency: 1, spacingMs: 1000 });
  const held = readRatedGames();
  const resolver = makeResolver(readIdentity());
  const logs = new Map(readForecastLogs(REPO_ROOT).map((l) => [l.event, l]));
  // Taken once, before any schedule is read: a run past midnight cannot freeze a game on its own day.
  const today = new Date().toISOString().slice(0, 10);
  for (const upcoming of events) {
    const { id } = upcoming.event;
    const scheduled = upcoming.tournamentId ? await tmSchedule(upcoming, async (url) => (await http.text(url)).body) : readScheduledGames(upcoming.event);
    const priors = scheduled.length === 0 ? null : seasonPriors(held, resolver, scheduled[0]!.season);
    const { log, added } = freeze({ event: id, log: logs.get(id) ?? null, scheduled, held, priors: priors ?? undefined, resolver, today, days });
    const untied = [...new Set(scheduled.flatMap((g) => g.teams))].filter((t) => resolver.resolve(t, id).club === null);
    console.log(`${id}: ${scheduled.length} games to play with both teams named, ${added} frozen now${untied.length > 0 ? `; no club for ${untied.join(', ')}` : ''}`);
    if (added === 0 || args['dry-run']) continue;
    mkdirSync(path.join(REPO_ROOT, FORECAST_DIR), { recursive: true });
    writeFileSync(path.join(REPO_ROOT, FORECAST_DIR, `${id}.json`), `${JSON.stringify(log, null, 1)}\n`);
  }
  return 0;
}

runCliIfMain(import.meta.url, main);
