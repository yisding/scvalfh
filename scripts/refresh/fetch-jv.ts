/**
 * Fetch every registry school's JV games into data/<sport>/jv.json: MaxPreps' JV schedule feed for each school, and si.com's
 * JV team page for each school that has one (src/domain/levels/jv-teams.ts); in a build whose primary source is the league's
 * TeamSideline site, that site's one second-level page instead (src/ingest/levels/jv-from-teamsideline.ts).
 *
 *   pnpm fetch-jv                       live
 *   pnpm fetch-jv --leagues scval,bval  only these leagues; the others keep their previous rows
 *   pnpm fetch-jv --no-sblive           MaxPreps only; si.com rows are carried from the previous file
 *   pnpm fetch-jv --fixtures <dir>      offline, from the captures --capture saves
 *   pnpm fetch-jv --capture <dir>       live, and save each response in <dir>: jv-sched-<slug>.json,
 *                                       jv-sblive-<slug>.html, jv-game-stats-<slug>.json, jv-box-<slug>-<contest id>.json
 *   pnpm fetch-jv --out <path>          write somewhere else
 *   pnpm fetch-jv --dry-run             parse and report, write nothing (captures included)
 *   pnpm fetch-jv --fetched-at <iso>    pin the stamp (reproducible fixture builds)
 *   pnpm fetch-jv --force               run even outside the season window
 *   pnpm fetch-jv --all-box-scores      read every JV box score again, whatever its row says
 *   pnpm fetch-jv --level freshman      the freshman level instead (below), into data/<sport>/freshman.json
 *
 * The MaxPreps call is the varsity pipeline's own schedule-calculated read with the JV season id
 * (JV_SPORT_SEASON_ID) and the school's registry id, through the MaxPreps client's budget
 * (concurrency <= 3, 500 ms between request starts); each JV row becomes a Game exactly as a
 * varsity row does (src/ingest/sources/maxpreps/games.ts normalizeGames), except that no JV game is read as a shootout
 * win (`level: 'jv'`: the sections' shootout rules are varsity rules). si.com pages go through the si.com client's
 * own gate (one at a time, 1 s apart, the browser User-Agent si.com requires). The file keeps what
 * each source said; src/domain/levels/jv-merge.ts decides what the site shows, MaxPreps first.
 *
 * JV box scores (added 2026-11-27, for the JV game pages): for each covered school, MaxPreps' per-game JV stats
 * table and, for each MaxPreps JV final of the school's whose row there has a count above zero, the school's box
 * score for that game, read with the varsity reader (src/ingest/team-files/box-scores.ts) and the JV season id, again only
 * when the row changed. One more call per school, plus one per new or edited game. Captures and fixtures are
 * `jv-game-stats-<slug>.json` and `jv-box-<slug>-<contest id>.json`. A failure here never fails the school or the
 * run (readJvBoxScores). The freshman level reads none.
 *
 * .github/workflows/update-data-sport.yml runs this after `pnpm fetch-data` and `pnpm fetch-player-stats`,
 * twice a day in season, and a failure here never costs the day's snapshot. The guards are the
 * player-stats script's: outside the season window nothing is fetched or written, and a file that
 * differs from the previous one only in its `fetchedAt` stamps is not rewritten (jvContentKey).
 *
 * The file keeps what each source said; src/domain/levels/jv-merge.ts decides what the site shows, MaxPreps first. A JV game
 * is built as a varsity one is, but is never read as a shootout win: the sections' shootout rules are varsity rules.
 *
 * A failure is one school's and one source's: it keeps that source's previous rows (`carried-forward`), or is an `error`
 * when there is nothing to carry. A feed that comes back empty for a school the previous file holds games for is a failure.
 * The run then exits 1 with the file written, and also when a school outside --leagues lost its previous row; a box score
 * that fails costs nothing but itself. Only a previous file that cannot be read at all stops the run, since nothing in it can
 * be told apart from a wipe. A file that differs only in its `fetchedAt` stamps is not rewritten.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { parseFetchedAtFlag, parseLeaguesFlag } from '../../src/ingest/pipeline/cli-flags';
import {
  formatLeagueSummary,
  inScope,
  runExitCode,
  summarizeByLeague,
  teamsInScope,
} from '../../src/ingest/team-files/team-scope';
import type { LeagueRunSummary } from '../../src/ingest/team-files/team-scope';
import {
  droppedTeams,
  loadPreviousOrFail,
  prepareCapture,
  saveCapture,
  validateAssembled,
  writeIfChanged,
} from '../../src/ingest/team-files/team-file';
import { localDateKey, monthDay } from '../../src/core/dates';
import { FRESHMAN_CORRECTIONS, JV_CORRECTIONS, applyJvCorrections } from '../../src/domain/levels/jv-corrections';
import { mergeJv } from '../../src/domain/levels/jv-merge';
import { JvFileSchema, countJv, jvContentKey } from '../../src/domain/levels/level-file-schema';
import type { JvFile, JvTeam } from '../../src/domain/levels/level-file-schema';
import { jvMaxprepsScheduleUrl, jvSbliveGamesUrl } from '../../src/domain/levels/jv-teams';
import { seasonWindowBounds } from '../../src/catalog/leagues/league-rules';
import { inSeasonWindow } from '../../src/ingest/pipeline/steps/window-step';
import {
  FRESHMAN_SPORT_SEASON_ID,
  JV_SPORT_SEASON_ID,
  SEASON_YEAR,
  maxprepsLevelTeamUrl,
} from '../../src/catalog/sports/current-season';
import { HttpClient } from '../../src/ingest/sources/http';
import { TEAMS, getTeamBySlug } from '../../src/catalog/teams/teams';
import type { LeagueId } from '../../src/model/ids';
import type { Team } from '../../src/model/team';
import { runCliIfMain } from '../lib/cli';
import { DATA_DIR, PRIMARY_SOURCE, SECONDARY_SOURCES, SPORT } from '../../src/catalog/sports/current';
import { BUILT_BY } from '../../src/ingest/pipeline/built-by';
import { readJvBoxScores } from '../../src/ingest/levels/jv-box-scores';
import type { TeamStats } from '../../src/ingest/levels/jv-box-scores';
import { levelGames, readMaxprepsFeeds } from '../../src/ingest/levels/jv-from-maxpreps';
import type { LevelRun } from '../../src/ingest/levels/jv-from-maxpreps';
import { readSblivePages, sbliveRows } from '../../src/ingest/levels/jv-from-sblive';
import { fetchJvFromTeamsideline } from '../../src/ingest/levels/jv-from-teamsideline';
import { FRESHMAN_NOTES, JV_NOTES } from '../../src/ingest/levels/jv-notes';
import { PENDING, UNAVAILABLE, involves } from '../../src/ingest/levels/jv-source-state';
import { readPreviousJvFile } from '../../src/ingest/levels/previous-jv-file';
import { asPath, readFlags } from '../lib/flags';
import type { FlagTable } from '../lib/flags';
import { MaxPrepsClient, maxprepsScheduleUrl } from '../../src/ingest/sources/maxpreps/requests';
import { SBLIVE_HTTP_OPTIONS } from '../../src/ingest/sources/sblive/requests';

/** The level a run reads: the JV (the default) or the freshman team. */
export type FetchLevel = 'jv' | 'freshman';

