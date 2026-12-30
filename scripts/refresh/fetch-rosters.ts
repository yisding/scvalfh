#!/usr/bin/env tsx
/**
 * Fetch every registry team's MaxPreps roster page into data/<sport>/rosters.json (DATA-SOURCES §1.1j), or the pages
 * one or two levels down into jv-rosters.json and freshman-rosters.json. A build with no freshman season writes nothing
 * for that level.
 *
 *   pnpm fetch-rosters                       live
 *   pnpm fetch-rosters --leagues scval,bval  only these leagues; the others keep their previous rows
 *   pnpm fetch-rosters --level jv            the JV pages (<team URL>jv/roster/, the JV sport season)
 *   pnpm fetch-rosters --level freshman      the freshman pages (<freshman team URL>roster/)
 *   pnpm fetch-rosters --level all           each level's pages, one after another
 *   pnpm fetch-rosters --fixtures <dir>      offline, from the captures --capture saves
 *   pnpm fetch-rosters --capture <dir>       live, and save each page as <dir>/roster-<slug>.html (jv-roster-, freshman-roster-;
 *                                            a freshman page answered 404 as <slug>.404, its URL inside)
 *   pnpm fetch-rosters --out <path>          write somewhere else
 *   pnpm fetch-rosters --dry-run             parse and report, write nothing (captures included)
 *   pnpm fetch-rosters --force               even outside the season window, when a live run otherwise reads nothing
 *   pnpm fetch-rosters --fetched-at <iso>    pin the stamp (reproducible fixture builds)
 *
 * A failure is one team's (scripts/lib/team-sweep.ts): it keeps its previous rows, or is an `error` when there are none, and
 * the run then exits 1 with the file written. The parser throws on any sign that a page's columns have moved, so drift is
 * that same failure and never a wrong grade beside a name. A row of the previous file that no longer validates is dropped and
 * named; a previous file that is not JSON stops the run with nothing written. A file that differs only in its `fetchedAt` and
 * error texts is left as it was.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { parseFetchedAtFlag, parseLeaguesFlag } from '../../src/ingest/pipeline/cli-flags';
import { inScope, readPreviousFile, teamsInScope, type PreviousFile } from '../../src/ingest/team-files/team-scope';
import { droppedTeams, loadPreviousOrFail, prepareCapture, validateAssembled, writeIfChanged } from '../../src/ingest/team-files/team-file';
import {
  MaxPrepsClient,
  freshmanRosterUrl,
  jvRosterUrl,
  rosterUrl,
} from '../../src/ingest/sources/maxpreps/requests';
import { MaxPrepsError } from '../../src/ingest/sources/maxpreps/error';
import {
  OtherSeasonRosterError,
  parseRosterPage,
  pendingRoster,
} from '../../src/ingest/sources/maxpreps/roster';
import {
  RostersPartialSchema,
  RostersSchema,
  TeamRosterSchema,
  countRosters,
  rostersContentKey,
  type Rosters,
  type TeamRoster,
} from '../../src/domain/players/roster-capture-schema';
import { localDateKey, monthDay } from '../../src/core/dates';
import { inSeasonWindow } from '../../src/ingest/pipeline/steps/window-step';
import { seasonWindowBounds } from '../../src/catalog/leagues/league-rules';
import { INDEPENDENT_LEAGUES, LEAGUES_PROPER } from '../../src/catalog/leagues/leagues';
import { FRESHMAN_SPORT_SEASON_ID, JV_SPORT_SEASON_ID, SEASON_YEAR, SPORT_SEASON_ID } from '../../src/catalog/sports/current-season';
import { TEAMS } from '../../src/catalog/teams/teams';
import type { LeagueId } from '../../src/model/ids';
import type { Team } from '../../src/model/team';
import { runCliIfMain } from '../lib/cli';
import { asPath, readFlags, type FlagTable } from '../lib/flags';
import { reportLeagues, sweepTeams, type SweepScope } from '../lib/team-sweep';
import { requireMaxpreps } from '../../src/ingest/team-files/require-maxpreps';
import { DATA_DIR } from '../../src/catalog/sports/current';
import { BUILT_BY } from '../../src/ingest/pipeline/built-by';

const ALL_LEVELS = ['varsity', 'jv', 'freshman'] as const;
type Level = (typeof ALL_LEVELS)[number];

interface Args {
  level: Level | 'all';
  fixtures: string | null;
  capture: string | null;
  leagues: LeagueId[] | null;
  out: string;
  dryRun: boolean;
  force: boolean;
  fetchedAt: string | null;
}

const FLAGS: FlagTable<Args> = {
  '--level': { to: 'level', read: asLevel },
  '--fixtures': { to: 'fixtures', read: asPath },
  '--capture': { to: 'capture', read: asPath },
  '--leagues': { to: 'leagues', read: parseLeaguesFlag },
  '--out': { to: 'out', read: asPath },
  '--dry-run': { to: 'dryRun', is: true },
  '--force': { to: 'force', is: true },
  '--fetched-at': { to: 'fetchedAt', read: parseFetchedAtFlag },
};

function asLevel(level: string): Args['level'] {
  const known = ([...ALL_LEVELS, 'all'] as const).find((l) => l === level);
  if (!known) throw new Error(`--level must be varsity, jv, freshman or all, not ${level}`);
  return known;
}

function parseArgs(argv: readonly string[]): Args {
  const defaults: Args = { level: 'varsity', fixtures: null, capture: null, leagues: null, out: '', dryRun: false, force: false, fetchedAt: null };
  const args = readFlags(argv, defaults, FLAGS);
  if (args.fixtures && args.capture) throw new Error('--capture records live pages; it cannot be combined with --fixtures');
  if (args.level === 'all' && args.out) throw new Error('--out names one file; it cannot be combined with --level all');
  return args;
}

/** The previous file, read row by row: its valid rows of this season are what a failed or out-of-scope team keeps. */
function readPrevious(text: string): PreviousFile<TeamRoster, Rosters> {
  return readPreviousFile(text, {
    season: SEASON_YEAR,
    row: TeamRosterSchema,
    file: RostersPartialSchema,
  });
}

