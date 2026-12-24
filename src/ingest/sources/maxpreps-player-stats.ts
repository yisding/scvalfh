/**
 * MaxPreps team PLAYER STATS — `GET /gatewayweb/react/team-season-player-stats/rollup/v1
 * ?teamId=&sportSeasonId=` on the ghost API (SPEC §1.1k).
 *
 * This is the call the team's `/stats/` page makes from the browser (page component `/team/stats`,
 * function `eM` in the 2026-10-02 build): the page itself server-renders only a top-3 "leaders"
 * card, and the legacy print view (`/print/team_stats.aspx`) carries the same table without the
 * career links. The JSON carries them, so every row joins to the roster on the career id.
 *
 * Every registry team (all nine leagues and the five independents) is read the same way, and joined to the rosters on the
 * career id.
 *
 * Shape [V] 2026-10-02, all 15 SCVAL teams (the other leagues' teams are read by the same code
 * and fail loudly on any drift, never silently): `data.groups[]` ("Field Stats", "Goaltending Stats"), each
 * with `subgroups[]` (a second subgroup "… (2)" holds the overflow columns), each a table of
 * `stats.columns[]` ({name, header, displayName, overallValue, columnType}) and `stats.rows[]`
 * whose `columns[i]` lines up with `stats.columns[i]` ({value, href, caption}). Column `Name`
 * carries the career URL in `href` and the class year as `caption` ("(Sr)").
 *
 * A team whose coach has entered no stats answers HTTP 400 `{status: 400, message: "No data was
 * found for this request.", data: null}` — five teams on 2026-10-02, exactly the five whose roster
 * pages flag no athlete `hasStats`. That is "publishes no stats", not a failure.
 *
 * What a number means. MaxPreps returns every cell as a string, "0" included, whether or not the
 * coach tracks that stat at all ("Min" is "0" for every player on most teams). So a stat is
 * TRACKED for a team when the team's own total (`overallValue`) is above zero, and only then are
 * its cells read: a tracked 0 is a real zero, an untracked column is null for everyone. Per-game
 * and percentage columns are dropped — they are arithmetic on the counts, and recomputing them is
 * safer than trusting a rounded string. A total with no player holding any of it (Hollister's
 * minutes) is not tracked either, and a count whose rows add up to more than the team total is
 * flagged in `warnings` (reconcileTotals).
 *
 * Loud on drift, like the roster adapter: a missing Name column, a row whose cell count differs
 * from the header, a non-numeric count, or two subgroups disagreeing about the same player's
 * goals all THROW, which the fetch script turns into a per-team failure. Two athlete records
 * MaxPreps keeps under one career id are not drift: each is read as its own record (a later
 * subgroup's row joins the record its shared columns agree with, whatever order the subgroups list
 * them in), then the two are merged into one line (mergeDuplicateRecords), with a warning.
 */

import { z } from 'zod';

import { MaxPrepsError, type MaxPrepsClient } from './maxpreps';
import { careerIdFromUrl, jerseyOf, withoutStudentNumber } from './maxpreps-roster';
import { recaseName } from '../../domain/names/confirmed-spellings';
import { isPlaceholderName } from '../../domain/names/placeholder-name';
import {
  FIELD_STAT_KEYS,
  GOALIE_STAT_KEYS,
  type FieldStatKey,
  type FieldStats,
  type GoalieStatKey,
  type GoalieStats,
  type TeamPlayerStats,
} from '../../domain/players/player-stats-schema';
import type { Team } from '../../model/team';
import { MAXPREPS_API, SPORT_SEASON_ID } from '../../catalog/sports/current-season';
import { SPORT } from '../../catalog/sports/current';

// ---------------------------------------------------------------- the columns we keep

/** MaxPreps column name → our key, for the "Field Stats" group. */
export const FIELD_COLUMNS = {
  GamesPlayed: 'gamesPlayed',
  FieldMinutesPlayed: 'minutes',
  Goals: 'goals',
  Assists: 'assists',
  Points: 'points',
  Steals: 'steals',
  Shots: 'shots',
  ShotsOnGoal: 'shotsOnGoal',
  GameWinningGoal: 'gameWinningGoals',
} as const satisfies Record<string, FieldStatKey>;

