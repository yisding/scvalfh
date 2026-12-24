#!/usr/bin/env tsx
/**
 * Fetch every registry team's MaxPreps roster page into data/field-hockey/rosters.json (SPEC §1.1j): all nine
 * leagues and the three independents, 102 teams.
 *
 *   pnpm fetch-rosters                     live: one roster page per registry team (102)
 *   pnpm fetch-rosters --leagues scval,bval  only these leagues; the others keep their previous rows
 *   pnpm fetch-rosters --fixtures <dir>    offline: read roster-<slug>.html captures
 *   pnpm fetch-rosters --capture <dir>     live, and save each page read as <dir>/roster-<slug>.html
 *   pnpm fetch-rosters --out <path>        write somewhere else
 *   pnpm fetch-rosters --dry-run           parse and report, write nothing (captures included)
 *   pnpm fetch-rosters --fetched-at <iso>  pin the stamp (reproducible fixture builds)
 *   pnpm fetch-rosters --level jv          the JV roster pages instead (`<team URL>jv/roster/`, the
 *                                          JV sport season) into data/field-hockey/jv-rosters.json; every other
 *                                          flag works the same (fixtures: jv-roster-<slug>.html)
 *   pnpm fetch-rosters --level freshman    the freshman roster pages (`<freshman team URL>roster/`, the freshman
 *                                          sport season, src/catalog/sports/current-season.ts FRESHMAN_SPORT_SEASON_ID) into
 *                                          data/<sport>/freshman-rosters.json (fixtures: freshman-roster-<slug>.html;
 *                                          a page MaxPreps answered 404 is captured as freshman-roster-<slug>.404).
 *                                          A build with no freshman season (the fall sports, the VAL) writes nothing.
 *
 * A run whose rows equal the previous file's apart from fetchedAt / error text leaves it as it was.
 *
 * Not part of field hockey's twice-daily cron: a roster changes a few times a season and each page is
 * ~250 KB, so there it runs by hand. The two winter refreshes (update-data-soccer.yml,
 * update-data-basketball.yml: 41 teams each, SCVAL and BVAL) run it, varsity, JV and freshman, once a week (the Monday
 * morning run; a manual run always). The budget is the MaxPreps client's own
 * (concurrency <= 3, 500 ms between request starts, 15 s timeout, retry 429/5xx only).
 *
 * A partial run still publishes, and failures are scoped to the team (src/ingest/team-files/team-scope.ts): a team
 * whose page fails to fetch or to parse keeps the previous file's rows with status
 * 'carried-forward' (or 'error' when there is nothing to carry), and never stops another team or
 * another league from being read. A team outside a `--leagues` run keeps the previous file's row
 * untouched (or is 'pending' when the file has none). The process exits 1 when a team the run
 * covered failed, so a scheduler notices; the report ends with one line per league. The parser
 * throws on any sign of positional drift, which lands here as that same per-team failure — never
 * as a wrong grade beside a name.
 *
 * One parse failure is not a failure: a page MaxPreps serves for another sport season (the team has no
 * page for this one, so its URL falls through to one it has; Castilleja girls JV soccer, 2026-11) is read
 * as 'empty' with a warning naming the season served. Only when this season's players were read before, or
 * the previous row was dropped as invalid (so what it held is unknown), is it a failure as above, so a
 * roster already published is never emptied by it. At the freshman level a 404 is read the same way: most
 * schools have no freshman team page on MaxPreps at all (38 of 158 boys basketball teams, 94 of 136 girls soccer
 * teams, 2026-12-15), which says only that MaxPreps lists no freshman roster for them.
 *
 * The previous file is salvaged row by row (readPreviousFile): a row that no longer validates on
 * its own (a slug gone from the registry, a changed id or division, a broken status) is dropped
 * and named in the log, and that team alone has nothing to keep — pending when out of scope, which
 * also exits 1 and is never reported as "kept as they were". A file from another season keeps
 * nothing (its teams read as absent). A file that is not JSON at all stops the run: exit 1, nothing
 * written.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { parseFetchedAtFlag, parseLeaguesFlag } from '../../src/ingest/pipeline/cli-flags';
import {
  formatLeagueSummary,
  inScope,
  readPreviousFile,
  runExitCode,
  summarizeByLeague,
  teamsInScope,
  type PreviousFile,
} from '../../src/ingest/team-files/team-scope';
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
} from '../../src/domain/players/rosters-schema';
import { INDEPENDENT_LEAGUES, LEAGUES_PROPER } from '../../src/catalog/leagues/leagues';
import { FRESHMAN_SPORT_SEASON_ID, JV_SPORT_SEASON_ID, SEASON_YEAR, SPORT_SEASON_ID } from '../../src/catalog/sports/current-season';
import { TEAMS } from '../../src/catalog/teams/teams';
import type { LeagueId } from '../../src/model/ids';
import { runCliIfMain } from '../lib/cli';
import { requireMaxpreps } from '../../src/ingest/team-files/require-maxpreps';
import { DATA_DIR } from '../../src/catalog/sports/current';
import { BUILT_BY } from '../../src/ingest/pipeline/built-by';

type Level = 'varsity' | 'jv' | 'freshman';

/** Each level's output file, capture prefix and words. */
const LEVELS: Record<Level, { file: string; prefix: string; words: string }> = {
  varsity: { file: 'rosters.json', prefix: 'roster', words: '' },
  jv: { file: 'jv-rosters.json', prefix: 'jv-roster', words: 'JV ' },
  freshman: { file: 'freshman-rosters.json', prefix: 'freshman-roster', words: 'freshman ' },
};