// The notes of the three files are written into them word for word: a path in one is the path when the file's format
// was set, and stays, since a changed note is a changed file.
const VARSITY_NOTES = [
  `One entry per registry team, all ${LEAGUES_PROPER.length} leagues (${LEAGUES_PROPER.map((l) => l.shortName).join(', ')}) and the ${INDEPENDENT_LEAGUES.map((l) => l.name).join(', ')}, read the same way. A team with status pending has not been covered by any run yet: nothing was fetched and nothing is claimed for it.`,
  "Rows come from each team's MaxPreps roster page (__NEXT_DATA__ athleteData), decoded with MaxPreps' own GSSP_ROSTER_SERIALIZE_KEYS column list and cross-checked row by row against the page's rendered table; a disagreement fails the team rather than publishing a wrong value.",
  'Grade, position, jersey and height are whatever the coach entered on MaxPreps; blanks are null, never guessed. Several programs publish names only.',
  'Soft-deleted rows (isDeleted) are dropped, as MaxPreps hides them. athleteId and rosterId are per-season ids; careerProfileId / careerId identify the player across seasons.',
  "A team with status carried-forward keeps the previous file's rows after a failed fetch; its own fetchedAt says when those rows were read.",
];

/** data/<sport>/jv-rosters.json: the same pages one level down, read the same way. */
const JV_NOTES = [
  `One entry per registry school, all ${LEAGUES_PROPER.length} leagues and the ${INDEPENDENT_LEAGUES.map((l) => l.name).join(', ')}: the school's JV roster page on MaxPreps (<team URL>jv/roster/, the JV sport season). A school whose JV page lists nobody has status empty: MaxPreps publishes no JV roster for it, which is not a claim that the school fields no JV team.`,
  'Rows are decoded exactly as the varsity roster rows are (GSSP_ROSTER_SERIALIZE_KEYS, cross-checked against the rendered table), and the page must be for the JV sport season.',
  'Grade, position, jersey and height are whatever the coach entered on MaxPreps; blanks are null, never guessed.',
  "A school's own athletics site can publish its JV list too: those are transcribed in data/field-hockey/jv-rosters-school-sites.json, and the team page shows the fuller of the two (lib/jv/jv-rosters.ts).",
  "A team with status carried-forward keeps the previous file's rows after a failed fetch; its own fetchedAt says when those rows were read.",
];

