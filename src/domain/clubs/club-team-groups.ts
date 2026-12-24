/**
 * The grouping of a club page's players by club team (docs/MULTI-SPORT.md, "Club volleyball on the volleyball build",
 * "One club page, and what the other sports get": "One rule for every build, so a reader can predict it: a club's
 * players are grouped by team when at least two thirds of them have one, and listed as now otherwise; teams run oldest
 * first; a player with no team follows under 'No team named'"). Item 6 of "Ready to build".
 *
 * A pure function of what the caller hands it, with no data file and no event file: the club's listed ties (one per
 * row the page lists, by the row's key and the tie's status) and the club's teams, each with the keys of the rows its
 * own list holds. So any build can feed it its own teams: volleyball's are the NCVA league's (a team's list is
 * `teamSeasonPlayers`, src/site/features/club-season/league/team-players.ts, the list its season page prints), and soccer and basketball
 * will feed theirs in a pull request of their own. Only a build whose `clubTeamGroups` switch is on calls it
 * (src/catalog/sports/current.ts).
 *
 * The rule, exactly:
 *   - a row is on a team when a team's list holds its key; a row on two teams (last season's and this season's) is on
 *     both, and a team may list rows that are not the club's (a row whose listing names another club), which count for
 *     nothing here;
 *   - the share is counted over the rows whose tie is current (a past or unknown tie is not on a team this season), or
 *     over every row when none is current: grouped when the rows on a team are at least two thirds of them;
 *   - grouped, `rest` is the rows on no team, in the order given (the page lists them as it lists every row, under the
 *     club); not grouped, `rest` is every row, in the order given, and the page lists them as before;
 *   - teams run oldest first (a greater `age` first, none last), then in the order given; each keeps its list's order.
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

/** Group a club's listed rows by the teams that list them (the header comment's rule). */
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
