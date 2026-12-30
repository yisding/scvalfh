/**
 * Where the season is: one league's phase, a region's and the site's.
 */

import type { LeagueConfig } from '../../catalog/leagues/config/shape';
import { LEAGUES, getLeague, leaguesInRegion } from '../../catalog/leagues/leagues';
import { leaguePlayEnds } from '../../catalog/leagues/league-rules';
import { isoDateKey, localDateKey } from '../../core/dates';
import type { LeagueId, RegionId } from '../../model/ids';
import type { SeasonPhase } from '../../model/season';
import { getGameDates } from './games';
import { getToday, snapshot } from './snapshot';

/** A league's phase on the day of `asOf` (default: the snapshot stamp). */
export function getSeasonPhase(leagueId: LeagueId, asOf: string = snapshot.fetchedAt): SeasonPhase {
  const today = localDateKey(asOf);
  const league = getLeague(leagueId);
  const w = snapshot.season.leagues.find((l) => l.id === leagueId)?.window;
  if (!w || !w.firstGame) return 'preseason';
  const first = isoDateKey(w.firstGame);
  if (today < first) return 'preseason';
  for (const step of league.phases) {
    let end: string;
    if (step.through === 'data') {
      // Today's SCVAL formula: the later of the last game and the last league game.
      const lastPlayed = [w.lastGame, w.lastLeagueGame]
        .filter((v): v is string => !!v)
        .map(isoDateKey)
        .sort();
      end = lastPlayed[lastPlayed.length - 1] ?? first;
    } else if (step.through === 'league-play') {
      const ends = [leaguePlayEnds(leagueId), ...(w.lastLeagueGame ? [isoDateKey(w.lastLeagueGame)] : [])].sort();
      end = ends[ends.length - 1];
    } else {
      end = step.through;
    }
    if (today <= end) return step.phase;
  }
  return 'complete';
}

const PHASE_RANK: Readonly<Record<SeasonPhase, number>> = {
  preseason: 0,
  regular: 1,
  crossover: 2,
  'play-in': 2,
  tournament: 2,
  playoffs: 3,
  complete: 4,
};

/**
 * The phase of a set of leagues taken together: 'preseason' only when every league is in its preseason,
 * 'complete' only when every league is complete, and otherwise the least advanced phase among the leagues
 * that have started (config order breaks a tie). When every league that has started is complete and another
 * has not started yet, the answer is 'preseason': what happens next is that league's first game.
 *
 * Why the leagues that have STARTED, not every league (the rule before the Southern California leagues): the
 * leagues do not start together. The San Diego Section's Metro South Bay plays its first league game on Oct 7
 * (Hilltop v Southwest) and the Metro Conference's first game of any kind can come weeks after the NorCal
 * leagues' first, so "the least advanced league" read 'preseason' for the whole site deep into the NorCal
 * season. The two consumers that matter (Attribution and SiteHeader's "season complete" stamp) ask only
 * whether EVERY league is done, which this keeps exact.
 */
function combinedPhase(leagues: readonly LeagueConfig[], asOf: string): SeasonPhase {
  const phases = leagues.map((league) => getSeasonPhase(league.id, asOf));
  if (phases.every((p) => p === 'preseason')) return 'preseason';
  if (phases.every((p) => p === 'complete')) return 'complete';
  let best: SeasonPhase | null = null;
  for (const phase of phases) {
    if (phase === 'preseason' || phase === 'complete') continue;
    if (best === null || PHASE_RANK[phase] < PHASE_RANK[best]) best = phase;
  }
  return best ?? 'preseason';
}

/** The whole site's phase (`combinedPhase` over every league). */
export function getSitePhase(asOf: string = snapshot.fetchedAt): SeasonPhase {
  return combinedPhase(LEAGUES, asOf);
}

/** One region's phase (`combinedPhase` over the region's leagues): NorCal and SoCal run on different calendars. */
export function getRegionPhase(region: RegionId, asOf: string = snapshot.fetchedAt): SeasonPhase {
  return combinedPhase(leaguesInRegion(region), asOf);
}

/**
 * Whether the season is over: every league is done and no game is left. The refreshes stop then, so the snapshot's day
 * (getToday) is the day they stopped, and no page may call it today.
 */
export function isSeasonOver(): boolean {
  return getSitePhase() === 'complete' && !getGameDates().some((date) => date >= getToday());
}