interface Args {
  level: Level;
  fixtures: string | null;
  capture: string | null;
  leagues: LeagueId[] | null;
  out: string;
  dryRun: boolean;
  fetchedAt: string | null;
}

function parseArgs(argv: readonly string[]): Args {
  const out: Args & { outGiven: boolean } = {
    level: 'varsity',
    fixtures: null,
    capture: null,
    leagues: null,
    out: path.join(process.cwd(), DATA_DIR, 'rosters.json'),
    outGiven: false,
    dryRun: false,
    fetchedAt: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const v = argv[i + 1];
      if (!v || v.startsWith('--')) throw new Error(`${arg} needs a value`);
      i += 1;
      return v;
    };
    if (arg === '--fixtures') out.fixtures = path.resolve(next());
    else if (arg === '--capture') out.capture = path.resolve(next());
    else if (arg === '--leagues') out.leagues = parseLeaguesFlag(next(), arg);
    else if (arg === '--out') {
      out.out = path.resolve(next());
      out.outGiven = true;
    } else if (arg === '--level') {
      const level = next();
      if (level !== 'varsity' && level !== 'jv' && level !== 'freshman') throw new Error(`--level must be varsity, jv or freshman, not ${level}`);
      out.level = level;
    }
    else if (arg === '--dry-run') out.dryRun = true;
    else if (arg === '--fetched-at') out.fetchedAt = parseFetchedAtFlag(next(), arg);
    else throw new Error(`unknown flag: ${arg}`);
  }
  if (out.fixtures && out.capture) throw new Error('--capture records live pages; it cannot be combined with --fixtures');
  if (!out.outGiven) out.out = path.join(process.cwd(), DATA_DIR, LEVELS[out.level].file);
  return out;
}

/**
 * The previous file's text, salvaged row by row (src/ingest/team-files/team-scope.ts readPreviousFile): its
 * valid rows of this season are what a failed or out-of-scope team keeps. A file written before
 * every team was in the registry (the 15 SCVAL teams) still counts: the teams it lacks are simply
 * pending.
 */
function readPrevious(text: string): PreviousFile<TeamRoster, Rosters> {
  return readPreviousFile(text, {
    season: SEASON_YEAR,
    row: TeamRosterSchema,
    file: RostersPartialSchema,
  });
}

const VARSITY_NOTES = [
  `One entry per registry team, all ${LEAGUES_PROPER.length} leagues (${LEAGUES_PROPER.map((l) => l.shortName).join(', ')}) and the ${INDEPENDENT_LEAGUES.map((l) => l.name).join(', ')}, read the same way. A team with status pending has not been covered by any run yet: nothing was fetched and nothing is claimed for it.`,
  "Rows come from each team's MaxPreps roster page (__NEXT_DATA__ athleteData), decoded with MaxPreps' own GSSP_ROSTER_SERIALIZE_KEYS column list and cross-checked row by row against the page's rendered table; a disagreement fails the team rather than publishing a wrong value.",
  'Grade, position, jersey and height are whatever the coach entered on MaxPreps; blanks are null, never guessed. Several programs publish names only.',
  'Soft-deleted rows (isDeleted) are dropped, as MaxPreps hides them. athleteId and rosterId are per-season ids; careerProfileId / careerId identify the player across seasons.',
  "A team with status carried-forward keeps the previous file's rows after a failed fetch; its own fetchedAt says when those rows were read.",
];

