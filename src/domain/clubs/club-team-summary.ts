/**
 * The summary above a school's roster footnote: its players by club and team (DESIGN §17.8). It counts the rows' own
 * club lines and team links, as the page draws them, not the join again, so its counts equal the links by construction.
 *
 *  - A player is counted once on every line she is on: a player on two teams is on both lines, and one with two ties to
 *    one team is one player on it.
 *  - A tie with a team link counts whatever its status. The season heads the group ("2025-26 teams"), so a player of
 *    last season's team is never put on this season's.
 *  - A tie with no team link is counted under "Clubs with no team page", and only while it is current: an earlier club
 *    says nothing about where she plays now. The heading says what is true of every player under it. "No team named"
 *    would not be: such a tie may name a team in words, or cite a roster of a season with no file.
 *  - Groups run newest season first, clubs last; lines by count, most first, then by name.
 *  - It prints nothing when no row has a team link: a summary of clubs alone repeats the club lines.
 *
 * It gives a team's name and count only, so nothing of a round whose results are not public can be read from it.
 */

/** A club team a roster row links, as the join and the event file give it. */
export interface ClubTeamRef {
  /** The season's years: '2025-26'. */
  season: string;
  /** The team's slug in the event file (its page: `/clubs/<club>/<season>/<slug>`). */
  teamSlug: string;
  /** The team's name as its page titles it (with its code when a club-mate of the season has the same name). */
  name: string;
  /** `/clubs/<club>/<season>/<slug>` */
  href: string;
}

/** What the summary reads of a roster row's club line. */
export interface SummaryRow {
  key: string;
  clubs: ReadonlyArray<{
    status: 'current' | 'past' | 'unknown';
    clubs: ReadonlyArray<{ slug: string; name: string; href: string; teamLinks?: readonly ClubTeamRef[] }>;
  }>;
}

export interface SummaryLine {
  /** The team's page, or the club's for a "Clubs with no team page" line. */
  href: string;
  /**
   * The team's name as its page titles it (`ClubTeamRef.name`), or the club's name on a "Clubs with no team page" line.
   */
  label: string;
  /** How many of the roster's players are on it. */
  count: number;
  /** Their rows' keys, in the order the rows are given. */
  rows: readonly string[];
}

export interface SummaryGroup {
  /** 'teams-2025-26' or 'no-team-page': an anchor-safe id. */
  id: string;
  /** '2025-26 teams', 'Clubs with no team page'. */
  heading: string;
  /** The season's years, or null for 'Clubs with no team page'. */
  season: string | null;
  lines: readonly SummaryLine[];
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** The roster's players by club team, or null when no row has a link to a team. */
export function summarizeClubTeams(rows: readonly SummaryRow[]): SummaryGroup[] | null {
  type Draft = { season: string | null; name: string; href: string; rows: string[] };
  const drafts = new Map<string, Draft>();
  const add = (id: string, make: () => Omit<Draft, 'rows'>, rowKey: string) => {
    const d = drafts.get(id) ?? { ...make(), rows: [] };
    drafts.set(id, d);
    if (!d.rows.includes(rowKey)) d.rows.push(rowKey);
  };

  for (const row of rows) {
    for (const group of row.clubs) {
      for (const club of group.clubs) {
        if (club.teamLinks !== undefined && club.teamLinks.length > 0) {
          for (const t of club.teamLinks) {
            add(`${t.season}\n${t.href}`, () => ({ season: t.season, name: t.name, href: t.href }), row.key);
          }
        } else if (group.status === 'current') {
          add(`\n${club.slug}`, () => ({ season: null, name: club.name, href: club.href }), row.key);
        }
      }
    }
  }
  if (![...drafts.values()].some((d) => d.season !== null)) return null;

  const seasons = [...new Set([...drafts.values()].map((d) => d.season))].sort((a, b) => (a === null ? 1 : b === null ? -1 : compare(b, a)));
  return seasons.map((season): SummaryGroup => {
    const mine = [...drafts.values()].filter((d) => d.season === season);
    const lines = mine
      .map((d): SummaryLine => ({ href: d.href, label: d.name, count: d.rows.length, rows: d.rows }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label) || compare(a.href, b.href));
    return season === null
      ? { id: 'no-team-page', heading: 'Clubs with no team page', season: null, lines }
      : { id: `teams-${season}`, heading: `${season} teams`, season, lines };
  });
}