interface Args {
  level: FetchLevel;
  fixtures: string | null;
  capture: string | null;
  leagues: LeagueId[] | null;
  out: string;
  dryRun: boolean;
  fetchedAt: string | null;
  force: boolean;
  sblive: boolean;
  allBoxScores: boolean;
}

const FLAGS: FlagTable<Args> = {
  '--level': { to: 'level', read: asLevel },
  '--fixtures': { to: 'fixtures', read: asPath },
  '--capture': { to: 'capture', read: asPath },
  '--leagues': { to: 'leagues', read: parseLeaguesFlag },
  '--out': { to: 'out', read: asPath },
  '--dry-run': { to: 'dryRun', is: true },
  '--fetched-at': { to: 'fetchedAt', read: parseFetchedAtFlag },
  '--force': { to: 'force', is: true },
  '--no-sblive': { to: 'sblive', is: false },
  '--all-box-scores': { to: 'allBoxScores', is: true },
};

function asLevel(level: string): FetchLevel {
  if (level !== 'jv' && level !== 'freshman') throw new Error(`--level must be jv or freshman, not ${level}`);
  return level;
}

function parseArgs(argv: readonly string[]): Args {
  const defaults: Args = { level: 'jv', fixtures: null, capture: null, leagues: null, out: '', dryRun: false, fetchedAt: null, force: false, sblive: SECONDARY_SOURCES.includes('sblive'), allBoxScores: false };
  const args = readFlags(argv, defaults, FLAGS);
  if (!args.out) args.out = path.join(process.cwd(), DATA_DIR, args.level === 'freshman' ? 'freshman.json' : 'jv.json');
  if (args.fixtures && args.capture) throw new Error('--capture records live responses; it cannot be combined with --fixtures');
  return args;
}

