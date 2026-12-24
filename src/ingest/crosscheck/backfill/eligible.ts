/**
 * What the rules may act on: a past contest with no score, a final that may be wrong, and a fixture MaxPreps has no
 * contest for. Which of these si.com answers is each rule's business; page-plan.ts uses the list to choose the team
 * pages to read.
 */

import { getLeague } from '../../../catalog/leagues/leagues';
import { SPORT } from '../../../catalog/sports/current';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import { dayDiff } from '../../../core/dates';
import type { FixtureMoves } from '../../../domain/corrections/ledger';
import { isSbliveContestId } from '../../../domain/games/game-id';
import type { Game, OfficialFixture } from '../../../model/game';
import { playedFixture } from './fixture-moves';
import { fixturePair, gamePair, within } from './pairs';

/** Rule 2 precondition: no MaxPreps contest of the pair within ±14 days of the fixture. */
export const MAXPREPS_PAIR_WINDOW_DAYS = 14;

/** Rule 4b: a pass-3 match more than this many days from its official date. */
export const OFF_SCHEDULE_DAYS = 7;

export interface EligibleItem {
  kind: 'absent-fixture' | 'score-pending' | 'clearly-wrong';
  /** `slugA~slugB`, sorted — the same key `sblivePairKey` gives two resolved sides. */
  pairKey: string;
  /** The date si.com must have the game on (±1 day): the fixture date, the contest date, or (4b) the official date. */
  date: string;
  fixture: OfficialFixture | null;
  contestId: string | null;
}

export function bothScored(g: Game): g is Game & { home: { score: number }; away: { score: number } } {
  return g.home.score !== null && g.away.score !== null;
}

export function sameLeagueOf(g: Pick<Game, 'home' | 'away'>): string | null {
  const h = g.home.slug ? getTeamBySlug(g.home.slug) : undefined;
  const a = g.away.slug ? getTeamBySlug(g.away.slug) : undefined;
  return h && a && h.league === a.league ? h.league : null;
}

/** 4b: matched its fixture only in pass 3, more than 7 days from the official date. */
export function offScheduleDate(g: Game): string | null {
  if (!g.official || g.official.pass !== 'rescheduled') return null;
  return Math.abs(dayDiff(g.official.scheduledDate, g.dateKey)) > OFF_SCHEDULE_DAYS ? g.official.scheduledDate : null;
}

/**
 * 4c: a 0-0 final with both results T, between two members of a league whose level games stand
 * (`leagueOvertime` 'none': PCAL and MCAL by rule, the Sunset by the absence of one).
 */
export function isPhantomTieCandidate(g: Game): boolean {
  if (!SPORT.sblive.replacesZeroZeroTies) return false;
  if (g.status !== 'final' || g.home.score !== 0 || g.away.score !== 0) return false;
  if (g.home.result !== 'T' || g.away.result !== 'T') return false;
  const league = sameLeagueOf(g);
  return league !== null && getLeague(league).rules.leagueOvertime === 'none';
}

/**
 * Rule 2 precondition: MaxPreps contests of the pair within ±`days` of `date` that could be this fixture's
 * game. A contest already matched to a DIFFERENT official fixture (the pair's other leg) is not: it
 * counts, for that fixture. Unstamped contests (and contests excluded by contest type or a postseason
 * cut-off) still block.
 */
export function hasPairContestNear(
  games: readonly Game[],
  pairKey: string,
  date: string,
  days: number,
  fixtureId: string,
): Game[] {
  return games.filter(
    (g) =>
      !isSbliveContestId(g.contestId) &&
      gamePair(g) === pairKey &&
      within(g.dateKey, date, days) &&
      !(g.official && g.official.fixtureId !== fixtureId),
  );
}

/** Every item the rules could act on this run, whether or not si.com has it. `moves` left out is playedFixture's default. */
export function eligibleItems(
  games: readonly Game[],
  unmatched: readonly OfficialFixture[],
  today: string,
  moves?: FixtureMoves,
): EligibleItem[] {
  const out: EligibleItem[] = [];
  for (const g of games) {
    if (isSbliveContestId(g.contestId)) continue;
    const pairKey = gamePair(g);
    if (!pairKey) continue;
    if (g.status === 'score-pending' && g.dateKey < today) {
      out.push({ kind: 'score-pending', pairKey, date: g.dateKey, fixture: null, contestId: g.contestId });
      continue;
    }
    if (g.status !== 'final' || !bothScored(g)) continue;
    const dates = new Set<string>();
    if (g.provenance.resultConflict) dates.add(g.dateKey);
    const official = offScheduleDate(g);
    if (official) dates.add(official);
    if (isPhantomTieCandidate(g)) dates.add(g.dateKey);
    for (const date of dates) out.push({ kind: 'clearly-wrong', pairKey, date, fixture: null, contestId: g.contestId });
  }
  for (const f of unmatched) {
    const pairKey = fixturePair(f);
    const date = playedFixture(f, moves).dateKey;
    if (!pairKey || date >= today) continue;
    if (hasPairContestNear(games, pairKey, date, MAXPREPS_PAIR_WINDOW_DAYS, f.id).length) continue;
    out.push({ kind: 'absent-fixture', pairKey, date, fixture: f, contestId: null });
  }
  return out;
}
