/**
 * The per-kind facts every view re-derived from a league's postseason kind: where its postseason lives on
 * /playoffs, and where its final is. Pure and config-only (no snapshot), so the standings, home and team views share
 * one answer; each view keeps its own headings and link words.
 */

import type { LeagueConfig } from '../../catalog/leagues/config/shape';

/**
 * A league tournament has a bracket page of its own (`/playoffs/<league>`); every other kind (the CCS ladder,
 * an unbracketed tournament, the section's playoffs, no postseason at all) is a card on /playoffs (`#<league>`).
 */
export function postseasonHref(league: LeagueConfig): string {
  return league.postseason.kind === 'league-tournament' ? `/playoffs/${league.id}` : `/playoffs#${league.id}`;
}

/**
 * A CCS-ladder league's pairing cards on /playoffs (`#<league>-pairings`), where the team pages' postseason link lands.
 */
export function pairingsHref(leagueId: string): string {
  return `/playoffs#${leagueId}-pairings`;
}

/**
 * Where a league tournament's final is played, as the words after a date: ' at Redwood' for a fixed site (MCAL), or
 * ' (site to be set)' where the league has published none (the VAL's "TBD Field").
 */
export function atFinalSite(ps: Extract<LeagueConfig['postseason'], { kind: 'league-tournament' }>): string {
  return ps.finalSite === null ? ' (site to be set)' : ` at ${ps.finalSite.label}`;
}
