/**
 * The og:title rule (src/site/metadata/site.ts OG_BASE): every page states its own og:title, the
 * page's own words with no site-name suffix, because og:site_name carries the brand. A page that
 * left `openGraph.title` out would inherit the TEMPLATED `<title>` (`… — NorCal High School
 * Field Hockey`) on the Next build and not on vinext, which is how the suffix once came and went page by
 * page. One page per route family, its metadata read the way Next reads it (`metadata` or
 * `generateMetadata` with a real param), on the corpus snapshot. Then the league list the site's
 * descriptions build from config (leaguesBySectionWords): every league, in config order, whatever the config holds.
 *
 * Then "Home is Scores" in this, field hockey's, build: `/schedule` is canonically `/` (src/catalog/sports/home.ts).
 * The volleyball build, where `/` is the club season's home, is tests/site/prefs/home-switch.test.ts's (and
 * tests/site/features/club-season/club-season.test.ts's): this file's corpus stub is field hockey's, so a volleyball
 * block cannot live here.
 */

import type { Metadata } from 'next';
import { beforeAll, describe, expect, it } from 'vitest';

import { stubCorpusSnapshot } from '../../support/helpers';
import { importSeason } from '../../support/season';

interface PageModule {
  metadata?: Metadata;
  // Each page's own PageProps<'/route'>; the test hands it `{ params }` and nothing else reads more.
  generateMetadata?: (props: never) => Metadata | Promise<Metadata>;
}

let SITE_NAME = '';
let SITE_WORDMARK = '';
let pages: Array<{ path: string; load: () => Promise<Metadata> }> = [];

function read(mod: PageModule, params: Record<string, string> = {}): Promise<Metadata> {
  if (mod.metadata) return Promise.resolve(mod.metadata);
  if (!mod.generateMetadata) throw new Error('no metadata export');
  return Promise.resolve(mod.generateMetadata({ params: Promise.resolve(params) } as never));
}

stubCorpusSnapshot('all-2026-10-02');

beforeAll(async () => {
  ({ SITE_NAME, SITE_WORDMARK } = await import('../../../src/site/metadata/site'));
  const data = await importSeason();
  const { getClubSlugs } = await import('../../../src/store/clubs/clubs');
  const { gameStaticParams } = await import('../../../src/site/features/game/game-view');
  const page = (path: string, mod: () => Promise<PageModule>, params?: Record<string, string>) => ({
    path,
    load: async () => read(await mod(), params),
  });
  pages = [
    page('app/page.tsx', () => import('../../../app/page')),
    page('app/not-found.tsx', () => import('../../../app/not-found')),
    page('app/about/page.tsx', () => import('../../../app/about/page')),
    page('app/clubs/page.tsx', () => import('../../../app/clubs/page')),
    page('app/clubs/[slug]/page.tsx', () => import('../../../app/clubs/[slug]/page'), { slug: getClubSlugs()[0] }),
    page('app/commits/page.tsx', () => import('../../../app/commits/page')),
    page('app/recruiting/page.tsx', () => import('../../../app/recruiting/page')),
    page('app/game/[id]/page.tsx', () => import('../../../app/game/[id]/page'), gameStaticParams()[0]),
    page('app/history/[season]/page.tsx', () => import('../../../app/history/[season]/page')),
    page('app/jv/page.tsx', () => import('../../../app/jv/page')),
    page('app/leaders/page.tsx', () => import('../../../app/leaders/page')),
    page('app/playoffs/page.tsx', () => import('../../../app/playoffs/page')),
    page('app/playoffs/[league]/page.tsx', () => import('../../../app/playoffs/[league]/page'), { league: 'mcal' }),
    page('app/schedule/page.tsx', () => import('../../../app/schedule/page')),
    page('app/schedule/[league]/page.tsx', () => import('../../../app/schedule/[league]/page'), { league: 'scval' }),
    page('app/scores/[date]/page.tsx', () => import('../../../app/scores/[date]/page'), { date: data.getGameDates()[0] }),
    page('app/standings/page.tsx', () => import('../../../app/standings/page')),
    page('app/standings/[league]/page.tsx', () => import('../../../app/standings/[league]/page'), { league: 'scval' }),
    page('app/teams/page.tsx', () => import('../../../app/teams/page')),
    page('app/teams/[slug]/page.tsx', () => import('../../../app/teams/[slug]/page'), { slug: data.getTeams()[0].slug }),
  ];
}, 600_000);

