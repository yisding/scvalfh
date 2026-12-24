/**
 * Where MaxPreps contradicts itself on a final: a side's result flag against the score, or the two teams' feeds against
 * each other. The sentence it gives is `provenance.resultConflict`, the evidence the si.com backfill's rule 4a reads
 * (src/ingest/crosscheck/backfill.ts).
 */

import { flagConflictSentence, isLevelWithWinner } from '../../../domain/postseason/tied-final';
import type { GameSide, Outcome } from '../../../model/game';
import type { ScheduleRow } from './payload';

/** The result a score implies for `own` against `other`. */
function impliedOutcome(own: number, other: number): Outcome {
  return own > other ? 'W' : own < other ? 'L' : 'T';
}

/**
 * Score per teamId of one row, when that row is a final with two numbers; null otherwise.
 * Used to compare the two feeds' copies of one contest (D2 rule 4a, "the two rows disagree").
 */
function finalScoreByTeam(row: ScheduleRow): Map<string, number> | null {
  if (row.calculatedFields.contestState !== 4) return null;
  const teams = row.contest.teams;
  if (teams.length !== 2 || teams.some((t) => t.score === null || !t.teamId)) return null;
  return new Map(teams.map((t) => [t.teamId as string, t.score as number]));
}

function scoreLine(row: ScheduleRow): string {
  return row.contest.teams.map((t) => `${t.name ?? 'TBA'} ${t.score ?? '–'}`).join(', ');
}

/**
 * D2 rule 4a evidence for a FINAL: a side's result flag contradicts the score (the side with more
 * goals marked L, a level score marked W, …), or two copies of the contest (one per team feed)
 * disagree on the score. One plain sentence, or undefined. Between two teams of a shootout section (the
 * Northern Section's EAL, the San Diego Section) a level score flagged W/L on a final that is not a
 * forfeit is how MaxPreps records a shootout win, so that one shape is not a contradiction there (the
 * caller passes `shootoutSection` false for a forfeit); the feed-disagreement note still applies.
 */
export function resultConflictOf(
  home: GameSide,
  away: GameSide,
  copies: readonly ScheduleRow[],
  opts: { shootoutSection: boolean },
): string | undefined {
  const notes: string[] = [];
  if (home.score !== null && away.score !== null && !(opts.shootoutSection && isLevelWithWinner(home, away))) {
    const wrong = [
      { side: home, own: home.score, other: away.score },
      { side: away, own: away.score, other: home.score },
    ].filter(({ side, own, other }) => side.result !== null && side.result !== impliedOutcome(own, other));
    if (wrong.length > 0) {
      // src/domain/postseason/tied-final.ts drops this sentence again from a level postseason final: there the flags
      // are the result (the classify step, once the game's postseason tag is known).
      notes.push(flagConflictSentence(home, away));
    }
  }
  const scored = copies
    .map((row) => ({ row, byTeam: finalScoreByTeam(row) }))
    .filter((c): c is { row: ScheduleRow; byTeam: Map<string, number> } => c.byTeam !== null);
  const [first, ...rest] = scored;
  const differing = first
    ? rest.find(({ byTeam }) =>
        [...first.byTeam].some(([teamId, score]) => byTeam.has(teamId) && byTeam.get(teamId) !== score),
      )
    : undefined;
  if (first && differing) {
    notes.push(
      `MaxPreps' two team feeds disagree on the score (${scoreLine(first.row)} in one; ` +
        `${scoreLine(differing.row)} in the other).`,
    );
  }
  return notes.length > 0 ? notes.join(' ') : undefined;
}
