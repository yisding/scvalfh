/**
 * Step 3 of a final's result: where MaxPreps' score or its count of overtime periods is the one nothing else supports.
 * MaxPreps' own version stays in `provenance`, so both decisions are made afresh from today's evidence on every pass.
 */

import { SPORT_OVERTIME_IS_SUDDEN_VICTORY } from '../../catalog/sports/deciders';
import type { Game, Outcome } from '../../model/game';
import { isLevelWithWinner } from '../postseason/tied-final';
import { boxGoals, boxOvertimeMinutes } from './box-evidence';
import { otherScores } from './other-scores';
import type { Pair } from './other-scores';
import { overtimeDecider } from './result-correction';

export const outcomeOf = (own: number, other: number): Outcome => (own > other ? 'W' : own < other ? 'L' : 'T');

/** The game as MaxPreps had it, where `adjudicateScore` published another score; the same object otherwise. */
export function unadjudicated(game: Game): Game {
  const was = game.provenance.adjudicated;
  if (!was) return game;
  const { adjudicated: _gone, ...provenance } = game.provenance;
  void _gone;
  return {
    ...game,
    home: { ...game.home, score: was.maxpreps.home, result: was.maxpreps.homeResult },
    away: { ...game.away, score: was.maxpreps.away, result: was.maxpreps.awayResult },
    provenance,
  };
}

/**
 * The score the sources agree on, when it is not MaxPreps'. Every source this site reads is wrong now and then,
 * so MaxPreps' score is challenged by the others' and the best-supported one is published:
 *
 *  - a challenger is a whole score another source records (si.com's, cifsshome.org's) that differs from MaxPreps';
 *  - it is supported by each such source that records it, and by each box-score number (`boxGoals`) that equals
 *    its figure on a side where it differs from MaxPreps';
 *  - MaxPreps' score is defended by each box-score number that equals ITS figure on such a side;
 *  - the challenger is published when at least two sources support it and none defends MaxPreps';
 *  - with no other source's score at all, the two teams' own box scores are a challenger when they agree with each
 *    other on a side's goals (one team's scorers, the other's goalkeepers) and not with MaxPreps.
 *
 * Mission Hills 1, San Pasqual 0 on MaxPreps (Oct 30): si.com has 2-1 and Mission Hills' own box score totals 2
 * goals, so 2-1 is published. Carmel 4, Santa Catalina 0: si.com has 3-0, Carmel's box score totals 4, so
 * MaxPreps' score stands. One source against one (Salinas 1, Santa Catalina 0; si.com 1-1) changes nothing and
 * is recorded as disputed.
 *
 * Never applied to a level score with the winner marked (the other sources' higher scores are then the shootout,
 * `unfoldShootout`), a forfeit (sources differ on its nominal score), a corrected game, or a game already filled
 * from si.com. `provenance.adjudicated` keeps MaxPreps' score and flags, so the choice is made afresh each time.
 */