/** MaxPreps column name → our key, for the "Goaltending Stats" group. */
export const GOALIE_COLUMNS = {
  GamesPlayed: 'gamesPlayed',
  MinutesPlayed: 'minutes',
  OvertimeMinutesPlayed: 'overtimeMinutes',
  OpponentShotsOnGoal: 'opponentShotsOnGoal',
  GoalsAgainst: 'goalsAgainst',
  Saves: 'saves',
  ShutOuts: 'shutouts',
  Win: 'wins',
  Loss: 'losses',
  Tie: 'ties',
} as const satisfies Record<string, GoalieStatKey>;

/** Arithmetic on the counts above; dropped on purpose (see the header). */
export const DERIVED_COLUMNS = new Set([
  'GoalsPerGame',
  'AssistsPerGame',
  'PointsPerGame',
  'ShotsPerGame',
  'ShotsOnGoalPerGame',
  'ShotsOnGoalPercentage',
  'SavesPerGame',
  'SavePercentage',
  'GoalsAgainstAverage',
]);

/**
 * Basketball (`Sport.stats.model` 'basketball'): MaxPreps column name → our key, for the "Shooting" group's
 * two subgroups and the "Totals" group [V] Palo Alto 2025-26, read 2026-11-10. All three tables carry
 * GamesPlayed, MinutesPlayed and Points, which must agree, as a 'goals' sport's two field subgroups must.
 * Two-point field goals (TwoPointsMade, TwoPointAttempts) are field goals less three-pointers and are dropped
 * with the other arithmetic.
 */
export const BASKETBALL_SHOOTING_COLUMNS = {
  GamesPlayed: 'gamesPlayed',
  MinutesPlayed: 'minutes',
  Points: 'points',
  FieldGoalsMade: 'fieldGoalsMade',
  FieldGoalAttempts: 'fieldGoalAttempts',
  ThreePointsMade: 'threePointsMade',
  ThreePointAttempts: 'threePointAttempts',
  FreeThrowsMade: 'freeThrowsMade',
  FreeThrowAttempts: 'freeThrowAttempts',
} as const satisfies Record<string, FieldStatKey>;

export const BASKETBALL_TOTALS_COLUMNS = {
  GamesPlayed: 'gamesPlayed',
  MinutesPlayed: 'minutes',
  Points: 'points',
  OffensiveRebounds: 'offensiveRebounds',
  DefensiveRebounds: 'defensiveRebounds',
  Rebounds: 'rebounds',
  Assists: 'assists',
  Steals: 'steals',
  BlockedShots: 'blocks',
  Turnovers: 'turnovers',
  PersonalFouls: 'personalFouls',
} as const satisfies Record<string, FieldStatKey>;

/** Basketball's arithmetic columns, dropped like DERIVED_COLUMNS. */
export const BASKETBALL_DERIVED_COLUMNS = new Set([
  'FieldGoalPercentage',
  'PointsPerShot',
  'AdjustedFGPercentage',
  'ThreePointPercentage',
  'FreeThrowPercentage',
  'TwoPointsMade',
  'TwoPointAttempts',
  'TwoPointPercentage',
]);

/**
 * Basketball groups that are read for nothing: "Game Stats" and "Per 32" are per-game and per-32-minute
 * arithmetic on the totals, and "Misc Totals" holds ratios and a few counts (charges, deflections, technical
 * fouls, double-doubles) this site does not show. Named here so they are skipped silently; any OTHER group
 * still leaves an "ignored stats group" warning, in every sport.
 */
export const BASKETBALL_SKIPPED_GROUPS = new Set(['Game Stats', 'Misc Totals', 'Per 32']);

/**
 * Volleyball (`Sport.stats.model` 'volleyball'): MaxPreps column name → our key, one map per group of the
 * rollup [V] Los Gatos and Pioneer 2026, read 2026-11-14. Every group carries MatchGamesPlayed (the column head
 * reads "SP", sets played), which must agree across them, as a 'goals' sport's two field subgroups must.
 */
const VOLLEYBALL_SETS = { MatchGamesPlayed: 'setsPlayed' } as const;
export const VOLLEYBALL_GROUP_COLUMNS = {
  Attacking: { ...VOLLEYBALL_SETS, AttacksKills: 'kills', AttacksAttempts: 'attackAttempts', AttacksErrors: 'attackErrors' },
  Serving: { ...VOLLEYBALL_SETS, ServingAces: 'aces', TotalServes: 'serveAttempts', ServingErrors: 'serveErrors' },
  Blocking: { ...VOLLEYBALL_SETS, BlocksSolo: 'soloBlocks', BlocksAssists: 'blockAssists' },
  Digging: { ...VOLLEYBALL_SETS, Digs: 'digs' },
  'Ball Handling': { ...VOLLEYBALL_SETS, Assists: 'assists' },
  'Serve Receiving': { ...VOLLEYBALL_SETS, ServingReceivedSuccess: 'receptions', ServingReceivedErrors: 'receptionErrors' },
} as const satisfies Record<string, Record<string, FieldStatKey>>;

