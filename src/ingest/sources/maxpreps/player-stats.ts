/**
 * A team's season stats from MaxPreps, the call its `/stats/` page makes: the counts of every player the coach entered,
 * for every sport, and for one game when ./box-score.ts asks. The page itself prints only three leaders; this answer
 * also carries each player's career link, which joins her to the roster.
 *
 * What a number means: MaxPreps sends "0" for a stat the coach never tracks. So a stat counts as tracked only when the
 * team's own total for it is above zero and some player holds it: a tracked 0 is a real zero, and an untracked column
 * is null for everyone. MaxPreps also leaves the total blank above columns that hold numbers, on one read of a game and
 * not on the next: the players' own cells then give the total (`rowsTotal`).
 *
 * A missing Name column, a row whose cells do not line up with its columns, a count that is no number, and two tables
 * that disagree about one record all throw; the fetch script turns that into one team's failure. Held by
 * tests/ingest/sources/maxpreps/player-stats.test.ts.
 */

import { SPORT } from '../../../catalog/sports/current';
import { SPORT_SEASON_ID } from '../../../catalog/sports/current-season';
import { recaseName } from '../../../domain/names/recase-name';
import {
  FIELD_STAT_KEYS,
  GOALIE_STAT_KEYS,
  type FieldStatKey,
  type FieldStats,
  type GoalieStatKey,
  type GoalieStats,
  type TeamPlayerStats,
} from '../../../domain/players/player-stats-schema';
import type { Team } from '../../../model/team';
import { MaxPrepsError } from './error';
import { DERIVED, FRACTIONAL, GROUPS, SKIPPED_GROUPS } from './player-stats-columns';
import { describe, isNoDataAnswer, PlayerStatsResponseSchema } from './player-stats-payload';
import { mergeDuplicateRecords, reconcileTotals, type StatsSheetPlayer } from './player-stats-records';
import { playerStatsUrl, teamStatsPageUrl, type MaxPrepsClient } from './requests';
import { careerIdFromUrl, withoutStudentNumber } from './roster';
import { jerseyOf } from './roster-table';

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

function fail(what: string, url: string): never {
  throw new MaxPrepsError(`player stats: ${what}`, { url });
}

function toNumber(raw: string | null, key: string, where: string, url: string): number | null {
  const v = raw?.trim() ?? '';
  if (v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) fail(`${where}: ${key} is "${raw}", not a count`, url);
  if (!FRACTIONAL.has(key) && !Number.isInteger(n)) fail(`${where}: ${key} is "${raw}", not a whole count`, url);
  return n;
}

/** The stats a line of this build's sport holds, by kind. */
const LINE_KEYS: Readonly<Record<'field' | 'goalkeeping', readonly string[]>> = { field: FIELD_STAT_KEYS, goalkeeping: GOALIE_STAT_KEYS };

/** The team's own count of these is of its games or sets, not of its players' appearances. */
const APPEARANCES: ReadonlySet<string> = new Set(['gamesPlayed', 'setsPlayed']);

/**
 * A column's team total from its players' cells, for one MaxPreps gives no total for: their sum, or for appearances the
 * largest. A cell that is no count adds nothing here; reading its row decides what becomes of it.
 */
function rowsTotal(key: string, cells: ReadonlyArray<string | null | undefined>): number {
  const counts = cells.map((c) => Number(c?.trim() || 0)).filter((n) => Number.isFinite(n) && n > 0);
  return APPEARANCES.has(key) ? Math.max(0, ...counts) : counts.reduce((a, b) => a + b, 0);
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
  /** The totals of columns MaxPreps gives none for; another table's own total for the stat is kept before them. */
  const fromRows: Record<'field' | 'goalkeeping', Record<string, number>> = { field: {}, goalkeeping: {} };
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
        // Read for nothing where this sport's line has no place for it: soccer's coaches can enter steals.
        if (!LINE_KEYS[spec.kind].includes(key)) return;
        const total = toNumber(c.overallValue ?? null, key, `${where} total`, url) ?? 0;
        if (total > 0) {
          const sums = totals[spec.kind] as Record<string, number>;
          if (key in sums && sums[key] !== total) {
            fail(`${where}: team total for ${key} is ${total} here, ${sums[key]} elsewhere`, url);
          }
          sums[key] = total;
        } else {
          const added = rowsTotal(key, sub.stats.rows.map((row) => row.columns[at]?.value));
          if (added === 0) return;
          fromRows[spec.kind][key] = Math.max(added, fromRows[spec.kind][key] ?? 0);
        }
        (tracked[spec.kind] as Set<string>).add(key);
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

  totals.field = { ...fromRows.field, ...totals.field };
  totals.goalkeeping = { ...fromRows.goalkeeping, ...totals.goalkeeping };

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
