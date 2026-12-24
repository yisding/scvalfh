/**
 * The band under a full table that groups the teams by the league's postseason ladder (`statusesOf(league)`), and why a
 * line of it is not settled. A league with no postseason draws none, and a team with no reported results is in no group.
 */
import { ordinal } from '../../../../core/words';
import { ladderFor, statusesOf } from '../../../../catalog/leagues/league-rules';
import { outcomesFor, playoffOutcomeLabel, statusBadge, statusLegend } from '../../../../domain/standings/ladder';
import type { DivisionId } from '../../../../model/ids';
import type { StandingsRowData } from '../standings-table/types';
import type { LeagueConfig } from '../../../../catalog/leagues/config/shape';
import { postseasonHref } from '../../../../domain/postseason/postseason-kind';
import type { TeamSlug } from '../../../../model/ids';
import type { PlayoffStatus } from '../../../../model/standings';

export interface StatusTeam {
  slug: TeamSlug;
  name: string;
  place: number;
  /** Level with another team, so the marker is "T-5th" and the line is unsettled. */
  shared: boolean;
}

export interface StatusGroup {
  status: PlayoffStatus;
  /** The ladder's code (`statusBadge`): a word or letters — never a hue on its own (DESIGN §6.5). */
  badge: string;
  /**
   * The status in words: the ladder rung's own label (`playoffOutcomeLabel`) — "Automatic
   * qualifier", "Play-in game Oct 30", "Semifinal bye", "MCAL tournament" — the same phrases
   * /playoffs prints, never a code like "AQ" a reader has to decode. The status band's chip.
   */
  statusText: string;
  /**
   * The rung's verbatim legend from config (`statusLegend`, SPEC §5.7 / §10.3): the place range
   * and what the rung leads to ("4th place — play-in Fri Oct 30 for the SCVAL 7th berth"), the
   * consequence the chip beside it cannot say.
   */
  label: string;
  teams: StatusTeam[];
}

/**
 * The postseason block's heading and link, from the league's postseason kind (no CCS for NCS or NS).
 * An unbracketed tournament (the EAL's Super Regional) has no bracket page: it links its card on
 * /playoffs, as do the two Southern California kinds (the Sunset's card, inside the Tournament of Champions section, names it as the postseason; a
 * San Diego league's card sits in the Section's block). A 'no-postseason' league draws no band, so its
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
 * The teams of each rung of the division's ladder, in the ladder's order. A level place spans as many finishing
 * slots as the tied group has teams, so it can hold two rungs at once; grouping on `playoffStatus` alone would
 * make a rung (the play-in, say) vanish. A league with no postseason draws no band (its card says why), and
 * neither does a table whose picture is not ready, so both group nothing.
 */
export function statusGroupsOf(division: DivisionId, league: LeagueConfig, ranked: readonly StandingsRowData[], pictureReady: boolean): StatusGroup[] {
  if (league.postseason.kind === 'no-postseason' || !pictureReady) return [];
  const divisionStatuses = new Set(ladderFor(division).map((r) => r.status));
  const groups: StatusGroup[] = [];
  for (const status of statusesOf(league.id)) {
    if (!divisionStatuses.has(status)) continue;
    const teams = ranked
      .filter((r) => outcomesFor(r.standing).includes(status))
      .map((r) => ({
        slug: r.team.slug,
        name: r.team.shortName,
        place: r.standing.computed.place,
        shared: r.standing.tiebreak.shared,
      }));
    if (teams.length > 0) {
      groups.push({
        status,
        badge: statusBadge(division, status),
        statusText: playoffOutcomeLabel(division, [status]),
        label: statusLegend(division, status),
        teams,
      });
    }
  }
  return groups;
}

/** Why a ladder line is not settled: only a shared place that STRADDLES two rungs leaves one so. */
export function statusCaveatOf(league: LeagueConfig, ranked: readonly StandingsRowData[], pictureReady: boolean): string | null {
  if (!pictureReady) return null;
  const contested = [
    ...new Set(
      ranked
        .filter((r) => r.standing.tiebreak.shared && outcomesFor(r.standing).length > 1)
        .map((r) => r.standing.computed.place),
    ),
  ].sort((a, b) => a - b);
  if (contested.length === 0) return null;
  const levels = contested
    .map((place) => `${ranked.filter((r) => r.standing.computed.place === place).length} teams are level on ${ordinal(place)}`)
    .join(' and ');
  const suffix = league.rules.unresolvedSuffix;
  return (
    `${levels}, so this line is not settled here${suffix ? ` ${suffix}` : ''}. ` +
    'A level place spans every slot it covers, so a team can appear under two markers above.'
  );
}
