/** A table's leaders in one line, for a link preview, a page description and the OG cards. */
import type { DivisionId, TeamSlug } from '../../../model/ids';
import type { Team } from '../../../model/team';

/** `Level on points at the top: Leigh & Branham` — the co-leaders line (label per docs/LEAGUE-RULES.md, "How the engine reads a tie" (item 7)). */
export function coLeadersLine(coLeaders: { label: string; teams: readonly Pick<Team, 'shortName'>[] } | null): string | null {
  if (!coLeaders || coLeaders.teams.length < 2) return null;
  return `${coLeaders.label}: ${coLeaders.teams.map((t) => t.shortName).join(' & ')}.`;
}

/** One table's leaders — what a link preview or a `<title>` can carry. */
export interface LeaderLine {
  division: DivisionId;
  /** Division heading, or null for a single-division league. */
  heading: string | null;
  /** `slug`: the team's page, for a caller that links the name (the /playoffs San Diego card). */
  /** `order`: the team's place in the table's order as copy prints it ('18 pts', or '.875' for a league ordered on its record). */
  teams: Array<{ name: string; record: string; pts: number; order?: string; slug?: TeamSlug }>;
  /** A tie at the top. */
  tiedAtTop: boolean;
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