export function adjudicateScore(game: Game): Game {
  const base = unadjudicated(game);
  if (base.status !== 'final' || base.home.score === null || base.away.score === null) return base === game ? game : base;
  const p = base.provenance;
  if (base.isForfeit || p.resultCorrection || p.backfill || isLevelWithWinner(base.home, base.away)) return base === game ? game : base;
  const mp = { home: base.home.score, away: base.away.score };
  const others = otherScores(base).filter((o) => o.score.home !== mp.home || o.score.away !== mp.away);
  const box = boxGoals(base);
  let best: { score: Pair; by: string[] } | null = null;
  let tied = false;
  for (const o of others) {
    const x = o.score;
    const by = others.filter((q) => q.score.home === x.home && q.score.away === x.away).map((q) => q.name as string);
    let defended = 0;
    for (const side of ['home', 'away'] as const) {
      if (x[side] === mp[side]) continue;
      const name = base[side].name;
      if (box[side].some((n) => n === x[side])) by.push(`a box score with ${x[side]} for ${name}`);
      defended += box[side].filter((n) => n === mp[side]).length;
    }
    if (by.length < 2 || defended > 0) continue;
    if (best && (best.score.home !== x.home || best.score.away !== x.away)) {
      if (by.length === best.by.length) tied = true;
      if (by.length <= best.by.length) continue;
      tied = false;
    }
    best = { score: x, by };
  }
  // The two teams' own box scores against MaxPreps': one side's scorers and the other side's goalkeepers, entered by
  // different coaches, total the same figure and it is not MaxPreps' (Pleasant Valley 6, Lassen 1 on Sep 16: Pleasant
  // Valley's scorers total 7 and Lassen's goalkeeper conceded 7). Only when no other source offers a score.
  if (!best && others.length === 0) {
    const b = base.provenance.boxScore;
    const agreed = {
      home: b?.home?.goals !== undefined && b.home.goals === b.away?.goalsAgainst ? b.home.goals : mp.home,
      away: b?.away?.goals !== undefined && b.away.goals === b.home?.goalsAgainst ? b.away.goals : mp.away,
    };
    const by: string[] = [];
    for (const side of ['home', 'away'] as const) {
      if (agreed[side] === mp[side]) continue;
      const other = side === 'home' ? 'away' : 'home';
      by.push(`${base[side].name}’s scorers’ total of ${agreed[side]}`, `${base[other].name}’s goalkeepers’ ${agreed[side]} goals against`);
    }
    if (by.length > 0) best = { score: agreed, by };
  }
  if (!best || tied) return base === game ? game : base;
  const adopted: Game = {
    ...base,
    home: { ...base.home, score: best.score.home, result: outcomeOf(best.score.home, best.score.away) },
    away: { ...base.away, score: best.score.away, result: outcomeOf(best.score.away, best.score.home) },
    // A score decided on goals: the decider is the overtime count (a level MaxPreps score may have read otherwise).
    decider: base.decider === 'SO' || base.decider === null ? overtimeDecider(base.otPeriods) : base.decider,
    provenance: {
      ...p,
      adjudicated: { maxpreps: { home: mp.home, away: mp.away, homeResult: base.home.result, awayResult: base.away.result }, by: best.by },
    },
  };
  const was = game.provenance.adjudicated;
  const same =
    was !== undefined && game.home.score === adopted.home.score && game.away.score === adopted.away.score &&
    was.by.join('|') === best.by.join('|') && was.maxpreps.home === mp.home && was.maxpreps.away === mp.away;
  return same ? game : adopted;
}

/**
 * Overtime a box score shows and MaxPreps does not count: a goalkeeper's overtime minutes in a final with 0
 * overtime periods recorded (Los Altos 2, Stevenson 2, Sep 18: 7 minutes, the SCVAL period). One period is
 * recorded, since minutes do not say how many, and `provenance.overtimeEvidence` says where it came from, as
 * `overtimeNote` does for a coach's note. As for a note, a sudden-victory sport believes it only on a level or
 * one-goal score.
 */
export function withBoxOvertime(game: Game): Game {
  if (game.status !== 'final' || game.isForfeit || game.home.score === null || game.away.score === null) return game;
  if (game.provenance.resultCorrection) return game;
  const fromBox = game.provenance.overtimeEvidence === 'box-score';
  const fits = !SPORT_OVERTIME_IS_SUDDEN_VICTORY || Math.abs(game.home.score - game.away.score) <= 1;
  const shows = boxOvertimeMinutes(game) > 0 && fits;
  if (shows && game.otPeriods === 0) {
    return {
      ...game,
      otPeriods: 1,
      isOt: true,
      decider: game.decider === 'REG' ? 'OT' : game.decider,
      provenance: { ...game.provenance, overtimeEvidence: 'box-score' },
    };
  }
  if (!shows && fromBox) {
    // The evidence is gone (the box score changed): back to MaxPreps' count of none.
    const { overtimeEvidence: _gone, ...provenance } = game.provenance;
    void _gone;
    return { ...game, otPeriods: 0, isOt: false, decider: game.decider === 'OT' ? 'REG' : game.decider, provenance };
  }
  return game;
}
