/**
 * The grouping of a club page's players by club team. One rule for every build, so a reader can predict it: grouped
 * when at least two thirds of the players are on a team, listed under the club otherwise; teams oldest first; a player
 * on no team follows (docs/design/club-season-plan.md, "One club page, and what the other sports get").
 *
 *  - A row is on a team when the team's list holds its key. A row on two teams (last season's and this season's) is on
 *    both, and a listed row that is not the club's counts for nothing here.
 *  - The share is counted over the rows whose tie is current, or over every row when none is.
 *
 * It takes keys and lists, not a data file, so any build can feed it its own teams: volleyball's are the NCVA league's
 * (`teamSeasonPlayers`, src/site/features/club-season/league/team-players.ts). Only a build whose `clubTeamGroups`
 * switch is on calls it (src/catalog/sports/features.ts).
 */

/** A row the club page lists: its key, and its tie's status. */
export interface GroupingTie {
  key: string;
  status: 'current' | 'past' | 'unknown';
}

/** A team of the club, with the keys of the rows its own list holds, in that list's order. */
export interface GroupingTeam {
  key: string;
  /** The oldest age the team plays in (16 for a 16s team, 18 for "18/17"), or null when none is known: last. */
  age: number | null;
  members: readonly string[];
}

export interface TeamGrouping {
  /** Whether the page groups its players by team: two thirds of the counted rows are on a team. */
  grouped: boolean;
  /** The teams, oldest first, each with its list as given. */
  teams: readonly GroupingTeam[];
  /** The keys the page lists under the club, with no team: the rows on no team when grouped, every row otherwise. */
  rest: readonly string[];
  /** The rows counted (current ties, or all when none is current) and how many of them are on a team. */
  counted: number;
  onTeam: number;
}

/** Group a club's listed rows by the teams that list them. */
export function groupByTeam(ties: readonly GroupingTie[], teams: readonly GroupingTeam[]): TeamGrouping {
  const listed = new Set(teams.flatMap((t) => t.members));
  const current = ties.filter((t) => t.status === 'current');
  const counted = current.length > 0 ? current : ties;
  const onTeam = counted.filter((t) => listed.has(t.key)).length;
  const grouped = counted.length > 0 && onTeam * 3 >= counted.length * 2;
  const order = new Map(teams.map((t, i) => [t, i] as const));
  return {
    grouped,
    teams: [...teams].sort((a, b) => (b.age ?? -1) - (a.age ?? -1) || order.get(a)! - order.get(b)!),
    rest: ties.filter((t) => !grouped || !listed.has(t.key)).map((t) => t.key),
    counted: counted.length,
    onTeam,
  };
}
