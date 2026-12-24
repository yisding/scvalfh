import { EN_DASH } from '../../../core/words';
import { shortDate } from '../../../core/dates';
import { gameHref } from '../../../domain/games/game-id';
import { winningSide } from '../../../domain/postseason/game-winner';
import { getTeamById } from '../../../catalog/teams/teams';
import type { ContestId } from '../../../model/ids';
import type { Game } from '../../../model/game';

/**
 * A CCS division played as a round robin, not a bracket (2026-11-29): boys basketball's Open Division, whose teams
 * play three pool games each (the CCS 2026-27 Playoff Calendar: Fri Feb 19, Mon Feb 22, Wed Feb 24) before its
 * final. MaxPreps lists the pool games under a bracket of their own ('Open Division - Pool Play'), whose page is no
 * bracket tree, so src/ingest/sources/maxpreps-tournament.ts reads nothing from it; the games themselves come from the team
 * feeds (this season) or the archive (data/basketball/history-brackets-2025-26.json `roundRobins`). Pure, so
 * tests/site/shared/brackets/round-robin-view.test.ts reads every word it prints.
 *
 * THE POOLS are the groups of teams the games join: two teams that met are in one pool, and a pool is every team
 * reachable that way (2025-26: two pools of four, each team playing the other three). They are named 'Pool A',
 * 'Pool B' in the alphabetical order of their first team (the feeds carry no pool name); one pool has no name.
 *
 * THE FINAL is the pool winners' game, which MaxPreps lists with the pool games (2025-26: Riordan 73, St. Ignatius
 * 51, Fri Feb 27): a game of the latest day that joins two pools the earlier games keep apart, each of them a
 * complete round robin (every pair of its teams met once). A game of the latest day inside one pool is a pool game,
 * and so is one joining two groups that are not yet whole pools (a feed that lists only part of the schedule), so a
 * round robin still being played has no final.
 *
 * THE TABLE is each team's record in its pool's games, ordered by wins, then fewer losses, then point difference,
 * then name. It is not the CCS's own order (its tiebreaks are its bylaws', not transcribed here), so the page says
 * "ordered by record" and calls no team first.
 */

/** One pool game, as the snapshot (a Game) or the archive gives it. */
export interface RoundRobinGameInput {
  contestId: ContestId;
  /** YYYY-MM-DD */
  date: string;
  home: { teamId: string | null; name: string | null; score: number | null };
  away: { teamId: string | null; name: string | null; score: number | null };
  /** The winner when the game is decided ('home' | 'away'), null when it is not. */
  winner: 'home' | 'away' | null;
  /** The game page, when the snapshot holds the game. */
  href: string | null;
}

export interface RoundRobinRow {
  slug: string | null;
  name: string;
  wins: number;
  losses: number;
  /** Points for minus against, over the decided games with both scores; null before any. */
  difference: number | null;
}

export interface RoundRobinGame {
  key: string;
  dateLabel: string;
  /** 'Riordan 80, Serra 61' (the winner first), or 'Serra at Riordan' before a result. */
  words: string;
  href: string | null;
  final: boolean;
}

export interface RoundRobinPool {
  key: string;
  /** 'Pool A'; null when the division is one pool. */
  name: string | null;
  rows: RoundRobinRow[];
  games: RoundRobinGame[];
}

export interface RoundRobinFinal extends RoundRobinGame {
  /** The winner, as the champion row names it; null before a result. */
  champion: { slug: string | null; name: string; detail: string } | null;
}

export interface RoundRobinView {
  /** 'ccs-open-division-round-robin': the section's id, the anchor a pool game's "Bracket" link lands on. */
  id: string;
  /** 'CCS Open Division'. */
  name: string;
  /** 'Round robin, 8 teams in two pools'. */
  meta: string;
  url: string | null;
  pools: RoundRobinPool[];
  final: RoundRobinFinal | null;
}

/** MaxPreps' bracket name of a pool play group: 'Open Division - Pool Play'. */
const POOL_RE = /\bpool\b/i;

/** A CCS game of a division played as a round robin (its MaxPreps bracket is the pool play one). */
export function isPoolGame(game: Pick<Game, 'bracket'>): boolean {
  return POOL_RE.test(game.bracket?.name ?? '');
}

