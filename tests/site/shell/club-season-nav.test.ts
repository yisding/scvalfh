/**
 * The chrome of the build whose home is the club season (DESIGN §40; docs/design/club-season-plan.md, "The home page
 * and the high school season"): the header gains "Club season", last, and the More sheet a first row for it, above the
 * reader's team; the home page lights the link whose page it is (src/catalog/sports/home.ts homeExact, passed to the
 * client NavLink and MoreMenu as `exact`), so on `/` Club season is the lit header link, no phone tab is lit and the
 * More cell is. The header's and the phone bar's Scores, Standings, Playoffs and Teams are the other builds', and so is
 * the footer's index: only the header and the More sheet gain the club season.
 *
 * The volleyball build is loaded with the switch forced each way (tests/support/home-build.ts), so both states stay
 * tested whichever way it stands: with it set back to the scores (the August rollover) the chrome is the six links and
 * the sheet without the row. The default (field hockey) build is held to its own chrome. Structural only: no team,
 * league or date of a season is pinned.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { Children, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let mockPath = '/';
vi.mock('next/navigation', () => ({ usePathname: () => mockPath }));

import { LEAGUE_IDS } from '../../../src/catalog/leagues/leagues';
import { BottomTabBar as DefaultBottomTabBar } from '../../../src/site/shell/BottomTabBar';
import { MORE_LEAD as DEFAULT_LEAD, MORE_LINKS as DEFAULT_MORE, TOP_LINKS as DEFAULT_TOP } from '../../../src/site/shell/nav-links';
import { moreIsCurrent as defaultMoreIsCurrent } from '../../../src/site/shell/MoreMenu';
import { getScoresLandingDate } from '../../../src/store/season/games';
import { REPO } from '../../support/helpers';
import { restoreBuild, stubBuild } from '../../support/home-build';
import { stripTags } from '../../support/html-text';
import { importSeason, type Season } from '../../support/season';

const SIX = ['Scores', 'Standings', 'Playoffs', 'Teams', 'Leaders', 'JV'];

type TopNavModule = typeof import('../../../src/site/shell/TopNav');
type BarModule = typeof import('../../../src/site/shell/BottomTabBar');
type LinksModule = typeof import('../../../src/site/shell/nav-links');
type MoreModule = typeof import('../../../src/site/shell/MoreMenu');
type NavLinkModule = typeof import('../../../src/site/shell/NavLink');

interface Build {
  top: TopNavModule;
  bar: BarModule;
  links: LinksModule;
  more: MoreModule;
  nav: NavLinkModule;
  home: typeof import('../../../src/catalog/sports/home');
  hrefs: ReturnType<typeof import('../../../src/site/shell/nav-league-hrefs').navLeagueHrefs>;
  attribution: typeof import('../../../src/site/shell/Attribution');
  site: typeof import('../../../src/site/metadata/site');
  season: typeof import('../../../src/catalog/sports/current-season');
  data: Season;
}

async function loadVolleyball(home: 'club-season' | 'scores'): Promise<Build> {
  stubBuild('volleyball', home);
  return {
    top: await import('../../../src/site/shell/TopNav'),
    bar: await import('../../../src/site/shell/BottomTabBar'),
    links: await import('../../../src/site/shell/nav-links'),
    more: await import('../../../src/site/shell/MoreMenu'),
    nav: await import('../../../src/site/shell/NavLink'),
    home: await import('../../../src/catalog/sports/home'),
    hrefs: (await import('../../../src/site/shell/nav-league-hrefs')).navLeagueHrefs(),
    attribution: await import('../../../src/site/shell/Attribution'),
    site: await import('../../../src/site/metadata/site'),
    season: await import('../../../src/catalog/sports/current-season'),
    data: await importSeason(),
  };
}

/** The header links lit on `route`, as TopNav hands them to NavLink. */
const litTop = (b: Build, route: string) =>
  b.links.TOP_LINKS.filter((l) => b.nav.isActive(route, l.href, b.hrefs[l.href], l.exact)).map((l) => l.label);