/** data/<sport>/freshman-rosters.json: the same pages at the freshman level, read the same way. */
const FRESHMAN_NOTES = [
  `One entry per registry school, all ${LEAGUES_PROPER.length} leagues and the ${INDEPENDENT_LEAGUES.map((l) => l.name).join(', ')}: the school's freshman roster page on MaxPreps (<freshman team URL>roster/, the freshman sport season). A school whose freshman page lists nobody, or that has no freshman team page on MaxPreps at all (HTTP 404), has status empty: MaxPreps publishes no freshman roster for it, which is not a claim that the school fields no freshman team.`,
  'Rows are decoded exactly as the varsity roster rows are (GSSP_ROSTER_SERIALIZE_KEYS, cross-checked against the rendered table), and the page must be for the freshman sport season.',
  'Grade, position, jersey and height are whatever the coach entered on MaxPreps; blanks are null, never guessed.',
  "A school's own athletics site can publish its freshman list too: those are transcribed in data/<sport>/freshman-rosters-school-sites.json, and the team page shows the fuller of the two (lib/freshman/freshman-rosters.ts).",
  "A team with status carried-forward keeps the previous file's rows after a failed fetch; its own fetchedAt says when those rows were read.",
];

/** What each level is read from and written to. `words` is how the log names it. */
const LEVELS: Record<Level, { file: string; prefix: string; words: string; sportSeasonId: string | null; pageUrl: (team: Team) => string | null; notes: string[] }> = {
  varsity: { file: 'rosters.json', prefix: 'roster', words: '', sportSeasonId: SPORT_SEASON_ID, pageUrl: rosterUrl, notes: VARSITY_NOTES },
  jv: { file: 'jv-rosters.json', prefix: 'jv-roster', words: 'JV ', sportSeasonId: JV_SPORT_SEASON_ID, pageUrl: jvRosterUrl, notes: JV_NOTES },
  freshman: {
    file: 'freshman-rosters.json',
    prefix: 'freshman-roster',
    words: 'freshman ',
    sportSeasonId: FRESHMAN_SPORT_SEASON_ID,
    pageUrl: freshmanRosterUrl,
    notes: FRESHMAN_NOTES,
  },
};

const rowBase = (team: Team, url: string | null) => ({
  slug: team.slug,
  teamId: team.id,
  name: team.name,
  division: team.division,
  rosterUrl: url,
});
type RowBase = ReturnType<typeof rowBase>;

/** MaxPreps lists nobody for the team at this level. */
const emptyRow = (base: RowBase, maxprepsTeamId: string | null, warning: string, fetchedAt: string): TeamRoster => ({
  ...base,
  maxprepsTeamId,
  status: 'empty',
  athleteCount: 0,
  staffCount: null,
  players: [],
  deletedRows: 0,
  warnings: [warning],
  fetchedAt,
  error: null,
});

const failedRow = (base: RowBase, error: string): TeamRoster => ({
  ...base,
  maxprepsTeamId: null,
  status: 'error',
  athleteCount: null,
  staffCount: null,
  players: [],
  deletedRows: 0,
  warnings: [],
  fetchedAt: null,
  error,
});

/**
 * The page's HTML: from MaxPreps, saved where a capture is asked for, or from a capture. A page MaxPreps answered with 404 is
 * captured as <prefix>-<slug>.404, its URL inside, and replayed as that 404.
 */
async function readPage(team: Team, url: string | null, prefix: string, from: { client: MaxPrepsClient; fixtures: string | null; capture: string | null }): Promise<string> {
  const saved = (dir: string, extension: 'html' | '404') => path.join(dir, `${prefix}-${team.slug}.${extension}`);
  if (from.fixtures) {
    const notFound = saved(from.fixtures, '404');
    if (existsSync(notFound)) {
      const at = readFileSync(notFound, 'utf8').trim();
      throw new MaxPrepsError(`HTTP 404 for ${at} (captured)`, { url: at, httpStatus: 404, retryable: false });
    }
    return readFileSync(saved(from.fixtures, 'html'), 'utf8');
  }
  if (!url) throw new Error('no MaxPreps team URL in the registry');
  try {
    const html = (await from.client.text(url)).data;
    if (from.capture) writeFileSync(saved(from.capture, 'html'), html, 'utf8');
    return html;
  } catch (err) {
    if (from.capture && err instanceof MaxPrepsError && err.httpStatus === 404) writeFileSync(saved(from.capture, '404'), `${url}\n`, 'utf8');
    throw err;
  }
}

