/**
 * src/store/redirects/jv-games.ts, for the games a school's freshman team played that MaxPreps files as its JV's
 * (src/domain/levels/jv-corrections.ts): the address that named the school leads to the page that names the "Non-JV
 * team". Each build is imported with its own SCVAL_SPORT.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SportId } from '../../../src/catalog/sports/current';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe.each([
  ['field-hockey', 5],
  ['soccer', 2],
] as const satisfies ReadonlyArray<readonly [SportId, number]>)('the %s games of a freshman team', (sport, count) => {
  it('lead from the address with the school’s name to the page of the same game', async () => {
    vi.stubEnv('SCVAL_SPORT', sport);
    vi.resetModules();
    const { RENAMED_JV_GAMES, renamedJvGameRedirects } = await import('../../../src/store/redirects/jv-games');
    const renamed = Object.entries(RENAMED_JV_GAMES).filter(([, slug]) => slug.includes('non-jv-team'));
    expect(renamed).toHaveLength(count);
    for (const [old, slug] of renamed) {
      // The day and the other school stay; only one side's name changes.
      const [away, home] = old.slice(11).split('-at-');
      expect([`${old.slice(0, 11)}non-jv-team-at-${home}`, `${old.slice(0, 11)}${away}-at-non-jv-team`]).toContain(slug);
    }
    const slugs = new Set(renamed.map(([, slug]) => slug));
    expect(renamedJvGameRedirects((slug) => slugs.has(slug))).toContainEqual({
      source: `/jv/game/${renamed[0][0]}`,
      destination: `/jv/game/${renamed[0][1]}`,
      permanent: true,
    });
  });
});
