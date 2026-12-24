/**
 * Every high school address keeps its page when `/` becomes the club season's home (DESIGN §40;
 * docs/design/club-season-plan.md, "The home page and the high school season"): only `/` changes. The volleyball
 * build's sitemap from before the switch is committed as tests/fixtures/volleyball/sitemap-before-club-home.json; this
 * test holds every address on it but `/` to a prerendered page of the same kind now, by the prerender gates' own lists
 * (scripts/checks/lib/prerender/: FIXED_PAGES and expectedFamilies), and holds the present sitemap to listing them all.
 * The tie from those lists to the built files is `pnpm assert:prerender` and the Worker prerender check, which CI runs
 * on the volleyball build. The exceptions are three games the corrections ledger rejects, named in REJECTED below: rows
 * that are no match of the two schools they name, so there is no page to keep and none to lead to.
 *
 * The 2026-27 season's guard, deleted at the rollover: the fixture is one season's (its game days, games, JV games and
 * archive address are the 2026-27 build's), so when the build rolls to 2027-28 this file,
 * tests/fixtures/volleyball/sitemap-before-club-home.json and that file's section of
 * tests/fixtures/volleyball/README.md are deleted; the folder's history fixtures stay (docs/season-rollover.md, the
 * home page step). The first test says so if they are forgotten. Nothing here reads the home switch
 * (src/catalog/sports/home-switch.ts SPORT_HOME): the sitemap's addresses and the prerender lists do not depend on it
 * (only `/`'s stamp does, which tests/site/prefs/home-switch.test.ts holds), so the build is loaded as committed.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { REPO } from '../../support/helpers';
import { restoreBuild, stubBuild } from '../../support/home-build';
import { importSeason } from '../../support/season';

const FIXTURE: string[] = JSON.parse(
  readFileSync(path.join(REPO, 'tests/fixtures/volleyball/sitemap-before-club-home.json'), 'utf8'),
);

/** The address of each game on the fixture that is a row the ledger rejects (LEDGER.rejected), by its contest. */
const REJECTED: Readonly<Record<string, string>> = {
  '/game/2026-08-25-oak-grove-at-santa-teresa': 'bcc209ca-473e-40ab-9693-78e06aa8be34',
  '/game/2026-09-12-monta-vista-vs-mercy-burlingame': 'c6bdaaa6-6275-4cb5-a9eb-6cbfb5984484',
  '/game/2026-09-16-midland-at-oak-grove': '9829ee6a-f5cd-4515-ac97-618088b6ee82',
};
const KEPT = FIXTURE.filter((p) => !Object.hasOwn(REJECTED, p));

