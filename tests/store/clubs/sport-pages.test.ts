/**
 * The pages a build other than field hockey's has and has not (src/catalog/sports/features.ts SPORT_FEATURES; DESIGN
 * §34, §35, §37, §38, §57): girls soccer, boys basketball and girls volleyball each have the recruiting pages, and none
 * has a field hockey event's pages or the club rankings (§78). Soccer and basketball have neither the club calendar nor
 * the club season's hub; volleyball has both since 2026-12-06 (the NCVA's girls' events, data/volleyball/club-events.json;
 * /club-season, DESIGN §40). One set of checks for the three, each build loaded with its own SCVAL_SPORT; what the
 * committed files hold is tests/refresh/live-data.test.ts's.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

async function load(sport: string) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  return {
    current: await import('../../../src/catalog/sports/current'),
    features: await import('../../../src/catalog/sports/features'),
    clubs: await import('../../../src/store/clubs/clubs'),
    clubsSchema: await import('../../../src/domain/clubs/clubs-schema'),
    commitView: await import('../../../src/site/features/commits/commit-view'),
    expectations: {
      ...(await import('../../../scripts/checks/lib/prerender/fixed-pages')),
      ...(await import('../../../scripts/checks/lib/prerender/expected-families')),
      ...(await import('../../../scripts/checks/lib/prerender/family-checker')),
    },
  };
}

/** Which of the three has the club calendar (SPORT_FEATURES.clubCalendar): volleyball's since 2026-12-06. */
const CLUB_CALENDAR: Record<string, boolean> = { soccer: false, basketball: false, volleyball: true };

/** Which of the three has the club season's hub, /club-season (SPORT_FEATURES.clubHub): volleyball's since 2026-12-06. */
const CLUB_HUB: Record<string, boolean> = { soccer: false, basketball: false, volleyball: true };

/** The tournaments' routes (DESIGN §57), field hockey's alone: every one skipped, none expected. */
const TOURNAMENT_ROUTES = [
  '/tournaments',
  '/tournaments/:series',
  '/tournaments/:series/:edition',
  '/tournaments/:series/:edition/schedule',
  '/tournaments/:series/:edition/clubs',
  '/tournaments/:series/:edition/teams/:team',
  '/tournaments/:series/:edition/:division',
];

describe.each(['soccer', 'basketball', 'volleyball'])('the %s build’s pages', (sport) => {
  let m: Awaited<ReturnType<typeof load>>;

  beforeAll(async () => {
    m = await load(sport);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it(`has the recruiting pages and ${CLUB_CALENDAR[sport] ? 'the' : 'no'} club calendar`, () => {
    expect([m.features.HAS_RECRUITING, m.features.HAS_CLUB_CALENDAR]).toEqual([true, CLUB_CALENDAR[sport]]);
    expect(m.expectations.FIXED_PAGES).toEqual(expect.arrayContaining(['clubs', 'commits', 'recruiting']));
    expect(m.expectations.FIXED_PAGES.includes('club-calendar')).toBe(CLUB_CALENDAR[sport]);
    expect(m.expectations.SKIPPED_ROUTES.includes('/club-calendar')).toBe(!CLUB_CALENDAR[sport]);
    expect(m.expectations.SKIPPED_ROUTES).not.toContain('/clubs');
    expect(m.expectations.SKIPPED_ROUTES).not.toContain('/clubs/:slug');
  });

  it(`has ${CLUB_HUB[sport] ? 'the' : 'no'} club season's hub`, () => {
    expect(m.features.HAS_CLUB_HUB).toBe(CLUB_HUB[sport]);
    expect(m.expectations.FIXED_PAGES.includes('club-season')).toBe(CLUB_HUB[sport]);
    expect(m.expectations.SKIPPED_ROUTES.includes('/club-season')).toBe(!CLUB_HUB[sport]);
  });

  it('has no tournament pages: every route is skipped, none is expected, and every family is empty', () => {
    expect(m.features.HAS_FESTIVAL).toBe(false);
    expect(m.expectations.FIXED_PAGES.filter((p) => p === 'tournaments' || p.startsWith('tournaments/'))).toEqual([]);
    expect(m.expectations.SKIPPED_ROUTES).toEqual(expect.arrayContaining(TOURNAMENT_ROUTES));
    const families = m.expectations.tournamentFamilies();
    expect(Object.values(families).flat()).toEqual([]);
    // The build writes the index as a 404 page, tournaments.html: no family counts it, so the empty families pass.
    const fails: string[] = [];
    const checker = m.expectations.makeFamilyChecker(['tournaments.html'], { cardSuffix: '/opengraph-image.body', fail: (msg) => fails.push(msg) });
    checker.nested('tournament series', /^tournaments\/[^/]+$/, families.tournamentSeries);
    checker.nested('tournament editions', /^tournaments\/[^/]+\/[^/]+$/, families.tournamentEditions);
    expect(fails).toEqual([]);
  });

  it('has no club rankings: the page is skipped and not expected', () => {
    expect(m.features.HAS_CLUB_RANKINGS).toBe(false);
    expect(m.expectations.FIXED_PAGES).not.toContain('rankings');
    expect(m.expectations.SKIPPED_ROUTES).toContain('/rankings');
  });

  it('has no college rankings either', () => {
    expect(m.features.HAS_COLLEGE_RANKINGS).toBe(false);
    expect(m.expectations.FIXED_PAGES).not.toContain('college-rankings');
    expect(m.expectations.SKIPPED_ROUTES).toContain('/college-rankings');
  });

  it('names its own sport in the commitments’ lede, and searches only areas the clubs file can name', () => {
    expect(m.commitView.ledeWords(41, [])).toContain(`${m.current.SPORT.id} or any other`);
    for (const region of m.clubs.SEARCHED_REGIONS) expect(m.clubsSchema.CLUB_REGIONS).toContain(region);
  });
});
