/**
 * Rule 2: a past official fixture MaxPreps has NO contest for (none of the pair within ±14 days, whatever its type,
 * status or tag) takes the si.com Final of the pair within a day, and is published as a new game, `sblive:<id>`.
 *
 * When MaxPreps does have the pair near that date, nothing is filled and the report says why its contest does not
 * count.
 */

import { leagueOfDivision } from '../../../catalog/leagues/leagues';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import { datesOf, dayDiff, monthDay } from '../../../core/dates';
import type { FixtureMoves } from '../../../domain/corrections/ledger';
import { isSbliveContestId, sbliveContestId } from '../../../domain/games/game-id';
import type { BackfillProvenance, Game, GameSide, OfficialFixture } from '../../../model/game';
import type { ContestId } from '../../../model/ids';
import type { Team } from '../../../model/team';
import { sblivePairKey, type SbliveGame } from '../../sources/sblive/games';
import { outcome } from './apply';
import { hasPairContestNear, MAXPREPS_PAIR_WINDOW_DAYS, OFF_SCHEDULE_DAYS } from './eligible';
import { nameOnlyNear, type FillRun } from './fill-run';
import { playedFixture } from './fixture-moves';
import { fixturePair, gamePair, within } from './pairs';
import { CONFLICT_NOTE, NAME_ONLY_NOTE, OUTSIDE_NOTE, skippedRow } from './report';
import { pickCandidate, scoreFor } from './sblive-rows';
import type { BackfillCreate, BackfillDecision, Score } from './types';

/** What rule 2 needs beside the run: the moved fixtures, the stamp of a new game, and the contests rules 3 and 4 have filled. */
interface AbsentFixtureOptions {
  moves: FixtureMoves | undefined;
  fetchedAt: string;
  filled: ReadonlyMap<ContestId, BackfillDecision>;
}

/** Decides every unmatched fixture in order; `unmatched` keeps the ones that stay without a game. */
export function decideAbsentFixtures(
  fixtures: readonly OfficialFixture[],
  run: FillRun,
  options: AbsentFixtureOptions,
): { created: BackfillCreate[]; unmatched: OfficialFixture[] } {
  // Never a si.com row that is the same game as a MaxPreps contest (the pair's other leg, days away).
  const unlisted = run.finals.filter((row) => !isMaxprepsGame(run.games, row));
  const created: BackfillCreate[] = [];
  const unmatched: OfficialFixture[] = [];
  for (const f of fixtures) {
    const game = absentGame(f, unlisted, run, options);
    if (game) created.push({ kind: 'create', game, fixture: f, carried: false });
    else unmatched.push(f);
  }
  return { created, unmatched };
}

/** The game to publish for one fixture, or null, with the report saying why where si.com has something near. */
function absentGame(f: OfficialFixture, unlisted: readonly SbliveGame[], run: FillRun, { moves, fetchedAt, filled }: AbsentFixtureOptions): Game | null {
  const pairKey = fixturePair(f);
  const { dateKey: date, homeSlug, awaySlug } = playedFixture(f, moves);
  if (!pairKey || date >= run.today || !homeSlug || !awaySlug) return null;
  const home = getTeamBySlug(homeSlug);
  const away = getTeamBySlug(awaySlug);
  if (!home || !away) return null;
  const label = `${away.name} at ${home.name}`;

  const near = hasPairContestNear(run.games, pairKey, date, MAXPREPS_PAIR_WINDOW_DAYS, f.id);
  if (near.length) {
    // MaxPreps has the pair within ±14 days: never fill; say why its contest does not count.
    const pick = pickCandidate(run.finals, pairKey, date, run.used);
    if (pick.kind === 'none') return null;
    const row = pick.kind === 'one' ? pick.row : pick.rows[0];
    const c = [...near].sort(
      (a, b) => Math.abs(dayDiff(a.dateKey, date)) - Math.abs(dayDiff(b.dateKey, date)) || a.contestId.localeCompare(b.contestId),
    )[0];
    const s = filled.has(c.contestId) ? null : scoreFor(row, homeSlug, awaySlug);
    if (s) {
      run.skipped.push(
        skippedRow(c.contestId, c.dateKey, label, s, row.url, c.urls.maxpreps, c.status, `MaxPreps has this game (${c.contestId}) but it is not counted: ${notCountedReason(c, f)}.`),
      );
    }
    return null;
  }

  const pick = pickCandidate(unlisted, pairKey, date, run.used);
  if (pick.kind === 'conflict') {
    run.warnings.push(`si.com has ${pick.rows.length} different scores for the ${date} fixture ${label}; not filled`);
    const s = scoreFor(pick.rows[0], homeSlug, awaySlug);
    if (s) run.skipped.push(skippedRow(sbliveContestId(pick.rows[0].sbliveGameId), date, label, s, pick.rows[0].url, null, 'scheduled', CONFLICT_NOTE));
    return null;
  }
  if (pick.kind === 'none') {
    const loose = nameOnlyNear(run, pairKey, date);
    const outside = loose
      ? null
      : unlisted.find((g) => !run.used.has(g.sbliveGameId) && sblivePairKey(g.sides) === pairKey && within(g.dateKey, date, OFF_SCHEDULE_DAYS));
    const row = loose ?? outside;
    const s = row ? scoreFor(row, homeSlug, awaySlug) : null;
    if (row && s) {
      run.skipped.push(skippedRow(sbliveContestId(row.sbliveGameId), row.dateKey, label, s, row.url, null, 'scheduled', loose ? NAME_ONLY_NOTE : OUTSIDE_NOTE));
    }
    return null;
  }
  const s = scoreFor(pick.row, homeSlug, awaySlug);
  if (!s || !pick.row.url) return null;
  run.used.add(pick.row.sbliveGameId);
  return absentFixtureGame(f, home, away, pick.row, s, fetchedAt, moves);
}

