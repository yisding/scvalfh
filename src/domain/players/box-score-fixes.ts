/**
 * The box scores a coach entered under the wrong game (src/domain/corrections/box-scores.ts), put right as the files are
 * loaded: varsity's over the season's lines and totals and the team's box scores, a JV team's over its box scores, which
 * no season totals go with.
 *
 *   - A copy (`copyOf`) comes off the season, which counts it a second time, and off the game, whose own stats nobody
 *     has. With `stats`, only those come off both, and the box score says which the season does not count (`uncounted`),
 *     so that a rate of one is over the games that are left (src/domain/players/stat-rates.ts).
 *   - A sum (`includes`) keeps what is left once the other games' box scores are taken out of it, and the season loses
 *     the second count of each. A line with nothing left is left out, and a box score with no line left is dropped.
 *
 * The games were played, so no games played change. An entry holds only while the box score is the one it was written for
 * (its `rowKey`) and the games it repeats still have theirs; every box score is read as stored, before any entry changes
 * one. Pure. Held by tests/domain/players/box-score-fixes.test.ts.
 */

import { BOX_SCORE_FIXES, type BoxScoreFix } from '../corrections/box-scores';
import type { BoxScore, BoxScoreLine, TeamPlayerStats } from './player-stats-schema';
import { KINDS, less, withoutBox } from './season-lines';

type Counts = Record<string, number>;
type Lines = Pick<BoxScore, 'players'>;

/** `box` with only the counts `keep` says yes to. */
function pick(box: BoxScore, keep: (stat: string) => boolean): BoxScore {
  const some = (counts: BoxScoreLine['field'] | BoxScoreLine['goalkeeping']) =>
    counts && Object.fromEntries(Object.entries(counts).filter(([stat]) => keep(stat)));
  return {
    ...box,
    tracked: { field: box.tracked.field.filter(keep), goalkeeping: box.tracked.goalkeeping.filter(keep) },
    players: box.players.map((p) => ({ ...p, field: some(p.field), goalkeeping: some(p.goalkeeping) })) as BoxScoreLine[],
  };
}

/** `box` less another game's box score, without the lines it leaves nothing on; null when it does not hold all of it. */
function minus(box: BoxScore, other: BoxScore): BoxScore | null {
  const players = [...box.players];
  for (const line of other.players) {
    const at = players.findIndex((p) => p.name === line.name && p.jersey === line.jersey);
    if (at < 0) return null;
    const left = { ...players[at] };
    for (const kind of KINDS) {
      const counts = line[kind] as Counts | null;
      if (!counts) continue;
      const rest = less((left[kind] ?? {}) as Counts, counts);
      if (!rest) return null;
      Object.assign(left, { [kind]: left[kind] && rest });
    }
    players[at] = left;
  }
  return { ...box, players: players.filter((p) => KINDS.some((kind) => Object.values((p[kind] ?? {}) as Counts).some((n) => n > 0))) };
}

/** What one entry makes of `stored`: the box score's new state (null: none of it is the game's), and what the season counts twice. */
function applied(fix: BoxScoreFix, stored: ReadonlyMap<string, BoxScore>): { box: BoxScore | null; twice: Lines[] } | null {
  const box = stored.get(fix.contestId);
  if (box?.rowKey !== fix.rowKey) return null;
  if ('copyOf' in fix) {
    if (!stored.has(fix.copyOf)) return null;
    const { stats } = fix;
    if (!stats) return { box: null, twice: [box] };
    return { box: pick(box, (stat) => !stats.includes(stat)), twice: [pick(box, (stat) => stats.includes(stat))] };
  }
  let left: BoxScore | null = box;
  const twice: Lines[] = [];
  for (const id of fix.includes) {
    const other = stored.get(id);
    left = other && left ? minus(left, other) : null;
    if (!other || !left) return null;
    twice.push(other);
  }
  return { box: left.players.length ? left : null, twice };
}

/** `games` with `box` in place of the contest's, or without it. */
const replaced = (games: readonly BoxScore[], contestId: string, box: BoxScore | null): BoxScore[] =>
  games.flatMap((g) => (g.contestId !== contestId ? [g] : box ? [box] : []));

/**
 * A varsity team's stats with its entries applied, and the contests whose box score was another game's whole
 * (`misfiled`): the game page says that, not that the coach entered nothing. The same `team` object when no entry holds.
 */
export function withBoxScoreFixes(
  team: TeamPlayerStats,
  fixes: readonly BoxScoreFix[] = BOX_SCORE_FIXES,
): { team: TeamPlayerStats; misfiled: string[] } {
  const stored = new Map((team.games ?? []).map((g) => [g.contestId, g]));
  const misfiled: string[] = [];
  let out = team;
  for (const fix of fixes) {
    if (fix.team !== team.slug || fix.level) continue;
    const done = applied(fix, stored);
    if (!done) continue;
    let held = true;
    for (const lines of done.twice) {
      const season = withoutBox(out, lines, 'played');
      held &&= season !== null;
      out = { ...out, ...season };
    }
    const box = done.box && 'stats' in fix && held ? { ...done.box, uncounted: fix.stats } : done.box;
    out = { ...out, games: replaced(out.games ?? [], fix.contestId, box) };
    if (!done.box) misfiled.push(fix.contestId);
  }
  return { team: out, misfiled };
}

/** A JV team with its entries applied to its box scores, and its `misfiled` contests, as `withBoxScoreFixes` has them. */
export function withJvBoxScoreFixes<Team extends { slug: string; boxScores?: BoxScore[] }>(
  team: Team,
  fixes: readonly BoxScoreFix[] = BOX_SCORE_FIXES,
): { team: Team; misfiled: string[] } {
  const stored = new Map((team.boxScores ?? []).map((g) => [g.contestId, g]));
  const misfiled: string[] = [];
  let boxScores = team.boxScores;
  for (const fix of fixes) {
    const done = fix.team === team.slug && fix.level === 'jv' ? applied(fix, stored) : null;
    if (!done || !boxScores) continue;
    boxScores = replaced(boxScores, fix.contestId, done.box);
    if (!done.box) misfiled.push(fix.contestId);
  }
  return { team: boxScores === team.boxScores ? team : { ...team, boxScores }, misfiled };
}

/**
 * The first of `games`, `slug`'s varsity box scores, that an entry holds for. What it takes off the season is right only
 * for season totals of the same read (scripts/refresh/fetch-player-stats.ts).
 */
export function listedBoxScore(slug: string, games: readonly BoxScore[], fixes: readonly BoxScoreFix[] = BOX_SCORE_FIXES): string | undefined {
  return games.find((g) => fixes.some((f) => f.team === slug && !f.level && f.contestId === g.contestId && f.rowKey === g.rowKey))?.contestId;
}