describe('og:title (src/site/metadata/site.ts OG_BASE)', () => {
  it('every page states its own og:title, with no site-name suffix, beside og:site_name', async () => {
    expect(pages.length).toBeGreaterThan(0);
    for (const { path, load } of pages) {
      const og = (await load()).openGraph;
      expect(og, `${path}: openGraph`).toBeDefined();
      expect(typeof og?.title, `${path}: openGraph.title is a stated string`).toBe('string');
      expect(og?.title, `${path}: og:title`).not.toBe('');
      expect(og?.title, `${path}: og:title carries no site-name suffix`).not.toMatch(new RegExp(` — ${SITE_NAME}$`));
      expect(og?.title, `${path}: og:title carries no title-template suffix`).not.toMatch(new RegExp(` — ${SITE_WORDMARK}$`));
      expect(og && 'siteName' in og ? og.siteName : undefined, `${path}: og:site_name`).toBe(SITE_NAME);
    }
  });
});

describe('<title> (search results show about 60 characters of it)', () => {
  // The pages whose own words must name the sport: a result cuts the site-name suffix.
  const SPORT_PAGES = [
    'app/page.tsx',
    'app/game/[id]/page.tsx',
    'app/schedule/[league]/page.tsx',
    'app/scores/[date]/page.tsx',
    'app/standings/[league]/page.tsx',
    'app/teams/[slug]/page.tsx',
  ];

  it('names the sport in the page’s own part of the title', async () => {
    for (const { path, load } of pages.filter((p) => SPORT_PAGES.includes(p.path))) {
      const { title } = await load();
      const text = typeof title === 'string' ? title : title && 'absolute' in title ? title.absolute : '';
      expect(text, `${path}: title`).toMatch(/field hockey/i);
    }
  });
});

describe('Home is Scores (src/catalog/sports/home.ts; DESIGN §33)', () => {
  it('/schedule, the page `/` renders, has `/` as its canonical and Open Graph address', async () => {
    const meta = await read(await import('../../../app/schedule/page'));
    expect(meta.alternates?.canonical, 'app/schedule/page.tsx canonical').toBe('/');
    expect(meta.openGraph?.url, 'app/schedule/page.tsx og:url').toBe('/');
    expect((await import('../../../app/page')).metadata.alternates?.canonical, 'app/page.tsx canonical').toBe('/');
  });
});

