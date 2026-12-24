/**
 * The sentences a league's health gives when its official schedule could not be used as it is. They are published in
 * the snapshot, so a change here is a change to the data.
 */

import type { LeagueConfig } from '../../../../catalog/leagues/config/shape';
import { divisionHeading } from '../../../../catalog/leagues/league-names';
import type { DocumentDivision } from '../../../../catalog/leagues/official-documents';

/** `The official BVAL schedule file failed validation; …`: a degraded league's (DATA-SOURCES §3.1, "Degraded mode"). */
export function validationReason(league: LeagueConfig): string {
  return `The official ${league.shortName} schedule file failed validation; league games are identified by MaxPreps' league flag this run.`;
}

/** The run.ts fallback's reason when the official step itself failed (threw) this run. */
export function notAppliedReason(league: LeagueConfig): string {
  return `The official ${league.shortName} schedule could not be applied this run; league games are identified by MaxPreps' league flag this run.`;
}

/** `BVAL revised the Mt. Hamilton schedule after our copy (revised 9/20/26); official dates may be out of date.` */
export function revisionReason(division: DocumentDivision, league: LeagueConfig): string {
  const heading = divisionHeading(division.id);
  const what = heading === null ? 'its schedule' : `the ${heading} schedule`;
  const when = division.official.revisedOn ? ` (revised ${division.official.revisedOn})` : '';
  return `${league.shortName} revised ${what} after our copy${when}; official dates may be out of date.`;
}

/** `MCAL posted a schedule change after our copy; official dates may be out of date.` */
export function changesReason(league: LeagueConfig): string {
  return `${league.shortName} posted a schedule change after our copy; official dates may be out of date.`;
}
