#!/usr/bin/env tsx
/**
 * Read last season's results into data/<sport>/prior-season.json (DESIGN §20.1): every final between two registry
 * teams, from each team's MaxPreps schedule for that season. The Elo rating starts each team from the rating these
 * games give it. Run once a season, at the rollover (docs/season-rollover.md, step 8).
 *
 *   pnpm fetch-prior-season                    the season before the build's
 *   pnpm fetch-prior-season --year 24-25       another MaxPreps season year
 *   pnpm fetch-prior-season --ssid <id>        skip the season-id lookup (with --year)
 *   pnpm fetch-prior-season --out <path>       write somewhere else
 *   pnpm fetch-prior-season --dry-run          fetch and report, write nothing
 *
 * The season id comes from a team's `team-context/v1`, which lists every season it has played: the year in a MaxPreps
 * address is cosmetic (DATA-SOURCES §1.1h). All or nothing: a feed that fails or holds no row of its team, a live row
 * dated outside the season, or a contest whose two feeds disagree stops the run with exit 1 and writes nothing, because
 * a partial season would skew every starting rating. Node's fetch ignores HTTPS_PROXY; behind a proxy run it with
 * NODE_USE_ENV_PROXY=1 (Node 22.21+).
 *
 * Last, the results a league published and MaxPreps lacks are added from
 * `data/<sport>/official/<league>-results-<season>.json` (lib/prior-season-official.ts).
 */

import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { z } from 'zod';

import {
  previousMaxprepsYear,
  PriorSeasonSchema,
  seasonLabel,
  seasonWindow,
  type PriorSeason,
} from '../../src/domain/history/prior-season-schema';
import { priorGamesFromFeeds } from '../../src/ingest/sources/maxpreps/prior-season';
import { SEASON_YEAR, SPORT_SEASON_ID } from '../../src/catalog/sports/current-season';
import { DATA_DIR, GENDER_NAME, SPORT, SPORT_AUDIENCE, SPORT_SEASON } from '../../src/catalog/sports/current';
import { MaxPrepsClient } from '../../src/ingest/sources/maxpreps/requests';
import { type ScheduleRow } from '../../src/ingest/sources/maxpreps/payload';
import { TEAMS } from '../../src/catalog/teams/teams';
import type { TeamSlug } from '../../src/model/ids';
import { runCliIfMain } from '../lib/cli';
import { asPath, asText, readFlags, type FlagTable } from '../lib/flags';
import { requireMaxpreps } from '../../src/ingest/team-files/require-maxpreps';
import { readOfficialPriorResults, withOfficialResults } from './lib/prior-season-official';

const USAGE =
  'Usage: pnpm fetch-prior-season [--year <yy-yy>] [--ssid <sportSeasonId>] [--out <path>] [--dry-run]';

interface Args {
  year: string;
  ssid: string | null;
  out: string;
  dryRun: boolean;
  help: boolean;
}

/** The command line (see USAGE); the season defaults to the one before src/catalog/sports/current-season.ts'. */
const FLAGS: FlagTable<Args> = {
  '--year': { to: 'year', read: asText },
  '--ssid': { to: 'ssid', read: asText },
  '--out': { to: 'out', read: asPath },
  '--dry-run': { to: 'dryRun', is: true },
  '--help': { to: 'help', is: true },
};

function parseArgs(argv: readonly string[]): Args {
  const defaults: Args = {
    year: previousMaxprepsYear(SEASON_YEAR),
    ssid: null,
    out: path.resolve(import.meta.dirname, '..', '..', DATA_DIR, 'prior-season.json'),
    dryRun: false,
    help: false,
  };
  const args = readFlags(argv, defaults, FLAGS, USAGE);
  if (!args.help && !/^\d{2}-\d{2}$/.test(args.year)) throw new Error(`--year must look like 25-26\n${USAGE}`);
  return args;
}

const SportSeasonsSchema = z.array(
  z.looseObject({
    sportSeasonId: z.string(),
    sport: z.string().nullable().optional(),
    gender: z.string().nullable().optional(),
    level: z.string().nullable().optional(),
    year: z.string().nullable().optional(),
  }),
);

/** Girls varsity field hockey's sportSeasonId for `year`, from one team's season list. */
async function findSeasonId(client: MaxPrepsClient, year: string): Promise<string> {
  const probe = TEAMS[0];
  const res = await client.getTeamContext(probe.id, SPORT_SEASON_ID);
  const seasons = SportSeasonsSchema.parse((res.data as Record<string, unknown>).schoolSportSeasonsData);
  const match = seasons.filter(
    (s) => s.sport === SPORT.maxpreps.sportName && s.gender === GENDER_NAME && s.level === SPORT_SEASON.level && s.year === year,
  );
  if (match.length !== 1) {
    throw new Error(`${probe.name}'s season list has ${match.length} ${SPORT_AUDIENCE} seasons for ${year}`);
  }
  return match[0].sportSeasonId;
}

/** The file, one game per line so a refetch diffs by game. */
function render(file: PriorSeason): string {
  const { games, ...head } = file;
  const top = JSON.stringify({ ...head, games: [] }, null, 2);
  const lines = games.map((g) => `    ${JSON.stringify(g)}`);
  return `${top.slice(0, top.lastIndexOf('[]'))}[\n${lines.join(',\n')}\n  ]\n}\n`;
}

