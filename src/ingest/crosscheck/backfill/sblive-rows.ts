/**
 * Which si.com rows count, and which one is this game's: rule 7's junk guards, the sides resolved by id, and the one
 * Final of a pair near a date. Two rows with different scores are a conflict, never a choice.
 */

import { dayDiff } from '../../../core/dates';
import type { TeamSlug } from '../../../model/ids';
import { isCaliforniaGameRow, isIgnoredSbliveSide, sblivePairKey, type SbliveGame, type SbliveSide } from '../../sources/sblive/games';
import { within } from './pairs';

/** Rules 2-4: a si.com Final within ±1 day of the date in question (a posted reschedule). */
export const SBLIVE_DATE_TOLERANCE_DAYS = 1;

/** A side resolved by si.com team or school id — the only identity a rule accepts. */
export function isIdResolved(side: Pick<SbliveSide, 'slug' | 'via'>): boolean {
  return side.slug !== null && (side.via === 'team-id' || side.via === 'school-id');
}

export function bothIdResolved(g: SbliveGame): boolean {
  return isIdResolved(g.sides[0]) && isIdResolved(g.sides[1]) && g.sides[0].slug !== g.sides[1].slug;
}

export function bothSlugged(g: SbliveGame): boolean {
  return g.sides[0].slug !== null && g.sides[1].slug !== null && g.sides[0].slug !== g.sides[1].slug;
}

export const isScoredFinal = (g: SbliveGame) =>
  g.isFinal && g.isScored && g.sides.every((s) => s.score !== null && Number.isInteger(s.score) && s.score >= 0);

function rowRank(g: SbliveGame): number {
  return (g.isScored ? 8 : 0) + (g.isFinal ? 4 : 0) + g.sides.filter(isIdResolved).length;
}

/** Order-independent score signature of a row (by side key). */
function scoreSignature(g: SbliveGame): string {
  return g.sides
    .map((s) => `${s.slug ?? s.name.toLowerCase()}=${s.score ?? '-'}`)
    .sort()
    .join('|');
}

export interface CleanedSbliveRows {
  rows: SbliveGame[];
  /** Rows whose game page is not a `/california/field-hockey/games/` path. */
  junkPath: SbliveGame[];
  /** Rows with a JV-only or withdrawn side. */
  ignored: SbliveGame[];
  /** How many rows the sbliveGameId and (date, pair) collapses removed. */
  collapsed: number;
}

/**
 * Rule 7, in order: drop non-`/california/field-hockey/games/` rows; collapse duplicates on
 * sbliveGameId (keeping the scored, then final, then better-resolved row); drop rows with a JV-only or
 * withdrawn side; then collapse on (date, unordered pair) keeping the scored row. Two SCORED rows of
 * one (date, pair) with DIFFERENT scores are both kept, so a fill can see the conflict and refuse.
 */
export function cleanSbliveRows(input: readonly SbliveGame[]): CleanedSbliveRows {
  const junkPath: SbliveGame[] = [];
  const ignored: SbliveGame[] = [];
  const byId = new Map<string, SbliveGame>();
  let collapsed = 0;
  for (const g of input) {
    if (!isCaliforniaGameRow(g)) {
      junkPath.push(g);
      continue;
    }
    const prior = byId.get(g.sbliveGameId);
    if (prior) collapsed += 1;
    if (!prior || rowRank(g) > rowRank(prior)) byId.set(g.sbliveGameId, g);
  }
  const groups = new Map<string, SbliveGame[]>();
  for (const g of byId.values()) {
    if (g.sides.some(isIgnoredSbliveSide)) {
      ignored.push(g);
      continue;
    }
    const key = `${g.dateKey}|${sblivePairKey(g.sides)}`;
    const list = groups.get(key);
    if (list) list.push(g);
    else groups.set(key, [g]);
  }
  const rows: SbliveGame[] = [];
  for (const list of groups.values()) {
    const sorted = [...list].sort((a, b) => rowRank(b) - rowRank(a) || a.sbliveGameId.localeCompare(b.sbliveGameId));
    const scored = sorted.filter((g) => g.isScored);
    if (scored.length === 0) {
      rows.push(sorted[0]);
      collapsed += sorted.length - 1;
      continue;
    }
    const seen = new Set<string>();
    for (const g of scored) {
      const sig = scoreSignature(g);
      if (seen.has(sig)) continue;
      seen.add(sig);
      rows.push(g);
    }
    collapsed += sorted.length - seen.size;
  }
  rows.sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.sbliveGameId.localeCompare(b.sbliveGameId));
  return { rows, junkPath, ignored, collapsed };
}

type CandidatePick =
  | { kind: 'none' }
  | { kind: 'conflict'; rows: SbliveGame[] }
  | { kind: 'one'; row: SbliveGame };

/** si.com Finals (id-resolved) of `pairKey` within ±`tolerance` days of `date`, not yet used. */
export function pickCandidate(
  finals: readonly SbliveGame[],
  pairKey: string,
  date: string,
  used: ReadonlySet<string>,
  tolerance = SBLIVE_DATE_TOLERANCE_DAYS,
): CandidatePick {
  const rows = finals.filter(
    (g) => !used.has(g.sbliveGameId) && sblivePairKey(g.sides) === pairKey && within(g.dateKey, date, tolerance),
  );
  if (rows.length === 0) return { kind: 'none' };
  const sigs = new Set(rows.map(scoreSignature));
  if (sigs.size > 1) return { kind: 'conflict', rows };
  const best = [...rows].sort(
    (a, b) =>
      Math.abs(dayDiff(a.dateKey, date)) - Math.abs(dayDiff(b.dateKey, date)) ||
      a.dateKey.localeCompare(b.dateKey) ||
      a.sbliveGameId.localeCompare(b.sbliveGameId),
  )[0];
  return { kind: 'one', row: best };
}

/** si.com's score oriented to our home/away slugs. */
export function scoreFor(row: SbliveGame, homeSlug: TeamSlug, awaySlug: TeamSlug): { home: number; away: number } | null {
  const home = row.sides.find((s) => s.slug === homeSlug);
  const away = row.sides.find((s) => s.slug === awaySlug);
  if (!home || !away || home === away || home.score === null || away.score === null) return null;
  return { home: home.score, away: away.score };
}

/** A covers-test over scoreboard rows for planBackfill: an id-resolved row of the pair within ±1 day. */
export function scoreboardCoverage(rows: readonly SbliveGame[]): (pairKey: string, date: string) => boolean {
  const resolved = rows.filter((g) => isCaliforniaGameRow(g) && bothIdResolved(g));
  return (pairKey, date) =>
    resolved.some((g) => sblivePairKey(g.sides) === pairKey && within(g.dateKey, date, SBLIVE_DATE_TOLERANCE_DAYS));
}
