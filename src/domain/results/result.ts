/**
 * The recorded result of a final (src/model/game.ts GameResult): the one place a game's winner, ending and certainty
 * are put together, from everything the game carries. Pure: no I/O, no clock, no bundled data.
 *
 * `finalizeResult` is the pipeline's last word on every game before the standings count it, and the snapshot loader
 * runs it over a stored file (../snapshot/migrations/recorded-results.ts), so a rule added here reaches the committed
 * data without a refetch. Per game, in this order:
 *  1. ./result-correction.ts: the corrections ledger's result for the game replaces the feed's.
 *  2. `withCifssScore` below and ./box-evidence.ts: what cifsshome.org and the teams' box scores say goes on the game.
 *  3. ./adjudicate.ts: another score two sources agree on is published, and overtime a box score shows is counted.
 *  4. ../postseason/tied-final.ts: a level score in a game that must have a winner is the marked side's win.
 *  5. ./shootout-tally.ts: a second source's score that is the level score with a tally added becomes the tally.
 *  6. ./resolve-result.ts: winner, ending, certainty and what they rest on, stored as `game.result`.
 * Held by tests/site/shared/games/results.test.ts.
 */

import type { Game, GameResult } from '../../model/game';
import type { CifssConflictRow } from '../../model/run-report';
import type { ResultCorrections } from '../corrections/ledger';
import { withRoundSite } from '../postseason/round-site';
import { settleLevelFinal } from '../postseason/tied-final';
import { adjudicateScore, withBoxOvertime } from './adjudicate';
import type { BoxEvidence } from './box-evidence';
import { withBoxScore } from './box-evidence';
import { resolveResult } from './resolve-result';
import { applyResultCorrection } from './result-correction';
import { unfoldShootout } from './shootout-tally';

/** The cifss conflict row's score onto its game (or off it, when the row is gone). */
export function withCifssScore(game: Game, row: Pick<CifssConflictRow, 'cifss' | 'cifssUrl'> | undefined): Game {
  const have = game.provenance.cifssScore;
  if (!row) {
    if (!have) return game;
    const { cifssScore: _gone, ...provenance } = game.provenance;
    void _gone;
    return { ...game, provenance };
  }
  if (have && have.home === row.cifss.home && have.away === row.cifss.away && have.url === row.cifssUrl) return game;
  return { ...game, provenance: { ...game.provenance, cifssScore: { home: row.cifss.home, away: row.cifss.away, url: row.cifssUrl } } };
}

function sameResult(a: GameResult | undefined, b: GameResult | null): boolean {
  if (!a || !b) return !a && !b;
  return a.winner === b.winner && a.ending === b.ending && a.certainty === b.certainty && a.basis === b.basis;
}

/** The six steps on one game: the same object when nothing changes. */
export function finalizeResult(
  game: Game,
  opts: { cifss?: Pick<CifssConflictRow, 'cifss' | 'cifssUrl'>; corrections?: ResultCorrections; box?: BoxEvidence } = {},
): Game {
  // The correction first: a corrected game is settled by its citation and carries no box evidence.
  let read = applyResultCorrection(game, opts.corrections);
  read = withBoxScore(withCifssScore(read, opts.cifss), opts.box);
  read = withBoxOvertime(adjudicateScore(read));
  read = settleLevelFinal(read);
  read = withRoundSite(unfoldShootout(read));
  const result = resolveResult(read);
  if (sameResult(read.result, result)) return read;
  if (result === null) {
    const { result: _gone, ...rest } = read;
    void _gone;
    return rest;
  }
  return { ...read, result };
}
