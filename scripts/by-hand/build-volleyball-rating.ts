#!/usr/bin/env tsx
/**
 * Builds a season's volleyball club rating (docs/design/volleyball-rating.md): Northern California's girls' clubs, best
 * first at each age from 12s to 18s, from the captured events of data/volleyball/ranking-results/, into
 * data/volleyball/club-rating/<season>.json.
 *
 *   pnpm build-volleyball-rating                    the latest season held
 *   pnpm build-volleyball-rating --season 2024-25   another season
 *   pnpm build-volleyball-rating --check            the forward-chain test instead (prints, writes nothing): each day's
 *                                                   matches forecast from the days before; --season for one season
 *   pnpm build-volleyball-rating --draws 100        fewer draws for the rank ranges, for a quick look (prints, writes
 *                                                   nothing)
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { buildVolleyballRating, checkRanges, DEFAULT_BUILD, forecastSeason, scoreForecasts, type Forecast } from '../../src/ingest/volleyball-rating/build';
import { seasonBefore } from '../../src/ingest/volleyball-rating/club-season';
import { readRatedMatches, REPO_ROOT, type RatedResults } from '../../src/ingest/volleyball-rating/matches';
import { RATING_AGES } from '../../src/ingest/volleyball-rating/rating-schema';
import { runCliIfMain } from '../lib/cli';

export const VOLLEYBALL_RATING_DIR = 'data/volleyball/club-rating';

const percent = (x: number) => `${(x * 100).toFixed(1)}%`;

/** Prints how forecasts of each season's matches with a Northern California team did. A season with none before it is only a start. */
function printCheck(results: RatedResults, seasons: readonly string[]): void {
  const line = (label: string, list: readonly Forecast[]) => {
    const c = scoreForecasts(list);
    console.log(`${label.padEnd(36)} winner ${percent(c.hit).padStart(6)} of ${String(c.matches).padStart(5)}   log loss ${c.logLoss.toFixed(4)} (coin flip 0.6931)   margin a set RMSE ${c.rmse.toFixed(2)}`);
    return c;
  };
  const all: Forecast[] = [];
  for (const season of seasons) {
    const own = forecastSeason(results, season).filter((f) => f.match.teams.some((t) => t.home));
    all.push(...own);
    line(season, own);
    line('  both teams of the region', own.filter((f) => f.match.teams.every((t) => t.home)));
    line('  both seen earlier in the season', own.filter((f) => f.known));
    for (const age of RATING_AGES) line(`  ${age}s`, own.filter((f) => f.match.teams.some((t) => t.home && t.age === age)));
    const starts = [`${season.slice(0, 2)}${season.slice(5)}-02-15`, `${season.slice(0, 2)}${season.slice(5)}-04-01`];
    for (const until of starts) {
      const r = checkRanges(results, season, until);
      if (r.clubs > 0) console.log(`  rank ranges (80%) before ${until}: ${percent(r.held)} held over ${r.clubs} clubs, ${r.width.toFixed(1)} places wide, ${r.topWidth.toFixed(1)} in the top 10`);
    }
  }
  if (seasons.length > 1) line('all seasons', all);
  console.log('Favourites, by the chance they were given:');
  for (const b of scoreForecasts(all).bands) if (b.matches > 0) console.log(`  ${percent(b.from)} and up: said ${percent(b.said)}, won ${percent(b.won)} of ${b.matches}`);
}

export function main(argv: readonly string[]): number {
  const { values: args } = parseArgs({
    args: [...argv],
    options: { season: { type: 'string' }, check: { type: 'boolean', default: false }, draws: { type: 'string', default: String(DEFAULT_BUILD.draws) } },
  });
  const draws = Number(args.draws);
  if (!Number.isInteger(draws) || draws < 1) throw new Error('--draws takes a whole number');
  const results = readRatedMatches();
  const held = [...new Set(results.matches.map((m) => m.season))].sort();
  if (args.season !== undefined && !held.includes(args.season)) throw new Error(`--season takes one of ${held.join(', ')}, not ${args.season}`);

  if (args.check) {
    printCheck(results, args.season ? [args.season] : held.filter((s) => held.includes(seasonBefore(s))));
    return 0;
  }

  const season = args.season ?? held.at(-1)!;
  const rating = buildVolleyballRating(results, { ...DEFAULT_BUILD, season, draws });
  for (const age of RATING_AGES) {
    const { matches, clubs, unranked } = rating.ages[`u${age}`];
    console.log(`\n${age}s: ${matches} matches, ${clubs.length} clubs ranked, ${unranked.length} seen too little`);
    for (const c of clubs.slice(0, 25)) {
      // The team the club is ranked by: a better one seen for a match or two waits.
      const best = c.teams.find((t) => t.matches >= rating.method.minMatches)!;
      console.log(`  ${String(c.rank).padStart(3)}. ${c.name.padEnd(42)} ${c.rating.toFixed(2).padStart(6)}  ranks ${c.range[0]}-${c.range[1]}  top-${rating.topSize} ${(c.pTop * 100).toFixed(0)}%  ${best.name} ${best.won}-${best.lost}`);
    }
    if (clubs.length > 25) console.log(`  and ${clubs.length - 25} more`);
  }
  if (draws !== DEFAULT_BUILD.draws) {
    console.log(`\nwrote nothing: the file keeps ranges of ${DEFAULT_BUILD.draws} draws, not ${draws}`);
    return 0;
  }
  const file = path.join(REPO_ROOT, VOLLEYBALL_RATING_DIR, `${season}.json`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(rating, null, 2)}\n`);
  console.log(`\nwrote ${path.relative(REPO_ROOT, file)}`);
  return 0;
}

runCliIfMain(import.meta.url, main);
