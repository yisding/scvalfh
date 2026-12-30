#!/usr/bin/env tsx
/**
 * Fetch every registry team's MaxPreps season player stats into data/<sport>/player-stats.json (DATA-SOURCES §1.1k),
 * joined to data/<sport>/rosters.json on the career id: run `pnpm fetch-rosters` first when the rosters have changed.
 *
 *   pnpm fetch-player-stats                       live
 *   pnpm fetch-player-stats --leagues scval,bval  only these leagues; the others keep their previous rows
 *   pnpm fetch-player-stats --fixtures <dir>      offline, from the captures --capture saves
 *   pnpm fetch-player-stats --capture <dir>       live, and save each response in <dir>: stats-<slug>.json,
 *                                                 game-stats-<slug>.json, box-<slug>-<contest id>.json
 *   pnpm fetch-player-stats --all-box-scores      read every box score again, whatever its row says; needed after a roster
 *                                                 change, since a kept box score keeps the names it was read with
 *   pnpm fetch-player-stats --rosters <path>      join against another rosters file
 *   pnpm fetch-player-stats --snapshot <path>     read finals and game notes from another snapshot file
 *   pnpm fetch-player-stats --out <path>          write somewhere else
 *   pnpm fetch-player-stats --dry-run             parse and report, write nothing (captures included)
 *   pnpm fetch-player-stats --fetched-at <iso>    pin the stamp (reproducible fixture builds)
 *   pnpm fetch-player-stats --force               run even outside the season window
 *
 * Stats move after every game, so .github/workflows/update-data-sport.yml runs this right after
 * `pnpm fetch-data`, twice a day in season; each call is 0.2–35 KB. The budget is the MaxPreps
 * client's own (concurrency <= 3, 500 ms between request starts, 15 s timeout, retry 429/5xx only).
 * Run `pnpm fetch-rosters` first when the rosters have changed: a stats row whose player is not on
 * the roster is still published, under the stats sheet's own short name, with a warning. A team
 * whose roster has no MaxPreps page id yet (its roster fetch failed, or is still pending) is
 * still read, on its registry id (the registry id IS MaxPreps' team GUID, and the response's own
 * teamId is checked against it); its rows are then all "not on the roster".
 *
 * Two guards keep the scheduled run from churning the repository. Outside the season window
 * (the pipeline's own guard, src/ingest/pipeline/steps/window-step.ts over src/catalog/leagues/config/sections.ts' section windows,
 * Aug 1 – Nov 28 Pacific, on the date of `--fetched-at`) it fetches and writes nothing. And when the
 * new file differs from the previous one only in its `fetchedAt` stamps, the previous file is left
 * exactly as it was (`playerStatsContentKey`), so there is nothing to commit.
 *
 * Box scores (src/ingest/sources/maxpreps/box-score.ts), for the game pages. For every team with stats the
 * run also reads MaxPreps' per-game team table (src/ingest/sources/maxpreps/game-stats.ts): one more small
 * call per team. Each final of the team's in data/field-hockey/snapshot.json whose row there has a count above
 * zero gets the team's box score for that game in `games`, read again only when the row's digest
 * (`rowKey`) differs from the one the stored box score was read against, so a run reads the games a
 * coach entered or edited since the last run, not every game (`--all-box-scores` reads them all,
 * about 850 calls). A box score an older version of the reader read (`reader`) is read again too, up to
 * OUTDATED_PER_RUN of them a run (src/ingest/team-files/box-scores.ts). A failed table or box score call fails the team
 * only where a box score comes off its season (below). Otherwise the previous box scores are kept, with a warning (a table
 * that lists no game counts as failed), and a box score kept after its own read failed is read again on the next run. After a `pnpm fetch-rosters` that renamed or
 * added players, run with `--all-box-scores`: a kept box score keeps the names it was read with. A
 * score the coach changed without changing any of the game's team totals (a goal moved from one
 * player to another) is not noticed until something in the row moves. A final the corrections ledger
 * says MaxPreps lists twice gets the second contest's box score too: the site takes it back off the
 * season totals, which count both (src/domain/players/duplicate-games.ts). When either of the two cannot be
 * read, the team keeps its last read whole. So does the box score of a contest the ledger rejects as no game: the
 * snapshot does not list it, and the season totals count it all the same. And a kept box score that may be older than
 * the season totals just read keeps the team's last read whole when a correction takes it off them, one of
 * src/domain/corrections/box-scores.ts' too: the coach may have put the game right in both (`refuseOlder`).
 *
 * Game notes (src/domain/players/note-stats.ts). For a team a game note on one of its finals in data/field-hockey/snapshot.json
 * credits with goals, assists or saves (teamsCreditedByNotes), the same per-game table's totals are
 * also kept in `gameTotals`, so a noted stat the coach has also entered is not counted twice.
 * Offline it reads `game-stats-<slug>.json` beside the rollup captures; a missing capture, or a
 * failed call, leaves `gameTotals` out with a warning and never fails the team; its noted stats
 * are then not counted (src/domain/players/note-stats.ts counts only what it can check). The previous run's
 * totals are not carried forward for this: they may predate what the coach has entered since.
 *
 * A partial run still publishes, and failures are scoped to the team (src/ingest/team-files/team-scope.ts): a team
 * whose call fails or does not parse keeps the previous file's rows with status 'carried-forward'
 * (or 'error' when there is nothing to carry), and never stops another team or another league from
 * being read. A team outside a `--leagues` run keeps the previous file's row untouched (or is
 * 'pending' when the file has none). The process exits 1 when a team the run covered failed, so a
 * scheduler notices; the report ends with one line per league. A team MaxPreps has no stats for is
 * status 'none' — that is the coach's choice, not a failure.
 *
 * The previous file is salvaged row by row (readPreviousFile): a row that no longer validates on
 * its own (a slug gone from the registry, a changed id, a broken status) is dropped and named in
 * the log, and that team alone has nothing to keep — pending when out of scope, which also exits 1
 * and is never reported as "kept as they were". A file from another season keeps nothing (its
 * teams read as absent). A file that is not JSON at all stops the run: exit 1, nothing written.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { localDateKey, monthDay } from '../../src/core/dates';
import { LEDGER_VIEW, type LedgerView } from '../../src/domain/corrections/ledger';
import { isCifsdsContestId, isSbliveContestId } from '../../src/domain/games/game-id';
import { parseFetchedAtFlag, parseLeaguesFlag } from '../../src/ingest/pipeline/cli-flags';
import { readPreviousFile, teamsInScope } from '../../src/ingest/team-files/team-scope';
import type { PreviousFile } from '../../src/ingest/team-files/team-scope';
import {
  droppedTeams,
  loadPreviousOrFail,
  prepareCapture,
  saveCapture,
  validateAssembled,
  writeIfChanged,
} from '../../src/ingest/team-files/team-file';
import { OUTDATED_PER_RUN, isOutdated, readBoxScores, readGameRows } from '../../src/ingest/team-files/box-scores';
import type { BoxScoreSource } from '../../src/ingest/team-files/box-scores';
import { INDEPENDENT_LEAGUES, LEAGUES_PROPER } from '../../src/catalog/leagues/leagues';
import { seasonWindowBounds } from '../../src/catalog/leagues/league-rules';
import { listedBoxScore } from '../../src/domain/players/box-score-fixes';
import { UNCOUNTED_CONTESTS, unreadDuplicate } from '../../src/domain/players/duplicate-games';
import { teamsCreditedByNotes } from '../../src/domain/players/note-stats';
import { inSeasonWindow } from '../../src/ingest/pipeline/steps/window-step';
import {
  GOALIE_STAT_KEYS,
  PlayerStatsFileSchema,
  PlayerStatsPartialSchema,
  TeamPlayerStatsSchema,
  countPlayerStats,
  playerStatsContentKey,
} from '../../src/domain/players/player-stats-schema';
import type { BoxScore, PlayerStatsFile, TeamPlayerStats } from '../../src/domain/players/player-stats-schema';
import { RostersSchema } from '../../src/domain/players/roster-capture-schema';
import type { Rosters } from '../../src/domain/players/roster-capture-schema';
import { SEASON_YEAR } from '../../src/catalog/sports/current-season';
import { loadSnapshot } from '../../src/domain/snapshot/snapshot-load';
import type { Game } from '../../src/model/game';
import type { LeagueId } from '../../src/model/ids';
import { runCliIfMain } from '../lib/cli';
import { requireMaxpreps } from '../../src/ingest/team-files/require-maxpreps';
import { DATA_DIR } from '../../src/catalog/sports/current';
import { BUILT_BY } from '../../src/ingest/pipeline/built-by';
import type { Team } from '../../src/model/team';
import { asPath, readFlags } from '../lib/flags';
import type { FlagTable } from '../lib/flags';
import { reportLeagues, sweepTeams } from '../lib/team-sweep';
import type { SweepScope } from '../lib/team-sweep';
import { MaxPrepsClient, playerStatsUrl, teamStatsPageUrl } from '../../src/ingest/sources/maxpreps/requests';
import type { GameRow } from '../../src/ingest/sources/maxpreps/game-stats';
import { fetchPlayerStats, parsePlayerStats, pendingPlayerStats } from '../../src/ingest/sources/maxpreps/player-stats';
import type { PlayerStatsPage } from '../../src/ingest/sources/maxpreps/player-stats';
import { joinToRoster } from '../../src/ingest/sources/maxpreps/player-stats-roster';

interface Args {
  fixtures: string | null;
  capture: string | null;
  leagues: LeagueId[] | null;
  rosters: string;
  snapshot: string;
  out: string;
  dryRun: boolean;
  fetchedAt: string | null;
  force: boolean;
  allBoxScores: boolean;
}

const FLAGS: FlagTable<Args> = {
  '--fixtures': { to: 'fixtures', read: asPath },
  '--capture': { to: 'capture', read: asPath },
  '--leagues': { to: 'leagues', read: parseLeaguesFlag },
  '--rosters': { to: 'rosters', read: asPath },
  '--snapshot': { to: 'snapshot', read: asPath },
  '--out': { to: 'out', read: asPath },
  '--dry-run': { to: 'dryRun', is: true },
  '--fetched-at': { to: 'fetchedAt', read: parseFetchedAtFlag },
  '--force': { to: 'force', is: true },
  '--all-box-scores': { to: 'allBoxScores', is: true },
};

function parseArgs(argv: readonly string[]): Args {
  const inData = (name: string) => path.join(process.cwd(), DATA_DIR, name);
  const defaults: Args = {
    fixtures: null,
    capture: null,
    leagues: null,
    rosters: inData('rosters.json'),
    snapshot: inData('snapshot.json'),
    out: inData('player-stats.json'),
    dryRun: false,
    fetchedAt: null,
    force: false,
    allBoxScores: false,
  };
  const args = readFlags(argv, defaults, FLAGS);
  if (args.fixtures && args.capture) throw new Error('--capture records live responses; it cannot be combined with --fixtures');
  return args;
}

/** The previous file, read row by row: its valid rows of this season are what a failed or out-of-scope team keeps. */
function readPrevious(text: string): PreviousFile<TeamPlayerStats, PlayerStatsFile> {
  return readPreviousFile(text, {
    season: SEASON_YEAR,
    row: TeamPlayerStatsSchema,
    file: PlayerStatsPartialSchema,
  });
}

