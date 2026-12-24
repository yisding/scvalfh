/**
 * The Scores page's line for the reader's own team on a day it does not play (MyTeamLine.tsx): its next game, else its
 * last result. The server words every such team's, since the pin that picks one lives in the browser.
 */

import { dayDiff, monthDay, shortDate, timeOfDay } from '../../../core/dates';
import type { Game } from '../../../model/game';
import { getGames } from '../../../store/season/games';
import { getTeams } from '../../../store/season/teams';
import { shortNameOf } from '../../words/team-short-name';
import type { MyTeamLines } from './MyTeamLine';

/** 'Sat 4:00 PM vs Mitty' for a game this week, 'Nov 21 4:00 PM at Gilroy' further out. */
function nextWords(game: Game, slug: string, today: string): string {
  const home = game.home.slug === slug;
  const other = home ? game.away : game.home;
  const day = dayDiff(today, game.dateKey) < 7 ? shortDate(game.dateKey).split(' ')[0] : monthDay(game.dateKey);
  const time = game.isTimeTba ? 'TBD' : timeOfDay(game.dateLocal);
  return `${day} ${time} ${home || game.site === 'neutral' ? 'vs' : 'at'} ${shortNameOf(other.slug, other.name)}`;
}

/** 'W 2-0 vs Gilroy': a team's last reported final. */
function lastWords(game: Game, slug: string): string | null {
  const home = game.home.slug === slug;
  const [own, other] = home ? [game.home, game.away] : [game.away, game.home];
  if (own.score === null || other.score === null) return null;
  const letter = own.result === 'W' || own.result === 'L' || own.result === 'T' ? own.result : own.score > other.score ? 'W' : own.score < other.score ? 'L' : 'T';
  return `${letter} ${own.score}-${other.score} ${home || game.site === 'neutral' ? 'vs' : 'at'} ${shortNameOf(other.slug, other.name)}`;
}

/** The team line's words for every team with no game on `date`: its next game, else its last result. */
export function teamLines(date: string, today: string): MyTeamLines {
  const bySlug = new Map<string, Game[]>();
  for (const game of [...getGames()].sort((a, b) => a.dateLocal.localeCompare(b.dateLocal))) {
    for (const side of [game.away, game.home]) {
      if (!side.slug) continue;
      const list = bySlug.get(side.slug) ?? [];
      list.push(game);
      bySlug.set(side.slug, list);
    }
  }
  const out: Record<string, readonly [string, string]> = {};
  for (const team of getTeams()) {
    const games = bySlug.get(team.slug) ?? [];
    if (games.some((game) => game.dateKey === date)) continue;
    const next = games.find((game) => game.dateKey >= today && (game.status === 'scheduled' || game.status === 'live'));
    const last = [...games].reverse().find((game) => game.status === 'final' && game.dateKey <= today);
    const words = next ? nextWords(next, team.slug, today) : last ? lastWords(last, team.slug) : null;
    if (words) out[team.slug] = [team.shortName, words];
  }
  return out;
}
