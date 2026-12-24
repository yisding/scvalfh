/**
 * Team slugs that changed, by the slug a team had and the one it has now. A team's pages are `/teams/<slug>` and
 * its OG image; an old slug's URLs are 308s to the new ones (next.config.ts `redirects()`, beside the renamed games'
 * from src/store/redirects/games.ts), so a link shared before the rename still lands.
 *
 * A game's page follows a rename on its own (its old slug is one of its `aliases`); a team's has nothing to carry
 * the old slug, so it is kept here.
 */

import type { GameRedirect } from './games';

export const RENAMED_TEAMS: Readonly<Record<string, string>> = {
  // The AAA's RASOTA team, published as The Academy's from 2026-12-07 (PR #307) until it was recast as Ruth Asawa
  // SOTA's the same day: src/catalog/schools/table/sfs.ts.
  'academy-sf': 'ruth-asawa-sota',
};

/**
 * The redirects for every renamed team that is a team of this build (`isTeam`): in a build without it, the new page
 * does not exist either, and the old URL stays a 404.
 */
export function renamedTeamRedirects(isTeam: (slug: string) => boolean): GameRedirect[] {
  return Object.entries(RENAMED_TEAMS)
    .filter(([, slug]) => isTeam(slug))
    .flatMap(([old, slug]) => [
      { source: `/teams/${old}`, destination: `/teams/${slug}`, permanent: true as const },
      { source: `/teams/${old}/opengraph-image`, destination: `/teams/${slug}/opengraph-image`, permanent: true as const },
    ]);
}