// Written into the file word for word: a path in a note is the path when the file's format was set, and stays, since a
// changed note is a changed file.
const NOTES = [
  `One entry per registry team, all ${LEAGUES_PROPER.length} leagues (${LEAGUES_PROPER.map((l) => l.shortName).join(', ')}) and the ${INDEPENDENT_LEAGUES.map((l) => l.name).join(', ')}, read the same way. A team with status pending has not been covered by any run yet: nothing was fetched and nothing is claimed for it.`,
  "Rows come from MaxPreps' team-season-player-stats rollup (the JSON behind each team's /stats/ page) and are joined to data/field-hockey/rosters.json on the career id in each row's player link.",
  'Every number is what the coach entered on MaxPreps, for all of this season\'s varsity games, league and non-league alike. Coverage is the coach\'s choice: a team MaxPreps has no stats for is status none.',
  "A stat is tracked for a team when the team's own total is above zero and at least one player holds some of it; only then are its cells read, so a tracked 0 is a real zero and an untracked stat is null for every player. Where MaxPreps leaves the total blank, the players' own numbers give it: their sum, or for games and sets played the largest. A total no player holds any of is dropped with a warning; rows adding up to more than a team total are kept as published and warned about. Per-game and percentage columns are dropped: they are arithmetic on the counts.",
  "A team with status carried-forward keeps the previous file's rows after a failed fetch; its own fetchedAt says when those rows were read.",
  "gameTotals, where present, are MaxPreps' per-game team totals (team-season-game-stats rollup), kept only for a team a game note on one of its finals credits with goals, assists or saves (lib/players/note-stats.ts), so a noted stat the coach also entered is not counted twice.",
  "games, where present, are the team's box scores (team-contest-player-stats), one per final in data/field-hockey/snapshot.json whose row in the team's per-game table has a count above zero, read the same way as the season rows, and a player's line holds only the stats they have a number for. rowKey is a digest of the per-game row the box score was read against, and reader the version of this site's reader (1 where absent); a box score is read again when either changes.",
];

