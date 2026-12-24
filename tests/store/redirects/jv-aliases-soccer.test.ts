/**
 * src/store/redirects/jv-games.ts in the soccer build: Santa Catalina's eight JV games, filed as York's until 2026-12-13 (York
 * plays Santa Catalina's PCAL JV games in field hockey only, src/domain/levels/jv-teams.ts), lead from York's addresses to the
 * pages that name Santa Catalina. This file sets the switch before importing anything that reads it.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';

type Modules = {
  aliases: typeof import('../../../src/store/redirects/jv-games');
  jv: typeof import('../../../src/store/levels/jv');
  teams: typeof import('../../../src/domain/levels/jv-teams');
};
let m: Modules;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'soccer');
  vi.resetModules();
  m = { aliases: await import('../../../src/store/redirects/jv-games'), jv: await import('../../../src/store/levels/jv'), teams: await import('../../../src/domain/levels/jv-teams') };
});

describe('Santa Catalina’s JV games in the soccer build', () => {
  it('are its own: no team plays its JV slot, and no JV game names York in its place', () => {
    expect(m.teams.JV_OUTSIDE_TEAMS).toEqual({});
    expect(m.teams.jvSlotTeamFor('santa-catalina')).toBeUndefined();
    const own = m.jv.getJvGames().filter((g) => g.home.slug === 'santa-catalina' || g.away.slug === 'santa-catalina');
    expect(own.length).toBeGreaterThanOrEqual(8);
    expect(m.jv.getJvGames().filter((g) => g.home.slug === null && g.home.name === 'York')).toEqual([]);
    expect(m.jv.getJvGames().filter((g) => g.away.slug === null && g.away.name === 'York')).toEqual([]);
  });

  it('lead from each York address to the Santa Catalina page of the same contest', () => {
    const entries = Object.entries(m.aliases.RENAMED_JV_GAMES).filter(([old]) => /-york(-|$)/.test(old));
    expect(entries).toHaveLength(8);
    for (const [old, slug] of entries) {
      expect(slug).toBe(old.replace(/york/, 'santa-catalina'));
      expect(m.jv.getJvGameBySlug(slug), `${slug} is no JV page`).toBeDefined();
      expect(m.jv.getJvGameBySlug(old), `${old} is a JV page again`).toBeUndefined();
    }
    const isJvGame = (slug: string) => m.jv.getJvGameBySlug(slug) !== undefined;
    expect(m.aliases.renamedJvGameRedirects(isJvGame)).toContainEqual({
      source: '/jv/game/2026-12-01-york-at-gonzales',
      destination: '/jv/game/2026-12-01-santa-catalina-at-gonzales',
      permanent: true,
    });
  });
});
