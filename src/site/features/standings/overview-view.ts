/**
 * The /standings overview (SPEC §10.0, §10.3): the section → league → division outline and each division's compact table.
 * Pure: it takes the snapshot's records in and returns strings and rows.
 */
import { standingsRows } from './standings-rows';
import { divisionHeading, getDivision, getLeague, leagueHeading, sectionOf } from '../../../catalog/leagues/leagues';
import { shortDate } from '../../../core/dates';
import type { DivisionId, LeagueId } from '../../../model/ids';
import type { Standing } from '../../../model/standings';
import type { Team } from '../../../model/team';
import type { StandingsRowData } from './standings-table/types';

export interface OverviewDivision {
  division: DivisionId;
  /** Division heading (h4) — null for a single-division league, which has no sub-header. */
  heading: string | null;
  /**
   * The division block's id: the division id, unless it equals the league id (PCAL, EAL), where the
   * league's heading carries it — ONE element per id. It sits on the block, not the h4, because a
   * single-division league (MCAL: `#marin-county`) has no h4.
   */
  anchorId: string | null;
  rows: StandingsRowData[];
  /** The labelled rule in the compact table; null when the division draws none (EAL). */
  ladderLine: { after: number; label: string } | null;
  /** `Full <division heading ?? SHORT> table`; no page prints it since the 2026-11-12 refresh. */
  fullLabel: string;
  /** `/standings/<league>#<division>` */
  fullHref: string;
  caption: string;
}

export interface OverviewLeague {
  id: LeagueId;
  /** `SCVAL — Santa Clara Valley Athletic League` */
  title: string;
  shortName: string;
  /** `LeagueConfig.membershipNote`: printed under the league's heading when its schools are not all in its section. */
  membershipNote: string | null;
  divisions: OverviewDivision[];
}

export interface OverviewSection {
  id: string;
  /** `Central Coast Section` / `North Coast Section` / `Northern Section` */
  name: string;
  leagues: OverviewLeague[];
}

export function buildOverviewDivision(input: {
  division: DivisionId;
  standings: readonly Standing[];
  teams: readonly Team[];
  throughDate: string | null;
  /** src/store/season/postseason.ts `isPlayoffPictureReady(league)`: false draws no ladder line (DivisionViewInput.pictureReady). Default true. */
  pictureReady?: boolean;
}): OverviewDivision {
  const config = getDivision(input.division);
  const league = getLeague(config.leagueId);
  const heading = divisionHeading(input.division);
  const through = input.throughDate ? `, through ${shortDate(input.throughDate)}` : '';
  return {
    division: input.division,
    heading,
    anchorId: config.id === league.id ? null : config.id,
    rows: standingsRows(input.standings, input.teams),
    ladderLine: (input.pictureReady ?? true) ? config.ladderLine : null,
    fullLabel: `Full ${heading ?? league.shortName} table`,
    fullHref: `/standings/${league.id}#${config.id}`,
    caption: `${heading ? `${league.shortName} ${heading}` : league.shortName} standings, league games only${through}.`,
  };
}

/** The section → league → division outline, config order (SPEC §10.0 heading outline). */
export function overviewOutline(
  leagueIds: readonly LeagueId[],
  divisionOf: (division: DivisionId) => OverviewDivision,
): OverviewSection[] {
  const sections: OverviewSection[] = [];
  for (const id of leagueIds) {
    const league = getLeague(id);
    const section = sectionOf(id);
    let group = sections.find((s) => s.id === section.id);
    if (!group) {
      group = { id: section.id, name: section.name, leagues: [] };
      sections.push(group);
    }
    group.leagues.push({
      id,
      title: leagueHeading(id),
      shortName: league.shortName,
      membershipNote: league.membershipNote,
      divisions: league.divisions.map((d) => divisionOf(d.id)),
    });
  }
  return sections;
}