/**
 * An answer that says the team has no page at the level, as the empty row it amounts to; null when `err` is a failure. A
 * page of another sport season is one MaxPreps falls back to when this season has none; most schools have no freshman page
 * at all, which it answers with 404. Neither may empty a roster that was read before, so the caller asks only when none was.
 */
function noPageRow(err: unknown, base: RowBase, level: Level, fetchedAt: string): TeamRoster | null {
  if (level === 'freshman' && err instanceof MaxPrepsError && err.httpStatus === 404) {
    return emptyRow(base, null, 'MaxPreps has no freshman team page for this school (HTTP 404)', fetchedAt);
  }
  if (err instanceof OtherSeasonRosterError) {
    const warning =
      `MaxPreps has no ${LEVELS[level].words}roster page for this season ` + `(the URL serves sportSeasonId ${err.servedSportSeasonId})`;
    console.warn(`WARN ${base.slug}: ${warning}`);
    return emptyRow(base, err.teamId, warning, fetchedAt);
  }
  return null;
}

function reportTeams(teams: readonly TeamRoster[]): void {
  console.log('');
  for (const t of teams) {
    const n = t.players.length;
    const count = (k: (p: TeamRoster['players'][number]) => boolean) => (n ? `${String(t.players.filter(k).length).padStart(2)}` : ' -');
    console.log(
      `${t.slug.padEnd(17)} ${t.status.padEnd(15)} ${String(n).padStart(2)} players · ` +
        `grade ${count((p) => p.grade !== null)} · pos ${count((p) => p.position !== null)} · ` +
        `# ${count((p) => p.jersey !== null)} · ht ${count((p) => p.height !== null)} · ` +
        `C ${count((p) => p.isCaptain)}` +
        (t.warnings.length ? ` · ${t.warnings.join('; ')}` : '') +
        (t.error ? ` · ERROR ${t.error}` : ''),
    );
  }
}

export async function main(argv: readonly string[]): Promise<number> {
  const notMaxpreps = requireMaxpreps('fetch-rosters');
  if (notMaxpreps !== null) return notMaxpreps;
  const args = parseArgs(argv);
  if (args.level !== 'all') return fetchLevel(args, args.level);
  let failed = 0;
  // A page that fails at one level is no reason not to read the next.
  for (const level of ALL_LEVELS) failed = Math.max(failed, await fetchLevel(args, level));
  return failed;
}

