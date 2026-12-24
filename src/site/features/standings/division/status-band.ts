/**
 * The rungs of the league's postseason ladder (`statusesOf(league)`) that a table's teams stand on, and the heading and
 * link of the league's postseason. A league with no postseason has no rung, and a team with no reported results is on
 * none.
 */
import { ladderFor, statusesOf } from '../../../../catalog/leagues/league-rules';
import { outcomesFor, statusBadge, statusLegend } from '../../../../domain/standings/ladder';
import type { DivisionId } from '../../../../model/ids';
import type { StandingsRowData } from '../standings-table/types';
import type { LeagueConfig } from '../../../../catalog/leagues/config/shape';
import { postseasonHref } from '../../../../domain/postseason/postseason-kind';

export interface StatusGroup {
  /** The ladder's code (`statusBadge`): a word or letters — never a hue on its own (DESIGN §6.5). */
  badge: string;
  /**
   * The rung's verbatim legend from config (`statusLegend`): the place range and what the rung leads to
   * ("4th place — play-in Fri Oct 30 for the SCVAL 7th berth"), the consequence the chip beside it cannot say.
   */
  label: string;
}

/**
 * The postseason block's heading and link, from the league's postseason kind (no CCS for NCS or NS).
 * An unbracketed tournament (the EAL's Super Regional) has no bracket page: it links its card on /playoffs, as do the
 * two Southern California kinds (the Sunset's card, inside the Tournament of Champions section, names it as the
 * postseason; a San Diego league's card sits in the Section's block). A 'no-postseason' league has no rung, so its
 * heading is only the card's link words.
 */
export function postseasonLinks(league: LeagueConfig): { heading: string; href: string; linkText: string } {
  const ps = league.postseason;
  switch (ps.kind) {
    case 'league-tournament':
      return { heading: `${ps.name}, as things stand`, href: postseasonHref(league), linkText: 'Tournament bracket' };
    case 'unbracketed-tournament':
      return { heading: `${ps.name}, as things stand`, href: postseasonHref(league), linkText: 'Postseason' };
    case 'ccs-ladder':
      return { heading: 'CCS qualifying, as things stand', href: postseasonHref(league), linkText: 'Playoff picture' };
    case 'no-postseason':
      return { heading: 'Postseason', href: postseasonHref(league), linkText: 'Postseason' };
    case 'section-playoffs':
      return { heading: `${ps.name}: the league route, as things stand`, href: postseasonHref(league), linkText: ps.name };
  }
}

/**
 * The rungs of the division's ladder that hold a team, in the ladder's order. A level place spans as many finishing
 * slots as the tied group has teams, so it can hold two rungs at once; reading `playoffStatus` alone would make a rung
 * (the play-in, say) vanish. A league with no postseason has none (its card says why), and neither has a table whose
 * picture is not ready.
 */
export function statusGroupsOf(division: DivisionId, league: LeagueConfig, ranked: readonly StandingsRowData[], pictureReady: boolean): StatusGroup[] {
  if (league.postseason.kind === 'no-postseason' || !pictureReady) return [];
  const divisionStatuses = new Set(ladderFor(division).map((r) => r.status));
  return statusesOf(league.id)
    .filter((status) => divisionStatuses.has(status) && ranked.some((r) => outcomesFor(r.standing).includes(status)))
    .map((status) => ({ badge: statusBadge(division, status), label: statusLegend(division, status) }));
}
