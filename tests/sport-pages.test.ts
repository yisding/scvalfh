/**
 * The pages a build other than field hockey's has and has not (lib/sports/current.ts SPORT_FEATURES; DESIGN §34, §35,
 * §37, §38): girls soccer, boys basketball and girls volleyball each have the recruiting pages, and none has a field
 * hockey event's pages. Soccer and basketball have neither the club calendar nor the club season's hub; volleyball has
 * both since 2026-12-06 (the NCVA's girls' events, data/volleyball/club-events.json; /club-season, DESIGN §40). One set of checks for the three, each build loaded with its own
 * SCVAL_SPORT; what the committed files hold is tests/refresh/live-data.test.ts's.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

async function load(sport: string) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  return {
    current: await import('../lib/sports/current'),
    clubs: await import('../lib/players/clubs'),
    clubsSchema: await import('../lib/players/clubs-schema'),
    commitView: await import('../components/commits/commit-view'),
    expectations: await import('../scripts/lib/prerender-expectations'),
  };
}

/** Which of the three has the club calendar (SPORT_FEATURES.clubCalendar): volleyball's since 2026-12-06. */
const CLUB_CALENDAR: Record<string, boolean> = { soccer: false, basketball: false, volleyball: true };

/** Which of the three has the club season's hub, /club-season (SPORT_FEATURES.clubHub): volleyball's since 2026-12-06. */
const CLUB_HUB: Record<string, boolean> = { soccer: false, basketball: false, volleyball: true };

/** The pages of an event of field hockey's alone: every one skipped, none expected. */
const EVENT_ROUTES = (event: string) => [`/${event}`, `/${event}/schedule`, `/${event}/clubs`, `/${event}/clubs/:club`, `/${event}/teams/:team`, `/${event}/:division`];
/** The NITQ season's routes (DESIGN §49.8): its hub, and each site's family under /nitq/:site. */
const NITQ_ROUTES = ['/nitq', ...EVENT_ROUTES('nitq/:site')];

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
    expect([m.current.HAS_RECRUITING, m.current.HAS_CLUB_CALENDAR]).toEqual([true, CLUB_CALENDAR[sport]]);
    expect(m.expectations.FIXED_PAGES).toEqual(expect.arrayContaining(['clubs', 'commits', 'recruiting']));
    expect(m.expectations.FIXED_PAGES.includes('club-calendar')).toBe(CLUB_CALENDAR[sport]);
    expect(m.expectations.SKIPPED_ROUTES.includes('/club-calendar')).toBe(!CLUB_CALENDAR[sport]);
    expect(m.expectations.SKIPPED_ROUTES).not.toContain('/clubs');
    expect(m.expectations.SKIPPED_ROUTES).not.toContain('/clubs/:slug');
  });

  it(`has ${CLUB_HUB[sport] ? 'the' : 'no'} club season's hub`, () => {
    expect(m.current.HAS_CLUB_HUB).toBe(CLUB_HUB[sport]);
    expect(m.expectations.FIXED_PAGES.includes('club-season')).toBe(CLUB_HUB[sport]);
    expect(m.expectations.SKIPPED_ROUTES.includes('/club-season')).toBe(!CLUB_HUB[sport]);
  });

  it('has no NITQ pages: the season hub and every site route are skipped and none is expected', () => {
    expect(m.expectations.FIXED_PAGES.filter((p) => p === 'nitq' || p.startsWith('nitq/'))).toEqual([]);
    expect(m.expectations.SKIPPED_ROUTES).toEqual(expect.arrayContaining(NITQ_ROUTES));
  });

  it.each(['festival', 'shootingstar', 'winterescape'])('has no %s pages: each is skipped and none is expected', (event) => {
    expect(m.current.HAS_FESTIVAL).toBe(false);
    expect(m.expectations.FIXED_PAGES.filter((p) => p === event || p.startsWith(`${event}/`))).toEqual([]);
    expect(m.expectations.SKIPPED_ROUTES).toEqual(expect.arrayContaining(EVENT_ROUTES(event)));
    // The build writes the event's fixed pages as 404s in <event>/, the division pages' folder: they are no division
    // page, so the empty family still passes.
    const fails: string[] = [];
    const checker = m.expectations.makeFamilyChecker([`${event}/schedule.html`, `${event}/clubs.html`], {
      cardSuffix: '/opengraph-image.body',
      fail: (msg) => fails.push(msg),
    });
    checker.family(event, [], { og: false });
    checker.family(`${event}/clubs`, [], { og: false });
    expect(fails).toEqual([]);
  });

  it('has no Sunshine Showcase page either', () => {
    expect(m.expectations.FIXED_PAGES.filter((p) => p === 'sunshine')).toEqual([]);
    expect(m.expectations.SKIPPED_ROUTES).toContain('/sunshine');
  });

  it('names its own sport in the commitments’ lede, and searches only areas the clubs file can name', () => {
    expect(m.commitView.ledeWords(41, [])).toContain(`${m.current.SPORT.id} or any other`);
    for (const region of m.clubs.SEARCHED_REGIONS) expect(m.clubsSchema.CLUB_REGIONS).toContain(region);
  });
});
