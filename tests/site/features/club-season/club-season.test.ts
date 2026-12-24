/**
 * The club season in the volleyball build (docs/MULTI-SPORT.md, "Club volleyball on the volleyball build", owner,
 * 2026-12-06; DESIGN §34, §40): the club season's hub, /club-season, rendered at `/` while the build's home is the
 * club season, and /club-calendar.
 *
 * The hub: one hidden h1 that starts with the site name, the "High school season" block first (its four links),
 * then the season's calendar and the local clubs, nothing of a client component. `/` and /club-season print one
 * title and description and are both canonically `/` while the hub is home; with the switch forced back to the
 * scores, `/` is the score view again and /club-season is still the hub at its own canonical address, linked from
 * /club-calendar. Another build renders it as a 404.
 *
 * /club-calendar is on there since 2026-12-06, from data/volleyball/club-events.json
 * (the NCVA's girls' events, DATA-SOURCES §1.18): it renders, names its own sport and sources, and passes
 * volleyball's copy rule (scripts/checks/lib/copy/other-sport-words.ts NO_TIES_SPORT_CLAIMS) in the unit run. Field hockey's page reads as it
 * did: the two sentences whose sport words now come from src/site/features/club-calendar/calendar-words.ts are held to their
 * old words here, and tests/site/features/clubs/club-calendar-view.test.ts holds the rest of it, untouched.
 *
 * The volleyball build is loaded with the home page's switch forced each way (tests/support/home-build.ts): the calendar does
 * not read it, so it reads the same whichever way the switch stands. Structural only: no event, date or count of the
 * file is pinned here; tests/data/club-events-file.test.ts holds the file.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import ClubCalendarPage, { generateMetadata as fieldHockeyCalendarMetadata } from '../../../../app/club-calendar/page';
import { restoreBuild, stubBuild } from '../../../support/home-build';
import { textOf } from '../../../support/html-text';

describe.each(['club-season', 'scores'] as const)('/club-calendar in the volleyball build, home forced to %s', (home) => {
  let html: string;
  let meta: ReturnType<typeof import('../../../../app/club-calendar/page').generateMetadata>;
  let file: ReturnType<typeof import('../../../../src/store/clubs/club-events').getClubEventsFile>;
  let rules: typeof import('../../../../scripts/checks/lib/built-html') & typeof import('../../../../scripts/checks/lib/copy/other-sport-words');
  let checkedOn: string;

  beforeAll(async () => {
    stubBuild('volleyball', home);
    const page = await import('../../../../app/club-calendar/page');
    const events = await import('../../../../src/store/clubs/club-events');
    const view = await import('../../../../src/site/features/club-calendar/calendar-view');
    rules = { ...(await import('../../../../scripts/checks/lib/built-html')), ...(await import('../../../../scripts/checks/lib/copy/other-sport-words')) };
    html = renderToStaticMarkup(createElement(page.default));
    meta = page.generateMetadata();
    file = events.getClubEventsFile();
    checkedOn = view.buildClubCalendarView().checkedOn;
  });

  afterAll(restoreBuild);

  it('describes itself as the volleyball club calendar, unofficial and incomplete', () => {
    expect(meta.title).toBe('Club calendar');
    expect(String(meta.description)).toContain('volleyball');
    expect(String(meta.description)).toMatch(/ Unofficial and incomplete\.$/);
    expect(meta.alternates?.canonical).toBe('/club-calendar');
  });

  it('renders every event as an anchor and every resource, and prints the day the list was read', () => {
    expect(file.events.length).toBeGreaterThan(0);
    expect(html).toContain(`As listed ${checkedOn}`);
    for (const e of file.events) expect(html, e.id).toContain(`id="${e.id}"`);
    for (const r of file.resources) expect(html, r.id).toContain(`href="${r.url.replace(/&/g, '&amp;')}"`);
  });

  it('says where its events were read from, and what changes, in its own words', () => {
    const text = textOf(html);
    expect(text).toContain('Check an event’s own page before you go: dates and sites change.');
    expect(text).toContain('was read from the NCVA’s own pages and its public list of events on TM2Sign, on ');
    expect(text).not.toMatch(/field hockey/i);
  });

  it('passes the volleyball copy rule: no other build’s program, no tied game, no goal words', () => {
    // The rule as the volleyball build reads it (OTHER_PROGRAMS: "boys", not "girls").
    expect(rules.noTiesSportClaims('the boys’ season', [])).toHaveLength(1);
    expect(rules.noTiesSportClaims('the girls’ season', [])).toEqual([]);
    const shown = `${rules.visibleText(html)}\n${rules.attributeText(html)}`;
    expect(rules.noTiesSportClaims(shown, [])).toEqual([]);
    expect(rules.noTiesSportClaims(`${String(meta.title)}\n${String(meta.description)}`, [])).toEqual([]);
  });

  it('links the club season’s hub, whichever way the home switch stands', () => {
    expect(html).toMatch(/<a[^>]*href="\/club-season"[^>]*>Club season<\/a>/);
  });

  it('shows no maintainer quote', () => {
    for (const e of file.events) {
      for (const s of e.sources) {
        if (s.quote.length >= 40) expect(html, e.id).not.toContain(s.quote.replace(/&/g, '&amp;'));
      }
    }
  });
});

describe('/club-calendar in the field hockey build', () => {
  const text = textOf(renderToStaticMarkup(createElement(ClubCalendarPage)));

  it('reads as it did where its words now come from calendar-words.ts', () => {
    expect(text).toContain('Check an event’s own page before you go: dates and fields change.');
    expect(text).toContain('was read from its organizer’s own page, or from a club’s or a field hockey association’s page, on ');
    expect(String(fieldHockeyCalendarMetadata().description)).toMatch(/^Northern California club field hockey tournaments, /);
  });

  it('has no link to a club season’s hub: field hockey has none', () => {
    expect(renderToStaticMarkup(createElement(ClubCalendarPage))).not.toContain('href="/club-season"');
  });
});

/** The text of every `<tag …>…</tag>` in `html`, in order (the hub's headings have no nested tag of their own kind). */
function texts(html: string, tag: string): string[] {
  return [...html.matchAll(new RegExp(`<${tag}[ >][\\s\\S]*?</${tag}>`, 'g'))].map((m) => textOf(m[0]).trim());
}

