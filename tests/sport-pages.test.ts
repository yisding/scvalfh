/**
 * The pages a build other than field hockey's has and has not (lib/sports/current.ts SPORT_FEATURES; DESIGN §35, §37,
 * §38): girls soccer, boys basketball and girls volleyball each have the recruiting pages, and none has the club
 * calendar or a field hockey event's pages. One set of checks for the three, each build loaded with its own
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

/** The pages of an event of field hockey's alone: every one skipped, none expected. */
const EVENT_ROUTES = (event: string) => [`/${event}`, `/${event}/schedule`, `/${event}/clubs`, `/${event}/clubs/:club`, `/${event}/teams/:team`, `/${event}/:division`];

describe.each(['soccer', 'basketball', 'volleyball'])('the %s build’s pages', (sport) => {
  let m: Awaited<ReturnType<typeof load>>;

  beforeAll(async () => {
    m = await load(sport);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('has the recruiting pages and no club calendar', () => {
    expect([m.current.HAS_RECRUITING, m.current.HAS_CLUB_CALENDAR]).toEqual([true, false]);
    expect(m.expectations.FIXED_PAGES).toEqual(expect.arrayContaining(['clubs', 'commits', 'recruiting']));
    expect(m.expectations.FIXED_PAGES).not.toContain('club-calendar');
    expect(m.expectations.SKIPPED_ROUTES).toContain('/club-calendar');
    expect(m.expectations.SKIPPED_ROUTES).not.toContain('/clubs');
    expect(m.expectations.SKIPPED_ROUTES).not.toContain('/clubs/:slug');
  });

  it.each(['festival', 'shootingstar'])('has no %s pages: each is skipped and none is expected', (event) => {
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

  it('has no Winter Escape or Sunshine Showcase page either', () => {
    expect(m.expectations.FIXED_PAGES.filter((p) => p === 'winterescape' || p === 'sunshine')).toEqual([]);
    expect(m.expectations.SKIPPED_ROUTES).toEqual(expect.arrayContaining(['/winterescape', '/sunshine']));
  });

  it('names its own sport in the commitments’ lede, and searches only areas the clubs file can name', () => {
    expect(m.commitView.ledeWords(41, [])).toContain(`${m.current.SPORT.id} or any other`);
    for (const region of m.clubs.SEARCHED_REGIONS) expect(m.clubsSchema.CLUB_REGIONS).toContain(region);
  });
});
