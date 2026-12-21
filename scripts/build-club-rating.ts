/**
 * Builds a season's national club rating (DESIGN §52): reads the rated events' games (scripts/lib/club-rating/events.ts)
 * and the national club registry (data/field-hockey/national-clubs.json, DESIGN §56), and writes
 * data/field-hockey/club-rating/<season>.json, each age group's top clubs with their rank ranges.
 *
 *   pnpm build-club-rating                   the latest season held
 *   pnpm build-club-rating --season 2025-26  another season
 *   pnpm build-club-rating --check           the forward-chain test instead (§53.1: prints, writes nothing)
 *   pnpm build-club-rating --resamples 50    fewer resamplings, for a quick look
 *
 * It names every team no club ties (add a prefix or a `teams` entry to national-clubs.json; tests/club-rating-file.test.ts fails
 * until each is tied or listed), and it fails, writing nothing, when such a team rates into the top (unattachedAbove).
 */

import { writeFileSync } from 'node:fs';
import path from 'node:path';

import { buildRating, checkRating, DEFAULT_BUILD, poolChecks } from './lib/club-rating/build';
import { RATING_AGES } from './lib/club-rating/events';
import { readRatedGames, REPO_ROOT } from './lib/club-rating/games';
import { makeResolver, readIdentity } from './lib/club-rating/identity';

export const RATING_DIR = 'data/field-hockey/club-rating';

function main(argv: string[]): void {
  let season: string | undefined;
  let check = false;
  let resamples = DEFAULT_BUILD.resamples;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`build-club-rating: ${a} needs a value`);
      return v;
    };
    if (a === '--season') season = value();
    else if (a === '--check') check = true;
    else if (a === '--resamples') resamples = Number(value());
    else throw new Error(`build-club-rating: unknown argument ${a}`);
  }
  if (season !== undefined && !/^\d{4}-\d{2}$/.test(season)) throw new Error(`build-club-rating: --season takes 2026-27, not ${season}`);
  if (!Number.isInteger(resamples) || resamples < 1) throw new Error('build-club-rating: --resamples takes a whole number');

  const games = readRatedGames();
  const identity = readIdentity();
  const latest = games.reduce((m, g) => (g.season > m ? g.season : m), games[0]!.season);
  const target = season ?? latest;

  if (check) {
    const line = (label: string, r: { hit: number; decisive: number; rmse: number; games: number }) =>
      console.log(
        `${label.padEnd(26)} winner ${(r.hit * 100).toFixed(1).padStart(5)}% of ${String(r.decisive).padStart(4)}   margin RMSE ${r.rmse.toFixed(3)} over ${r.games}`,
      );
    const all = [];
    for (const s of [...new Set(games.map((g) => g.season))].sort()) {
      const results = checkRating(games, identity, s);
      all.push(...results);
      for (const r of results) line(`${s} ${r.role} ${r.age}`, r);
      for (const role of ['championship', 'showcase', 'indoor', 'festival'] as const)
        if (results.some((r) => r.role === role)) line(`${s} ${role}`, poolChecks(results, role));
    }
    line('all seasons, all events', poolChecks(all));
    return;
  }

  const resolver = makeResolver(identity);
  const untied = [...new Set(games.flatMap((g) => g.teams))].filter((t) => resolver.resolve(t).via === 'none').sort();
  if (untied.length > 0)
    console.warn(`build-club-rating: ${untied.length} team names no club or teams entry ties (rated alone): ${untied.join(', ')}`);

  const rating = buildRating(games, identity, { ...DEFAULT_BUILD, resamples, season: target });
  const file = path.join(REPO_ROOT, RATING_DIR, `${target}.json`);
  for (const age of RATING_AGES) {
    const a = rating.ages[age];
    console.log(`\n${age.toUpperCase()}: ${a.games} games, ${a.ranked} clubs ranked`);
    for (const c of a.top) {
      console.log(
        `  ${String(c.rank).padStart(2)}. ${c.name.padEnd(34)} ${c.rating.toFixed(2).padStart(6)}  ranks ${c.range[0]}-${c.range[1]}  top-${rating.topSize} ${(c.pTop * 100).toFixed(0)}%  ${c.flags.join(' ')}`,
      );
    }
    for (const c of a.contenders)
      console.log(`      ${c.name.padEnd(34)} ${c.rating.toFixed(2).padStart(6)}  ranks ${c.range[0]}-${c.range[1]}  (contender)`);
    for (const u of a.unattachedAbove) console.log(`  !! unattached ${u.team} (${u.event}) rates ${u.rating}`);
  }
  // A team no club ties rating into the top would be published as a hole in it: keep the file there is.
  const unattached = RATING_AGES.flatMap((age) => rating.ages[age].unattachedAbove);
  if (unattached.length > 0) {
    process.exitCode = 1;
    console.error(
      `build-club-rating: teams with no club rate into the top; tie them in national-clubs.json (${path.relative(REPO_ROOT, file)} left as it was)`,
    );
    return;
  }
  writeFileSync(file, `${JSON.stringify(rating, null, 2)}\n`);
  console.log(`\nwrote ${path.relative(REPO_ROOT, file)}`);
}

main(process.argv.slice(2));
