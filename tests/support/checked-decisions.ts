/**
 * `applyBackfill` and `reconcile` of ./list-steps (decide + apply over a game list), each call checked against the
 * decision it was composed from. tests/ingest/crosscheck/backfill/backfill.test.ts and
 * tests/ingest/crosscheck/sblive-crosscheck.test.ts call these two in place of the plain ones, so every scenario those
 * files build is also held to what a decision may do: what it does to its game, that the rule-2 games are the fixtures
 * they consume, in the order the decision says, and that decide leaves its input alone. A scenario added there is
 * checked here with nothing more to write. The decisions themselves, on known inputs, are
 * tests/ingest/crosscheck/backfill/apply.test.ts.
 */

import { expect } from 'vitest';

import { decideBackfill } from '../../src/ingest/crosscheck/backfill';
import { type BackfillInput, type BackfillResult } from '../../src/ingest/crosscheck/backfill/types';
import { decideReconcile, type ReconcileOptions, type ReconcileResult } from '../../src/ingest/crosscheck/sblive-crosscheck';
import type { SbliveGame } from '../../src/ingest/sources/sblive/games';
import type { Game } from '../../src/model/game';
import * as steps from './list-steps';

/** The data part of a backfill input: `consulted` is a function, so it is left out of the snapshot. */
function backfillData(input: BackfillInput) {
  return structuredClone({
    games: input.games,
    unmatched: input.unmatched,
    sblive: input.sblive,
    today: input.today,
    previous: input.previous,
    sbliveFailed: input.sbliveFailed,
    fetchedAt: input.fetchedAt,
    moves: input.moves,
  });
}

/**
 * Properties of a backfill decision that hold in every scenario; `result` is the composed result, checked only against
 * these.
 */
function checkBackfill(input: BackfillInput, decided: ReturnType<typeof decideBackfill>, result: BackfillResult) {
  const ids = new Set(input.games.map((g) => g.contestId));
  // A decision names an existing game, and a game it names comes out final, with si.com's score, url and a backfill
  // note.
  for (const [id, decision] of decided.byContestId) {
    expect(ids.has(id), id).toBe(true);
    const i = input.games.findIndex((g) => g.contestId === id);
    const out = result.games[i];
    expect(out.contestId).toBe(id);
    expect(out.status).toBe('final');
    expect(out.provenance.scores).toBe('sblive');
    if (decision.kind === 'override') {
      expect(out.home.score).toBe(decision.score.home);
      expect(out.away.score).toBe(decision.score.away);
      expect(out.provenance.backfill?.rule).toBe(decision.rule);
      expect(out.urls.sblive).toBe(decision.row.url);
    } else {
      expect(out.home.score).toBe(decision.published.home.score);
      expect(out.urls.sblive).toBe(decision.published.sbliveUrl);
    }
  }
  // The rule-2 games are appended after the existing games, in `created` order, this run's fills before the carried
  // ones, each a new contest for a fixture that was unmatched and no longer is.
  expect(result.games.slice(0, input.games.length).map((g) => g.contestId)).toEqual(input.games.map((g) => g.contestId));
  expect(result.games.slice(input.games.length).map((g) => g.contestId)).toEqual(decided.created.map((c) => c.game.contestId));
  const carriedFlags = decided.created.map((c) => c.carried);
  expect(carriedFlags).toEqual([...carriedFlags].sort((a, b) => Number(a) - Number(b)));
  expect(new Set(result.games.map((g) => g.contestId)).size).toBe(result.games.length);
  expect(decided.consumed).toStrictEqual(decided.created.map((c) => c.fixture));
  for (const c of decided.created) {
    expect(ids.has(c.game.contestId)).toBe(false);
    expect(input.unmatched).toContain(c.fixture);
    expect(result.unmatched).not.toContain(c.fixture);
    expect(c.game.official?.fixtureId).toBe(c.fixture.id);
    expect(c.game.status).toBe('final');
  }
  expect(result.unmatched).toHaveLength(input.unmatched.length - decided.created.length);
  // A game with no decision is the same object; a carried game is the previous snapshot's own.
  input.games.forEach((g, i) => {
    if (!decided.byContestId.has(g.contestId)) expect(result.games[i]).toBe(g);
    else expect(result.games[i]).not.toBe(g);
  });
  decided.created.forEach((c, i) => {
    if (c.carried) expect(result.games[input.games.length + i]).toBe(c.game);
  });
}

/**
 * Properties of a reconcile decision: a decided game gains exactly the conflict, nothing else; the rest are untouched.
 */
function checkReconcile(games: readonly Game[], decided: ReturnType<typeof decideReconcile>, result: ReconcileResult) {
  expect(result.games).toHaveLength(games.length);
  for (const [id, decision] of decided.byContestId) {
    const i = games.findIndex((g) => g.contestId === id);
    expect(i, id).toBeGreaterThanOrEqual(0);
    const out = result.games[i];
    expect(out.provenance.scoreConflict).toEqual(decision.scoreConflict);
    // MaxPreps' scores stand (D2 rule 5: a plain disagreement is published, never resolved).
    expect(out.home.score).toBe(games[i].home.score);
    expect(out.away.score).toBe(games[i].away.score);
    expect(out.status).toBe(games[i].status);
  }
}

/**
 * ./list-steps `applyBackfill`, with its decision checked (checkBackfill) and decide shown to leave its input alone.
 */
export function applyBackfill(input: BackfillInput): BackfillResult {
  const result = steps.applyBackfill(input);
  const before = backfillData(input);
  const decided = decideBackfill(input);
  expect(backfillData(input)).toStrictEqual(before);
  checkBackfill(input, decided, result);
  return result;
}

/** ./list-steps `reconcile`, with its decision checked (checkReconcile) and decide shown to leave its input alone. */
export function reconcile(games: readonly Game[], sbliveGames: readonly SbliveGame[], opts: ReconcileOptions): ReconcileResult {
  const result = steps.reconcile(games, sbliveGames, opts);
  const before = structuredClone({ games, sbliveGames, opts });
  const decided = decideReconcile(games, sbliveGames, opts);
  expect(structuredClone({ games, sbliveGames, opts })).toStrictEqual(before);
  checkReconcile(games, decided, result);
  return result;
}