/**
 * Volleyball's columns that are read for nothing: the per-set and per-match rates and the percentages are
 * arithmetic on the counts (TotalBlocks is solo blocks plus half the block assists), and the rest are counts
 * this site does not show (service points, blocking, digging and ball-handling errors, ball-handling attempts).
 */
export const VOLLEYBALL_DERIVED_COLUMNS = new Set([
  'KillsPerGame',
  'KillPercentage',
  'HittingPercentage',
  'AcesPerGame',
  'ServingAcePercentage',
  'ServingPercentage',
  'ServingPoints',
  'TotalBlocks',
  'BlocksPerGame',
  'BlocksPerMatch',
  'BlocksErrors',
  'DigsErrors',
  'DigsPerGame',
  'DigsPerMatch',
  'AssistsPerGame',
  'BallHandlingAttempt',
  'AssistsErrors',
  'ReceptionsPerGame',
  'ServingReceivesPerMatch',
]);

/** Minutes can be fractional; every other kept stat is a whole count. */
const FRACTIONAL = new Set(['minutes', 'overtimeMinutes']);

type GroupSpec = { kind: 'field' | 'goalkeeping'; columns: Readonly<Record<string, string>> };

const BASKETBALL = SPORT.stats.model === 'basketball';
const VOLLEYBALL = SPORT.stats.model === 'volleyball';

const GROUPS: Readonly<Record<string, GroupSpec>> = BASKETBALL
  ? {
      Shooting: { kind: 'field', columns: BASKETBALL_SHOOTING_COLUMNS },
      Totals: { kind: 'field', columns: BASKETBALL_TOTALS_COLUMNS },
    }
  : VOLLEYBALL
    ? Object.fromEntries(
        Object.entries(VOLLEYBALL_GROUP_COLUMNS).map(([name, columns]) => [name, { kind: 'field' as const, columns }]),
      )
    : {
        'Field Stats': { kind: 'field', columns: FIELD_COLUMNS },
        'Goaltending Stats': { kind: 'goalkeeping', columns: GOALIE_COLUMNS },
      };
const SKIPPED_GROUPS: ReadonlySet<string> = BASKETBALL ? BASKETBALL_SKIPPED_GROUPS : new Set();
const DERIVED: ReadonlySet<string> = BASKETBALL ? BASKETBALL_DERIVED_COLUMNS : VOLLEYBALL ? VOLLEYBALL_DERIVED_COLUMNS : DERIVED_COLUMNS;
/** The count of appearances a merged player's two records may share, so it is the larger and never the sum. */
const APPEARANCES_KEY = VOLLEYBALL ? 'setsPlayed' : 'gamesPlayed';

// ---------------------------------------------------------------- the wire format

const CellSchema = z.looseObject({
  value: z.string().nullable(),
  href: z.string().nullable().optional(),
  caption: z.string().nullable().optional(),
});

const ColumnSchema = z.looseObject({
  name: z.string(),
  header: z.string().optional(),
  overallValue: z.string().nullable().optional(),
});

const SubgroupSchema = z.looseObject({
  name: z.string(),
  stats: z.looseObject({
    columns: z.array(ColumnSchema),
    rows: z.array(z.looseObject({ columns: z.array(CellSchema) })),
  }),
});

export const PlayerStatsResponseSchema = z.looseObject({
  status: z.union([z.number(), z.string()]).optional(),
  message: z.unknown().optional(),
  data: z
    .looseObject({
      teamId: z.string(),
      sportSeasonId: z.string(),
      groups: z.array(z.looseObject({ name: z.string(), subgroups: z.array(SubgroupSchema) })),
      lastUpdated: z.looseObject({ timeStamp: z.string().nullable().optional() }).nullable().optional(),
    })
    .nullable(),
});

// ---------------------------------------------------------------- parsed shape

