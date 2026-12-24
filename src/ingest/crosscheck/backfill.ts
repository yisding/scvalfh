/**
 * si.com may fill what MaxPreps lacks, mechanically and never by guesswork (owner decision D2). `decideBackfill` is the
 * sequence of its rules; each rule is a module of ./backfill/.
 *
 *   1  MaxPreps is primary. A MaxPreps final with a score is published as MaxPreps has it, unless rule 4 applies.
 *   2  absent fixture     an official fixture MaxPreps has no contest for (rule2-absent-fixture.ts)
 *   3  score pending      a past MaxPreps contest with no score (rule3-score-pending.ts)
 *   4  clearly wrong      a MaxPreps final that cannot be right (rule4-clearly-wrong.ts)
 *   5  plain disagreement MaxPreps stays, and ./sblive-crosscheck.ts publishes the conflict
 *   6  never from si.com: membership, leagueRecord, gameTypeLabel, standings order
 *   7  junk rows          which si.com rows count at all (sblive-rows.ts)
 *   8  budget             the few team pages worth reading (page-plan.ts)
 *  10  carry              an earlier fill whose item this run did not read (rule10-carry.ts); the map from a filled
 *                         game to the MaxPreps contest that later took it over is src/ingest/claims/supersede.ts
 *
 * Every rule needs both sides resolved by si.com id (never by name), a Final, integer scores and a row that is not
 * junk. A level si.com score is no answer where the section settles level games (level-scores.ts). Pure: no I/O, no
 * clock; `today` is an input. Held by tests/ingest/crosscheck/backfill/.
 */

import { byDateKey } from '../../domain/games/game-order';
import { isSbliveContestId } from '../../domain/games/game-id';
import type { Game, OfficialFixture } from '../../model/game';
import type { BackfillRow } from '../../model/run-report';
import type { ContestId } from '../../model/ids';
import { applyBackfillDecision } from './backfill/apply';
import { startFillRun } from './backfill/fill-run';
import type { FillRun } from './backfill/fill-run';
import { backfillRowOf, dedupeSkipped } from './backfill/report';
import { decideCarry, earlierFillsOf } from './backfill/rule10-carry';
import { decideAbsentFixtures } from './backfill/rule2-absent-fixture';
import { decideScorePending } from './backfill/rule3-score-pending';
import { decideClearlyWrong } from './backfill/rule4-clearly-wrong';
import type { BackfillCreate, BackfillDecision, BackfillDecisions, BackfillInput } from './backfill/types';

/**
 * The rules as decisions: what happens to each existing game, the games to append, and the report. The state that spans
 * games (which si.com rows are taken, the games as MaxPreps gave them) lives here, so applyBackfillDecision needs only
 * its game. The input is not mutated.
 */
export function decideBackfill(input: BackfillInput): BackfillDecisions {
  const run = startFillRun(input);
  const byContestId = new Map<ContestId, BackfillDecision>();
  let fresh: BackfillCreate[] = [];
  let unmatched: OfficialFixture[] = [...input.unmatched];

  if (!input.sbliveFailed) {
    // Rules 3 and 4, in input order: a si.com row goes to the first game that takes it.
    for (const g of input.games) {
      const d = decideContest(g, run);
      if (d) byContestId.set(g.contestId, d);
    }
    // Rule 2, over what no MaxPreps contest answers.
    ({ created: fresh, unmatched } = decideAbsentFixtures(unmatched, run, {
      moves: input.moves,
      fetchedAt: input.fetchedAt ?? input.games.find((g) => g.provenance.fetchedAt)?.provenance.fetchedAt ?? `${input.today}T00:00:00.000Z`,
      filled: byContestId,
    }));
  }

  // Rule 10, over the games as rules 2-4 leave them: an earlier fill this run read nothing about is never silently dropped.
  const consulted = input.consulted ?? (() => true);
  const freshlyFilled = new Set([...byContestId.keys(), ...fresh.map((c) => c.game.contestId)]);
  const filled = [...input.games.map((g) => applyBackfillDecision(g, byContestId.get(g.contestId))), ...fresh.map((c) => c.game)];
  const carried = decideCarry(
    filled,
    unmatched,
    input.earlier !== undefined ? input.earlier : earlierFillsOf(input.previous),
    input.today,
    input.sbliveFailed ? () => true : (pairKey, date, contestId) => !freshlyFilled.has(contestId) && !consulted(pairKey, date),
    input.moves,
  );
  for (const [id, d] of carried.decisions) byContestId.set(id, d);
  if (carried.touched.length) run.warnings.push(carryWarning(carried.touched.length, input.sbliveFailed));

  const created = [...fresh, ...carried.created];
  const games = [...filled.map((g) => applyBackfillDecision(g, carried.decisions.get(g.contestId))), ...carried.created.map((c) => c.game)];
  const rows = games
    .map(backfillRowOf)
    .filter((r): r is BackfillRow => r !== null)
    .sort(byDateKey);
  // A row that was published never also appears as "not published".
  const published = new Set(rows.map((r) => r.contestId));

  return {
    byContestId,
    created,
    consumed: created.map((c) => c.fixture),
    unmatched: carried.unmatched,
    rows,
    skipped: dedupeSkipped(run.skipped.filter((r) => !published.has(r.contestId))),
    warnings: run.warnings,
    carried: [...carried.touched].sort(),
  };
}

/** Rule 3 or rule 4 for one MaxPreps contest; null leaves it as MaxPreps has it. */
function decideContest(g: Game, run: FillRun): BackfillDecision | null {
  if (isSbliveContestId(g.contestId)) return null;
  return g.status === 'score-pending' ? decideScorePending(g, run) : decideClearlyWrong(g, run);
}

function carryWarning(count: number, sbliveFailed: boolean): string {
  const scores = `${count} earlier si.com ${count === 1 ? 'score' : 'scores'} still eligible`;
  return sbliveFailed ? `si.com was not read this run; re-applied ${scores}` : `re-applied ${scores} that si.com was not read for this run`;
}