/**
 * Each registry team's MaxPreps finals in the snapshot, by slug, with the second contest of one MaxPreps lists twice
 * (`duplicates`, the corrections ledger's): the contests a box score is read for.
 */
export function finalsBySlug(games: readonly Game[], duplicates: LedgerView['duplicates'] = LEDGER_VIEW.duplicates): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const g of games) {
    if (g.status !== 'final' || isSbliveContestId(g.contestId) || isCifsdsContestId(g.contestId)) continue;
    for (const side of [g.home, g.away]) {
      if (!side.slug) continue;
      const set = out.get(side.slug) ?? new Set<string>();
      set.add(g.contestId);
      out.set(side.slug, set);
    }
  }
  for (const [second, kept] of Object.entries(duplicates)) {
    for (const set of out.values()) if (set.has(kept)) set.add(second);
  }
  return out;
}

/** What a team's stats are read from and joined to. */
interface Inputs {
  source: BoxScoreSource;
  rosters: Rosters;
  /** The teams a game note credits with stats: their per-game totals are kept too, so no noted stat is counted twice. */
  noted: ReadonlySet<string>;
  finals: ReadonlyMap<string, ReadonlySet<string>>;
  previous: ReadonlyMap<string, TeamPlayerStats>;
  fetchedAt: string;
  /** Counts the box scores read this run. */
  onBoxScoresRead: (count: number) => void;
}