export interface StatsSheetPlayer {
  /** The `?careerid=` key from the Name cell's link: the join to the roster. */
  careerId: string | null;
  careerUrl: string | null;
  /** As the stats sheet prints it: "K. Tsiagkas". */
  shortName: string;
  jersey: string | null;
  /** Null when the player is in no Field Stats subgroup. */
  field: FieldStats | null;
  /** Null when the player is in no Goaltending Stats subgroup. */
  goalkeeping: GoalieStats | null;
}

export interface PlayerStatsPage {
  teamId: string;
  sportSeasonId: string;
  /** MaxPreps' own "last updated" stamp (naive local time), when it gives one. */
  lastUpdated: string | null;
  tracked: { field: FieldStatKey[]; goalkeeping: GoalieStatKey[] };
  /** The team's own totals for the tracked stats. */
  totals: {
    field: Partial<Record<FieldStatKey, number>>;
    goalkeeping: Partial<Record<GoalieStatKey, number>>;
  };
  players: StatsSheetPlayer[];
  warnings: string[];
}

export function playerStatsUrl(teamId: string, sportSeasonId = SPORT_SEASON_ID): string {
  return `${MAXPREPS_API}/gatewayweb/react/team-season-player-stats/rollup/v1?teamId=${teamId}&sportSeasonId=${sportSeasonId}`;
}

/** The human-facing page for the same numbers: `<team url>/stats/`. */
export function teamStatsPageUrl(maxprepsTeamUrl: string | null): string | null {
  return maxprepsTeamUrl ? `${maxprepsTeamUrl.replace(/\/+$/, '')}/stats/` : null;
}

/**
 * The entry for a team no run has covered yet: nothing fetched, so nothing claimed (status
 * 'pending', no players). Built by scripts/refresh/fetch-player-stats.ts for a team its `--leagues` scope
 * leaves out when the previous file held no row for it.
 */
export function pendingPlayerStats(team: Team): TeamPlayerStats {
  return {
    slug: team.slug,
    teamId: team.id,
    name: team.name,
    maxprepsTeamId: null,
    statsUrl: teamStatsPageUrl(team.external.maxprepsTeamUrl),
    status: 'pending',
    lastUpdated: null,
    tracked: { field: [], goalkeeping: [] },
    totals: { field: {}, goalkeeping: {} },
    players: [],
    warnings: [],
    fetchedAt: null,
    error: null,
  };
}

// ---------------------------------------------------------------- parsing

function fail(what: string, url: string): never {
  throw new MaxPrepsError(`player stats: ${what}`, { url });
}

const NO_DATA = /^no data was found for this request\.?$/i;

/** The envelope's `message`, or its first `errors` entry. */
function describe(envelope: { message?: unknown; errors?: unknown }): string {
  if (typeof envelope.message === 'string') return envelope.message;
  if (Array.isArray(envelope.errors) && typeof envelope.errors[0] === 'string') return envelope.errors[0];
  return '(no message)';
}

/** MaxPreps' answer for a team whose coach has entered no stats [V] 2026-10-02. */
function isNoDataAnswer(envelope: { message?: unknown; errors?: unknown }): boolean {
  return NO_DATA.test(describe(envelope).trim());
}

function toNumber(raw: string | null, key: string, where: string, url: string): number | null {
  const v = raw?.trim() ?? '';
  if (v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) fail(`${where}: ${key} is "${raw}", not a count`, url);
  if (!FRACTIONAL.has(key) && !Number.isInteger(n)) fail(`${where}: ${key} is "${raw}", not a whole count`, url);
  return n;
}

const emptyField = (): FieldStats =>
  Object.fromEntries(FIELD_STAT_KEYS.map((k) => [k, null])) as FieldStats;
const emptyGoalie = (): GoalieStats =>
  Object.fromEntries(GOALIE_STAT_KEYS.map((k) => [k, null])) as GoalieStats;

export interface ParsePlayerStatsOptions {
  expectedTeamId?: string;
  expectedSeasonId?: string;
  url?: string;
}

/**
 * The rollup response → one record per player, or null when MaxPreps has no stats for the team
 * (the 400 "No data was found" envelope). Throws on anything it cannot read with certainty.
 */