describe('the volleyball build’s addresses from before the club season’s home', () => {
  let season: string;
  let listed: string[];
  let fixed: readonly string[];
  let families: ReturnType<typeof import('../../../scripts/checks/lib/prerender/expected-families').expectedFamilies>;
  let fails: string[];
  /**
   * Where a renamed game's old segment leads now: its varsity alias (src/domain/games/game-urls.ts), its JV rename or
   * its address with the other host (src/store/redirects/jv-games.ts).
   */
  let aliasTarget: (param: string) => string | undefined;
  let renamedJv: Readonly<Record<string, string>>;
  let rejected: Readonly<Record<string, string>>;

  beforeAll(async () => {
    stubBuild('volleyball');
    const data = await importSeason();
    const sitemap = (await import('../../../app/sitemap')).default;
    const { expectedFamilies } = await import('../../../scripts/checks/lib/prerender/expected-families');
    season = data.getSnapshot().season.year;
    listed = (await sitemap()).map((e) => new URL(e.url).pathname);
    fixed = (await import('../../../scripts/checks/lib/prerender/fixed-pages')).FIXED_PAGES;
    fails = [];
    families = expectedFamilies(data.getSnapshot(), (msg) => fails.push(msg));
    const table = (await import('../../../src/domain/games/game-urls')).gameAliasTable(data.getSnapshot().games);
    aliasTarget = (param) => table.get(param);
    const { RENAMED_JV_GAMES } = await import('../../../src/store/redirects/jv-games');
    renamedJv = { ...RENAMED_JV_GAMES, ...(await import('../../../src/store/levels/jv')).getJvRehostedSlugs() };
    rejected = (await import('../../../src/domain/corrections/ledger')).LEDGER.rejected;
  });

  afterAll(restoreBuild);

  it('is still the 2026-27 season the fixture was taken in', () => {
    expect(
      season,
      'tests/site/shell/sitemap-club-home.test.ts guards the December 2026 switch within the 2026-27 season; at the rollover delete it, tests/fixtures/volleyball/sitemap-before-club-home.json and that file\'s section of tests/fixtures/volleyball/README.md; the folder\'s history fixtures stay (README, "Rolling a build to a new season")',
    ).toBe('26-27');
    expect(fails).toEqual([]);
  });

  it('is the sitemap from before the switch: / and /schedule, no club season or calendar page, no address twice', () => {
    expect(FIXTURE).toContain('/');
    expect(FIXTURE).toContain('/schedule');
    expect(FIXTURE).not.toContain('/club-season');
    expect(FIXTURE).not.toContain('/club-calendar');
    expect(new Set(FIXTURE).size).toBe(FIXTURE.length);
  });

  it('loses only games the ledger rejects, and each of those is gone', () => {
    for (const [address, contestId] of Object.entries(REJECTED)) {
      expect(FIXTURE, address).toContain(address);
      expect(rejected[contestId], address).toBeTruthy();
      expect(listed, address).not.toContain(address);
    }
  });

  it('is still listed, every other address of it, with the club season’s hub and the club calendar beside it', () => {
    const now = new Set(listed);
    // A game renamed since (a side joined the registry on 2026-12-13) is listed at its new address, which its old one
    // is a permanent redirect to (the next test).
    const listedNow = (p: string) => {
      const game = /^\/game\/(.+)$/.exec(p);
      const jv = /^\/jv\/game\/(.+)$/.exec(p);
      const moved = game ? aliasTarget(game[1]) : jv ? renamedJv[jv[1]] : undefined;
      return now.has(p) || (moved !== undefined && now.has(game ? `/game/${moved}` : `/jv/game/${moved}`));
    };
    expect(KEPT.filter((p) => !listedNow(p))).toEqual([]);
    expect(listed).toContain('/club-season');
    expect(listed).toContain('/club-calendar');
  });

  it('keeps / a page and the score view at /schedule, beside the hub', () => {
    expect(fixed).toEqual(expect.arrayContaining(['index', 'schedule', 'club-season']));
  });

  it('holds every other address but / to a prerendered page of the same kind', () => {
    const redirected = new Set(families.redirectParams);
    const within = (list: readonly string[], param: string) => list.includes(param);
    const wrong: string[] = [];
    for (const address of KEPT) {
      if (address === '/') continue;
      const parts = address.slice(1).split('/');
      const [family, param, extra] = parts;
      let ok: boolean;
      if (fixed.includes(address.slice(1))) ok = true;
      else if (parts.length === 2 && (family === 'standings' || family === 'schedule' || family === 'jv')) ok = within(families.leagueIds, param);
      else if (parts.length === 2 && family === 'playoffs') ok = within(families.tournament, param);
      else if (parts.length === 2 && family === 'teams') ok = within(families.slugs, param);
      else if (parts.length === 2 && family === 'clubs') ok = within(families.clubSlugs, param);
      else if (parts.length === 2 && family === 'scores') ok = within(families.dates, param);
      else if (parts.length === 2 && family === 'game') {
        // A page, or a renamed game's old slug: a permanent redirect (next.config.ts) to the page of that game now.
        const moved = redirected.has(param) ? aliasTarget(param) : undefined;
        ok = (within(families.gameParams, param) && !redirected.has(param)) || (moved !== undefined && within(families.gameParams, moved));
      } else if (parts.length === 3 && family === 'jv' && param === 'game') {
        const moved = within(families.jvGameParams, extra) ? undefined : renamedJv[extra];
        ok = within(families.jvGameParams, extra) || (moved !== undefined && within(families.jvGameParams, moved));
      }
      else ok = false;
      if (!ok) wrong.push(address);
    }
    expect(wrong).toEqual([]);
  });
});