/** The phone tabs lit on `route`, as BottomTabBar hands them to NavLink (its own href decides `exact`). */
const litTabs = (b: Build, route: string) =>
  b.links.TABS.filter((t) => b.nav.isActive(route, t.href, b.hrefs[t.href], b.home.homeExact(t.href))).map((t) => t.label);

function renderAt(pathname: string, element: React.ReactElement): string {
  mockPath = pathname;
  return renderToStaticMarkup(element);
}

/**
 * The phone bar as rendered on `/` where home is Scores: the Scores tab is the one current tab (BottomTabBar passes
 * NavLink its `exact`, src/catalog/sports/home.ts homeExact) and the More cell is not lit. Rendered, so it reads what
 * BottomTabBar itself passes, not an `exact` the test builds.
 */
function expectScoresTabLitOnHome(bar: typeof DefaultBottomTabBar): void {
  const html = renderAt('/', createElement(bar, {}));
  const current = [...html.matchAll(/<a ([^>]*)>/g)].map((m) => m[1]).filter((a) => /class="sx-tabbar-tab"/.test(a) && a.includes('aria-current="page"'));
  expect(current).toHaveLength(1);
  expect(/href="([^"]+)"/.exec(current[0])?.[1]).toBe('/schedule');
  expect(html).toContain('<summary class="sx-tabbar-tab">More</summary>');
  expect(html).not.toMatch(/<summary class="sx-tabbar-tab" data-current/);
}

/** The `<li>`s of the More sheet's list, in order. */
function sheetRows(html: string): string[] {
  const list = /<div class="sx-more-sheet">[\s\S]*?<ul>([\s\S]*?)<\/ul>/.exec(html);
  if (!list) throw new Error('no More sheet list');
  return [...list[1].matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/g)].map((m) => m[0]);
}

/** The footer index's links. */
function footerIndex(html: string): Array<{ href: string; label: string }> {
  const index = /<ul class="sx-foot-index" id="site-index">([\s\S]*?)<\/ul>/.exec(html);
  if (!index) throw new Error('no footer index');
  return [...index[1].matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({
    href: m[1],
    label: stripTags(m[2], '').replace(/ \(opens in a new tab\)/, '').trim(),
  }));
}

