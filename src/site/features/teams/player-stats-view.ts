/**
 * The team page's player stats section (DATA-SOURCES §1.1k), over data/<sport>/player-stats.json, for every team of
 * every league. What the section holds is its sport's (`Sport.stats.model`): stat-tables/goals.ts (scoring, more,
 * goalkeeping cards), stat-tables/basketball.ts and stat-tables/volleyball.ts (tables of one line per player). Each
 * player's row links to the roster row it joins.
 */

import { SPORT } from '../../../catalog/sports/current';
import { shortDate } from '../../../core/dates';
import type { TeamPlayerStats } from '../../../domain/players/player-stats-schema';
import { gamesSinceUpdate } from '../../../domain/players/stat-rates';
import type { Game } from '../../../model/game';
import type { TeamSlug } from '../../../model/ids';
import { getTeamPlayerStatsWithNotes } from '../../../store/players/player-stats';
import { getEnrichedTeamRoster } from '../../../store/players/rosters';
import { rosterEntries, type RosterEntry } from '../../shared/players/player-anchors';
import { BASKETBALL_LINE } from './stat-tables/basketball';
import { goalTables, type GoalTables, type NotedTeamStats } from './stat-tables/goals';
import { lineTables, showsDerived, type LineModel, type NamedStatTable, type PlayerLink } from './stat-tables/line-tables';
import { VOLLEYBALL_LINE } from './stat-tables/volleyball';

const VOLLEYBALL = SPORT.stats.model === 'volleyball';

/** The tables of a sport with one line per player, or null in a sport that counts goals. */
const LINE: LineModel | null = SPORT.stats.model === 'basketball' ? BASKETBALL_LINE : VOLLEYBALL ? VOLLEYBALL_LINE : null;

export interface PlayerStatsView extends GoalTables {
  teamName: string;
  status: TeamPlayerStats['status'];
  /** MaxPreps' human-facing stats page for the team. */
  statsUrl: string | null;
  /** "Thu Oct 1": the day MaxPreps says the stats were last entered. */
  updated: string | null;
  /** Final games played after that day: the totals do not include them yet. */
  gamesSince: number;
  /** The tables of a sport with one line per player, in order; absent where the goal tables are the section. */
  tables?: NamedStatTable[];
  /** Some table shows a figure this site works out from the entered totals (a rate, a percentage). */
  showsDerived?: boolean;
  /** Some of a game's stats are another game's and off the season, so a rate of one is over a game fewer. */
  leavesGameOut?: boolean;
  /** The derived rates are per set played (volleyball), not per game: the legend says which. */
  ratesPerSet?: boolean;
}

/** The goal tables of a sport that has none. */
const NO_GOAL_TABLES: GoalTables = {
  scoring: null,
  more: null,
  goalies: [],
  showsPoints: false,
  showsSavePercent: false,
  notedGames: [],
  goalkeepingEntered: false,
};

/**
 * `#player-jane-doe`, the row's facts and its shown name, for a line whose athleteId joins a roster row
 * (src/site/shared/players/player-anchors.ts).
 */
function rosterLink(roster: ReadonlyMap<string, RosterEntry>): PlayerLink {
  return (p) => {
    const entry = p.athleteId === null ? undefined : roster.get(p.athleteId);
    return entry === undefined ? {} : { href: `#${entry.anchor}`, facts: entry.facts, name: entry.shownName };
  };
}

/** The team's roster rows, from the merged roster the team page's roster section prints. */
function teamRoster(slug: TeamSlug): ReadonlyMap<string, RosterEntry> {
  return rosterEntries(getEnrichedTeamRoster(slug)?.players ?? []);
}

/**
 * The player stats section for any registry team, in every league. null only for a slug
 * data/<sport>/player-stats.json does not hold (not a registry team). A team whose coach enters no stats
 * still gets a view, with no tables, and the section says so (status 'none'); one no run has
 * covered yet has status 'pending' and says that instead; one whose fetch failed with nothing to
 * fall back on has status 'error'. Never throws for a registry slug.
 *
 * @param games the team's league and non-league contests, to count finals played after MaxPreps'
 *   last stats update.
 * @param team the team's stats; defaults to the store's with the team's game notes
 *   added (src/domain/players/note-stats.ts). Tests pass a fixture build, since the committed file moves with
 *   every refresh. A team without `noteCredits` is shown as MaxPreps has it.
 * @param roster the team's varsity roster rows by athleteId, each row's anchor and grade and position
 *   (src/site/shared/players/player-anchors.ts); a line it does not join gets neither a link nor facts.
 */
export function buildPlayerStatsView(
  slug: TeamSlug,
  games: readonly Game[] = [],
  team: NotedTeamStats | undefined = getTeamPlayerStatsWithNotes(slug),
  roster: ReadonlyMap<string, RosterEntry> = teamRoster(slug),
): PlayerStatsView | null {
  if (!team) return null;
  const link = rosterLink(roster);
  const updatedDay = team.lastUpdated?.slice(0, 10) ?? null;
  const head = {
    teamName: team.name,
    status: team.status,
    statsUrl: team.statsUrl,
    updated: updatedDay ? shortDate(updatedDay) : null,
    gamesSince: gamesSinceUpdate(team.lastUpdated, games),
  };
  if (LINE === null) return { ...head, ...goalTables(team, link) };
  const tables = lineTables(team, LINE, link);
  return {
    ...head,
    ...NO_GOAL_TABLES,
    tables,
    showsDerived: showsDerived(tables, LINE),
    ...(team.games?.some((g) => g.uncounted) ? { leavesGameOut: true } : {}),
    ...(VOLLEYBALL ? { ratesPerSet: true } : {}),
  };
}
