/**
 * Step 1 of a final's result: the result the corrections ledger records for the contest from a better source
 * (../corrections/ledger.ts LEDGER_VIEW.results) in place of the feed's. Goals in play, overtime periods and the
 * shootout tally are the ledger's, and MaxPreps' version is kept in `provenance.resultCorrection`, so an edited or
 * withdrawn correction is applied afresh to what MaxPreps had. A correction may also name the team that forfeited, with
 * a nominal score, or a winner alone, for a game no source scores.
 */

import type { Decider, Game, Outcome, ResultCorrection } from '../../model/game';
import type { ResultCorrections } from '../corrections/ledger';
import { LEDGER_VIEW } from '../corrections/ledger';

export function overtimeDecider(otPeriods: number): Decider {
  return otPeriods >= 2 ? '2OT' : otPeriods === 1 ? 'OT' : 'REG';
}

/**
 * The result this contest's fixture records, applied to a final, or to a game listed with no score, between the two
 * teams it names; the same object otherwise (no correction, another status, already applied, or the slugs are not this
 * game's sides, which `correctionProblems` reports). A correction that `fillsOnly` leaves a game with a score as it is. The published score becomes the goals in play, the flags follow
 * the winner (the tally's, else the goals'), and `provenance.resultCorrection` keeps what MaxPreps had.
 */
export function applyResultCorrection(
  game: Game,
  corrections: ResultCorrections = LEDGER_VIEW.results,
): Game {
  const c = corrections[game.contestId];
  if (!c || c.goals === null) {
    // A game stored with an earlier, scored correction now configured as a winner alone: back to what MaxPreps
    // had first (its own score stands; no score is marked with the winner).
    const was = c && game.provenance.resultCorrection;
    return withReportedWinner(was ? uncorrected(game, was) : game, c ?? undefined);
  }
  // A stored game already corrected: the correction as configured NOW is applied to what MaxPreps had, and the
  // stored game is returned when that changes nothing, so an edited correction reaches a file written before it.
  const stored = game.provenance.resultCorrection;
  if (stored) {
    if (c.fillsOnly && stored.maxpreps) return uncorrected(game, stored);
    const again = applyResultCorrection(uncorrected(game, stored), corrections);
    return again.provenance.resultCorrection && !sameCorrected(game, again) ? again : game;
  }
  const scored = game.status === 'final' && game.home.score !== null && game.away.score !== null;
  // A game MaxPreps lists with no score is scored by its correction; any other state is not a result to correct.
  if (!scored && game.status !== 'score-pending') return game;
  if (scored && c.fillsOnly) return game;
  const { slug: h } = game.home;
  const { slug: a } = game.away;
  if (!h || !a || !(h in c.goals) || !(a in c.goals)) return game;
  const goals = { home: c.goals[h], away: c.goals[a] };
  const shootout = c.shootout ? { home: c.shootout[h], away: c.shootout[a] } : null;
  // The tally's winner; else the named winner of a tiebreak after a level score; else the goals'.
  const named = !shootout && goals.home === goals.away && c.shootoutWinner ? (c.shootoutWinner === h ? 1 : c.shootoutWinner === a ? -1 : 0) : 0;
  const lead = shootout ? shootout.home - shootout.away : named !== 0 ? named : goals.home - goals.away;
  const forfeitBy = c.forfeitBy === h ? ('home' as const) : c.forfeitBy === a ? ('away' as const) : null;
  // An earlier adjudication goes with the score it chose: the correction is the record, and what MaxPreps had is
  // the score that adjudication replaced.
  const { resultConflict: _flags, adjudicated, ...provenance } = game.provenance;
  void _flags;
  const had = adjudicated?.maxpreps ?? { home: game.home.score as number, away: game.away.score as number };
  return {
    ...game,
    home: { ...game.home, score: goals.home, result: lead > 0 ? 'W' : lead < 0 ? 'L' : 'T' },
    away: { ...game.away, score: goals.away, result: lead < 0 ? 'W' : lead > 0 ? 'L' : 'T' },
    status: 'final',
    otPeriods: c.otPeriods,
    isOt: c.otPeriods > 0,
    isForfeit: forfeitBy !== null,
    forfeitBy,
    decider: forfeitBy ? 'FORFEIT' : shootout || named !== 0 ? 'SO' : overtimeDecider(c.otPeriods),
    shootout,
    provenance: {
      ...provenance,
      resultCorrection: {
        maxpreps: scored ? { home: had.home, away: had.away, otPeriods: game.otPeriods } : null,
        source: c.source,
        url: c.url,
        ...(c.certainty ? { certainty: c.certainty } : {}),
      },
    },
  };
}

