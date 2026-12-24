/** src/store/redirects/teams.ts: a renamed team's old URLs lead to its new ones, in a build that has the team. */
import { describe, expect, it } from 'vitest';

import { SCHOOLS } from '../../../src/catalog/schools/table';
import { RENAMED_TEAMS, renamedTeamRedirects } from '../../../src/store/redirects/teams';

describe('src/store/redirects/teams.ts', () => {
  it('names an old slug no school has and a new one a school has', () => {
    const slugs = new Set(SCHOOLS.map((s) => s.slug));
    for (const [old, slug] of Object.entries(RENAMED_TEAMS)) {
      expect(slugs.has(old), `${old} is a school's slug again`).toBe(false);
      expect(slugs.has(slug), `${slug} is no school's slug`).toBe(true);
    }
  });

  it('redirects a renamed team and its card, only in a build that has it', () => {
    expect(renamedTeamRedirects((slug) => slug === 'ruth-asawa-sota')).toEqual([
      { source: '/teams/academy-sf', destination: '/teams/ruth-asawa-sota', permanent: true },
      { source: '/teams/academy-sf/opengraph-image', destination: '/teams/ruth-asawa-sota/opengraph-image', permanent: true },
    ]);
    expect(renamedTeamRedirects(() => false)).toEqual([]);
  });
});