/** 'Open Division - Pool Play' → 'Open Division'. */
export function poolDivisionName(bracketName: string): string {
  return bracketName.replace(/\s*[-–—:]\s*pool\s*play\s*$/i, '').replace(/\s*pool\s*play\s*$/i, '').trim() || bracketName.trim();
}

/** A snapshot game as a pool game. */
export function poolGameOf(game: Game): RoundRobinGameInput {
  return {
    contestId: game.contestId,
    date: game.dateKey,
    home: { teamId: game.home.teamId, name: null, score: game.home.score },
    away: { teamId: game.away.teamId, name: null, score: game.away.score },
    winner: winningSide(game),
    href: gameHref(game),
  };
}

function sideName(side: RoundRobinGameInput['home']): string {
  const team = side.teamId === null ? undefined : getTeamById(side.teamId);
  return team?.shortName ?? side.name ?? 'TBD';
}

function sideKey(side: RoundRobinGameInput['home']): string {
  return side.teamId ?? `name:${side.name ?? ''}`;
}

/** The groups of teams the games join, each with its games. */
function poolsOf(games: readonly RoundRobinGameInput[]): RoundRobinGameInput[][] {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    const p = parent.get(x) ?? x;
    if (p === x) return x;
    const root = find(p);
    parent.set(x, root);
    return root;
  };
  for (const g of games) {
    const [a, b] = [find(sideKey(g.home)), find(sideKey(g.away))];
    if (a !== b) parent.set(a, b);
  }
  const groups = new Map<string, RoundRobinGameInput[]>();
  for (const g of games) {
    const root = find(sideKey(g.home));
    groups.set(root, [...(groups.get(root) ?? []), g]);
  }
  return [...groups.values()];
}

function rowsOf(games: readonly RoundRobinGameInput[]): RoundRobinRow[] {
  const rows = new Map<string, RoundRobinRow & { scored: boolean }>();
  const row = (side: RoundRobinGameInput['home']) => {
    const key = sideKey(side);
    if (!rows.has(key)) {
      const team = side.teamId === null ? undefined : getTeamById(side.teamId);
      rows.set(key, { slug: team?.slug ?? null, name: sideName(side), wins: 0, losses: 0, difference: null, scored: false });
    }
    return rows.get(key) as RoundRobinRow & { scored: boolean };
  };
  for (const g of games) {
    const home = row(g.home);
    const away = row(g.away);
    if (g.winner === null) continue;
    (g.winner === 'home' ? home : away).wins += 1;
    (g.winner === 'home' ? away : home).losses += 1;
    if (g.home.score !== null && g.away.score !== null) {
      home.difference = (home.difference ?? 0) + g.home.score - g.away.score;
      away.difference = (away.difference ?? 0) + g.away.score - g.home.score;
    }
  }
  return [...rows.values()]
    .sort((x, y) => y.wins - x.wins || x.losses - y.losses || (y.difference ?? 0) - (x.difference ?? 0) || x.name.localeCompare(y.name))
    .map(({ slug, name, wins, losses, difference }) => ({ slug, name, wins, losses, difference }));
}

function gameOf(g: RoundRobinGameInput): RoundRobinGame {
  const [home, away] = [sideName(g.home), sideName(g.away)];
  let words = `${away} at ${home}`;
  if (g.winner !== null) {
    const w = g.winner === 'home' ? g.home : g.away;
    const l = g.winner === 'home' ? g.away : g.home;
    words =
      w.score !== null && l.score !== null
        ? `${sideName(w)} ${w.score}, ${sideName(l)} ${l.score}`
        : `${sideName(w)} beat ${sideName(l)}; no score was posted`;
  }
  return { key: g.contestId, dateLabel: shortDate(g.date), words, href: g.href, final: g.winner !== null };
}

/**
 * A round-robin division's view: `name` is the division ('Open Division'); `games` its pool games, any order.
 * Null with no games.
 */
