/**
 * Questions a step asks of the previous snapshot about its run, not its games: a league's or a division's health,
 * whether there is anything to carry for a league, when a source was last fresh, and the "shown as of" stamps the
 * reasons print.
 */

import { shortDate, timeOfDay, toLocalTimestamp } from '../../core/dates';
import type { DivisionId, LeagueId } from '../../model/ids';
import type { DivisionHealth, LeagueHealth, SourceStatus } from '../../model/run-report';
import type { Snapshot } from '../../model/snapshot';

/** 'Tue Sep 29, 7:02 AM' (Pacific) for an ISO UTC stamp — the "shown as of" stamp in reasons. */
export function asOfStamp(iso: string): string {
  const local = toLocalTimestamp(iso);
  return `${shortDate(local)}, ${timeOfDay(local)}`;
}

/** 'Tue Sep 29' (Pacific) for an ISO UTC stamp. */
export function asOfDay(iso: string): string {
  return shortDate(toLocalTimestamp(iso));
}

export function previousLeagueHealth(previous: Snapshot | null, leagueId: LeagueId): LeagueHealth | null {
  return previous?.leagueHealth.find((h) => h.leagueId === leagueId) ?? null;
}

export function previousDivisionHealth(previous: Snapshot | null, division: DivisionId): DivisionHealth | null {
  for (const h of previous?.leagueHealth ?? []) {
    const d = h.divisions.find((x) => x.divisionId === division);
    if (d) return d;
  }
  return null;
}

/**
 * The previous snapshot holds this league's data: it has a health row whose `lastFreshAt` is set
 * (the league was fresh or partial in some earlier run, and a frozen run carries those rows). A row
 * whose `lastFreshAt` is null holds nothing to carry: the row a league gains on load when the file predates it
 * (the EAL in a pre-EAL file, src/domain/snapshot/snapshot-migrate.ts addConfiguredLeagues), or a league no run has read yet.
 */
export function hasPreviousData(previous: Snapshot | null, leagueId: LeagueId): boolean {
  return previousLeagueHealth(previous, leagueId)?.lastFreshAt != null;
}

/**
 * The "shown as of" stamp of a league's previous data (asOfStamp of its lastFreshAt), or null when the
 * previous snapshot holds nothing to carry for it (hasPreviousData).
 */
export function lastFreshStamp(previous: Snapshot | null, leagueId: LeagueId): string | null {
  const lastFresh = previousLeagueHealth(previous, leagueId)?.lastFreshAt ?? null;
  return lastFresh === null ? null : asOfStamp(lastFresh);
}

/** When a carried source's data was last fresh: the previous row's own stamp, else the previous run's. */
export function carriedFromOf(previous: Snapshot | null, pick: (row: SourceStatus) => boolean): string | undefined {
  if (!previous) return undefined;
  const prev = previous.sources.find(pick);
  if (prev?.status === 'ok') return prev.fetchedAt;
  if (prev?.carriedFrom) return prev.carriedFrom;
  return previous.fetchedAt;
}
