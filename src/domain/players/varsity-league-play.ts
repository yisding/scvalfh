/**
 * Players the site shows on a JV or freshman squad who have a line in the box score of a varsity league game.
 *
 * SCVAL's by-laws let a JV player play in a varsity game that is not a league one and go back, and make the player a
 * varsity player from the first varsity league game: Field Hockey By-Laws Article III §4 and §5 (a goalkeeper may play
 * three varsity games and go back), Basketball By-Laws Article II §1.1.1 (freshman teams included), Soccer By-Laws
 * Article II §3. So such a line says the squad the site shows may be out of date: a school's list that was not kept up
 * through the season, or a MaxPreps roster the coach has not moved the player on. It may also be a box score entered
 * under another player's name, and other leagues have other rules, so nothing moves a player by it:
 * scripts/checks/squad-levels.ts lists them for a person to decide.
 */

import { nameKey } from '../names/name-compare';
import type { LeagueId } from '../../model/ids';
import type { TeamPlayerStats } from './player-stats-schema';
import type { MergedPlayer } from './roster-row';
import { rosterPlayerOf } from './short-lines';

/** What a squad's row is matched by. */
export type SquadRow = Pick<MergedPlayer, 'key' | 'playerId' | 'careerId' | 'fullName' | 'listedAs' | 'sourceName' | 'jersey' | 'level'>;

/** A varsity league game, as the report names it. */
export interface LeagueGameRef {
  dateKey: string;
  slug: string;
}

export interface VarsityLeaguePlay {
  player: SquadRow;
  /** The varsity league games whose box scores hold the player, by date. */
  games: Array<LeagueGameRef & { inGoal: boolean }>;
}

/**
 * The leagues whose by-laws let a player move back down at any time, with where they say so: there a varsity league game
 * says nothing about the player's squad.
 */
export const MAY_MOVE_BACK_DOWN: Readonly<Partial<Record<LeagueId, string>>> = {
  pcal: 'PCAL By-Laws §16.2.1',
};

/**
 * The players of `lower` (a team's JV and freshman squads) with a line in the varsity box score of a league game, in the
 * squads' order. A line is a varsity player's when the varsity squad has the name; else it is the lower squads' player
 * of that career, where a season line under the same name gives one, or of that name, or whom its short form names. A
 * name two of them answer to is neither's.
 *
 * `leagueGame` gives the league game a contest is, or undefined for any other contest.
 */
export function varsityLeaguePlay(
  stats: Pick<TeamPlayerStats, 'players' | 'games'>,
  varsity: readonly SquadRow[],
  lower: readonly SquadRow[],
  leagueGame: (contestId: string) => LeagueGameRef | undefined,
): VarsityLeaguePlay[] {
  const spelled = (p: SquadRow) => [p.fullName, p.listedAs, p.sourceName].filter((n) => n !== null).map(nameKey);
  const onVarsity = new Set(varsity.flatMap(spelled));
  const careerOf = new Map(stats.players.map((p) => [nameKey(p.fullName), p.careerId]));
  const one = (found: readonly SquadRow[]) => (found.length === 1 ? found[0] : null);
  const playerOf = (line: { name: string; jersey: string | null }): SquadRow | null => {
    const key = nameKey(line.name);
    if (onVarsity.has(key) || rosterPlayerOf(line, varsity)) return null;
    const career = careerOf.get(key);
    return (career ? one(lower.filter((p) => p.careerId === career)) : null) ?? one(lower.filter((p) => spelled(p).includes(key))) ?? rosterPlayerOf(line, lower);
  };

  const games = new Map<string, VarsityLeaguePlay['games']>();
  for (const box of stats.games ?? []) {
    const game = leagueGame(box.contestId);
    if (!game) continue;
    for (const line of box.players) {
      const player = playerOf(line);
      if (player) games.set(player.key, [...(games.get(player.key) ?? []), { ...game, inGoal: line.goalkeeping !== null }]);
    }
  }
  return lower.flatMap((player) => {
    const played = games.get(player.key);
    return played ? [{ player, games: played.sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.slug.localeCompare(b.slug)) }] : [];
  });
}

/** One line for a person: `los-altos / Ann Lee (pd0000000001, JV): 2 varsity league games: 2026-09-22 …, 2026-09-29 … (in goal)`. */
export function describeVarsityLeaguePlay(team: { slug: string; league: LeagueId | null }, { player, games }: VarsityLeaguePlay): string {
  const list = games.map((g) => `${g.slug}${g.inGoal ? ' (in goal)' : ''}`).join(', ');
  const who = `${player.fullName} (${player.playerId ?? 'no registry id'}, ${player.level === 'jv' ? 'JV' : player.level})`;
  const rule = team.league === null ? undefined : MAY_MOVE_BACK_DOWN[team.league];
  return `${team.slug} / ${who}: ${games.length} varsity league game${games.length === 1 ? '' : 's'}: ${list}${rule ? `; the league lets a player move back down (${rule})` : ''}`;
}
