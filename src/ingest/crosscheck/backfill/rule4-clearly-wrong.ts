/**
 * Rule 4: a MaxPreps final gives way to si.com's score only when it cannot be right:
 *
 *   4a  its score contradicts its own win and loss flags;
 *   4b  it lies more than 7 days from its official date, and si.com has the game on the official date;
 *   4c  it is a 0-0 tie in a league with no overtime, and si.com has a Final with a winner the same day.
 *
 * MaxPreps' value is kept beside si.com's as the conflict (./apply.ts). The first that applies decides.
 */

import { getLeague } from '../../../catalog/leagues/leagues';
import { monthDay } from '../../../core/dates';
import type { Game } from '../../../model/game';
import type { TeamSlug } from '../../../model/ids';
import type { SbliveGame } from '../../sources/sblive/games';
import { bothScored, isPhantomTieCandidate, OFF_SCHEDULE_DAYS, offScheduleDate, sameLeagueOf } from './eligible';
import { fillContest, type FillRun } from './fill-run';
import { isUnusableLevelScore, readsAsSettledLevelScore } from './level-scores';
import { gamePair } from './pairs';
import { labelOf } from './report';
import { pickCandidate, scoreFor } from './sblive-rows';
import type { BackfillDecision, Score } from './types';

/** A MaxPreps final of two registry teams, with what every part of the rule asks of it. */
interface Final {
  game: Game;
  pairKey: string;
  home: TeamSlug;
  away: TeamSlug;
  score: Score;
}

export function decideClearlyWrong(g: Game, run: FillRun): BackfillDecision | null {
  const pairKey = gamePair(g);
  if (!pairKey || !g.home.slug || !g.away.slug || g.status !== 'final' || !bothScored(g)) return null;
  const final: Final = { game: g, pairKey, home: g.home.slug, away: g.away.slug, score: { home: g.home.score, away: g.away.score } };
  return contradictoryResult(final, run) ?? offScheduleResult(final, run) ?? phantomTie(final, run);
}

/** 4a. */
function contradictoryResult(final: Final, run: FillRun): BackfillDecision | null {
  const { game } = final;
  if (!game.provenance.resultConflict) return null;
  const found = sbliveFinalOf(final, run, game.dateKey, `near ${game.dateKey}; rule 4a`);
  if (!found || !differs(found.score, final.score)) return null;
  if (isUnusableLevelScore(game, found.score) || readsAsSettledLevelScore(game, found.score)) return null;
  return fillContest(run, found.row, found.score, 'contradictory-result', 'MaxPreps’ score contradicts its own result flags, so si.com’s score is published.');
}

/** 4b. */
function offScheduleResult(final: Final, run: FillRun): BackfillDecision | null {
  const { game } = final;
  const official = offScheduleDate(game);
  if (!official) return null;
  const found = sbliveFinalOf(final, run, official, `near ${official}; rule 4b`);
  if (!found || !differs(found.score, final.score) || isUnusableLevelScore(game, found.score)) return null;
  return fillContest(
    run,
    found.row,
    found.score,
    'off-schedule-date',
    `MaxPreps dates this game ${monthDay(game.dateKey)}, more than ${OFF_SCHEDULE_DAYS} days from its official date of ${monthDay(official)}, and si.com has it final on ${monthDay(found.row.dateKey)}, so si.com’s score is published.`,
  );
}

/** 4c: the same day exactly. */
function phantomTie(final: Final, run: FillRun): BackfillDecision | null {
  const { game } = final;
  if (!isPhantomTieCandidate(game)) return null;
  const found = sbliveFinalOf(final, run, game.dateKey, `on ${game.dateKey}; rule 4c`, 0);
  if (!found || found.score.home === found.score.away) return null;
  const league = getLeague(sameLeagueOf(game)!);
  return fillContest(run, found.row, found.score, 'phantom-tie', phantomTieNote(league.shortName, league.rules.orderScope === 'site'));
}

/** The one si.com Final of the pair near `date`, its score turned to our home and away. Two different scores are no answer: warned, `where` naming the rule. */
function sbliveFinalOf(final: Final, run: FillRun, date: string, where: string, tolerance?: number): { row: SbliveGame; score: Score } | null {
  const pick = pickCandidate(run.finals, final.pairKey, date, run.used, tolerance);
  if (pick.kind === 'conflict') run.warnings.push(`si.com has ${pick.rows.length} different scores for ${labelOf(final.game)} ${where} not applied`);
  if (pick.kind !== 'one') return null;
  const score = scoreFor(pick.row, final.home, final.away);
  return score && pick.row.url ? { row: pick.row, score } : null;
}

const differs = (a: Score, b: Score) => a.home !== b.home || a.away !== b.away;

/**
 * Rule 4c's published note. PCAL and MCAL have a written rule (no regular-season overtime), so their note says the
 * league's games have none. The Sunset keeps rule 4c (`leagueOvertime` 'none': a level game is recorded as reported) but
 * publishes no rule at all, and its games HAVE been decided in overtime (Great Oak 2-1 Temecula Valley, Oct 2, 2026), so
 * its note claims no rule: only that si.com has a final score with a winner the same day. A 'site' league (orderScope,
 * src/catalog/leagues/config/<sport>/<league>.ts) is exactly one that publishes no rules.
 */
function phantomTieNote(short: string, noPublishedRules: boolean): string {
  return noPublishedRules
    ? `MaxPreps shows a 0-0 tie, but si.com has a final score with a winner the same day and no published ${short} rule says a game ends level, so si.com’s score is published.`
    : `MaxPreps shows a 0-0 tie, but ${short} league games have no overtime and si.com has a final score with a winner the same day, so si.com’s score is published.`;
}