export function roundRobinView(input: {
  event: 'ccs';
  name: string;
  url: string | null;
  games: readonly RoundRobinGameInput[];
}): RoundRobinView | null {
  if (input.games.length === 0) return null;
  // The final: the latest day's games that join two pools the earlier games keep apart.
  const last = input.games.reduce((max, g) => (g.date > max ? g.date : max), '');
  const earlier = poolsOf(input.games.filter((g) => g.date < last));
  const poolOf = (side: RoundRobinGameInput['home']) => earlier.findIndex((pool) => pool.some((g) => sideKey(g.home) === sideKey(side) || sideKey(g.away) === sideKey(side)));
  const whole = (pool: readonly RoundRobinGameInput[]) => {
    const teams = new Set(pool.flatMap((g) => [sideKey(g.home), sideKey(g.away)]));
    const pairs = new Set(pool.map((g) => [sideKey(g.home), sideKey(g.away)].sort().join('|')));
    return teams.size >= 3 && pairs.size === (teams.size * (teams.size - 1)) / 2;
  };
  const finals = input.games.filter((g) => {
    if (g.date !== last || earlier.length < 2) return false;
    const [a, b] = [poolOf(g.home), poolOf(g.away)];
    return a !== -1 && b !== -1 && a !== b && whole(earlier[a]) && whole(earlier[b]);
  });
  const finalGame = finals.length === 1 ? finals[0] : null;
  const poolGames = finalGame ? input.games.filter((g) => g !== finalGame) : input.games;
  const id = `${input.event}-${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-round-robin`;
  const groups = poolsOf(poolGames)
    .map((games) => ({ games: [...games].sort((a, b) => a.date.localeCompare(b.date) || a.contestId.localeCompare(b.contestId)), rows: rowsOf(games) }))
    .sort((a, b) => a.rows.map((r) => r.name).sort()[0].localeCompare(b.rows.map((r) => r.name).sort()[0]));
  const teams = groups.reduce((n, g) => n + g.rows.length, 0);
  const pools: RoundRobinPool[] = groups.map((g, i) => ({
    key: `${id}-pool-${i + 1}`,
    name: groups.length > 1 ? `Pool ${String.fromCharCode(65 + i)}` : null,
    rows: g.rows,
    games: g.games.map(gameOf),
  }));
  const poolWords = groups.length > 1 ? ` in ${groups.length === 2 ? 'two' : groups.length} pools` : '';
  let final: RoundRobinFinal | null = null;
  if (finalGame) {
    const w = finalGame.winner === null ? null : finalGame[finalGame.winner];
    const l = finalGame.winner === null ? null : finalGame[finalGame.winner === 'home' ? 'away' : 'home'];
    const team = w?.teamId ? getTeamById(w.teamId) : undefined;
    final = {
      ...gameOf(finalGame),
      champion:
        w && l
          ? {
              slug: team?.slug ?? null,
              name: team?.name ?? w.name ?? 'TBD',
              detail:
                w.score !== null && l.score !== null
                  ? `Beat ${sideName(l)} ${w.score}-${l.score} in the final`
                  : `Beat ${sideName(l)} in the final; no score was posted`,
            }
          : null,
    };
  }
  return {
    id,
    name: `CCS ${input.name}`,
    meta: `Round robin, ${teams} teams${poolWords}${final ? ', then a final' : ''}`,
    url: input.url,
    pools,
    final,
  };
}

/** 'W–L': a row's record. */
export function recordWords(row: RoundRobinRow): string {
  return `${row.wins}${EN_DASH}${row.losses}`;
}

/** Every round-robin division of the CCS games (`playoffs.games`), one view each, in name order (Open first). */
export function ccsRoundRobins(games: readonly Game[], url: string | null): RoundRobinView[] {
  const byDivision = new Map<string, Game[]>();
  for (const g of games) {
    if (!isPoolGame(g)) continue;
    const name = poolDivisionName(g.bracket?.name ?? '');
    byDivision.set(name, [...(byDivision.get(name) ?? []), g]);
  }
  return [...byDivision]
    .sort(([a], [b]) => Number(!/\bopen\b/i.test(a)) - Number(!/\bopen\b/i.test(b)) || a.localeCompare(b))
    .flatMap(([name, list]) => {
      const view = roundRobinView({ event: 'ccs', name, url, games: list.map(poolGameOf) });
      return view ? [view] : [];
    });
}
