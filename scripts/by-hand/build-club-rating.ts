/**
 * Builds a season's national club rating (DESIGN §52): reads the rated events' games
 * (src/domain/club-rating/rated-events.ts) and the national club registry (data/field-hockey/national-clubs.json,
 * DESIGN §56), and writes data/field-hockey/club-rating/<season>.json, every club of each age group with its rank range
 * (DESIGN §73). For the season /rankings shows it also writes data/field-hockey/club-rankings.json (DESIGN §78), with the
 * clubs' places on the map from data/field-hockey/club-places.json. A new season takes that file over once it has
 * MIN_OVERALL_PLACES overall places (src/ingest/club-rating/rankings.ts); until then the finished one stays, and it says so.
 *
 *   pnpm build-club-rating                   the latest season held
 *   pnpm build-club-rating --season 2025-26  another season
 *   pnpm build-club-rating --check           the forward-chain test instead (§53.1: prints, writes nothing): winners,
 *                                            margins, win odds (§64.4), rank ranges (§64.3, §78); --season for one season
 *   pnpm build-club-rating --odds u19 "WC Eagles" "Windy City"
 *                                            a championship game's win chances as of the season's games (writes
 *                                            nothing)
 *   pnpm build-club-rating --draws 100       fewer draws for the rank ranges, for a quick look (prints, writes nothing)
 *
 * It names every team no club ties (add a prefix or a `teams` entry to national-clubs.json;
 * tests/data/club-rating-file.test.ts fails until each is tied or listed), and it fails, writing nothing, when such a
 * team rates into the top ten (unattachedAbove).
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { checkRanges, checkRating, DEFAULT_BUILD, poolChecks, rateSeason, seasonPriors, type PooledCheck } from '../../src/ingest/club-rating/build';
import { ClubPlacesFileSchema } from '../../src/domain/club-rating/club-places-schema';
import { GAME_ROLES, RATING_AGES, type RatingAge } from '../../src/domain/club-rating/rated-event';
import { readRatedGames, REPO_ROOT, type RatedGame } from '../../src/ingest/club-rating/games';
import { makeResolver, readIdentity } from '../../src/ingest/club-rating/identity';
import { forecastGames } from '../../src/ingest/club-rating/forecast';
import { buildRankings, countOverall, MIN_OVERALL_PLACES, PLACES_FILE, rankingsText, takesOver } from '../../src/ingest/club-rating/rankings';
import { CLUB_RANKINGS_FILE } from '../../src/store/tournaments/club-rankings';

export const RATING_DIR = 'data/field-hockey/club-rating';

function main(argv: string[]): void {
  let season: string | undefined;
  let check = false;
  let odds: { age: RatingAge; teams: [string, string] } | undefined;
  let draws = DEFAULT_BUILD.draws;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`build-club-rating: ${a} needs a value`);
      return v;
    };
    if (a === '--season') season = value();
    else if (a === '--check') check = true;
    else if (a === '--odds') {
      const asked = value();
      const age = RATING_AGES.find((x) => x === asked);
      if (!age) throw new Error(`build-club-rating: --odds takes an age group (${RATING_AGES.join(', ')}) and two teams`);
      odds = { age, teams: [value(), value()] };
    } else if (a === '--draws') draws = Number(value());
    else throw new Error(`build-club-rating: unknown argument ${a}`);
  }
  if (season !== undefined && !/^\d{4}-\d{2}$/.test(season)) throw new Error(`build-club-rating: --season takes 2026-27, not ${season}`);
  if (!Number.isInteger(draws) || draws < 1) throw new Error('build-club-rating: --draws takes a whole number, 1 or more');

  const games = readRatedGames();
  const identity = readIdentity();
  const latest = games.reduce((m, g) => (g.season > m ? g.season : m), games[0]!.season);
  const target = season ?? latest;

  if (check) {
    const percent = (x: number) => (x * 100).toFixed(1).padStart(5);
    const line = (label: string, r: PooledCheck) =>
      console.log(
        `${label.padEnd(26)} winner ${percent(r.hit)}% of ${String(r.decisive).padStart(4)}   margin RMSE ${r.rmse.toFixed(3)} over ${String(r.games).padStart(4)}   odds log loss ${r.odds!.logLoss.toFixed(3)} (coin flip ${r.odds!.coinLoss.toFixed(3)})`,
      );
    const all = [];
    const seasons = [...new Set(games.map((g) => g.season))].sort().filter((s) => season === undefined || s === season);
    for (const s of seasons) {
      const results = checkRating(games, identity, s);
      all.push(...results);
      for (const r of results) line(`${s} ${r.role} ${r.age}`, r);
      for (const role of GAME_ROLES)
        if (results.some((r) => r.role === role)) line(`${s} ${role}`, poolChecks(results, role));
    }
    if (seasons.length !== 1) line('all seasons, all events', poolChecks(all));
    console.log('\nFavourites of decisive games, by the chance they were given to win:');
    for (const role of [undefined, ...GAME_ROLES]) {
      if (role !== undefined && !all.some((r) => r.role === role)) continue;
      console.log(`  ${role ?? 'all events'}`);
      for (const b of poolChecks(all, role).odds!.bands)
        if (b.games > 0) console.log(`    ${b.from * 100}-${b.from * 100 + 10}%  said ${percent(b.said)}%  won ${percent(b.won)}%  of ${b.games}`);
    }
    console.log('\nRank ranges (80%) before the first championship, against where the whole season says the clubs stood that day:');
    for (const s of seasons) {
      const c = checkRanges(games, identity, s);
      if (!c) continue;
      console.log(`  ${s} before ${c.until}: ${percent(c.held)}% inside over ${c.clubs} clubs, ranges ${c.width.toFixed(1)} places wide on average, ${c.topWidth.toFixed(1)} in the top 10`);
      for (const [label, r] of [['overall', c.overall], ['high school ages', c.hs]] as const)
        console.log(`    ${label.padEnd(16)} ${percent(r.held)}% inside over ${r.clubs} clubs, ranges ${r.width.toFixed(1)} places wide on average`);
    }
    return;
  }

  const resolver = makeResolver(identity);
  if (odds) {
    const game: RatedGame = { event: 'odds', role: 'championship', season: target, age: odds.age, date: '', teams: odds.teams, score: [0, 0] };
    const own = games.filter((g) => g.season === target);
    const [forecast] = forecastGames(own, [game], resolver, seasonPriors(games, resolver, target) ?? undefined);
    if (!forecast) throw new Error(`build-club-rating: no forecast for ${odds.teams.join(' v ')} at ${odds.age}: each must be another club seen this season or last`);
    const [a, b] = odds.teams.map((t) => resolver.club(resolver.resolve(t).club!).name);
    const chance = (x: number) => `${(x * 100).toFixed(0)}%`;
    const { win, draw, loss } = forecast.odds;
    console.log(`${target} ${odds.age.toUpperCase()}, a championship game: ${a} ${chance(win)}, draw ${chance(draw)}, ${b} ${chance(loss)}`);
    const [better, share] = forecast.margin >= 0 ? [a, win] : [b, loss];
    console.log(`${better} by ${Math.abs(forecast.margin).toFixed(1)} goals; if someone must win, ${better} ${chance(share / (win + loss))}`);
    return;
  }
  const untied = [...new Set(games.flatMap((g) => g.teams))].filter((t) => resolver.resolve(t).via === 'none').sort();
  if (untied.length > 0)
    console.warn(`build-club-rating: ${untied.length} team names no club or teams entry ties (rated alone): ${untied.join(', ')}`);

  const rated = rateSeason(games, identity, { ...DEFAULT_BUILD, draws, season: target });
  const rating = rated.file;
  const file = path.join(REPO_ROOT, RATING_DIR, `${target}.json`);
  for (const age of RATING_AGES) {
    const a = rating.ages[age];
    console.log(`\n${age.toUpperCase()}: ${a.games} games${a.smallGames + a.coedGames > 0 ? ` (and ${a.smallGames} 7v7, ${a.coedGames} co-ed indoor)` : ''}, ${a.clubs.length} clubs ranked`);
    for (const c of a.clubs) {
      console.log(
        `  ${String(c.rank).padStart(3)}. ${c.name.padEnd(34)} ${c.rating.toFixed(2).padStart(6)}  ranks ${c.range[0]}-${c.range[1]}  top-${rating.topSize} ${(c.pTop * 100).toFixed(0)}%  ${c.flags.join(' ')}`,
      );
    }
    if (a.unranked.length > 0) console.log(`  not ranked: ${a.unranked.map((c) => `${c.name} (${c.why === 'abroad' ? c.state : 'few games'})`).join(', ')}`);
    for (const u of a.unattachedAbove) console.log(`  !! unattached ${u.team} (${u.event}) rates ${u.rating}`);
  }
  // A team no club ties rating into the top ten would be published as a hole in it: keep the file there is.
  const unattached = RATING_AGES.flatMap((age) => rating.ages[age].unattachedAbove);
  if (unattached.length > 0) {
    process.exitCode = 1;
    console.error(
      `build-club-rating: teams with no club rate into the top; tie them in national-clubs.json (${path.relative(REPO_ROOT, file)} left as it was)`,
    );
    return;
  }
  if (draws !== DEFAULT_BUILD.draws) {
    console.log(`\nwrote nothing: the files keep ranges of ${DEFAULT_BUILD.draws} draws, not ${draws}`);
    return;
  }

  // Both files are made before either is written: they are committed together, and a place the rankings refuse stops both.
  const { season: shown } = JSON.parse(readFileSync(path.join(REPO_ROOT, CLUB_RANKINGS_FILE), 'utf8')) as { season: string };
  const overall = countOverall(rated, games, identity);
  const places = ClubPlacesFileSchema.parse(JSON.parse(readFileSync(path.join(REPO_ROOT, PLACES_FILE), 'utf8')));
  const rankings = takesOver(target, overall, shown) ? buildRankings(rated, games, identity, places) : null;

  writeFileSync(file, `${JSON.stringify(rating, null, 2)}\n`);
  console.log(`\nwrote ${path.relative(REPO_ROOT, file)}`);
  if (!rankings) {
    // /rankings shows the season before `target` until that has enough places, or a later one that starts from it.
    const why = target > shown ? `${overall} clubs have an overall place in ${target}, and /rankings moves on at ${MIN_OVERALL_PLACES} (docs/season-rollover.md)` : `it starts from ${target}`;
    console.warn(`build-club-rating: ${CLUB_RANKINGS_FILE} stays at ${shown}: ${why}. To build that again: pnpm build-club-rating --season ${shown}`);
    return;
  }
  writeFileSync(path.join(REPO_ROOT, CLUB_RANKINGS_FILE), rankingsText(rankings));
  const { clubs, waiting, counts } = rankings;
  console.log(
    `wrote ${CLUB_RANKINGS_FILE}: ${clubs.length} clubs, ${counts.overall} with an overall place, ${counts.hs} at high school ages; ${waiting.length} ranked last season alone`,
  );
  const known = new Set([...places.clubs, ...places.unplaced].map((c) => c.slug));
  const squads = new Map(identity.clubs.map((c) => [c.slug, c.joint?.together ? c.joint.members : []]));
  const missing = [...clubs, ...waiting].flatMap((c) => [c.slug, ...squads.get(c.slug)!]).filter((slug) => !known.has(slug));
  if (missing.length > 0) console.warn(`build-club-rating: ${missing.join(', ')}: not in ${PLACES_FILE}, so not on the map; add each, with a spot or under \`unplaced\``);
}

main(process.argv.slice(2));
