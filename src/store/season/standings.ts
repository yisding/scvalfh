/**
 * Each division's table, and what a row needs beside its record: games left, and results a league has and the site
 * lacks.
 */

import { ALL_DIVISIONS, getDivision, leagueOfDivision } from '../../catalog/leagues/leagues';
import { getTeamBySlug, resolveTeamRef } from '../../catalog/teams/teams';
import { localDateKey } from '../../core/dates';
import { sortStandings } from '../../domain/standings/engine';
import { divisionGames } from '../../domain/standings/records';
import type { MissingOfficialRow } from '../../domain/standings/missing';
import { missingOfficialResults } from '../../domain/standings/missing';
import type { DivisionId, TeamId, TeamSlug } from '../../model/ids';
import type { Standing } from '../../model/standings';
import { snapshot, stored } from './snapshot';

export function getStandings(division: DivisionId): Standing[] {
  return sortStandings(snapshot.standings.filter((s) => s.division === division));
}

export function getAllStandings(): Record<DivisionId, Standing[]> {
  const out: Record<DivisionId, Standing[]> = {};
  for (const d of ALL_DIVISIONS) out[d.id] = getStandings(d.id);
  return out;
}

export function getStandingFor(ref: string): Standing | undefined {
  const team = resolveTeamRef(ref);
  return team ? snapshot.standings.find((s) => s.teamId === team.id) : undefined;
}

export interface StandingContext {
  teamId: TeamId;
  /**
   * division.gamesPerTeam. null where the league publishes no schedule that fixes the number (the Sunset,
   * DATA-SOURCES §2), so no reader may print "of N", LEFT or MAX for it.
   */
  scheduled: number | null;
  /** computed.gp */
  counted: number;
  /**
   * max(0, scheduled − counted): league games with no counted result yet — still to play, or played and not
   * reported. null with `scheduled`.
   */
  remaining: number | null;
  /** pts + points.win × remaining. A ceiling, not a projection. null with `scheduled`. */
  maxPts: number | null;
  /** Rows of kind 'missing' from missingOfficialResults() (src/domain/standings/missing.ts) that involve this team. */
  missingPast: number;
  /** Counted games whose score came from si.com (provenance.scores === 'sblive'). */
  backfilled: number;
}

function missingRows(division: DivisionId, asOf?: string): MissingOfficialRow[] {
  const today = localDateKey(asOf ?? snapshot.fetchedAt);
  // From the stored file: a fixture with no result is "missing" as a fixture, whether or not it is listed as a game.
  return missingOfficialResults(stored.games, stored.officialFixtures ?? [], division, today);
}

export function getStandingContext(division: DivisionId, asOf?: string): ReadonlyMap<TeamId, StandingContext> {
  const d = getDivision(division);
  const { points } = leagueOfDivision(division).rules;
  const missing = missingRows(division, asOf).filter((r) => r.kind === 'missing');
  const counted = divisionGames(snapshot.games, division);
  const out = new Map<TeamId, StandingContext>();
  for (const row of getStandings(division)) {
    const remaining = d.gamesPerTeam === null ? null : Math.max(0, d.gamesPerTeam - row.computed.gp);
    out.set(row.teamId, {
      teamId: row.teamId,
      scheduled: d.gamesPerTeam,
      counted: row.computed.gp,
      remaining,
      maxPts: remaining === null ? null : row.computed.pts + points.win * remaining,
      missingPast: missing.filter((m) => m.homeSlug === row.slug || m.awaySlug === row.slug).length,
      backfilled: counted.filter(
        (g) =>
          (g.home.teamId === row.teamId || g.away.teamId === row.teamId) &&
          g.provenance.scores === 'sblive',
      ).length,
    });
  }
  return out;
}

/** missingOfficialResults() rows (src/domain/standings/missing.ts), enriched for the pages. */
export interface MissingOfficialResult extends MissingOfficialRow {
  /** si.com's score from the cross-check when D2 did NOT publish it, with the SbliveOnlyRow note saying why. */
  sblive: { home: number; away: number; note: string } | null;
}

/** The si.com-only row for a missing result: by contest id, or by date and both team names. */
function sbliveFor(row: MissingOfficialRow): MissingOfficialResult['sblive'] {
  const x = snapshot.sbliveCrossCheck;
  if (!x) return null;
  const nameOf = (slug: TeamSlug | null, fallback: string) =>
    (slug ? getTeamBySlug(slug)?.name : undefined) ?? fallback;
  const away = nameOf(row.awaySlug, row.awayName).toLowerCase();
  const home = nameOf(row.homeSlug, row.homeName).toLowerCase();
  const hit = x.sbliveOnlyScored.find((s) =>
    row.game
      ? s.contestId === row.game.contestId
      : s.dateKey === row.dateKey &&
        s.label.toLowerCase().includes(away) &&
        s.label.toLowerCase().includes(home),
  );
  return hit ? { home: hit.sblive.home, away: hit.sblive.away, note: hit.note } : null;
}

export function getMissingOfficialResults(division: DivisionId, asOf?: string): MissingOfficialResult[] {
  return missingRows(division, asOf).map((row) => ({ ...row, sblive: sbliveFor(row) }));
}

/**
 * Spread of games played across EVERY member of a division (uneven-GP footnote when max − min ≥ 2;
 * src/site/features/standings/page-footnotes.ts unevenGamesSentence words it). `scheduled` is null for a league with no
 * fixed schedule (the Sunset), whose sentence then has no "of N".
 *
 * A member with no counted game is in the spread at 0: the sentence says "Teams have played between {min} and {max}",
 * and the table it sits under lists that member with GP 0 (Newport Harbor in the 2026 Sunset table, whose finals
 * against Sunset teams are none of them marked league games).
 */
export function getGamesPlayedSpread(division: DivisionId): { min: number; max: number; scheduled: number | null } {
  const gps = getStandings(division).map((s) => s.computed.gp);
  return {
    min: gps.length ? Math.min(...gps) : 0,
    max: gps.length ? Math.max(...gps) : 0,
    scheduled: getDivision(division).gamesPerTeam,
  };
}