/** The hrefs of the links inside the first `<section …>` whose attributes contain `marker`. */
/** One section of the page, from its marker to its end. */
function section(html: string, marker: string): string {
  const start = html.indexOf(marker);
  if (start < 0) throw new Error(`no section ${marker}`);
  return html.slice(start, html.indexOf('</section>', start));
}

function sectionHrefs(html: string, marker: string): string[] {
  const start = html.indexOf(marker);
  const section = html.slice(start, html.indexOf('</section>', start));
  return [...section.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
}

describe.each(['club-season', 'scores'] as const)('the club season’s hub in the volleyball build, home forced to %s', (home) => {
  let hub: string;
  let routed: string;
  let view: ReturnType<typeof import('../../../../src/site/features/club-season/club-season-view').buildClubSeasonView>;
  let file: ReturnType<typeof import('../../../../src/store/clubs/club-events').getClubEventsFile>;
  let clubs: typeof import('../../../../src/store/clubs/clubs');
  let siteName: string;
  let rules: typeof import('../../../../scripts/checks/lib/built-html') & typeof import('../../../../scripts/checks/lib/copy/other-sport-words');
  let meta: import('next').Metadata;

  beforeAll(async () => {
    stubBuild('volleyball', home);
    const pageModule = await import('../../../../src/site/features/club-season/pages/ClubSeasonPage');
    const route = await import('../../../../app/club-season/page');
    const viewModule = await import('../../../../src/site/features/club-season/club-season-view');
    file = (await import('../../../../src/store/clubs/club-events')).getClubEventsFile();
    clubs = await import('../../../../src/store/clubs/clubs');
    siteName = (await import('../../../../src/site/metadata/site')).SITE_NAME;
    rules = { ...(await import('../../../../scripts/checks/lib/built-html')), ...(await import('../../../../scripts/checks/lib/copy/other-sport-words')) };
    hub = renderToStaticMarkup(createElement(pageModule.ClubSeasonPage));
    routed = renderToStaticMarkup(createElement(route.default));
    view = viewModule.buildClubSeasonView();
    meta = route.generateMetadata();
  });

  afterAll(restoreBuild);

  it('is the same page at /club-season', () => {
    expect(routed).toBe(hub);
  });

  it('has one visually hidden h1, which starts with the site name', () => {
    const h1s = [...hub.matchAll(/<h1[ >]/g)];
    expect(h1s).toHaveLength(1);
    expect(hub).toMatch(/<h1 class="sr-only">/);
    expect(texts(hub, 'h1')[0].startsWith(siteName)).toBe(true);
  });

  it('opens on the way to the high school season: its first section, with the scores, standings, playoffs and teams', () => {
    const first = /<section[^>]*>/.exec(hub)![0];
    expect(first).toContain('aria-labelledby="high-school"');
    expect(first).toContain('data-first=""');
    expect(sectionHrefs(hub, 'aria-labelledby="high-school"')).toEqual(['/schedule', '/standings', '/playoffs', '/teams']);
    expect(texts(hub, 'h2')[0]).toBe('High school season');
  });

  it('has the high school season first, then "Your teams", this season’s leagues, the season calendar, the other seasons’ leagues and the local clubs', async () => {
    // The league blocks (DESIGN §41.9): one per event file, linking each age group's page and each day of play. A league
    // of the page's own season sits above the calendar; another season's (last season's results) below it (DESIGN §46.2).
    const leagues = (await import('../../../../src/site/features/club-season/league/hub-view')).hubLeagues();
    expect(leagues.length).toBeGreaterThan(0);
    const current = leagues.filter((l) => l.season === view.span).map((l) => l.title);
    const earlier = leagues.filter((l) => l.season !== view.span).map((l) => l.title);
    expect(texts(hub, 'h2')).toEqual(['High school season', 'Your teams', ...current, 'Season calendar', ...earlier, 'Local clubs']);
    for (const l of leagues) for (const a of l.ageGroups) expect(hub).toContain(`href="${a.href}"`);
    for (const l of leagues) for (const d of l.days) expect(hub).toContain(`href="${d.href}"`);
  });

  it('offers the team finder to every reader, and "Your teams" (hidden until a team is followed) before it', () => {
    const block = section(hub, 'aria-labelledby="your-teams"');
    expect(block).toMatch(/<li hidden="" data-club-yours=""><a [^>]*href="\/club-season\/your-teams"[^>]*>Your teams<\/a><\/li><li><a [^>]*href="\/club-season\/your-teams#find"[^>]*>Find a club team<\/a><\/li>/);
    expect(block).toMatch(/<p data-club-empty=""/);
  });

  it('prints a calendar entry in its short form, with "Full details" to its entry on /club-calendar', () => {
    const calendar = section(hub, 'aria-labelledby="calendar"');
    const ids = [...calendar.matchAll(/<li id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBe(view.eventCount);
    for (const id of ids) expect(calendar, id).toContain(`href="/club-calendar#${id}"`);
    expect(calendar).not.toContain('Also read from');
    expect(calendar).not.toContain('Run by');
  });

  it('labels each standing score, says an earlier season’s league is one, and carries no team card (they are on /club-season/your-teams)', async () => {
    const leagues = (await import('../../../../src/site/features/club-season/league/hub-view')).hubLeagues(view.span);
    const tops = leagues.flatMap((l) => l.ageGroups.flatMap((a) => a.top));
    expect(tops.some((t) => t.score !== null)).toBe(true);
    for (const t of tops) if (t.score !== null) expect(t.score).toMatch(/^[\d.]+ points$/);
    for (const l of leagues) {
      if (l.season !== view.span) expect(l.seasonNote, l.key).toBe(`These are the ${l.season} season’s results, not the ${view.span} season’s.`);
      else expect(l.seasonNote, l.key).toBeNull();
    }
    expect(leagues.some((l) => l.seasonNote !== null)).toBe(true);
    expect(hub).toContain('These are the 2025-26 season’s results, not the');
    expect(hub).not.toContain('data-club-card');
    expect(hub).toContain('href="/club-season/your-teams"');
  });

  it('prints every event not over on the day the list was read, each with its anchor, and links the calendar', () => {
    const coming = file.events.filter((e) => {
      const last = e.sessions.at(-1) ?? e.end ?? e.start;
      return last === null || last >= file.capturedAt;
    });
    expect(coming.length).toBe(view.eventCount);
    for (const e of coming) expect(hub, e.id).toContain(`id="${e.id}"`);
    expect(hub).toContain('href="/club-calendar"');
  });

  it('links every local club once, and no club based elsewhere', () => {
    const links = [...hub.matchAll(/href="\/clubs\/([^"/]+)"/g)].map((m) => m[1]);
    expect(links).toHaveLength(view.clubCount);
    expect(new Set(links).size).toBe(links.length);
    for (const slug of links) {
      const club = clubs.getClub(slug)!;
      expect(club, slug).toBeDefined();
      expect(['san-francisco', 'peninsula', 'south-bay', 'central-coast', 'east-bay', 'marin'], slug).toContain(club.region);
    }
    for (const c of clubs.getClubs().filter((c) => c.region === 'elsewhere')) expect(links).not.toContain(c.slug);
  });

  it('has no id twice', () => {
    const ids = [...hub.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it('passes the volleyball copy rule, its title and description too', () => {
    const shown = `${rules.visibleText(hub)}\n${rules.attributeText(hub)}`;
    expect(rules.noTiesSportClaims(shown, [])).toEqual([]);
    const title = (meta.title as { absolute: string }).absolute;
    expect(rules.noTiesSportClaims(`${title}\n${String(meta.description)}`, [])).toEqual([]);
  });

  it('takes the root OG card at /club-season, canonically / while it is home and its own address after', () => {
    const url = home === 'club-season' ? '/' : '/club-season';
    expect(meta.alternates?.canonical).toBe(url);
    expect(meta.openGraph?.url).toBe(url);
    expect(meta.openGraph?.images).toBeDefined();
    expect((meta.title as { absolute: string }).absolute).toContain('Club season');
  });
});

describe('/ in the volleyball build with the club season home', () => {
  let page: typeof import('../../../../app/page');
  let hub: typeof import('../../../../src/site/features/club-season/pages/ClubSeasonPage');
  let site: typeof import('../../../../src/site/metadata/site');
  let manifest: typeof import('../../../../app/manifest');
  let current: typeof import('../../../../src/catalog/sports/current');

  beforeAll(async () => {
    stubBuild('volleyball', 'club-season');
    page = await import('../../../../app/page');
    hub = await import('../../../../src/site/features/club-season/pages/ClubSeasonPage');
    site = await import('../../../../src/site/metadata/site');
    manifest = await import('../../../../app/manifest');
    current = await import('../../../../src/catalog/sports/current');
  });

  afterAll(restoreBuild);

  it('renders the hub, after the site’s WebSite JSON-LD', async () => {
    const html = renderToStaticMarkup(await page.default());
    const body = renderToStaticMarkup(createElement(hub.ClubSeasonPage));
    expect(html.endsWith(body)).toBe(true);
    expect(html.slice(0, html.length - body.length)).toMatch(/^<script type="application\/ld\+json">[\s\S]*"WebSite"/);
  });

  it('names the club season in its title and description, canonically /, with the root card as its own file image', () => {
    const meta = page.metadata;
    expect(meta).toEqual(hub.clubSeasonMetadata('/'));
    const title = (meta.title as { absolute: string }).absolute;
    expect(title).toContain('Club season');
    expect(title.split(site.SITE_WORDMARK)).toHaveLength(2);
    expect(String(meta.description)).toContain('club');
    expect(String(meta.description)).toContain(current.SPORT.noun);
    expect(meta.alternates?.canonical).toBe('/');
    expect(meta.openGraph?.url).toBe('/');
    expect(typeof meta.openGraph?.title).toBe('string');
    expect(String(meta.openGraph?.title)).not.toContain(site.SITE_NAME);
    expect((meta.openGraph as { siteName?: string }).siteName).toBe(site.SITE_NAME);
    expect(meta.openGraph).not.toHaveProperty('images');
  });

  it('gives /club-season the same title and description', () => {
    const own = hub.clubSeasonMetadata('/club-season');
    expect(own.title).toEqual(page.metadata.title);
    expect(own.description).toBe(page.metadata.description);
    expect(own.alternates?.canonical).toBe('/');
  });

  it('is where the installed app opens', () => {
    expect(manifest.default().start_url).toBe('/');
  });
});

describe('/ in the volleyball build with the home forced back to the scores', () => {
  let page: typeof import('../../../../app/page');
  let siteName: string;

  beforeAll(async () => {
    stubBuild('volleyball', 'scores');
    page = await import('../../../../app/page');
    siteName = (await import('../../../../src/site/metadata/site')).SITE_NAME;
  });

  afterAll(restoreBuild);

  it('is the score view again, canonically /', async () => {
    expect((page.metadata.title as { absolute: string }).absolute).toBe(`${siteName} Scores & Standings`);
    expect(page.metadata.alternates?.canonical).toBe('/');
    const html = renderToStaticMarkup(await page.default());
    expect(html).toMatch(/<a [^>]*data-today=""/);
    expect(html).toContain('id="find-your-team"');
    expect(html).not.toContain('id="high-school"');
  });
});

describe('the club season’s hub in another build', () => {
  let hub: typeof import('../../../../src/site/features/club-season/pages/ClubSeasonPage');
  let route: typeof import('../../../../app/club-season/page');

  beforeAll(async () => {
    stubBuild('soccer');
    hub = await import('../../../../src/site/features/club-season/pages/ClubSeasonPage');
    route = await import('../../../../app/club-season/page');
  });

  afterAll(restoreBuild);

  it('is a 404 in the soccer build', () => {
    expect(hub.clubSeasonMetadata('/club-season')).toEqual({ title: 'Page not found' });
    expect(route.generateMetadata()).toEqual({ title: 'Page not found' });
    let thrown: unknown;
    try {
      renderToStaticMarkup(createElement(route.default));
    } catch (e) {
      thrown = e;
    }
    expect(String((thrown as { digest?: string } | undefined)?.digest)).toMatch(/^NEXT_HTTP_ERROR_FALLBACK;404/);
  });
});

describe('/ in the field hockey build', () => {
  it('is still the Scores page', async () => {
    const page = await import('../../../../app/page');
    const { SITE_NAME } = await import('../../../../src/site/metadata/site');
    expect((page.metadata.title as { absolute: string }).absolute).toBe(`${SITE_NAME} Scores & Standings`);
    const html = renderToStaticMarkup(await page.default());
    expect(html).toMatch(/<a [^>]*data-today=""/);
    expect(html).toContain('id="find-your-team"');
  });
});

describe('src/site/features/club-season', () => {
  it('holds no client component but the Follow control, the pruning piece, the team finder and their hook (follow/), which no page imports statically', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const path = await import('node:path');
    const root = path.join(import.meta.dirname, '..', '..', '..', '..', 'src', 'site', 'features', 'club-season');
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    const client = files.filter((f) => /^['"]use client['"]/m.test(readFileSync(path.join(root, f), 'utf8'))).map((f) => f.split(path.sep).join('/')).sort();
    expect(client).toEqual(['follow/FindClubTeam.tsx', 'follow/FollowTeamButton.tsx', 'follow/PruneFollows.tsx', 'follow/use-club-follows.ts']);
    // The hub and the day page are server pages: nothing under pages/ or league/ imports a client module, so their first-load JS is the shell's.
    // The team page and the followed teams' page import theirs (the Follow control, the pruning piece) inside a branch the
    // bundler folds on the build, so no other build carries a chunk for either.
    for (const f of files.filter((f) => /^(pages|league)\//.test(f))) {
      const code = readFileSync(path.join(root, f), 'utf8');
      expect(code, f).not.toMatch(/from '[^']*(FollowTeamButton|use-club-follows|PruneFollows|FindClubTeam)'/);
    }
    for (const [f, mod] of [['pages/TeamSeasonPage.tsx', 'FollowTeamButton'], ['pages/YourTeamsPage.tsx', 'PruneFollows'], ['pages/YourTeamsPage.tsx', 'FindClubTeam']]) {
      const code = readFileSync(path.join(root, f), 'utf8');
      expect(code, f).toMatch(new RegExp(`if \\(process\\.env\\.SCVAL_SPORT === 'volleyball'\\) \\{\\s*const \\{ default: \\w+ \\} = await import\\('\\.\\./follow/${mod}'\\)`));
    }
  });
});
