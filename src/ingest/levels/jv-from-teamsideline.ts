/**
 * The second level of a build whose primary source is the league's TeamSideline site: one league page for every school,
 * in place of a MaxPreps feed and a si.com page each.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { SEASON_YEAR } from '../../catalog/sports/current-season';
import { TEAMS } from '../../catalog/teams/teams';
import { byDateThenId } from '../../domain/games/game-order';
import type { JvFile, JvTeam } from '../../domain/levels/level-file-schema';
import { JvFileSchema, countJv, jvContentKey } from '../../domain/levels/level-file-schema';
import type { Game } from '../../model/game';
import { BUILT_BY } from '../pipeline/built-by';
import { HttpClient } from '../sources/http';
import { parseTeamsidelinePage } from '../sources/teamsideline/page';
import { fallYearOf, teamsidelineGames } from '../sources/teamsideline/games';
import {
  teamsidelineLevel,
  teamsidelineLevelUrl,
  teamsidelinePageMismatch,
} from '../sources/teamsideline/requests';
import { prepareCapture, saveCapture, validateAssembled, writeIfChanged } from '../team-files/team-file';
import { TEAMSIDELINE_NOTES } from './jv-notes';
import { UNAVAILABLE } from './jv-source-state';

/** The capture and fixture file name of the second level's TeamSideline page. */
export const TEAMSIDELINE_JV_FILE = 'jv-teamsideline-second.html';

/**
 * The second level of a build whose primary source is the league's TeamSideline site (the VAL's 6th/7th grade): one
 * page, read whole, instead of a MaxPreps feed and a si.com page per school. The page must be the configured program
 * and level (teamsidelinePageMismatch); one that cannot be read, is another, or lists no game where the previous file
 * has some, keeps the previous file's games.
 */
export async function fetchJvFromTeamsideline(
  args: { fixtures: string | null; capture: string | null; out: string; dryRun: boolean },
  fetchedAt: string,
): Promise<number> {
  const level = teamsidelineLevel('second');
  const url = teamsidelineLevelUrl('second');
  let previous: JvFile | null = null;
  try {
    const parsed = JvFileSchema.safeParse(JSON.parse(readFileSync(args.out, 'utf8')) as unknown);
    if (parsed.success && parsed.data.season === SEASON_YEAR) previous = parsed.data;
    else console.log(`previous ${path.relative(process.cwd(), args.out)}: not this season's valid file; nothing is carried`);
  } catch {
    console.log(`previous ${path.relative(process.cwd(), args.out)}: none; nothing is carried`);
  }

  let games: Game[] = [];
  let league: NonNullable<JvFile['league']>;
  try {
    let body: string;
    if (args.fixtures) {
      body = readFileSync(path.join(args.fixtures, TEAMSIDELINE_JV_FILE), 'utf8');
    } else {
      body = (await new HttpClient({ onLog: (l) => console.log(`  ${l}`) }).text(url)).body;
      const capture = prepareCapture(args);
      if (capture) saveCapture(capture, TEAMSIDELINE_JV_FILE, body);
    }
    const page = parseTeamsidelinePage(body);
    const mismatch = teamsidelinePageMismatch(page, 'second');
    if (mismatch !== null) throw new Error(`not the configured page: ${mismatch}`);
    const read = teamsidelineGames({ page, scheduleId: level.scheduleId, fallYear: fallYearOf(SEASON_YEAR), fetchedAt });
    for (const name of read.unknownNames) console.log(`  WARN "${name}" is no registry team's name; its games keep a side that is not ours`);
    for (const id of read.halfScored) console.log(`  WARN ${id} has one side's score and not the other's; it is listed with none`);
    if (read.games.length === 0 && previous && previous.games.length > 0) throw new Error(`the page lists no game but the previous file has ${previous.games.length}`);
    games = read.games.map((g) => ({ ...g }) as Game);
    league = { url, status: 'ok', rowCount: page.games.length + page.playoffs.length, fetchedAt, error: null };
    console.log(`fetch-jv: ${page.title} · ${page.subtitle} · ${games.length} games (${games.filter((g) => g.status === 'final').length} final)`);
  } catch (err) {
    const error = (err as Error).message;
    const prior = previous?.league;
    if (previous && prior && (prior.status === 'ok' || prior.status === 'carried-forward')) {
      games = previous.games;
      league = { url, status: 'carried-forward', rowCount: prior.rowCount, fetchedAt: prior.fetchedAt, error };
    } else {
      league = { url, status: 'error', rowCount: null, fetchedAt: null, error };
    }
    console.log(`fetch-jv: the league's ${level.subtitle} page could not be read (${error}); ${league.status}`);
  }

  games.sort(byDateThenId);
  const teams: JvTeam[] = TEAMS.map((team) => ({
    slug: team.slug,
    teamId: team.id,
    name: team.name,
    maxprepsScheduleUrl: null,
    sbliveUrl: null,
    maxpreps: UNAVAILABLE,
    sblive: UNAVAILABLE,
  }));
  const file: JvFile = {
    season: SEASON_YEAR,
    fetchedAt,
    sportSeasonId: null,
    league,
    source: { builtBy: BUILT_BY.jv, notes: TEAMSIDELINE_NOTES },
    teams,
    games,
    sblive: [],
    counts: countJv(teams, games, []),
  };
  const validated = validateAssembled(JvFileSchema, file);
  if (!validated) return 1;
  let whole: JvFile | undefined;
  if (previous) whole = previous;
  return writeIfChanged({
    out: args.out,
    dryRun: args.dryRun,
    whole,
    contentKey: jvContentKey,
    validated,
    file,
    exitCode: league.status === 'ok' ? 0 : 1,
  });
}
