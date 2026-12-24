import type { DivisionId, TeamSlug } from '../../model/ids';

/**
 * THE OfficialFixture id rule (src/model/game.ts):
 * `${division}:${dateKey}:${awaySlug ?? awayName}@${homeSlug ?? homeName}`.
 */
export function officialFixtureId(
  division: DivisionId,
  dateKey: string,
  away: { slug: TeamSlug | null; name: string },
  home: { slug: TeamSlug | null; name: string },
): string {
  return `${division}:${dateKey}:${away.slug ?? away.name}@${home.slug ?? home.name}`;
}
