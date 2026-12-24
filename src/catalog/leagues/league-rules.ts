/**
 * What a league's rules and calendar say: the ladder from a place to a postseason status, the tiebreak chain of a points
 * bucket, the draw numbers, the pairings' dates, and when league play and the season start and end. Lookups over the
 * config, no standings: src/domain/standings applies them.
 */

import { ConfigError } from '../../core/config-error';
import type { DivisionId, LeagueId, TeamSlug } from '../../model/ids';
import type { PlayoffStatus, TiebreakStage } from '../../model/standings';
import { SECTIONS } from './config/sections';
import type { LadderRung, LeagueRules, PairingConfig } from './config/shape';
import { getDivision, getLeague, leagueOfDivision } from './leagues';

/** The rungs of the division's league ladder that apply to this division, in ladder order. */
export function ladderFor(id: DivisionId): readonly LadderRung[] {
  const d = getDivision(id);
  return getLeague(d.leagueId).postseason.ladder.filter(
    (r) => r.divisions === '*' || r.divisions.includes(d.id),
  );
}

/** The rung covering `place` (1-based; anything past 99 reads as 99). Throws when none does. */
export function ladderRung(id: DivisionId, place: number): LadderRung {
  const p = Math.min(Math.max(place, 1), 99);
  const rung = ladderFor(id).find((r) => r.places[0] <= p && p <= r.places[1]);
  if (!rung) throw new ConfigError(`src/catalog/leagues/league-rules.ts: no ladder rung for ${id} place ${place}`);
  return rung;
}

/** The chain for a points bucket that starts at `bucketStartPlace` (byBucketStart entry, else default). */
export function tiebreakChainFor(id: DivisionId, bucketStartPlace: number): readonly TiebreakStage[] {
  const { tiebreaks } = leagueOfDivision(id).rules;
  return tiebreaks.byBucketStart?.[bucketStartPlace] ?? tiebreaks.default;
}

/**
 * A team's draw number (MCAL's spring draw: lower wins a `draw-number` stage). Takes a slug, so this module never reads
 * the registry; src/catalog/teams/assert-registry.ts refuses a league whose `drawNumbers` keys are not exactly its slugs,
 * so a miss here is a caller's bug and throws instead of falling back.
 */
export function drawNumberOf(rules: LeagueRules, slug: TeamSlug): number {
  const n = rules.drawNumbers?.[slug];
  if (n === undefined) throw new ConfigError(`src/catalog/leagues/league-rules.ts: no draw number for ${slug}`);
  return n;
}

/** The dates a pairing's contest may be played on, inclusive: its `window`, else its `date` alone. */
export function pairingWindow(p: PairingConfig): { first: string; last: string } {
  return p.window ? { first: p.window.first, last: p.window.last } : { first: p.date, last: p.date };
}

/** true when a game dated `dateKey` (YYYY-MM-DD) falls inside the pairing's window. */
export function inPairingWindow(p: PairingConfig, dateKey: string): boolean {
  const w = pairingWindow(p);
  return dateKey >= w.first && dateKey <= w.last;
}

/** Every status the league's ladder can give, in ladder order, deduped. */
export function statusesOf(leagueId: LeagueId): readonly PlayoffStatus[] {
  return [...new Set(getLeague(leagueId).postseason.ladder.map((r) => r.status))];
}

/**
 * The first official league date of the league (min over its divisions): the date the home
 * PhaseLead and the /standings preseason notice both say league play starts.
 */
export function leaguePlayStarts(leagueId: LeagueId): string {
  return getLeague(leagueId)
    .divisions.map((d) => d.leaguePlay.first)
    .reduce((a, b) => (b < a ? b : a));
}

/** The last official league date of the league (max over its divisions). */
export function leaguePlayEnds(leagueId: LeagueId): string {
  return getLeague(leagueId)
    .divisions.map((d) => d.leaguePlay.last)
    .reduce((a, b) => (b > a ? b : a));
}

/** Union of every section's season window (the fetch season-window guard). */
export function seasonWindowBounds(): { start: string; end: string } {
  let start = SECTIONS[0].seasonWindow.start as string;
  let end = SECTIONS[0].seasonWindow.end as string;
  for (const s of SECTIONS) {
    if (s.seasonWindow.start < start) start = s.seasonWindow.start;
    if (s.seasonWindow.end > end) end = s.seasonWindow.end;
  }
  return { start, end };
}
