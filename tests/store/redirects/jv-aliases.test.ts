/**
 * src/store/redirects/jv-games.ts: a renamed JV game's old address leads to the page of that contest now, in the volleyball
 * build (soccer's are tests/store/redirects/jv-aliases-soccer.test.ts). Like tests/catalog/sports/volleyball.test.ts, this file sets the switch before
 * importing anything that reads it.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';

type Modules = {
  aliases: typeof import('../../../src/store/redirects/jv-games');
  jv: typeof import('../../../src/store/levels/jv');
};
let m: Modules;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'volleyball');
  vi.resetModules();
  m = { aliases: await import('../../../src/store/redirects/jv-games'), jv: await import('../../../src/store/levels/jv') };
});

/** The addresses of rows no longer listed: each leads to another day's match of the same two schools. */
const LEFT_OUT = [
  '2026-09-15-gunderson-at-live-oak',
  '2026-09-23-lynbrook-at-saratoga',
  '2026-10-22-kings-academy-at-notre-dame-belmont',
  '2026-10-22-willow-glen-at-live-oak',
];

describe('src/store/redirects/jv-games.ts, the volleyball build', () => {
  it('leads each old address to a JV page, never from one', () => {
    const entries = Object.entries(m.aliases.RENAMED_JV_GAMES);
    expect(entries).toHaveLength(45 + LEFT_OUT.length);
    for (const [old, slug] of entries) {
      expect(m.jv.getJvGameBySlug(slug), `${slug} is no JV page`).toBeDefined();
      expect(m.jv.getJvGameBySlug(old), `${old} is a JV page again`).toBeUndefined();
      // A rename keeps the date: the same contest, under the registry's names.
      if (!LEFT_OUT.includes(old)) expect(slug.slice(0, 10)).toBe(old.slice(0, 10));
    }
  });

  it('leads the address of a row no longer listed to a JV match of the same two schools', () => {
    const pair = (slug: string) => slug.slice(11).split('-at-').sort();
    for (const old of LEFT_OUT) expect(pair(m.aliases.RENAMED_JV_GAMES[old]), old).toEqual(pair(old));
  });

  it('redirects a renamed JV game and its card, only where the new page exists', () => {
    const isJvGame = (slug: string) => m.jv.getJvGameBySlug(slug) !== undefined;
    const redirects = m.aliases.renamedJvGameRedirects(isJvGame);
    expect(redirects).toHaveLength(2 * (45 + LEFT_OUT.length));
    expect(redirects).toContainEqual({
      source: '/jv/game/2026-08-27-mt-pleasant-at-kipp-san-jose-collegiate',
      destination: '/jv/game/2026-08-27-mt-pleasant-at-kipp-san-jose',
      permanent: true,
    });
    expect(m.aliases.renamedJvGameRedirects(() => false)).toEqual([]);
  });
});