/**
 * The page's own id when the roster read one, else the registry id, which is MaxPreps' team GUID: the response's teamId is
 * checked against it either way.
 */
function rowBase(team: Team, rosters: Rosters) {
  const roster = rosters.teams.find((t) => t.slug === team.slug);
  return {
    slug: team.slug,
    teamId: team.id,
    name: team.name,
    maxprepsTeamId: roster?.maxprepsTeamId ?? (team.dataCoverage === 'none' ? null : team.id),
    statsUrl: teamStatsPageUrl(team.external.maxprepsTeamUrl),
  };
}
type RowBase = ReturnType<typeof rowBase>;

const NO_STATS = {
  lastUpdated: null,
  tracked: { field: [], goalkeeping: [] },
  totals: { field: {}, goalkeeping: {} },
  players: [],
  warnings: [],
} satisfies Partial<TeamPlayerStats>;

async function readPage(slug: string, maxprepsTeamId: string, { client, fixtures, capture }: BoxScoreSource): Promise<PlayerStatsPage | null> {
  if (fixtures) {
    const raw = JSON.parse(readFileSync(path.join(fixtures, `stats-${slug}.json`), 'utf8')) as unknown;
    return parsePlayerStats(raw, { expectedTeamId: maxprepsTeamId, url: playerStatsUrl(maxprepsTeamId) });
  }
  // The body exactly as MaxPreps sent it, before it is decoded or validated: a drifted or
  // non-JSON answer is captured too, and replays (--fixtures) into the same failure.
  return fetchPlayerStats(client, maxprepsTeamId, capture ? (body) => saveCapture(capture, `stats-${slug}.json`, body) : undefined);
}

/**
 * Fails the team when one of `older`, the kept box scores that may be older than the season totals just read, is one the
 * site takes off those totals: a game MaxPreps lists twice, a contest that is no game, or another game's box score. Once
 * the coach has put the game right the totals no longer hold it, and it would come off them all the same.
 */
function refuseOlder(slug: string, older: readonly BoxScore[]): void {
  const taken = older.find((g) => g.contestId in LEDGER_VIEW.duplicates || UNCOUNTED_CONTESTS.has(g.contestId))?.contestId ?? listedBoxScore(slug, older);
  if (taken !== undefined) throw new Error(`box score ${taken} may be older than the season totals, and the site takes it off them`);
}

/**
 * What the team's per-game table gives: its box scores and, for a team with game notes, its per-game totals. Neither fails
 * the team, except a box score its season totals cannot be corrected without: one of a game MaxPreps lists twice
 * (`unreadDuplicate`), of a contest that is no game (`UNCOUNTED_CONTESTS`), or an older one than they are (`refuseOlder`).
 * Totals not read are left out, never carried: they may predate what the coach has entered since.
 */