export function parsePlayerStats(
  raw: unknown,
  opts: ParsePlayerStatsOptions = {},
): PlayerStatsPage | null {
  const url = opts.url ?? '(player stats)';
  const parsed = PlayerStatsResponseSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
      .join('; ');
    fail(`schema drift: ${issues}`, url);
  }
  const data = parsed.data.data;
  const status = String(parsed.data.status);
  // Only MaxPreps' own "no stats" answer means no stats. Any other 400 (a bad team or season id)
  // or empty envelope is a failure, so the fetch script carries the previous rows forward.
  if (data === null || status === '400') {
    if (status === '400' && data === null && isNoDataAnswer(parsed.data)) return null;
    fail(`no data and status ${status}: ${describe(parsed.data)}`, url);
  }
  const expectedSeason = opts.expectedSeasonId ?? SPORT_SEASON_ID;
  if (data.sportSeasonId !== expectedSeason) {
    fail(`sportSeasonId ${data.sportSeasonId}, expected ${expectedSeason}`, url);
  }
  if (opts.expectedTeamId && data.teamId !== opts.expectedTeamId) {
    fail(`teamId ${data.teamId}, expected ${opts.expectedTeamId}`, url);
  }

  const warnings: string[] = [];
  const tracked = { field: new Set<FieldStatKey>(), goalkeeping: new Set<GoalieStatKey>() };
  const totals: PlayerStatsPage['totals'] = { field: {}, goalkeeping: {} };
  // One entry per RECORD, so a player MaxPreps lists twice (two athlete records under one career)
  // stays two records until mergeDuplicateRecords below. A career's rows in a later subgroup are
  // matched to its records by value (recordFor), since the subgroups need not list them in the same
  // order; a row no record agrees with is drift and still throws.
  const byKey = new Map<string, StatsSheetPlayer>();
  /**
   * The players (by name and jersey) whose line of one kind holds a negative count: that line is left out of
   * every table of its kind, with a warning, and the team publishes. MaxPreps' own rows can carry a coach's
   * impossible entry (Saratoga's A. Garniek, a field player, had a goaltending line of -2 saves and nothing
   * else, read 2026-11-13); a negative TEAM total is still drift and throws.
   */
  const leftOut = new Set<string>();
  const order: string[] = [];
  const playerKeyOf = new Map<string, string>();
  const recordsOf = new Map<string, string[]>();

  for (const group of data.groups) {
    const spec = GROUPS[group.name];
    if (!spec) {
      if (!SKIPPED_GROUPS.has(group.name)) warnings.push(`ignored stats group "${group.name}"`);
      continue;
    }
    for (const sub of group.subgroups) {
      const where = `${group.name}${sub.name ? ` / ${sub.name}` : ''}`;
      const claimed = new Set<string>();
      const cols = sub.stats.columns;
      const nameAt = cols.findIndex((c) => c.name === 'Name');
      const jerseyAt = cols.findIndex((c) => c.name === 'Jersey');
      if (nameAt < 0) fail(`${where}: no Name column`, url);

      // Which columns this subgroup contributes, and which of them the team actually tracks.
      const kept: Array<{ at: number; key: string }> = [];
      cols.forEach((c, at) => {
        if (at === nameAt || at === jerseyAt || DERIVED.has(c.name)) return;
        const key = spec.columns[c.name];
        if (!key) {
          warnings.push(`${where}: ignored unknown column ${c.name}`);
          return;
        }
        const total = toNumber(c.overallValue ?? null, key, `${where} total`, url);
        if (total === null || total <= 0) return;
        (tracked[spec.kind] as Set<string>).add(key);
        const sums = totals[spec.kind] as Record<string, number>;
        if (key in sums && sums[key] !== total) {
          fail(`${where}: team total for ${key} is ${total} here, ${sums[key]} elsewhere`, url);
        }
        sums[key] = total;
        kept.push({ at, key });
      });

      for (const row of sub.stats.rows) {
        if (row.columns.length !== cols.length) {
          fail(`${where}: a row has ${row.columns.length} cells for ${cols.length} columns`, url);
        }
        const nameCell = row.columns[nameAt];
        const shortName = recaseName(nameCell.value?.trim() ?? '');
        if (!shortName) fail(`${where}: a row has no player name`, url);
        const careerUrl = withoutStudentNumber(nameCell.href?.trim() || null);
        const careerId = careerIdFromUrl(careerUrl);
        // The roster parser's rule: a cell with no letter or digit ("-!", ".", "#") or "N/A" is no number.
        // The key of a row with no career link keeps the cell as printed, so two players of one short name with
        // different placeholders ("-" and ".") stay two records.
        const rawJersey = jerseyAt >= 0 ? row.columns[jerseyAt].value?.trim() || null : null;
        const jersey = jerseyOf(rawJersey);
        const playerKey = careerId ?? `${shortName}|${rawJersey ?? ''}`;
        const lineKey = `${spec.kind} ${playerKey}`;
        const negative = kept.find(({ at }) => /^\s*-\d+(\.\d+)?\s*$/.test(row.columns[at].value ?? ''));
        if (negative && !leftOut.has(lineKey)) {
          leftOut.add(lineKey);
          warnings.push(
            `${where} / ${shortName}: ${negative.key} is "${row.columns[negative.at].value}", not a count; ` +
              `this player's ${spec.kind} line is left out`,
          );
        }
        if (leftOut.has(lineKey)) continue;
        // Only a career id names one person for certain: a name-and-jersey key could be two players,
        // so those rows stay one record and a disagreement between them still throws.
        let key = playerKey;
        if (careerId) {
          // The first record of this career not yet used in this subgroup whose numbers this row
          // agrees with; else the first free one (where a disagreement throws below); else a new one.
          const free = (recordsOf.get(playerKey) ?? []).filter((k) => !claimed.has(k));
          const agrees = (k: string) => {
            const line = spec.kind === 'field' ? byKey.get(k)!.field : byKey.get(k)!.goalkeeping;
            return !line || kept.every(({ at, key: stat }) => {
              const value = toNumber(row.columns[at].value, stat, `${where} / ${shortName}`, url);
              const was = (line as Record<string, number | null>)[stat];
              return was === null || value === null || was === value;
            });
          };
          key = free.find(agrees) ?? free[0] ?? `${playerKey}#${recordsOf.get(playerKey)?.length ?? 0}`;
          claimed.add(key);
        }

        let player = byKey.get(key);
        if (!player) {
          player = { careerId, careerUrl, shortName, jersey, field: null, goalkeeping: null };
          byKey.set(key, player);
          order.push(key);
          playerKeyOf.set(key, playerKey);
          recordsOf.set(playerKey, [...(recordsOf.get(playerKey) ?? []), key]);
        }
        let line: Record<string, number | null>;
        if (spec.kind === 'field') line = player.field ??= emptyField();
        else line = player.goalkeeping ??= emptyGoalie();
        for (const { at, key: stat } of kept) {
          const value = toNumber(row.columns[at].value, stat, `${where} / ${shortName}`, url);
          if (line[stat] !== null && value !== null && line[stat] !== value) {
            fail(`${where} / ${shortName}: ${stat} is ${value} here, ${line[stat]} in another table`, url);
          }
          line[stat] = value ?? line[stat];
        }
      }
    }
  }

  // A line left out is left out whole, whichever of its tables came first.
  for (const k of order) {
    const p = byKey.get(k)!;
    const playerKey = playerKeyOf.get(k)!;
    if (leftOut.has(`field ${playerKey}`)) p.field = null;
    if (leftOut.has(`goalkeeping ${playerKey}`)) p.goalkeeping = null;
  }
  const kept = order.filter((k) => byKey.get(k)!.field !== null || byKey.get(k)!.goalkeeping !== null);
  const players = mergeDuplicateRecords(kept.map((k) => [playerKeyOf.get(k)!, byKey.get(k)!] as const), warnings);
  // MaxPreps' points in a 'goals' sport are 2 per goal and 1 per assist; basketball's points are scored, and
  // volleyball's line has none.
  for (const p of SPORT.stats.model === 'goals' ? players : []) {
    const f = p.field;
    if (f && f.points !== null && f.goals !== null && f.assists !== null && f.points !== 2 * f.goals + f.assists) {
      warnings.push(`${p.shortName}: points ${f.points} is not 2 × ${f.goals} goals + ${f.assists} assists`);
    }
  }

  return reconcileTotals({
    teamId: data.teamId,
    sportSeasonId: data.sportSeasonId,
    lastUpdated: data.lastUpdated?.timeStamp ?? null,
    tracked: {
      field: FIELD_STAT_KEYS.filter((k) => tracked.field.has(k)),
      goalkeeping: GOALIE_STAT_KEYS.filter((k) => tracked.goalkeeping.has(k)),
    },
    totals,
    players,
    warnings,
  });
}