describe('the league list in the site descriptions (src/site/metadata/site.ts leaguesBySectionWords)', () => {
  it('names every league once, section by section in config order, then the independents', async () => {
    const { coveredLeagueWords, leaguesBySectionWords } = await import('../../../src/site/metadata/site');
    const { INDEPENDENT_LEAGUES, LEAGUES_PROPER, regionOf } = await import('../../../src/catalog/leagues/leagues');
    const { REGIONS, SECTIONS } = await import('../../../src/catalog/leagues/config/sections');
    // The form, on the NorCal half: each section's leagues as a list, then the section in a parenthesis.
    expect(leaguesBySectionWords('short', 'norcal')).toBe('SCVAL, BVAL and PCAL (CCS), MCAL (NCS) and EAL (Northern Section)');
    /**
     * Where each of `names` starts in `words`, as whole words; -1 for one that is missing. Outside the
     * parentheses: a league can share a word with a section's name (North, of the North Coast Section).
     */
    const places = (list: string, names: string[], words = list.replace(/\([^)]*\)/g, (m) => ' '.repeat(m.length))) =>
      names.map((name) => words.search(new RegExp(`(?<![A-Za-z])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z])`)));
    const inOrder = (at: number[]) => at.every((n, i) => n >= 0 && (i === 0 || n > at[i - 1]));
    for (const style of ['name', 'short'] as const) {
      const words = leaguesBySectionWords(style);
      expect(inOrder(places(words, LEAGUES_PROPER.map((l) => l.shortName))), `${style}: ${words}`).toBe(true);
      // Every section that has a league closes its group, and no other section is named.
      for (const section of SECTIONS) {
        const label = `(${style === 'name' ? section.name : section.briefLabel})`;
        expect(words.includes(label), `${style}: ${label}`).toBe(LEAGUES_PROPER.some((l) => l.sectionId === section.id));
      }
      // A region's half names its own leagues and none of the other's.
      for (const region of REGIONS) {
        const half = leaguesBySectionWords(style, region.id);
        for (const l of LEAGUES_PROPER) {
          expect(places(half, [l.shortName])[0] >= 0, `${style} ${region.id}: ${l.shortName}`).toBe(regionOf(l.id) === region.id);
        }
      }
    }
    // The independents follow the leagues, in the list that names only what is covered too.
    const covered = coveredLeagueWords();
    expect(inOrder(places(covered, [...LEAGUES_PROPER.map((l) => l.shortName), ...INDEPENDENT_LEAGUES.map((l) => l.name)])), covered).toBe(true);
  });

  it('SITE_DESCRIPTION counts each region’s teams and names its leagues, and the scope note names every section and independent', async () => {
    const { SITE_DESCRIPTION, SITE_SCOPE_NOTE, leaguesBySectionWords } = await import('../../../src/site/metadata/site');
    const { INDEPENDENT_LEAGUES, LEAGUES_PROPER, regionOf } = await import('../../../src/catalog/leagues/leagues');
    const { REGIONS, SECTIONS } = await import('../../../src/catalog/leagues/config/sections');
    const { TEAMS } = await import('../../../src/catalog/teams/teams');
    let last = -1;
    for (const region of REGIONS) {
      const count = TEAMS.filter((t) => regionOf(t.league) === region.id).length;
      const clause = new RegExp(`the ${count} [^,.]* teams in ${leaguesBySectionWords('short', region.id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
      const at = SITE_DESCRIPTION.search(clause);
      // NorCal first, then SoCal: REGIONS' order.
      expect(at, `src/site/metadata/site.ts SITE_DESCRIPTION: ${region.id}`).toBeGreaterThan(last);
      last = at;
    }
    for (const section of SECTIONS.filter((s) => LEAGUES_PROPER.some((l) => l.sectionId === s.id))) {
      expect(SITE_SCOPE_NOTE, 'src/site/metadata/site.ts SITE_SCOPE_NOTE').toContain(section.name);
    }
    for (const l of LEAGUES_PROPER) expect(SITE_SCOPE_NOTE, l.id).toContain(l.shortName);
    // The independents are covered (DESIGN §24.9): the note names each as covered, and "Other teams" are
    // the ones that appear only as opponents.
    for (const group of INDEPENDENT_LEAGUES) {
      for (const team of TEAMS.filter((t) => t.league === group.id)) expect(SITE_SCOPE_NOTE, team.slug).toContain(team.name);
    }
    expect(SITE_SCOPE_NOTE).toMatch(/Other teams appear only as opponents\.$/);
  });

  it('the short name fits a home-screen label', async () => {
    const { SITE_SHORT_NAME } = await import('../../../src/site/metadata/site');
    expect(SITE_SHORT_NAME.length).toBeLessThanOrEqual(12);
  });

  // The pages' own sentences are app/page.tsx's and app/teams/page.tsx's; this pins only what they
  // take from config: the registry count (home: TEAMS.length; /teams counts the snapshot it is
  // handed, the 49-team corpus here) and the league list.
  it('the home and /teams descriptions carry the league list from config', async () => {
    const { leaguesBySectionWords } = await import('../../../src/site/metadata/site');
    const { TEAMS } = await import('../../../src/catalog/teams/teams');
    const home = (await import('../../../app/page')).metadata;
    const teams = (await import('../../../app/teams/page')).metadata;
    expect(home.description, 'app/page.tsx description').toContain(`${TEAMS.length} girls varsity field hockey teams`);
    for (const [path, d] of [
      ['app/page.tsx', home.description],
      ['app/teams/page.tsx', teams.description],
    ] as const) {
      expect(d, `${path} description`).toContain(leaguesBySectionWords('name'));
    }
  });
});
