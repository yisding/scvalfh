#!/usr/bin/env tsx
/**
 * Prints the players one sport's site shows on a JV or freshman squad who have a line in the box score of a varsity
 * league game (src/domain/players/varsity-league-play.ts, which has the rule and its by-laws). Each is for a person to
 * decide: nothing moves a player by it, and it is no gate.
 *
 *   SCVAL_SPORT=basketball pnpm squad-levels          one line per player; exit 0
 *   pnpm squad-levels --github                        also a `::warning` annotation for each (the refreshes), but for the
 *                                                     teams of a league that lets a player move back down
 */

import { SPORT_ID } from '../../src/catalog/sports/current';
import { TEAMS } from '../../src/catalog/teams/teams';
import { isLeagueGame } from '../../src/domain/games/classify';
import { gameSlug } from '../../src/domain/games/game-slug';
import { MAY_MOVE_BACK_DOWN, describeVarsityLeaguePlay, varsityLeaguePlay } from '../../src/domain/players/varsity-league-play';
import { getTeamPlayerStats } from '../../src/store/players/player-stats';
import { getEnrichedTeamRoster, getFreshmanSquad, getJvSquad } from '../../src/store/players/rosters';
import { getGames } from '../../src/store/season/games';
import { runCliIfMain } from '../lib/cli';

export function main(argv: readonly string[]): number {
  const unknown = argv.find((a) => a !== '--github');
  if (unknown !== undefined) throw new Error(`unknown argument ${unknown}`);
  const league = new Map(getGames().filter(isLeagueGame).map((g) => [g.contestId as string, { dateKey: g.dateKey, slug: gameSlug(g) }]));
  let found = 0;
  for (const team of TEAMS) {
    const stats = getTeamPlayerStats(team.slug);
    if (!stats) continue;
    const lower = [...(getJvSquad(team.slug)?.players ?? []), ...(getFreshmanSquad(team.slug)?.players ?? [])];
    for (const play of varsityLeaguePlay(stats, getEnrichedTeamRoster(team.slug)?.players ?? [], lower, (id) => league.get(id))) {
      found++;
      const line = `${SPORT_ID} ${describeVarsityLeaguePlay(team, play)}`;
      console.log(line);
      if (argv.includes('--github') && !(team.league !== null && MAY_MOVE_BACK_DOWN[team.league])) console.log(`::warning title=JV player in varsity league games (${SPORT_ID})::${line}`);
    }
  }
  console.log(`${SPORT_ID}: ${found} JV or freshman player${found === 1 ? '' : 's'} with a varsity league game`);
  return 0;
}

runCliIfMain(import.meta.url, main);