/**
 * One line per player from the records the tables listed, in first-seen order. MaxPreps can hold
 * two athlete records under one career (Huntington Beach's Valentina D'Angelo, 2026-10-01: a second
 * record created mid-season, 24 games played on one and 2 on the other), and its team totals count
 * both, so the records' counts are ADDED. Games played is the exception: the two records' games can
 * overlap (Huntington Beach had played 25 games, and 24 + 2 is 26), so it is the larger of the two,
 * which never exceeds the games the player really played. Each merge is named in `warnings`.
 */
function mergeDuplicateRecords(
  records: ReadonlyArray<readonly [string, StatsSheetPlayer]>,
  warnings: string[],
): StatsSheetPlayer[] {
  const merged = new Map<string, StatsSheetPlayer>();
  const count = new Map<string, number>();
  for (const [key, record] of records) {
    count.set(key, (count.get(key) ?? 0) + 1);
    const into = merged.get(key);
    if (!into) {
      merged.set(key, { ...record, field: record.field && { ...record.field }, goalkeeping: record.goalkeeping && { ...record.goalkeeping } });
      continue;
    }
    into.field = mergeLines(into.field, record.field);
    into.goalkeeping = mergeLines(into.goalkeeping, record.goalkeeping);
  }
  for (const [key, n] of count) {
    if (n > 1) {
      warnings.push(`${merged.get(key)!.shortName}: MaxPreps lists ${n} records for one player; their counts are added, games played is the larger`);
    }
  }
  return [...merged.values()];
}