async function readGames(slug: string, maxprepsTeamId: string, inputs: Inputs, warnings: string[]): Promise<{ gameTotals?: GameRow['total'][]; games: BoxScore[] }> {
  const { source, finals, noted } = inputs;
  const prior = inputs.previous.get(slug)?.games ?? [];
  const read = await readGameRows(source, slug, maxprepsTeamId);
  const totals = 'rows' in read && noted.has(slug) ? { gameTotals: read.rows.map((r) => r.total) } : {};
  // A team with season stats whose per-game table lists no game (MaxPreps' "No data" answer)
  // has not had its games read: its box scores are kept, never dropped as if none existed.
  const table = 'rows' in read && read.rows.length === 0 ? { error: 'the per-game table lists no game' } : read;
  if ('rows' in table) {
    const roster = inputs.rosters.teams.find((t) => t.slug === slug)?.players ?? [];
    const contests = new Set([...(finals.get(slug) ?? []), ...UNCOUNTED_CONTESTS]);
    const box = await readBoxScores(source, slug, maxprepsTeamId, table.rows, contests, roster, prior, warnings);
    inputs.onBoxScoresRead(box.read);
    const unread = unreadDuplicate(box.games, box.failed);
    if (unread !== null) {
      throw new Error(`box score ${unread} not read: MaxPreps lists its game twice, and the season totals count both`);
    }
    const uncounted = box.failed.find((id) => UNCOUNTED_CONTESTS.has(id));
    if (uncounted !== undefined) {
      throw new Error(`box score ${uncounted} not read: its contest is no game, and the season totals count it`);
    }
    const rowKeys = new Map(table.rows.map((r) => [r.total.contestId, r.rowKey]));
    refuseOlder(slug, box.games.filter((g) => rowKeys.get(g.contestId) !== g.rowKey));
    return { ...totals, games: box.games };
  }
  if (noted.has(slug) && !('rows' in read)) {
    warnings.push(`game notes: per-game totals not read (${read.error}); its noted stats are not counted until a read succeeds`);
  }
  // Offline, a team with no capture simply has no box scores; live, a failed table keeps the previous ones.
  if ('missing' in table && table.missing) return { ...totals, games: [] };
  refuseOlder(slug, prior);
  warnings.push(`box scores: per-game table not read (${table.error})` + (prior.length ? '; the previous box scores are kept' : ''));
  return { ...totals, games: [...prior] };
}

async function readTeam(base: RowBase, inputs: Inputs): Promise<TeamPlayerStats> {
  const { slug, maxprepsTeamId } = base;
  if (!maxprepsTeamId) throw new Error('no MaxPreps team id: none on the roster and none in the registry');
  const page = await readPage(slug, maxprepsTeamId, inputs.source);
  if (!page) return { ...base, status: 'none', ...NO_STATS, fetchedAt: inputs.fetchedAt, error: null };
  const { lines, warnings } = joinToRoster(page, inputs.rosters.teams.find((t) => t.slug === slug)?.players ?? []);
  const { gameTotals, games } = lines.length ? await readGames(slug, maxprepsTeamId, inputs, warnings) : { games: [] };
  return {
    ...base,
    // A rollup with tables but no rows is the same as no stats at all.
    status: lines.length ? 'ok' : 'none',
    lastUpdated: page.lastUpdated,
    tracked: page.tracked,
    totals: page.totals,
    players: lines.map((l) => ({
      careerId: l.careerId,
      careerUrl: l.careerUrl,
      athleteId: l.athleteId,
      fullName: l.fullName,
      shortName: l.shortName,
      jersey: l.jersey,
      onRoster: l.onRoster,
      field: l.field,
      goalkeeping: l.goalkeeping,
    })),
    ...(gameTotals ? { gameTotals } : {}),
    ...(games.length ? { games } : {}),
    warnings: [...page.warnings, ...warnings],
    fetchedAt: inputs.fetchedAt,
    error: null,
  };
}

