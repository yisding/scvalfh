/**
 * A side named in a sentence: a registry team renders by its short name; anyone else is a name and
 * nothing else. The day page's moved-game note (src/site/features/schedule/ScoresRegionBlock.tsx) and lines
 * (src/site/features/schedule/day-summary.ts) and the JV tables' uncounted-game note and absent schools
 * (src/site/features/levels/jv-standings-view.ts) share it. Server-only: it reads the registry.
 */

import { getTeamBySlug } from '../../catalog/teams/teams';
import type { TeamSlug } from '../../model/ids';

export function shortNameOf(slug: TeamSlug | null, fallback: string): string {
  const team = slug ? getTeamBySlug(slug) : undefined;
  return team ? team.shortName : fallback;
}