function mergeLines<T extends Record<string, number | null>>(a: T | null, b: T | null): T | null {
  if (!a) return b && { ...b };
  if (!b) return a;
  const out = { ...a } as Record<string, number | null>;
  for (const [stat, value] of Object.entries(b)) {
    const was = out[stat] ?? null;
    if (value === null) continue;
    out[stat] = was === null ? value : stat === APPEARANCES_KEY ? Math.max(was, value) : was + value;
  }
  return out as T;
}

/** Counts that add up across players; games, minutes and overtime minutes do not, so are not compared. */
const ADDITIVE_FIELD = new Set<FieldStatKey>([
  'goals', 'assists', 'points', 'shots', 'shotsOnGoal', 'gameWinningGoals', 'steals',
  // basketball's counts
  'fieldGoalsMade', 'fieldGoalAttempts', 'threePointsMade', 'threePointAttempts', 'freeThrowsMade',
  'freeThrowAttempts', 'offensiveRebounds', 'defensiveRebounds', 'rebounds', 'blocks', 'turnovers', 'personalFouls',
]);
const ADDITIVE_GOALIE = new Set<GoalieStatKey>([
  'opponentShotsOnGoal', 'saves', 'goalsAgainst', 'shutouts', 'wins', 'losses', 'ties',
]);

/**
 * Hold the tracked stats to the rows. A stat is tracked when the team's total is above zero, but
 * MaxPreps sometimes serves a total with no player holding any of it (Hollister's minutes: team 60,
 * every player 0). Those per-player zeros are not real zeros, so the stat is dropped for the team
 * (untracked, null for everyone) with a warning, rather than shown as 0 for every player. And when
 * the rows add up to MORE than the team total for a count, the figures are MaxPreps' own and are
 * kept as published, but the disagreement is recorded in `warnings`.
 *
 * Generic over the rows so scripts can apply the same rule to an already-built file.
 */
export function reconcileTotals<
  T extends {
    tracked: { field: FieldStatKey[]; goalkeeping: GoalieStatKey[] };
    totals: {
      field: Partial<Record<FieldStatKey, number>>;
      goalkeeping: Partial<Record<GoalieStatKey, number>>;
    };
    players: Array<{
      field: Record<string, number | null> | null;
      goalkeeping: Record<string, number | null> | null;
    }>;
    warnings: string[];
  },
