#!/usr/bin/env tsx
/**
 * Builds the college rankings (DESIGN §83), every NCAA field hockey team of the latest season captured,
 * from data/field-hockey/college-results/ and college-schools.json into data/field-hockey/college-rankings.json.
 *
 *   pnpm build-college-rating           prints the top of each list, and writes the file. A season that has just begun waits:
 *                                       until half of each division's teams have a place, the finished one stays (`rankable`)
 *   pnpm build-college-rating --check   the test instead (prints, writes nothing): each season after the first is played
 *                                       again day by day, each day's games forecast from the days before
 *     --season 2025                     of one season
 */

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { DIVISION_LABEL, DIVISIONS } from '../../src/domain/college-rating/divisions';
import { CollegeRankingsSchema } from '../../src/domain/college-rating/rankings-schema';
import { buildCollegeRankings, rankable, rankingsText } from '../../src/ingest/college-rating/build';
import { COLLEGE_RANKINGS_FILE, REPO_ROOT, readCollegeResults, readCollegeSchools } from '../../src/ingest/college-rating/files';
import { calibration, checkRanges, forecastSeason, scoreForecasts, type Forecast } from '../../src/ingest/college-rating/forecast';
import { COLLEGE_PARAMS } from '../../src/ingest/college-rating/params';
import type { CollegeResults } from '../../src/ingest/college-rating/results-schema';
import { runCliIfMain } from '../lib/cli';

const percent = (x: number) => `${(x * 100).toFixed(1)}%`;

function printCheck(seasons: readonly CollegeResults[], years: readonly number[]): void {
  const line = (label: string, list: readonly Forecast[]) => {
    const s = scoreForecasts(list, COLLEGE_PARAMS);
    console.log(`${label.padEnd(24)} winner ${percent(s.winners).padStart(6)} of ${String(s.games).padStart(5)}   log loss ${s.logLoss.toFixed(4)} (coin flip 0.6931)   margin off by ${s.miss.toFixed(2)} goals, squared ${s.strayed.toFixed(2)} of what the fit allows for`);
  };
  const all: Forecast[] = [];
  for (const year of years) {
    const own = forecastSeason(seasons, year, COLLEGE_PARAMS);
    all.push(...own);
    line(String(year), own);
    line('  between divisions', own.filter((f) => f.cross));
    for (const until of [`${year}-09-15`, `${year}-10-15`]) {
      const r = checkRanges(seasons, year, until);
      console.log(`  likely places before ${until}: ${percent(r.overall.held)} held overall (${r.overall.width.toFixed(0)} places wide), ${percent(r.own.held)} in the division (${r.own.width.toFixed(0)})`);
    }
  }
  if (years.length > 1) {
    line('all seasons', all);
    line('  between divisions', all.filter((f) => f.cross));
  }
  console.log('Favorites, by the chance they were given:');
  for (const b of calibration(all, COLLEGE_PARAMS)) console.log(`  ${percent(b.from)} and up: said ${percent(b.said)}, won ${percent(b.won)} of ${b.games}`);
}

export function main(argv: readonly string[]): number {
  const { values: args } = parseArgs({ args: [...argv], options: { check: { type: 'boolean', default: false }, season: { type: 'string' } } });
  const seasons = readCollegeResults();
  const tested = seasons.slice(1).map((s) => s.season);
  if (args.check) {
    const year = args.season === undefined ? null : Number(args.season);
    if (year !== null && !tested.includes(year)) throw new Error(`--season takes one of ${tested.join(', ')}`);
    printCheck(seasons, year === null ? tested : [year]);
    return 0;
  }
  if (args.season !== undefined) throw new Error('--season goes with --check');

  const shown = rankable(seasons);
  if (shown !== seasons) console.log(`${seasons.at(-1)!.season} has too few teams with a place in some division; the list stays at ${shown.at(-1)!.season}\n`);
  const rankings = CollegeRankingsSchema.parse(buildCollegeRankings(shown, readCollegeSchools().schools));
  console.log(`${rankings.season}, ${rankings.games.season} games through ${rankings.through}; home edge ${rankings.homeEdge} goals; ${JSON.stringify(rankings.gaps)}`);
  for (const view of ['overall', ...DIVISIONS] as const) {
    console.log(`\n${view === 'overall' ? 'All' : DIVISION_LABEL[view]}: ${rankings.counts[view]} teams`);
    for (const t of rankings.teams.filter((x) => x.views[view]).slice(0, view === 'overall' ? 25 : 10)) {
      const s = t.views[view]!;
      console.log(`  ${String(s.rank).padStart(3)}. ${t.name.padEnd(28)} ${DIVISION_LABEL[t.division].padEnd(5)} ${t.elo}  ${t.goals >= 0 ? '+' : ''}${t.goals.toFixed(2)}  likely ${s.range.join('-').padEnd(8)} ${t.record.join('-')}`);
    }
  }
  writeFileSync(path.join(REPO_ROOT, COLLEGE_RANKINGS_FILE), rankingsText(rankings));
  console.log(`\nwrote ${COLLEGE_RANKINGS_FILE}`);
  return 0;
}

runCliIfMain(import.meta.url, main);