/** data/field-hockey/jv-rosters.json: the same pages one level down, read the same way. */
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

export async function main(argv: readonly string[]): Promise<number> {
  const notMaxpreps = requireMaxpreps('fetch-rosters');
  if (notMaxpreps !== null) return notMaxpreps;
  const args = parseArgs(argv);
  const { level } = args;
  if (level === 'freshman' && FRESHMAN_SPORT_SEASON_ID === null) {
    console.log('fetch-rosters: this build covers no freshman level (src/catalog/sports/shape.ts freshmanSportSeasonId). Nothing written.');
    return 0;
  }
  const sportSeasonId = level === 'freshman' ? (FRESHMAN_SPORT_SEASON_ID as string) : level === 'jv' ? JV_SPORT_SEASON_ID : SPORT_SEASON_ID;
  const pageUrl = level === 'freshman' ? freshmanRosterUrl : level === 'jv' ? jvRosterUrl : rosterUrl;
  const filePrefix = LEVELS[level].prefix;
  const words = LEVELS[level].words;
  const fetchedAt = args.fetchedAt ?? new Date().toISOString();
  const loaded = loadPreviousOrFail(args.out, readPrevious, 'Nothing written: fix or remove it, then re-run.');
  if (!loaded.ok) return 1;
  const previous = loaded.previous;
  const dropped = droppedTeams(previous);
  const client = new MaxPrepsClient({ onLog: (l) => console.log(`  ${l}`) });

  console.log(
    args.fixtures
      ? `fetch-rosters: offline, from ${args.fixtures}`
      : `fetch-rosters: ${teamsInScope(args.leagues).length} MaxPreps ${words}roster pages` +
          (args.leagues ? ` (${args.leagues.join(', ')} only)` : ''),
  );
  const capture = prepareCapture(args);

  const teams: TeamRoster[] = await Promise.all(
    TEAMS.map(async (team): Promise<TeamRoster> => {
      // A league outside this run is not fetched: its previous row stays as it was.
      if (!inScope(team, args.leagues)) {
        return previous?.rows.get(team.slug) ?? pendingRoster(team, pageUrl(team));
      }
      const url = pageUrl(team);
      const base = {
        slug: team.slug,
        teamId: team.id,
        name: team.name,
        division: team.division,
        rosterUrl: url,
      };
      try {
        let html: string;
        // A page MaxPreps answered with 404 is captured as <prefix>-<slug>.404, its URL inside, and replayed as that 404.
        const notFound = (dir: string) => path.join(dir, `${filePrefix}-${team.slug}.404`);
        if (args.fixtures) {
          if (existsSync(notFound(args.fixtures))) {
            const at = readFileSync(notFound(args.fixtures), 'utf8').trim();
            throw new MaxPrepsError(`HTTP 404 for ${at} (captured)`, { url: at, httpStatus: 404, retryable: false });
          }
          html = readFileSync(
            path.join(args.fixtures, `${filePrefix}-${team.slug}.html`),
            'utf8',
          );
        } else {
          if (!url) throw new Error('no MaxPreps team URL in the registry');
          try {
            html = (await client.text(url)).data;
          } catch (err) {
            if (capture && err instanceof MaxPrepsError && err.httpStatus === 404) writeFileSync(notFound(capture), `${url}\n`, 'utf8');
            throw err;
          }
          if (capture) {
            writeFileSync(path.join(capture, `${filePrefix}-${team.slug}.html`), html, 'utf8');
          }
        }
        // A team with no data coverage has a placeholder registry id (no standings row to read a
        // GUID from), so the page's own id cannot be asserted against it; every other must match.
        const page = parseRosterPage(html, {
          expectedTeamId: team.dataCoverage === 'none' ? undefined : team.id,
          url: url ?? team.slug,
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
        const error = err instanceof Error ? err.message : String(err);
        const prior = previous?.rows.get(team.slug);
        // MaxPreps served another season's page: the team has no page for this one, which is what an
        // empty roster says. Not when this season's rows were read before: losing them is a failure. Nor
        // when the previous row was dropped as invalid: what it held is unknown, so it is a failure too.
        const readBefore = (prior !== undefined && prior.players.length > 0) || dropped.has(team.slug);
        // Most schools have no freshman team page on MaxPreps at all: its 404 says what an empty page says.
        const noFreshmanPage = level === 'freshman' && err instanceof MaxPrepsError && err.httpStatus === 404;
        if (noFreshmanPage && !readBefore) {
          return {
            ...base,
            maxprepsTeamId: null,
            status: 'empty',
            athleteCount: 0,
            staffCount: null,
            players: [],
            deletedRows: 0,
            warnings: ['MaxPreps has no freshman team page for this school (HTTP 404)'],
            fetchedAt,
            error: null,
          };
        }
        if (err instanceof OtherSeasonRosterError && !readBefore) {
          const warning =
            `MaxPreps has no ${words}roster page for this season ` +
            `(the URL serves sportSeasonId ${err.servedSportSeasonId})`;
          console.warn(`WARN ${team.slug}: ${warning}`);
          return {
            ...base,
            maxprepsTeamId: err.teamId,
            status: 'empty',
            athleteCount: 0,
            staffCount: null,
            players: [],
            deletedRows: 0,
            warnings: [warning],
            fetchedAt,
            error: null,
          };
        }
        console.warn(
          `WARN ${team.slug}: ${error}` +
            (dropped.has(team.slug) ? ' (its previous row was dropped: nothing to carry forward)' : ''),
        );
        // Any row that was actually read (ok, empty, or itself carried forward) is still true: an
        // empty roster stays "MaxPreps lists no players", not "could not be read".
        if (prior && prior.status !== 'error' && prior.status !== 'pending') {
          return {
            ...prior,
            ...base,
            status: 'carried-forward',
            error,
          };
        }
        return {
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
        };
      }
    }),
  );

  const rosters: Rosters = {
    season: SEASON_YEAR,
    fetchedAt,
    source: {
      id: 'maxpreps-html',
      builtBy: BUILT_BY.rosters,
      notes: level === 'freshman' ? FRESHMAN_NOTES : level === 'jv' ? JV_NOTES : VARSITY_NOTES,
    },
    teams,
    counts: countRosters(teams),
  };

  const validated = validateAssembled(RostersSchema, rosters);
  if (!validated) return 1;

  console.log('');
  for (const t of teams) {
    const n = t.players.length;
    const pct = (k: (p: TeamRoster['players'][number]) => boolean) =>
      n ? `${String(t.players.filter(k).length).padStart(2)}` : ' -';
    console.log(
      `${t.slug.padEnd(17)} ${t.status.padEnd(15)} ${String(n).padStart(2)} players · ` +
        `grade ${pct((p) => p.grade !== null)} · pos ${pct((p) => p.position !== null)} · ` +
        `# ${pct((p) => p.jersey !== null)} · ht ${pct((p) => p.height !== null)} · ` +
        `C ${pct((p) => p.isCaptain)}` +
        (t.warnings.length ? ` · ${t.warnings.join('; ')}` : '') +
        (t.error ? ` · ERROR ${t.error}` : ''),
    );
  }
  const byLeague = summarizeByLeague(teams, args.leagues, dropped);
  console.log('');
  for (const l of byLeague) console.log(formatLeagueSummary(l));
  // In a GitHub Actions run, one warning annotation per team whose page failed this run: the refresh's roster step
  // never fails the job (a roster outage must not cost the day's scores), so without these a failure is seen only by
  // whoever opens the step's log (Mitty's and Castilleja's went a week unseen, 2026-11).
  if (process.env.GITHUB_ACTIONS === 'true') {
    for (const line of rosterFailureAnnotations(teams, args.leagues, level)) console.log(line);
  }
  // A covered team that failed decides the exit code, and so does an uncovered one whose previous
  // row was dropped (it is pending now); a league left out of the run is otherwise not a failure.
  const failed = byLeague.reduce((n, l) => n + l.failed, 0);
  const lost = byLeague.reduce((n, l) => n + l.dropped.length, 0);
  const exitCode = runExitCode(byLeague, previous?.dropped ?? []);
  const c = rosters.counts;
  console.log(
    `\n${c.players} players on ${c.teams} teams · ${c.withGrade} with a grade · ` +
      `${c.withPosition} with a position · ${c.withJersey} with a number · ` +
      `${c.withHeight} with a height · ${c.captains} captains · ${failed} team(s) failed this run` +
      (lost ? ` · ${lost} team(s) outside it now pending: previous row dropped` : ''),
  );

  return writeIfChanged({
    out: args.out,
    dryRun: args.dryRun,
    whole: previous?.whole,
    contentKey: rostersContentKey,
    validated,
    file: rosters,
    exitCode,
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