>(page: T): T {
  const warnings = [...page.warnings];
  const kinds = [
    { kind: 'field', additive: ADDITIVE_FIELD as ReadonlySet<string>, label: BASKETBALL ? 'player' : 'field' },
    { kind: 'goalkeeping', additive: ADDITIVE_GOALIE as ReadonlySet<string>, label: 'goalkeeping' },
  ] as const;
  const tracked = { field: [...page.tracked.field], goalkeeping: [...page.tracked.goalkeeping] };
  const totals = { field: { ...page.totals.field }, goalkeeping: { ...page.totals.goalkeeping } };
  const players = page.players.map((p) => ({
    ...p,
    field: p.field ? { ...p.field } : null,
    goalkeeping: p.goalkeeping ? { ...p.goalkeeping } : null,
  }));

  for (const { kind, additive, label } of kinds) {
    const keys = tracked[kind] as string[];
    const sums = totals[kind] as Record<string, number>;
    for (const key of [...keys]) {
      const cells = players
        .map((p) => p[kind]?.[key])
        .filter((v): v is number => typeof v === 'number');
      const total = sums[key];
      const sum = cells.reduce((a, b) => a + b, 0);
      if (!cells.some((v) => v > 0)) {
        keys.splice(keys.indexOf(key), 1);
        delete sums[key];
        for (const p of players) if (p[kind]) p[kind]![key] = null;
        warnings.push(
          `${label} ${key}: team total is ${total} but no player has any; not shown rather than as zeros`,
        );
      } else if (additive.has(key) && sum > total) {
        warnings.push(
          `${label} ${key}: players add up to ${sum}, above MaxPreps' team total of ${total}; both as published`,
        );
      }
    }
  }
  return { ...page, tracked, totals, players, warnings };
}

/**
 * Fetch one team's rollup. The client throws on any non-2xx, so a 400 is read from the error's
 * body: MaxPreps' "No data was found" envelope comes back as null, the same as parsing that
 * envelope, and any other 400 — or one whose body cannot be read — still throws.
 *
 * `onRaw` sees the body as received, BEFORE it is decoded or validated, so a response that drifted
 * (or is not JSON at all) is still handed over — what --capture saves is exactly what failed.
 * parsePlayerStats does the schema check, once.
 */
export async function fetchPlayerStats(
  client: MaxPrepsClient,
  teamId: string,
  /** Sees the raw body before anything reads it — scripts/refresh/fetch-player-stats.ts --capture. */
  onRaw?: (body: string) => void,
): Promise<PlayerStatsPage | null> {
  const url = playerStatsUrl(teamId);
  let raw: unknown;
  try {
    const res = await client.text(url, 'application/json');
    onRaw?.(res.data);
    try {
      raw = JSON.parse(res.data) as unknown;
    } catch (err) {
      throw new MaxPrepsError(`invalid JSON: ${(err as Error).message}`, { url, httpStatus: res.meta.httpStatus });
    }
  } catch (err) {
    if (!(err instanceof MaxPrepsError) || err.httpStatus !== 400 || !err.body) throw err;
    onRaw?.(err.body);
    try {
      raw = JSON.parse(err.body) as unknown;
    } catch {
      // A 400 that is not JSON is not MaxPreps' "no data" envelope: the HTTP error says it best.
      throw err;
    }
  }
  return parsePlayerStats(raw, { expectedTeamId: teamId, url });
}

// ---------------------------------------------------------------- the roster join

/** The roster fields the join reads (a subset of src/domain/players/roster-capture-schema.ts' RosterPlayer). */
export interface RosterJoinPlayer {
  careerId: string | null;
  athleteId: string | null;
  fullName: string;
}

export interface JoinedStatLine extends StatsSheetPlayer {
  athleteId: string | null;
  fullName: string;
  onRoster: boolean;
}

/**
 * Each stats-sheet player, joined to the team's roster on the career id: the roster's full name
 * and per-season athlete id when the join finds the player, the sheet's own short name otherwise.
 */
export function joinToRoster(
  page: PlayerStatsPage,
  roster: readonly RosterJoinPlayer[],
): { lines: JoinedStatLine[]; warnings: string[] } {
  const byCareer = new Map(
    roster.filter((p) => p.careerId !== null).map((p) => [p.careerId as string, p]),
  );
  const warnings: string[] = [];
  const lines = page.players.map((p): JoinedStatLine => {
    const r = p.careerId ? byCareer.get(p.careerId) : undefined;
    if (!r) {
      // MaxPreps' "Player #4" (src/domain/names/placeholder-name.ts) is never a roster row: a number with stats and no name.
      warnings.push(
        isPlaceholderName(p.shortName)
          ? `${p.shortName} has stats but names nobody (MaxPreps' placeholder for a number not on the roster)`
          : `${p.shortName} has stats but is not on the MaxPreps roster`,
      );
    }
    return {
      ...p,
      athleteId: r?.athleteId ?? null,
      fullName: r?.fullName ?? p.shortName,
      onRoster: r !== undefined,
    };
  });
  return { lines, warnings };
}