async function fetchLevel(args: Args, level: Level): Promise<number> {
  const { prefix, words, sportSeasonId, pageUrl, notes } = LEVELS[level];
  const out = args.out || path.join(process.cwd(), DATA_DIR, LEVELS[level].file);
  if (sportSeasonId === null) {
    console.log('fetch-rosters: this build covers no freshman level (src/catalog/sports/shape.ts freshmanSportSeasonId). Nothing written.');
    return 0;
  }
  const fetchedAt = args.fetchedAt ?? new Date().toISOString();
  const today = localDateKey(fetchedAt);
  if (!args.force && !args.fixtures && !inSeasonWindow(today)) {
    const { start, end } = seasonWindowBounds();
    console.log(
      `out of season: ${today} is outside ${monthDay(start)} – ${monthDay(end)} Pacific. ` +
        'Nothing fetched, nothing written. Re-run with --force to override.',
    );
    return 0;
  }
  const loaded = loadPreviousOrFail(out, readPrevious, 'Nothing written: fix or remove it, then re-run.');
  if (!loaded.ok) return 1;
  const previous = loaded.previous;
  const scope: SweepScope<TeamRoster> = { leagues: args.leagues, previous, dropped: droppedTeams(previous) };
  const client = new MaxPrepsClient({ onLog: (l) => console.log(`  ${l}`) });

  console.log(
    args.fixtures
      ? `fetch-rosters: offline, from ${args.fixtures}`
      : `fetch-rosters: ${teamsInScope(args.leagues).length} MaxPreps ${words}roster pages` +
          (args.leagues ? ` (${args.leagues.join(', ')} only)` : ''),
  );
  const from = { client, fixtures: args.fixtures, capture: prepareCapture(args) };

  const teams = await sweepTeams<TeamRoster, RowBase>(scope, {
    base: (team) => rowBase(team, pageUrl(team)),
    pending: (team) => pendingRoster(team, pageUrl(team)),
    failed: failedRow,
    read: async (team, base) => {
      try {
        const html = await readPage(team, base.rosterUrl, prefix, from);
        // A team with no data coverage has a placeholder registry id (no standings row to read a
        // GUID from), so the page's own id cannot be asserted against it; every other must match.
        const page = parseRosterPage(html, {
          expectedTeamId: team.dataCoverage === 'none' ? undefined : team.id,
          url: base.rosterUrl ?? team.slug,
          sportSeasonId,
        });
        return {
          ...base,
          maxprepsTeamId: page.teamId,
          status: page.players.length ? 'ok' : 'empty',
          athleteCount: page.athleteCount,
          staffCount: page.staffCount,
          players: page.players,
          deletedRows: page.deletedRows,
          warnings: page.warnings,
          fetchedAt,
          error: null,
        };
      } catch (err) {
        // A previous row that was dropped as invalid may have held players: what it held is unknown.
        const readBefore = (previous?.rows.get(team.slug)?.players.length ?? 0) > 0 || scope.dropped.has(team.slug);
        const none = readBefore ? null : noPageRow(err, base, level, fetchedAt);
        if (none) return none;
        throw err;
      }
    },
  });

  const rosters: Rosters = {
    season: SEASON_YEAR,
    fetchedAt,
    source: { id: 'maxpreps-html', builtBy: BUILT_BY.rosters, notes },
    teams,
    counts: countRosters(teams),
  };
  const validated = validateAssembled(RostersSchema, rosters);
  if (!validated) return 1;

  reportTeams(teams);
  const outcome = reportLeagues(teams, scope);
  // The refresh goes on over a failure here (a roster outage must not cost the day's scores), so without these it is
  // seen only by whoever opens the step's log.
  if (process.env.GITHUB_ACTIONS === 'true') {
    for (const line of rosterFailureAnnotations(teams, args.leagues, level)) console.log(line);
  }
  const c = rosters.counts;
  console.log(
    `\n${c.players} players on ${c.teams} teams · ${c.withGrade} with a grade · ` +
      `${c.withPosition} with a position · ${c.withJersey} with a number · ` +
      `${c.withHeight} with a height · ${c.captains} captains · ${outcome.failures}`,
  );

  return writeIfChanged({
    out,
    dryRun: args.dryRun,
    whole: previous?.whole,
    contentKey: rostersContentKey,
    validated,
    file: rosters,
    exitCode: outcome.exitCode,
  });
}

/**
 * GitHub Actions `::warning` lines, one per team the run covered whose page failed (status carried-forward or error
 * with this run's error): a team outside a `--leagues` run keeps its previous row and is not this run's failure.
 */
export function rosterFailureAnnotations(
  teams: readonly TeamRoster[],
  leagues: Parameters<typeof inScope>[1],
  level: Level,
): string[] {
  const escape = (text: string) => text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const property = (text: string) => escape(text).replace(/:/g, '%3A').replace(/,/g, '%2C');
  const words = `${LEVELS[level].words}roster`;
  return teams
    .filter((t) => (t.status === 'carried-forward' || t.status === 'error') && t.error !== null)
    .filter((t) => inScope(TEAMS.find((x) => x.slug === t.slug)!, leagues))
    .map((t) => {
      const kept = t.status === 'carried-forward' ? 'its previous rows are kept' : 'it has no roster';
      return `::warning title=${property(`${t.name} ${words} not read`)}::${escape(`${t.slug}: ${t.error} (${kept})`)}`;
    });
}

runCliIfMain(import.meta.url, main);