/** Each level's name in log lines and capture files, its MaxPreps season id (null: not in this build), and its file's own words. */
const LEVELS: Record<FetchLevel, { label: string; prefix: string; seasonId: string | null; builtBy: string; notes: string[] }> = {
  jv: { label: 'JV', prefix: 'jv', seasonId: JV_SPORT_SEASON_ID, builtBy: BUILT_BY.jv, notes: JV_NOTES },
  freshman: { label: 'freshman', prefix: 'freshman', seasonId: FRESHMAN_SPORT_SEASON_ID, builtBy: BUILT_BY.freshman, notes: FRESHMAN_NOTES },
};

/** MaxPreps' human-facing schedule page of a school's team at the level. */
function levelScheduleUrl(team: Team, level: FetchLevel): string | null {
  if (level === 'jv') return jvMaxprepsScheduleUrl(team);
  const base = team.external.maxprepsTeamUrl;
  return base ? `${maxprepsLevelTeamUrl(base, 'freshman')}schedule/` : null;
}

interface Report {
  level: FetchLevel;
  file: JvFile;
  /** Rows carried from the previous file. */
  carried: { games: number; sblive: number };
  leagues: LeagueId[] | null;
  dropped: ReadonlySet<string>;
  today: string;
}

/** Prints how each school and each league fared, and each copy whose other row is gone; the leagues' summaries decide the exit code. */
function report({ level, file, carried, leagues, dropped, today }: Report): LeagueRunSummary[] {
  const { teams, games, sblive, fetchedAt, counts: c } = file;
  const merged = mergeJv({ games, sblive, today, fetchedAt, scoring: SPORT.scoring });
  console.log('');
  for (const t of teams) {
    const mine = merged.games.filter((g) => involves(g, t.slug));
    console.log(
      `${t.slug.padEnd(21)} MaxPreps ${t.maxpreps.status.padEnd(15)} si.com ${t.sblive.status.padEnd(15)} ` +
        `${String(mine.length).padStart(2)} games · ${mine.filter((g) => g.status === 'final').length} final` +
        (t.boxScores ? ` · ${t.boxScores.length} box scores` : '') +
        (t.stats?.error ? ` · stats: ${t.stats.error}` : '') +
        (t.maxpreps.error ? ` · MaxPreps: ${t.maxpreps.error}` : '') +
        (t.sblive.error ? ` · si.com: ${t.sblive.error}` : ''),
    );
  }
  for (const id of applyJvCorrections(games, level === 'freshman' ? FRESHMAN_CORRECTIONS : JV_CORRECTIONS).loneCopies) {
    console.log(`WARN jv-corrections: ${id} is listed, though its entry calls it a second row of another game: MaxPreps no longer lists that one`);
  }
  // A team counts as failed when either source failed.
  const statusOf = (t: JvTeam) =>
    [t.maxpreps.status, t.sblive.status].find((status) => status === 'error' || status === 'carried-forward') ?? t.maxpreps.status;
  const byLeague = summarizeByLeague(teams.map((t) => ({ slug: t.slug, status: statusOf(t) })), leagues, dropped);
  console.log('');
  for (const l of byLeague) console.log(formatLeagueSummary(l));
  const withBoxScores = teams.filter((t) => t.boxScores && inScope(getTeamBySlug(t.slug)!, leagues));
  console.log(
    `\n${c.games} MaxPreps ${LEVELS[level].label} games (${c.finals} final) for ${c.teamsWithGames} of ${c.teams} schools · ` +
      (level === 'freshman'
        ? `${carried.games} games carried forward`
        : `${c.sbliveRows} si.com JV finals · si.com filled ${merged.filled.length}, added ${merged.added.length}, ` +
          `differs on ${merged.differs.length} · ${carried.games} games and ${carried.sblive} si.com rows carried forward · ` +
          `${withBoxScores.reduce((n, t) => n + (t.boxScores?.length ?? 0), 0)} JV box scores on ${withBoxScores.length} schools`),
  );
  return byLeague;
}