function reportTeams(teams: readonly TeamPlayerStats[]): void {
  console.log('');
  for (const t of teams) {
    console.log(
      `${t.slug.padEnd(17)} ${t.status.padEnd(15)} ${String(t.players.length).padStart(2)} players · ` +
        `tracks ${t.tracked.field.join(', ') || '-'}` +
        (t.tracked.goalkeeping.length > 1 ? ` · goalies ${t.tracked.goalkeeping.join(', ')}` : '') +
        (t.lastUpdated ? ` · MaxPreps ${t.lastUpdated}` : '') +
        (t.gameTotals ? ` · per-game totals of ${t.gameTotals.length} games, for its game notes` : '') +
        (t.games ? ` · ${t.games.length} box scores` : '') +
        (t.warnings.length ? ` · ${t.warnings.join('; ')}` : '') +
        (t.error ? ` · ERROR ${t.error}` : ''),
    );
  }
}

export async function main(argv: readonly string[]): Promise<number> {
  const notMaxpreps = requireMaxpreps('fetch-player-stats');
  if (notMaxpreps !== null) return notMaxpreps;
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
  const loaded = loadPreviousOrFail(args.out, readPrevious, 'Nothing written: fix or remove it, then re-run.');
  if (!loaded.ok) return 1;
  const previous = loaded.previous;
  const scope: SweepScope<TeamPlayerStats> = { leagues: args.leagues, previous, dropped: droppedTeams(previous) };
  const rosters = RostersSchema.parse(JSON.parse(readFileSync(args.rosters, 'utf8')) as unknown);
  const client = new MaxPrepsClient({ onLog: (l) => console.log(`  ${l}`) });
  const snapshotGames = existsSync(args.snapshot)
    ? loadSnapshot(JSON.parse(readFileSync(args.snapshot, 'utf8')) as unknown).games
    : [];
  const noted: ReadonlySet<string> = teamsCreditedByNotes({
    games: snapshotGames,
    roster: (slug) => rosters.teams.find((t) => t.slug === slug)?.players,
  });
  if (noted.size) console.log(`game notes with stats: ${[...noted].join(', ')}`);

  console.log(
    args.fixtures
      ? `fetch-player-stats: offline, from ${args.fixtures}`
      : `fetch-player-stats: ${teamsInScope(args.leagues).length} MaxPreps stats rollups` +
          (args.leagues ? ` (${args.leagues.join(', ')} only)` : ''),
  );
  let boxScoresRead = 0;
  const inputs: Inputs = {
    source: { client, fixtures: args.fixtures, capture: prepareCapture(args), all: args.allBoxScores, outdated: { left: OUTDATED_PER_RUN }, prefix: '' },
    rosters,
    noted,
    finals: finalsBySlug(snapshotGames),
    previous: previous?.rows ?? new Map(),
    fetchedAt,
    onBoxScoresRead: (count) => {
      boxScoresRead += count;
    },
  };
  const teams = await sweepTeams<TeamPlayerStats, RowBase>(scope, {
    base: (team) => rowBase(team, rosters),
    pending: pendingPlayerStats,
    read: (_team, base) => readTeam(base, inputs),
    failed: (base, error) => ({ ...base, status: 'error', ...NO_STATS, fetchedAt: null, error }),
  });

  const file: PlayerStatsFile = {
    season: SEASON_YEAR,
    fetchedAt,
    source: { id: 'maxpreps-api', builtBy: BUILT_BY.playerStats, notes: NOTES },
    teams,
    counts: countPlayerStats(teams),
  };
  const validated = validateAssembled(PlayerStatsFileSchema, file);
  if (!validated) return 1;

  reportTeams(teams);
  const outcome = reportLeagues(teams, scope);
  const c = file.counts;
  const outdated = teams.reduce((n, t) => n + (t.games ?? []).filter(isOutdated).length, 0);
  console.log(
    `\n${c.players} player stat lines on ${c.teamsWithStats} of ${c.teams} teams · ` +
      // A sport with no goalkeeper group (basketball) has no goalkeepers to count.
      `${GOALIE_STAT_KEYS.length > 0 ? `${c.goalkeepers} goalkeepers · ` : ''}${teams.reduce((n, t) => n + (t.games?.length ?? 0), 0)} box scores ` +
      `(${boxScoresRead} read this run${outdated ? `, ${outdated} of an older reader left for the next` : ''}) · ${outcome.failures}`,
  );

  return writeIfChanged({
    out: args.out,
    dryRun: args.dryRun,
    whole: previous?.whole,
    contentKey: playerStatsContentKey,
    validated,
    file,
    exitCode: outcome.exitCode,
  });
}

runCliIfMain(import.meta.url, main);
