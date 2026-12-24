/** A table's leaders in one line, for a link preview, a page description and the OG cards. */
import type { TeamSlug } from '../../../model/ids';

/** One table's leaders — what a link preview or a `<title>` can carry. */
export interface LeaderLine {
  /** Division heading, or null for a single-division league. */
  heading: string | null;
  /**
   * `order`: the team's place in the table's order as copy prints it ('18 pts', or '.875' for a league ordered on its
   * record). `slug`: the team's page, for a caller that links the name (the /playoffs San Diego card).
   */
  teams: Array<{ name: string; pts: number; order?: string; slug?: TeamSlug }>;
}

/**
 * One league's leaders as a single OG / metadata clause: `De Anza: St. Ignatius 18 pts
 * · El Camino: Los Gatos 21 pts`; co-leaders at most two names joined with " & ", then ` +<n>`;
 * `No league results yet` before any result. The one builder of this row for both OG cards (the
 * root card, app/opengraph-image.tsx, and the /standings card) and the standings metadata.
 */
export function leaderClause(lines: readonly LeaderLine[]): string {
  if (lines.every((line) => line.teams.length === 0)) return 'No league results yet';
  return lines
    .map((line) => {
      const names =
        line.teams.length === 0
          ? 'no results yet'
          : `${line.teams
              .slice(0, 2)
              .map((t) => t.name)
              .join(' & ')}${line.teams.length > 2 ? ` +${line.teams.length - 2}` : ''} ${line.teams[0].order ?? `${line.teams[0].pts} pts`}`;
      return line.heading ? `${line.heading}: ${names}` : names;
    })
    .join(' · ');
}