describe('the volleyball build with the club season its home', () => {
  let b: Build;

  beforeAll(async () => {
    b = await loadVolleyball('club-season');
  });

  afterAll(restoreBuild);

  it('has the six header links and "Club season", last; the phone tabs are still the first four', () => {
    expect(b.links.TOP_LINKS.map((l) => l.label)).toEqual([...SIX, 'Club season']);
    expect(b.links.TOP_LINKS.at(-1)).toEqual({ href: '/club-season', label: 'Club season', exact: ['/'] });
    expect(b.links.TABS).toEqual(b.links.TOP_LINKS.slice(0, 4).map(({ href, label }) => ({ href, label })));
    // The four keep pointing where they point, and none is the home page's link.
    expect(b.links.TABS.map((t) => t.href)).toEqual(['/schedule', '/standings', '/playoffs', '/teams']);
    for (const link of b.links.TOP_LINKS.slice(0, -1)) expect(link.exact, link.label).toBeUndefined();
  });

  it('lights exactly one header link: Club season on / and /club-season, Scores on the score view, a day and a game', () => {
    expect(litTop(b, '/')).toEqual(['Club season']);
    expect(litTop(b, '/club-season')).toEqual(['Club season']);
    for (const route of ['/schedule', '/scores/2026-09-24', '/game/x']) expect(litTop(b, route), route).toEqual(['Scores']);
    for (const route of ['/about', '/clubs', '/club-calendar']) expect(litTop(b, route), route).toEqual([]);
  });

  it('renders the header with Club season the current page on /, and the row tight', () => {
    const html = renderAt('/', createElement(b.top.TopNav, {}));
    expect(html).toMatch(/^<nav aria-label="Main" data-tight="">/);
    expect(html.match(/aria-current=/g)).toHaveLength(1);
    const lit = /<a ([^>]*)>(?:(?!<\/a>)[\s\S])*<\/a>/g;
    const current = [...html.matchAll(lit)].filter((m) => m[1].includes('aria-current="page"'));
    expect(current.map((m) => /href="([^"]+)"/.exec(m[1])?.[1])).toEqual(['/club-season']);
  });

  it('lights no phone tab on /; the More cell is the lit one there and on /club-season', () => {
    expect(litTabs(b, '/')).toEqual([]);
    expect(litTabs(b, '/schedule')).toEqual(['Scores']);
    expect(b.more.moreIsCurrent('/', b.links.MORE_LEAD)).toBe(true);
    expect(b.more.moreIsCurrent('/club-season', b.links.MORE_LEAD)).toBe(true);
    expect(b.more.moreIsCurrent('/schedule', b.links.MORE_LEAD)).toBe(false);
    const bar = renderAt('/', createElement(b.bar.BottomTabBar, {}));
    expect(bar).not.toMatch(/class="sx-tabbar-tab"[^>]*aria-current|aria-current="[^"]*"[^>]*class="sx-tabbar-tab"/);
    expect(bar).toMatch(/<summary class="sx-tabbar-tab" data-current="">More<\/summary>/);
  });

  it('leads the More sheet with the club season’s row, above the reader’s team', () => {
    expect(b.links.MORE_LEAD).toEqual({ href: '/club-season', label: 'Club season', exact: ['/'] });
    expect(b.links.MORE_LINKS.map((l) => l.href)).not.toContain('/club-season');
    expect(b.more.moreRowCurrent('/', b.links.MORE_LEAD!)).toBe('page');
    expect(b.more.moreRowCurrent('/club-season', b.links.MORE_LEAD!)).toBe('page');
    expect(b.more.moreRowCurrent('/schedule', b.links.MORE_LEAD!)).toBeUndefined();

    const html = renderAt('/', createElement(b.more.MoreMenu, { lead: b.links.MORE_LEAD, links: b.links.MORE_LINKS, teamNames: {} }));
    const rows = sheetRows(html);
    expect(rows[0]).toMatch(/^<li><a [^>]*>Club season<\/a><\/li>$/);
    expect(rows[0]).toContain('href="/club-season"');
    expect(rows[0]).toContain('aria-current="page"');
    // The pinned team's row, hidden until a pin is read from storage.
    expect(rows[1]).toMatch(/^<li hidden="">/);
    expect(rows[2]).toContain(`href="${b.links.MORE_LINKS[0].href}"`);
    expect(html).toMatch(/<summary class="sx-tabbar-tab" data-current="">/);
  });

  it('keeps the footer index as it was, without "Club season"', () => {
    const html = renderToStaticMarkup(createElement(b.attribution.Attribution, { snapshotAt: b.data.getFetchedAt() }));
    expect(footerIndex(html)).toEqual([
      ...b.links.TOP_LINKS.slice(0, -1).map(({ href, label }) => ({ href, label })),
      { href: b.season.ARCHIVE_PATH, label: 'History' },
      { href: '/about', label: 'About' },
      { href: b.site.DATA_CORRECTIONS_URL, label: b.links.REPORT_LINK.label },
    ]);
  });
});