/**
 * A game listed with no score, with the winner a correction names (`goals` null) marked W and L and the citation in
 * `provenance.reportedWinner`; the same object when it already is. A game that has a score, or whose correction is
 * gone, loses the marks this put there (a score brings its own), so a later score always stands.
 */
function withReportedWinner(game: Game, c: ResultCorrection | undefined): Game {
  const stored = game.provenance.reportedWinner;
  const unscored = game.home.score === null && game.away.score === null;
  const winner = c?.winner;
  if (!c || !winner || !unscored || game.status !== 'score-pending' || (game.home.slug !== winner && game.away.slug !== winner)) {
    if (!stored) return game;
    const { reportedWinner: _gone, ...provenance } = game.provenance;
    void _gone;
    return unscored
      ? { ...game, home: { ...game.home, result: null }, away: { ...game.away, result: null }, provenance }
      : { ...game, provenance };
  }
  const home: Outcome = game.home.slug === winner ? 'W' : 'L';
  const away: Outcome = home === 'W' ? 'L' : 'W';
  const cite = { ...(c.certainty ? { certainty: c.certainty } : {}), source: c.source, url: c.url };
  if (
    game.home.result === home && game.away.result === away && stored &&
    stored.source === cite.source && stored.url === cite.url && stored.certainty === cite.certainty
  ) {
    return game;
  }
  return {
    ...game,
    home: { ...game.home, result: home },
    away: { ...game.away, result: away },
    provenance: { ...game.provenance, reportedWinner: cite },
  };
}

/** A corrected game as MaxPreps had it (`resultCorrection.maxpreps`; no score when it listed none), uncorrected. */
export function uncorrected(game: Game, was: NonNullable<Game['provenance']['resultCorrection']>): Game {
  const { resultCorrection: _applied, ...provenance } = game.provenance;
  void _applied;
  const mp = was.maxpreps;
  const flag = (mine: number, theirs: number) => (mine > theirs ? ('W' as const) : mine < theirs ? ('L' as const) : ('T' as const));
  const shared = { isForfeit: false, forfeitBy: null, shootout: null, provenance };
  if (!mp) {
    return {
      ...game, ...shared, status: 'score-pending', otPeriods: 0, isOt: false, decider: null,
      home: { ...game.home, score: null, result: null },
      away: { ...game.away, score: null, result: null },
    };
  }
  return {
    ...game, ...shared, status: 'final', otPeriods: mp.otPeriods, isOt: mp.otPeriods > 0, decider: overtimeDecider(mp.otPeriods),
    home: { ...game.home, score: mp.home, result: flag(mp.home, mp.away) },
    away: { ...game.away, score: mp.away, result: flag(mp.away, mp.home) },
  };
}

/** Whether two corrected games carry the same correction: score, flags, overtime, tally, forfeit and citation. */
function sameCorrected(a: Game, b: Game): boolean {
  // Field by field: a loaded file's keys are in another order than a freshly built object's.
  const key = (g: Game) => {
    const c = g.provenance.resultCorrection;
    return JSON.stringify([
      g.home.score, g.away.score, g.home.result, g.away.result, g.otPeriods, g.decider, g.isForfeit, g.forfeitBy,
      g.shootout ? [g.shootout.home, g.shootout.away] : null,
      c ? [c.maxpreps ? [c.maxpreps.home, c.maxpreps.away, c.maxpreps.otPeriods] : null, c.source, c.url, c.certainty ?? null] : null,
    ]);
  };
  return key(a) === key(b);
}

/** Results that name a contest among `games` but not its two sides: one line each, for the run log and a test. */
export function correctionProblems(
  games: readonly Game[],
  corrections: ResultCorrections = LEDGER_VIEW.results,
): string[] {
  const out: string[] = [];
  for (const g of games) {
    const c = corrections[g.contestId];
    if (!c) continue;
    if (c.goals === null) {
      if (!c.winner || (g.home.slug !== c.winner && g.away.slug !== c.winner)) {
        out.push(`ledger result ${g.contestId}: names ${c.winner ?? 'no'} winner, but the contest is ${g.away.name} at ${g.home.name}`);
      }
      continue;
    }
    if (!g.home.slug || !g.away.slug || !(g.home.slug in c.goals) || !(g.away.slug in c.goals)) {
      out.push(`ledger result ${g.contestId}: names ${Object.keys(c.goals).join(' and ')}, but the contest is ${g.away.name} at ${g.home.name}`);
    }
  }
  return out;
}