/** A si.com row that is the same game as an existing MaxPreps contest (reconcile's join: same date, same pair). */
function isMaxprepsGame(games: readonly Game[], row: SbliveGame): boolean {
  const pairKey = sblivePairKey(row.sides);
  return games.some((g) => !isSbliveContestId(g.contestId) && g.dateKey === row.dateKey && gamePair(g) === pairKey);
}

function sideOf(team: Team, score: number, other: number): GameSide {
  return { teamId: team.id, slug: team.slug, name: team.name, score, result: outcome(score, other) };
}

function absentFixtureGame(
  f: OfficialFixture,
  home: Team,
  away: Team,
  row: SbliveGame,
  score: Score,
  fetchedAt: string,
  moves: FixtureMoves | undefined,
): Game {
  const dates = datesOf(row);
  const short = leagueOfDivision(f.division).shortName;
  const moved = playedFixture(f, moves).source;
  const note = `MaxPreps has no contest for this ${short} fixture (official date ${monthDay(f.dateKey)}), so the score is si.com’s.${moved ? ` ${moved}` : ''}`;
  const backfill: BackfillProvenance = { rule: 'absent-fixture', sbliveGameId: row.sbliveGameId, maxpreps: null, note };
  return {
    contestId: sbliveContestId(row.sbliveGameId),
    dateLocal: dates.dateLocal,
    dateUtc: dates.dateUtc,
    dateKey: dates.dateKey,
    isDateTba: false,
    isTimeTba: dates.isTimeTba,
    home: sideOf(home, score.home, score.away),
    away: sideOf(away, score.away, score.home),
    site: 'home',
    status: 'final',
    isLeague: true,
    leagueDivision: f.division,
    contestTypes: { home: null, away: null },
    countsFor: null,
    postseason: null,
    otPeriods: 0,
    isOt: false,
    isForfeit: false,
    forfeitBy: null,
    decider: 'REG',
    shootout: null,
    venue: { text: null },
    official: {
      scheduledDate: f.dateKey,
      division: f.division,
      source: f.source,
      fixtureId: f.id,
      pass: dates.dateKey === f.dateKey ? 'same-date' : 'rescheduled',
      ...(f.jv ? { jv: f.jv } : {}),
    },
    urls: { maxpreps: null, sblive: row.url ?? undefined, nfhsStream: null, goFan: null },
    provenance: { scores: 'sblive', schedule: 'sblive', backfill, fetchedAt },
  };
}

/** Why a MaxPreps contest of a fixture's pair does not count (the "MaxPreps has this game" row). */
function notCountedReason(c: Game, f: OfficialFixture): string {
  const league = leagueOfDivision(f.division);
  const excluded = [c.contestTypes.home, c.contestTypes.away].find(
    (t) => t !== null && league.rules.excludeContestTypes.includes(t),
  );
  if (excluded !== undefined && excluded !== null) return `MaxPreps marks it contestType ${excluded}`;
  if (league.rules.postseasonFrom && c.dateKey >= league.rules.postseasonFrom) {
    return `MaxPreps dates it ${monthDay(c.dateKey)}, on or after ${league.shortName}’s ${monthDay(league.rules.postseasonFrom)} postseason cut-off`;
  }
  if (c.status !== 'final') return 'MaxPreps has not posted a result for it';
  return `it did not match the official ${monthDay(f.dateKey)} fixture`;
}