describe('the volleyball build with the switch set back to the scores (the August rollover)', () => {
  let b: Build;

  beforeAll(async () => {
    b = await loadVolleyball('scores');
  });

  afterAll(restoreBuild);

  it('has the six header links and no row above the reader’s team', () => {
    expect(b.links.TOP_LINKS.map((l) => l.label)).toEqual(SIX);
    expect(b.links.MORE_LEAD).toBeUndefined();
    const html = renderAt('/', createElement(b.more.MoreMenu, { lead: b.links.MORE_LEAD, links: b.links.MORE_LINKS, teamNames: {} }));
    expect(sheetRows(html)[0]).toMatch(/^<li hidden="">/);
    expect(html).not.toContain('/club-season');
    expect(renderAt('/', createElement(b.top.TopNav, {}))).not.toContain('data-tight');
  });

  it('lights Scores on /, as the one header link and the one phone tab; the More cell is not lit there', () => {
    expect(litTop(b, '/')).toEqual(['Scores']);
    expect(litTabs(b, '/')).toEqual(['Scores']);
    expect(b.more.moreIsCurrent('/', b.links.MORE_LEAD)).toBe(false);
  });

  it('renders the phone bar on / with the Scores tab the current one', () => {
    expectScoresTabLitOnHome(b.bar.BottomTabBar);
  });

  it('on /club-season, still a page, lights no header link and the More cell', () => {
    expect(litTop(b, '/club-season')).toEqual([]);
    expect(b.more.moreIsCurrent('/club-season', b.links.MORE_LEAD)).toBe(true);
  });
});

describe('the default (field hockey) build', () => {
  it('has no header link and no More row for the club season', () => {
    // Its seventh is the tournaments' (DESIGN §74.6).
    expect(DEFAULT_TOP.map((l) => l.label)).toEqual([...SIX, 'Tournaments']);
    expect(DEFAULT_TOP.map((l) => l.href)).not.toContain('/club-season');
    expect(DEFAULT_LEAD).toBeUndefined();
    expect(DEFAULT_MORE.map((l) => l.href)).not.toContain('/club-season');
    expect(defaultMoreIsCurrent('/', undefined)).toBe(false);
  });

  it('renders the phone bar on / with the Scores tab the current one, as before', () => {
    expectScoresTabLitOnHome(DefaultBottomTabBar);
  });
});

describe('the phone bar’s Scores tab', () => {
  /** The props BottomTabBar hands the Scores tab's NavLink. */
  function scoresTab(): { href: string; leagueHrefs: Readonly<Record<string, string>> } {
    const list = Children.toArray(DefaultBottomTabBar({}).props.children)[0] as React.ReactElement<{ children: React.ReactNode }>;
    const first = Children.toArray(list.props.children)[0] as React.ReactElement<{ children: React.ReactElement }>;
    return first.props.children.props as ReturnType<typeof scoresTab>;
  }

  it('opens /schedule at its top: a date there names a day in the closed calendar, which would hold the old scroll', () => {
    expect(scoresTab().href).toBe('/schedule');
  });

  it('opens a league’s season list on the league’s latest results', () => {
    const { leagueHrefs } = scoresTab();
    expect(Object.keys(leagueHrefs)).toEqual(LEAGUE_IDS);
    for (const id of LEAGUE_IDS) {
      const date = getScoresLandingDate({ league: id });
      expect(leagueHrefs[id]).toBe(date ? `/schedule/${id}#${date}` : `/schedule/${id}`);
    }
  });
});

describe('the More cell', () => {
  it('is lit on the freshman pages, as on JV’s beside them', () => {
    for (const root of ['/jv', '/freshman']) {
      expect(defaultMoreIsCurrent(root), root).toBe(true);
      expect(defaultMoreIsCurrent(`${root}/scval`), root).toBe(true);
    }
  });
});

describe('the More sheet’s rule under its first row (app/globals.css)', () => {
  const css = readFileSync(path.join(REPO, 'app', 'globals.css'), 'utf8');

  it('drops the rule after a hidden pinned row only when that row is the list’s first', () => {
    expect(css).toContain('.sx-more-sheet > ul > li[hidden]:first-child + li { border-top: 0; }');
    expect(css).not.toContain('.sx-more-sheet > ul > li[hidden] + li');
  });
});
