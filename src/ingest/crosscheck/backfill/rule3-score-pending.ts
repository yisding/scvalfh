/**
 * Rule 3: a past MaxPreps contest without a score takes the score of a si.com Final of the pair within a day. It takes
 * none, and the report says why, when si.com has two different scores, when the sides are resolved by name only, when a
 * level score leaves out who won, or when MaxPreps already has a final of the pair within a day.
 */

import { monthDay } from '../../../core/dates';
import type { Game } from '../../../model/game';
import { bothScored } from './eligible';
import { fillContest, nameOnlyNear, type FillRun } from './fill-run';
import { levelScoreNote } from './level-scores';
import { gamePair, within } from './pairs';
import { CONFLICT_NOTE, labelOf, NAME_ONLY_NOTE, skippedRow } from './report';
import { pickCandidate, SBLIVE_DATE_TOLERANCE_DAYS, scoreFor } from './sblive-rows';
import type { BackfillDecision, Score } from './types';

export function decideScorePending(g: Game, run: FillRun): BackfillDecision | null {
  const pairKey = gamePair(g);
  if (!pairKey || !g.home.slug || !g.away.slug || g.dateKey >= run.today) return null;
  const label = labelOf(g);
  const skip = (s: Score, sbliveUrl: string | null, why: string): null => {
    run.skipped.push(skippedRow(g.contestId, g.dateKey, label, s, sbliveUrl, g.urls.maxpreps, g.status, why));
    return null;
  };

  const pick = pickCandidate(run.finals, pairKey, g.dateKey, run.used);
  if (pick.kind === 'none') {
    const loose = nameOnlyNear(run, pairKey, g.dateKey);
    const s = loose ? scoreFor(loose, g.home.slug, g.away.slug) : null;
    return loose && s ? skip(s, loose.url, NAME_ONLY_NOTE) : null;
  }
  if (pick.kind === 'conflict') {
    run.warnings.push(`si.com has ${pick.rows.length} different scores for ${label} near ${g.dateKey}; not filled`);
    const s = scoreFor(pick.rows[0], g.home.slug, g.away.slug);
    return s ? skip(s, pick.rows[0].url, CONFLICT_NOTE) : null;
  }

  const s = scoreFor(pick.row, g.home.slug, g.away.slug);
  if (!s || !pick.row.url) return null;
  const level = levelScoreNote(g, s);
  if (level) return skip(s, pick.row.url, level);
  const otherFinal = run.games.find(
    (o) => o.contestId !== g.contestId && o.status === 'final' && bothScored(o) && gamePair(o) === pairKey && within(o.dateKey, g.dateKey, SBLIVE_DATE_TOLERANCE_DAYS),
  );
  if (otherFinal) return skip(s, pick.row.url, `MaxPreps already has a final score for this pair within a day, on ${monthDay(otherFinal.dateKey)}.`);
  return fillContest(run, pick.row, s, 'score-pending', 'MaxPreps lists this game without a score, so the score is si.com’s.');
}