/** Fetch every registry team's feed for the season, normalize, validate, write (all or nothing). */
export async function main(argv: readonly string[]): Promise<number> {
  const notMaxpreps = requireMaxpreps('fetch-prior-season');
  if (notMaxpreps !== null) return notMaxpreps;
  const args = parseArgs(argv);
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  const season = seasonLabel(args.year);
  const client = new MaxPrepsClient({ onLog: (line) => console.log(line) });

  const ssid = args.ssid ?? (await findSeasonId(client, args.year));
  console.log(`fetch-prior-season: ${season} (MaxPreps ${args.year}), sportSeasonId ${ssid}`);

  const feeds = new Map<TeamSlug, readonly ScheduleRow[]>();
  const failures: string[] = [];
  await Promise.all(
    TEAMS.map(async (team) => {
      try {
        const res = await client.getSchedule(team.id, ssid);
        feeds.set(team.slug, res.data);
      } catch (err) {
        failures.push(`${team.slug}: ${(err as Error).message}`);
      }
    }),
  );
  if (failures.length > 0) {
    console.error(`fetch-prior-season: ${failures.length} feed(s) failed, nothing written:\n  ${failures.join('\n  ')}`);
    return 1;
  }

  // A row dated outside the season means MaxPreps served another season, unless MaxPreps marks the
  // row deleted: Sage Creek's 25-26 feed carries a deleted 2026-09-17 row against La Habra (a
  // 2026-27 contest filed under last season and then deleted). A deleted row is never a game (the
  // normalization counts it under excluded.deleted), so it cannot skew a rating; it is listed here,
  // never silently, and only a live row outside the window stops the run.
  const { from, to } = seasonWindow(season);
  const isOutside = (r: ScheduleRow) => r.contest.date.slice(0, 10) < from || r.contest.date.slice(0, 10) > to;
  const isDeleted = (r: ScheduleRow) =>
    r.calculatedFields.contestState === 1 || r.contest.isDeleted || r.contest.teams.some((t) => t.isDeleted);
  const deletedOutside = [...feeds].flatMap(([slug, rows]) =>
    rows.filter((r) => isOutside(r) && isDeleted(r)).map((r) => `${slug}: ${r.contest.date.slice(0, 10)} (contest ${r.contest.contestId})`),
  );
  if (deletedOutside.length > 0) {
    console.log(
      `fetch-prior-season: ${deletedOutside.length} deleted row(s) dated outside ${season}, counted as deleted:\n  ${deletedOutside.join('\n  ')}`,
    );
  }
  const outside = [...feeds].flatMap(([slug, rows]) =>
    rows.filter((r) => isOutside(r) && !isDeleted(r)).map((r) => `${slug}: ${r.contest.date.slice(0, 10)}`),
  );
  if (outside.length > 0) {
    console.error(`fetch-prior-season: rows outside ${season} (another season served?), nothing written:\n  ${outside.slice(0, 10).join('\n  ')}`);
    return 1;
  }

  const { games: maxprepsGames, excluded, forfeits, unsettledShootouts, conflicts } = priorGamesFromFeeds(feeds);
  if (conflicts.length > 0) {
    console.error(`fetch-prior-season: nothing written:\n  ${conflicts.join('\n  ')}`);
    return 1;
  }

  if (unsettledShootouts.length > 0) {
    console.log(
      `fetch-prior-season: ${unsettledShootouts.length} final(s) with a tally in MaxPreps' shootout column and a score that is not level, kept as scored ` +
        `(PRIOR_SHOOTOUTS in src/ingest/sources/maxpreps/prior-season.ts lists the known ones):\n  ${unsettledShootouts.join('\n  ')}`,
    );
  }

  let games = maxprepsGames;
  const officialDir = path.resolve(import.meta.dirname, '../..', DATA_DIR, 'official');
  for (const official of existsSync(officialDir) ? readOfficialPriorResults(officialDir, season) : []) {
    const merged = withOfficialResults(games, official, TEAMS, forfeits);
    games = merged.games;
    console.log(
      `fetch-prior-season: ${official.publisher} (${official.league}): ${merged.added} result(s) added` +
        (merged.alreadyThere.length ? `; now on MaxPreps, not added: ${merged.alreadyThere.join(', ')}` : '') +
        (merged.forfeited.length ? `; a forfeit on MaxPreps, not added: ${merged.forfeited.join(', ')}` : ''),
    );
  }

  const file = PriorSeasonSchema.parse({
    season,
    maxprepsYear: args.year,
    sportSeasonId: ssid,
    source: 'maxpreps-api',
    fetchedAt: new Date().toISOString(),
    excluded,
    games,
  } satisfies PriorSeason);

  const played = new Set(games.flatMap((g) => [g.homeSlug, g.awaySlug]));
  const without = TEAMS.filter((t) => !played.has(t.slug)).map((t) => t.slug);
  console.log(
    `fetch-prior-season: ${games.length} finals between registry teams, ${games[0]?.date ?? '-'} to ${games.at(-1)?.date ?? '-'}; ` +
      `left out: ${Object.entries(excluded).map(([k, v]) => `${k} ${v}`).join(', ')}; ` +
      (without.length ? `no game for ${without.join(', ')}` : `every registry team has a game`),
  );
  if (args.dryRun) return 0;
  writeFileSync(args.out, render(file));
  console.log(`fetch-prior-season: wrote ${path.relative(process.cwd(), args.out)}`);
  return 0;
}

runCliIfMain(import.meta.url, main);