export async function main(argv: readonly string[]): Promise<number> {
  const args = parseArgs(argv);
  const fetchedAt = args.fetchedAt ?? new Date().toISOString();
  const today = localDateKey(fetchedAt);
  if (!args.force && !inSeasonWindow(today)) {
    const { start, end } = seasonWindowBounds();
    console.log(
      `out of season: ${today} is outside ${monthDay(start)} – ${monthDay(end)} Pacific. ` +
        'Nothing fetched, nothing written. Re-run with --force to override.',
    );
    return 0;
  }
  const { label, prefix, seasonId, builtBy, notes } = LEVELS[args.level];
  const freshman = args.level === 'freshman';
  if (seasonId === null || (freshman && PRIMARY_SOURCE !== 'maxpreps')) {
    console.log(`fetch-jv: this build covers no ${args.level} level (src/catalog/sports/shape.ts freshmanSportSeasonId). Nothing written.`);
    return 0;
  }
  // A build whose primary source is the league's own site reads its second level from there (the VAL).
  if (PRIMARY_SOURCE === 'teamsideline') return fetchJvFromTeamsideline(args, fetchedAt);
  const loaded = loadPreviousOrFail(args.out, (text, name) => readPreviousJvFile(text, name, seasonId), 'Nothing written.', (p) => p.log);
  if (!loaded.ok) return 1;
  const previous = loaded.previous;
  // Nothing of a school whose previous row was dropped is carried, and one outside the run is 'pending' and fails the run.
  const dropped = droppedTeams(previous);

  const maxpreps = new MaxPrepsClient({ onLog: (l) => console.log(`  ${l}`) });
  const sblive = new HttpClient({ ...SBLIVE_HTTP_OPTIONS, onLog: (l) => console.log(`  ${l}`) });
  const capture = prepareCapture(args);
  /** A response read live, and saved where a capture is asked for; or its capture. */
  const bodyOf = async (name: string, fetchBody: () => Promise<string>): Promise<string> => {
    if (args.fixtures) return readFileSync(path.join(args.fixtures, name), 'utf8');
    const body = await fetchBody();
    if (capture) saveCapture(capture, name, body);
    return body;
  };

  const covered = teamsInScope(args.leagues);
  console.log(
    args.fixtures
      ? `fetch-jv: offline, from ${args.fixtures}`
      : `fetch-jv: ${covered.length} MaxPreps ${label} feeds` +
          (freshman ? '' : args.sblive ? ` + ${covered.filter((t) => jvSbliveGamesUrl(t.slug)).length} si.com JV pages` : ', si.com skipped') +
          (args.leagues ? ` (${args.leagues.join(', ')} only)` : ''),
  );

  const run: LevelRun = { label, covered, previous, dropped, fetchedAt };
  // si.com is read for the JV only.
  const sbliveUrlOf = (slug: string) => (freshman ? null : jvSbliveGamesUrl(slug));
  const feeds = await readMaxprepsFeeds(run, (team) =>
    bodyOf(`${prefix}-sched-${team.slug}.json`, async () => (await maxpreps.text(maxprepsScheduleUrl(team.id, seasonId), 'application/json')).data),
  );
  const pages = await readSblivePages(
    run,
    sbliveUrlOf,
    args.sblive ? (team, url) => bodyOf(`jv-sblive-${team.slug}.html`, async () => (await sblive.text(url)).body) : null,
  );
  const { games, carried: carriedGames } = levelGames(feeds, run);
  const { rows, carried: carriedRows } = sbliveRows(pages, run);
  const stats = freshman
    ? new Map<string, TeamStats>()
    : await readJvBoxScores(args, maxpreps, capture, covered, games, previous?.rows ?? new Map(), seasonId, fetchedAt);

  const teams = TEAMS.map((team): JvTeam => {
    const sbliveUrl = sbliveUrlOf(team.slug);
    const base = { slug: team.slug, teamId: team.id, name: team.name, maxprepsScheduleUrl: levelScheduleUrl(team, args.level), sbliveUrl };
    const unread = { maxpreps: PENDING, sblive: sbliveUrl ? PENDING : UNAVAILABLE };
    if (!inScope(team, args.leagues)) return previous?.rows.get(team.slug) ?? { ...base, ...unread };
    return {
      ...base,
      maxpreps: feeds.states.get(team.slug) ?? unread.maxpreps,
      sblive: pages.states.get(team.slug) ?? unread.sblive,
      ...(stats.get(team.slug) ?? {}),
    };
  });

  const file: JvFile = {
    season: SEASON_YEAR,
    fetchedAt,
    sportSeasonId: seasonId,
    source: { builtBy, notes },
    teams,
    games,
    sblive: rows,
    counts: countJv(teams, games, rows),
  };
  const validated = validateAssembled(JvFileSchema, file);
  if (!validated) return 1;
  const byLeague = report({ level: args.level, file, carried: { games: carriedGames, sblive: carriedRows }, leagues: args.leagues, dropped, today });

  return writeIfChanged({
    out: args.out,
    dryRun: args.dryRun,
    whole: previous?.whole,
    contentKey: jvContentKey,
    validated,
    file,
    // As in fetch-rosters: a covered team that failed, or one outside the run whose previous row was dropped.
    exitCode: runExitCode(byLeague, previous?.dropped ?? []),
  });
}

runCliIfMain(import.meta.url, main);
