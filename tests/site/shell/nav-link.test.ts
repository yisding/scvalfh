/**
 * NavLink's league-aware targets and its active state (DESIGN §15.3).
 *
 * The ACTIVE state comes from the base `href` only (prefix matching), so a league target never
 * breaks `aria-current`; the TARGET is `leagueHrefs[L] ?? href`, where L is the page's league
 * (`/standings|schedule|playoffs/<id>`, `/teams/<slug>`), else the remembered league, else none.
 * The static HTML always carries the index href.
 *
 * The home page is one link's own page, passed to NavLink as `exact` by the server bars (src/catalog/sports/home.ts
 * homeExact): in this, the field hockey build, Scores. tests/site/shell/club-season-nav.test.ts holds the volleyball
 * build both ways.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

let mockPath = '/';
vi.mock('next/navigation', () => ({ usePathname: () => mockPath }));

import { NavLink, isActive, navTarget, pageLeagueOf } from '../../../src/site/shell/NavLink';
import { navLeagueHrefs } from '../../../src/site/shell/nav-league-hrefs';
import { TOP_LINKS } from '../../../src/site/shell/nav-links';
import { homeExact } from '../../../src/catalog/sports/home';
import { LEAGUES as LEAGUE_LIST } from '../../../src/catalog/leagues/leagues';
import { TEAMS } from '../../../src/catalog/teams/teams';

const HREFS = navLeagueHrefs();
const SLUG_LEAGUE = Object.fromEntries(TEAMS.map((t) => [t.slug, t.league]));
const LEAGUES = new Set(Object.keys(HREFS['/teams']));

function render(href: string, pathname: string): string {
  mockPath = pathname;
  return renderToStaticMarkup(
    createElement(NavLink, {
      href,
      variant: 'tab',
      label: 'X',
      leagueHrefs: HREFS[href],
      slugLeague: SLUG_LEAGUE,
      exact: homeExact(href),
    }),
  );
}

describe('the league hrefs the bars hand to NavLink', () => {
  const ids = LEAGUE_LIST.map((l) => l.id as string).sort();

  it('Scores, Standings and Teams follow every league: its own page, or its section of /teams', () => {
    for (const base of ['/schedule', '/standings', '/teams', '/playoffs']) expect(Object.keys(HREFS[base]).sort(), base).toEqual(ids);
    for (const id of ids) {
      expect(HREFS['/schedule'][id]).toBe(`/schedule/${id}`);
      // Standings is a section of its own (DESIGN §33: /teams is a team directory, standings live on /standings).
      expect(HREFS['/standings'][id]).toBe(`/standings/${id}`);
      expect(HREFS['/teams'][id]).toBe(`/teams#${id}`);
    }
    expect(HREFS['/leaders']).toBeUndefined();
  });

  it('Playoffs is a league’s own page where it has one (MCAL’s tournament), else its card on /playoffs (the EAL’s)', () => {
    for (const id of ids) expect([`/playoffs/${id}`, `/playoffs#${id}`], id).toContain(HREFS['/playoffs'][id]);
    expect(HREFS['/playoffs'].mcal).toBe('/playoffs/mcal');
    // No bracket and no /playoffs/eal page: the EAL's pointer card on the CCS page.
    expect(HREFS['/playoffs'].eal).toBe('/playoffs#eal');
  });
});

describe('active state comes from the base href only', () => {
  it('base /playoffs with league href /playoffs#scval on /playoffs is active', () => {
    expect(isActive('/playoffs', '/playoffs')).toBe(true);
    expect(render('/playoffs', '/playoffs')).toContain('aria-current="page"');
  });

  it('base /schedule on /schedule/scval is active, as the page its league target names', () => {
    expect(isActive('/schedule/scval', '/schedule')).toBe(true);
    expect(render('/schedule', '/schedule/scval')).toContain('aria-current="page"');
  });

  it('/playoffs/mcal lights Playoffs; /standings and /standings/bval light Standings, not Teams and not Scores', () => {
    expect(render('/playoffs', '/playoffs/mcal')).toContain('aria-current="page"');
    expect(render('/standings', '/standings')).toContain('aria-current="page"');
    // A league page the link itself can point at is the page, not just "inside the section".
    expect(render('/standings', '/standings/bval')).toContain('aria-current="page"');
    expect(render('/teams', '/standings/bval')).not.toContain('aria-current');
    expect(render('/teams', '/standings')).not.toContain('aria-current');
    expect(render('/schedule', '/standings/bval')).not.toContain('aria-current');
  });

  it('exactly one of the six header links is lit on every kind of route', () => {
    const routes = ['/', '/schedule', '/schedule/scval', '/scores/2026-09-24', '/game/abc', '/standings', '/standings/mcal', '/playoffs', '/playoffs/mcal', '/teams', '/teams/leigh', '/leaders', '/jv', '/jv/scval'];
    for (const route of routes) {
      const lit = TOP_LINKS.filter((l) => isActive(route, l.href, HREFS[l.href], l.exact));
      expect(lit.map((l) => l.label), route).toHaveLength(1);
    }
    // Footer-only pages light nothing in the header.
    for (const route of ['/about', '/history/2025-26']) {
      expect(TOP_LINKS.filter((l) => isActive(route, l.href, HREFS[l.href], l.exact)), route).toHaveLength(0);
    }
  });

  it('Scores is the current item on `/` (home is the Scores page), on /schedule, a day page and a game page', () => {
    // The page itself: home and the index.
    expect(render('/schedule', '/')).toContain('aria-current="page"');
    expect(render('/schedule', '/schedule')).toContain('aria-current="page"');
    // Inside the section: reached from Scores, not its own page.
    expect(render('/schedule', '/scores/2026-09-24')).toContain('aria-current="true"');
    expect(render('/schedule', '/game/2026-09-24-leigh-at-pioneer')).toContain('aria-current="true"');
    // A fragment target (the phone tab lands on a date) never breaks it.
    expect(render('/schedule#2026-09-24', '/')).toContain('aria-current="page"');
    // And nothing else is lit on `/`.
    for (const href of ['/standings', '/playoffs', '/teams', '/leaders', '/jv']) {
      expect(isActive('/', href, HREFS[href], homeExact(href)), href).toBe(false);
    }
  });

  it('/teams#bval, a league target, still lights Teams as the page itself', () => {
    expect(render('/teams', '/teams')).toContain('aria-current="page"');
    expect(render('/teams', '/teams/leigh')).toContain('aria-current="true"');
  });

  it('the home page lights Scores only through its `exact`, which the bars pass', () => {
    expect(homeExact('/schedule')).toEqual(['/']);
    expect(TOP_LINKS.find((l) => l.href === '/schedule')?.exact).toEqual(['/']);
    expect(isActive('/', '/schedule', HREFS['/schedule'])).toBe(false);
    expect(isActive('/', '/schedule', HREFS['/schedule'], ['/'])).toBe(true);
  });

  it('a `/` href is active on / only (every path starts with "/")', () => {
    expect(isActive('/', '/')).toBe(true);
    expect(isActive('/teams', '/')).toBe(false);
  });

  it('the tab face is the word alone, and the top face reserves its bold width', () => {
    mockPath = '/';
    const tab = renderToStaticMarkup(createElement(NavLink, { href: '/teams', variant: 'tab', label: 'Teams' }));
    expect(tab).toMatch(/^<a [^>]*href="\/teams"><span [^>]*>Teams<\/span><\/a>$/);
    const top = renderToStaticMarkup(createElement(NavLink, { href: '/jv', variant: 'top', label: 'JV', srSuffix: ' (junior varsity)' }));
    // The label is set twice (`.sx-weight-hold`, `data-label`), so the bold current state takes no more room.
    expect(top).toMatch(
      /^<a [^>]*href="\/jv"><span data-label="JV" class="[^"]*\bsx-weight-hold\b[^"]*">JV<span class="sr-only"> \(junior varsity\)<\/span><\/span><\/a>$/,
    );
  });

  it('the static HTML carries the index href (no hydration mismatch)', () => {
    expect(render('/schedule', '/standings/mcal')).toContain('href="/schedule"');
  });
});

describe('the target: page league, then the remembered league, then the index', () => {
  it('on /standings/mcal with remembered league scval, Scores targets /schedule/mcal', () => {
    expect(
      navTarget({
        href: '/schedule',
        leagueHrefs: HREFS['/schedule'],
        slugLeague: SLUG_LEAGUE,
        pathname: '/standings/mcal',
        effectiveLeague: 'scval',
      }),
    ).toBe('/schedule/mcal');
  });

  it('a team page is about its team’s league', () => {
    const leigh = TEAMS.find((t) => t.slug === 'leigh')!;
    expect(pageLeagueOf('/teams/leigh', LEAGUES, SLUG_LEAGUE)).toBe(leigh.league);
    expect(
      navTarget({
        href: '/teams',
        leagueHrefs: HREFS['/teams'],
        slugLeague: SLUG_LEAGUE,
        pathname: '/teams/leigh',
        effectiveLeague: 'pcal',
      }),
    ).toBe(`/teams#${leigh.league}`);
  });

  it('a page about no league follows the remembered league', () => {
    expect(
      navTarget({
        href: '/playoffs',
        leagueHrefs: HREFS['/playoffs'],
        slugLeague: SLUG_LEAGUE,
        pathname: '/about',
        effectiveLeague: 'mcal',
      }),
    ).toBe('/playoffs/mcal');
    expect(
      navTarget({
        href: '/playoffs',
        leagueHrefs: HREFS['/playoffs'],
        slugLeague: SLUG_LEAGUE,
        pathname: '/',
        effectiveLeague: 'bval',
      }),
    ).toBe('/playoffs#bval');
  });

  it('no league anywhere: the index href', () => {
    expect(
      navTarget({
        href: '/teams',
        leagueHrefs: HREFS['/teams'],
        slugLeague: SLUG_LEAGUE,
        pathname: '/teams',
        effectiveLeague: null,
      }),
    ).toBe('/teams');
  });

  it('unknown path params are not leagues', () => {
    expect(pageLeagueOf('/standings/nope', LEAGUES, SLUG_LEAGUE)).toBeNull();
    expect(pageLeagueOf('/teams/nope', LEAGUES, SLUG_LEAGUE)).toBeNull();
    expect(pageLeagueOf('/scores/2026-09-24', LEAGUES, SLUG_LEAGUE)).toBeNull();
    expect(pageLeagueOf('/teams/constructor', LEAGUES, SLUG_LEAGUE)).toBeNull();
  });

  it('a link with no league hrefs keeps its href', () => {
    expect(
      navTarget({ href: '/leaders', pathname: '/standings/bval', slugLeague: SLUG_LEAGUE, effectiveLeague: 'bval' }),
    ).toBe('/leaders');
  });
});
