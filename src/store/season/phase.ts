/**
 * Where the season is: one league's phase and the site's.
 */

import { LEAGUES, getLeague } from '../../catalog/leagues/leagues';
import { leaguePlayEnds, seasonWindowBounds } from '../../catalog/leagues/league-rules';
import { isoDateKey, localDateKey } from '../../core/dates';
import type { LeagueId } from '../../model/ids';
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
 * The whole site's phase, of its leagues taken together: 'preseason' only when every league is in its preseason,
 * 'complete' only when every league is complete, and otherwise the least advanced phase among the leagues
 * that have started (config order breaks a tie). When every league that has started is complete and another
 * has not started yet, the answer is 'preseason': what happens next is that league's first game.
 *
 * Why the leagues that have STARTED, not every league (the rule before the Southern California leagues): the
 * leagues do not start together. The San Diego Section's Metro South Bay plays its first league game on Oct 7
 * (Hilltop v Southwest) and the Metro Conference's first game of any kind can come weeks after the NorCal
 * leagues' first, so "the least advanced league" read 'preseason' for the whole site deep into the NorCal
 * season. `isSeasonOver` asks only whether EVERY league is done, which this keeps exact.
 */
export function getSitePhase(asOf: string = snapshot.fetchedAt): SeasonPhase {
  const phases = LEAGUES.map((league) => getSeasonPhase(league.id, asOf));
  if (phases.every((p) => p === 'preseason')) return 'preseason';
  if (phases.every((p) => p === 'complete')) return 'complete';
  let best: SeasonPhase | null = null;
  for (const phase of phases) {
    if (phase === 'preseason' || phase === 'complete') continue;
    if (best === null || PHASE_RANK[phase] < PHASE_RANK[best]) best = phase;
  }
  return best ?? 'preseason';
}

/**
 * Whether the season is over at `now`, the build's instant: every league is done, no game is left, and the days the
 * refreshes run in have passed (the sections' `seasonWindow`). The leagues are done weeks before that, and between two
 * rounds of the State playoffs no game is listed though teams play on. The snapshot cannot tell, since its day
 * (getToday) stays the day the refreshes stopped; no page may call that day today.
 */
export function isSeasonOver(now: string): boolean {
  return (
    localDateKey(now) > seasonWindowBounds().end && getSitePhase() === 'complete' && !getGameDates().some((date) => date >= getToday())
  );
}
