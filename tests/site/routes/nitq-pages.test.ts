/**
 * The NITQ pages (app/tournaments/**, DESIGN §49, §49.8, §57), rendered on the committed data: the season hub
 * (/tournaments/nitq/2026-27), which tracks the qualifiers weekend by weekend, and each site's pages
 * (/tournaments/nitq-<site>/2027/…), the festival family's (src/site/features/tournaments/event/pages/*) with the
 * site's own params, metadata, links, follow hooks and copy. Placement games are crossovers, never "finals"; the rules
 * are USA Field Hockey's indoor regulations; SF Hawks, the one California club so far, gets both hubs' California
 * section.
 *
 * The refresh (.github/workflows/update-data-nitq.yml) runs this file as its non-blocking copy check, so a test here
 * may depend on what the committed sites hold, never on how far the season has got.
 */

import type { Metadata } from 'next';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { generateStaticParams as editionParams } from '../../../app/tournaments/[series]/[edition]/page';
import { generateStaticParams as divisionParamsRoute } from '../../../app/tournaments/[series]/[edition]/[division]/page';
import { generateStaticParams as clubsParamsRoute } from '../../../app/tournaments/[series]/[edition]/clubs/page';
import { generateStaticParams as clubParamsRoute } from '../../../app/tournaments/[series]/[edition]/clubs/[club]/page';
import { generateStaticParams as scheduleParamsRoute } from '../../../app/tournaments/[series]/[edition]/schedule/page';
import { generateStaticParams as teamParamsRoute } from '../../../app/tournaments/[series]/[edition]/teams/[team]/page';
import { crossoversSummary } from '../../../src/site/features/tournaments/event/division-view';
import { buildNitqSeasonView } from '../../../src/site/features/tournaments/event/nitq-season-view';
import {
  festivalClubSlugs,
  festivalDivisionSlugs,
  festivalInfo,
  festivalTeamSlugs,
  getFestival,
  getNitqOfficial,
  nitqSites,
  nitqTeamSlugs,
} from '../../../src/store/tournaments/live-event-files';
import { NITQ_SEASON, nitqPlaces, nitqWeekends } from '../../../src/domain/tournaments/nitq-season';
import { FESTIVAL_EVENTS } from '../../../src/domain/tournaments/live-events';
import { nitqLegacyRedirects } from '../../../src/domain/tournaments/redirects';
import { stripTags } from '../../support/html-text';
import { festivalRoutes, nitqSeasonRoutes, params, routesAt } from '../../support/tournament-routes';

const KEY = 'nitq/brighton' as const;
const FILE = getFestival(KEY);
const EVENT = festivalInfo(KEY);
const render = (node: React.ReactElement) => renderToStaticMarkup(node);
const text = (html: string) => stripTags(html).replace(/\s+/g, ' ');
const SITE = {};
/** Brighton's routes (/tournaments/nitq-brighton/2027/…) and the season hub's (/tournaments/nitq/2026-27). */
const R = festivalRoutes(KEY);
const SEASON = nitqSeasonRoutes();
const BASE = R.base;
const SEASON_BASE = FESTIVAL_EVENTS.nitq.base;
/** A site's pages' base, from its slug. */
const siteBase = (slug: string) => festivalInfo(`nitq/${slug}`).base;

const season = render(await SEASON.Hub());
const hub = render(await R.Hub(params(SITE)));
const schedule = render(await R.Schedule(params(SITE)));
const clubs = render(await R.Clubs(params(SITE)));
const division = render(await R.Division(params({ ...SITE, division: 'u16' })));
const club = render(await R.Club(params({ ...SITE, club: 'sf-hawks' })));
const team = render(await R.Team(params({ ...SITE, team: 'u16-sf-hawks' })));
const PAGES = { hub, schedule, clubs, division, club, team };
const collegeville = render(await routesAt('nitq-collegeville', '2027').Hub());

/**
 * The route params of the NITQ sites' live editions, each as its site's slug and the page's own params. A site's
 * earlier qualifiers are archived editions of the same series (2025, 2026: DESIGN §58), with pages of their own.
 */
const sitesOf = <T extends { series: string; edition: string }>(all: T[]) =>
  all
    .filter((p) => p.series.startsWith('nitq-') && p.edition === '2027')
    .map((p) => {
      const { series, ...rest } = p;
      delete (rest as Partial<T>).edition;
      return { site: series.slice('nitq-'.length), ...(rest as Omit<T, 'series' | 'edition'>) };
    });
const hubParams = () => sitesOf(editionParams());
const scheduleParams = () => sitesOf(scheduleParamsRoute());
const clubsParams = () => sitesOf(clubsParamsRoute());
const divisionParams = () => sitesOf(divisionParamsRoute());
const clubParams = () => sitesOf(clubParamsRoute());
const teamParams = () => sitesOf(teamParamsRoute());

describe('params', () => {
  const slugs = nitqSites().map((s) => s.site.slug);

  it('prerenders each site with a posted schedule, and no other', () => {
    expect(hubParams().map((p) => p.site)).toEqual(slugs);
    expect(scheduleParams().map((p) => p.site)).toEqual(slugs);
    expect(clubsParams().map((p) => p.site)).toEqual(slugs);
    expect(slugs).toContain('brighton');
    expect(slugs.length).toBeLessThanOrEqual(NITQ_SEASON.sites.length);
  });

  it('prerenders every division, club and team of each site, under that site', () => {
    for (const { site, key } of nitqSites()) {
      const of = <T extends { site: string }>(all: T[]) => all.filter((p) => p.site === site.slug);
      expect(of(divisionParams()).map((p) => p.division), site.slug).toEqual(festivalDivisionSlugs(key));
      expect(of(clubParams()).map((p) => p.club), site.slug).toEqual(festivalClubSlugs(key));
      expect(of(teamParams()).map((p) => p.team), site.slug).toEqual(festivalTeamSlugs(key));
    }
    expect(teamParams().length).toBe(nitqTeamSlugs().length);
    expect(clubParams()).toContainEqual({ site: 'brighton', club: 'sf-hawks' });
  });

  it('sends each of the old single-site URLs to Brighton’s, permanently, in field hockey’s build alone', () => {
    const redirects = nitqLegacyRedirects(true);
    expect(redirects.map((r) => [r.source, r.destination])).toEqual([
      ['/nitq/schedule', `${BASE}/schedule`],
      ['/nitq/clubs', `${BASE}/clubs`],
      ['/nitq/clubs/:club', `${BASE}/clubs/:club`],
      ['/nitq/teams/:team', `${BASE}/teams/:team`],
      ['/nitq/u16', `${BASE}/u16`],
      ['/nitq/u19', `${BASE}/u19`],
    ]);
    expect(BASE).toBe('/tournaments/nitq-brighton/2027');
    expect(redirects.every((r) => r.permanent)).toBe(true);
    expect(nitqLegacyRedirects(false)).toEqual([]);
    // No site may take a slug an old URL holds.
    for (const s of NITQ_SEASON.sites) expect(['schedule', 'clubs', 'teams', 'u16', 'u19']).not.toContain(s.slug);
  });
});

describe('metadata', () => {
  const all: Array<[string, Promise<Metadata> | Metadata]> = [
    [SEASON_BASE, SEASON.hubMetadata()],
    [BASE, R.hubMetadata(params(SITE))],
    [`${BASE}/schedule`, R.scheduleMetadata(params(SITE))],
    [`${BASE}/clubs`, R.clubsMetadata(params(SITE))],
    [`${BASE}/u16`, R.divisionMetadata(params({ ...SITE, division: 'u16' }))],
    [`${BASE}/clubs/sf-hawks`, R.clubMetadata(params({ ...SITE, club: 'sf-hawks' }))],
    [`${BASE}/teams/u16-sf-hawks`, R.teamMetadata(params({ ...SITE, team: 'u16-sf-hawks' }))],
  ];

  it('every page: its title, an "Unofficial." description, its own canonical, and the root OG card', async () => {
    for (const [path, pending] of all) {
      const meta = await pending;
      expect(meta.title, path).toBeTruthy();
      expect(String(meta.title), path).not.toMatch(/National Hockey Festival|Shooting Star/);
      expect(String(meta.description), path).toMatch(/Unofficial\.$/);
      expect(String(meta.description), path).not.toMatch(/finals/i);
      expect(meta.alternates?.canonical, path).toBe(path);
      expect(meta.openGraph?.url, path).toBe(path);
      expect(meta.openGraph?.images, path).toBeTruthy();
    }
    expect((await all[0]![1]).title).toBe('National Indoor Tournament Qualifiers');
    expect(String((await all[1]![1]).title)).toContain('Brighton');
  });

  it('an unknown param gets a not-found title, not a throw', async () => {
    expect((await R.divisionMetadata(params({ ...SITE, division: 'nope' }))).title).toBe('Division not found');
    expect((await R.clubMetadata(params({ ...SITE, club: 'nope' }))).title).toBe('Club not found');
    expect((await R.teamMetadata(params({ ...SITE, team: 'nope' }))).title).toBe('Team not found');
  });
});

describe('the season hub, /tournaments/nitq/2026-27', () => {
  const t = text(season);
  const view = buildNitqSeasonView();

  it('says where the season stands: the weekend, the sites played, the NIT places decided', () => {
    expect(t).toContain('National Indoor Tournament Qualifiers');
    expect(t).toContain(`${NITQ_SEASON.season} · 14 sites · Dec 12–Jan 18`);
    expect(t).toMatch(/Weekend \d+ of \d+ · \d+ of 14 sites played · \d+ of 324 NIT places decided/);
    expect(view.places).toBe(nitqPlaces('U16') + nitqPlaces('U19'));
    expect(nitqPlaces('U16')).toBe(14 * 12);
    expect(nitqPlaces('U19')).toBe(13 * 12);
  });

  it('leads with the weekend under way or the last played, then the next, each site linked to its pages', () => {
    expect(season).toContain('id="weekend"');
    expect(season.indexOf('id="weekend"')).toBeLessThan(season.indexOf('id="qualified"'));
    expect(['This weekend', 'Last weekend']).toContain(view.current?.heading);
    for (const s of view.current!.sites) if (s.href) expect(season).toContain(`href="${s.href}"`);
    if (view.next) expect(season).toContain('id="next"');
  });

  it('lists every team qualified so far by age group and site, each linked to its team page at its site', () => {
    expect(season).toContain('id="qualified"');
    for (const age of view.ages) {
      expect(t).toContain(age.name);
      expect(t).toContain(`NIT ${age.nit}`);
      for (const g of age.sites) for (const { team: ref } of g.teams) expect(season).toContain(`href="${siteBase(g.slug)}/teams/${ref.slug}"`);
    }
    expect(t).toContain('SF Hawks U19');
    expect(season).toContain(`href="${NITQ_SEASON.qualifiedUrl}"`);
  });

  it('prints each played site’s 1st v 1st games with their scores, and the site’s own page the same', () => {
    const sites = view.ages.flatMap((a) => a.sites);
    for (const g of sites) {
      expect(g.winners.length, g.slug).toBeGreaterThan(0);
      expect(g.winners.flatMap((w) => w.sides.map((s) => s.team!.id)).length + g.others.length, g.slug).toBe(g.teams.length);
    }
    // Collegeville is over: 7–0, 7–0 and 5–4 at U16.
    for (const page of [t, text(collegeville)]) {
      expect(page).toContain('Electric Surge Following 7–0 PA United U16 Silver');
      expect(page).toContain('New Heights U16 Black Following 5–4 MAYHEM Blizzard');
    }
    // Ithaca's Pool A v F was level, and the shoot-out's result is not posted: no winner is named.
    expect(t).toMatch(/NJ GRIT U16 Ruby Following 1–1 Spirit of USA 1 Following Shoot-out, result not posted/);
  });

  it('marks a site Official once USA Field Hockey lists it, and names its teams as the list does', () => {
    const lists = getNitqOfficial().lists;
    const listed = view.ages.flatMap((a) => a.sites).filter((g) => g.official);
    expect(listed.length).toBe(lists.length);
    for (const g of listed) expect(g.teams).toHaveLength(12);
    expect(t).toContain('Collegeville, Pa. Dec 12 · Official');
    expect(t).toMatch(/Brighton, Mich\. Dec 19 · (From the results|Official)/);
  });

  it('stars a followed team wherever it is listed, keyed off the season’s one follow list', () => {
    expect(season).toContain('[data-nitq-follow~=u19-sf-hawks] [data-fest-team=u19-sf-hawks]');
    expect(season).not.toMatch(/\[data-(fest|star)-follow/);
    expect(season).toMatch(/data-fest-team="u19-sf-hawks"/);
  });

  it('shows the California teams under the site they played', () => {
    expect(season).toContain('id="california"');
    const cal = view.california.find((c) => c.slug === 'brighton')!;
    expect(cal.cards.map((c) => c.team.name)).toEqual(['SF Hawks U16', 'SF Hawks U19']);
    expect(t).toContain('Did not qualify for the NIT · 4th in Pool E');
  });

  it('lists all 14 sites in date order, linking only those with a schedule, and says what the qualifiers are', () => {
    expect(view.sites.map((s) => s.slug)).toEqual(NITQ_SEASON.sites.map((s) => s.slug));
    for (const s of view.sites) expect(s.href === null, s.slug).toBe(s.state === 'unposted');
    expect(t).toContain('Schedule not posted yet');
    expect(t).toContain('Spring City, Pa. U16 only');
    expect(season).toContain(`href="${NITQ_SEASON.infoUrl}"`);
    expect(t).toContain('the top 12 of each age group at each site go to the National Indoor Tournament in February');
    expect(t).not.toMatch(/\bundefined\b|\bNaN\b|champion/i);
  });
});

describe('the season view, on parts of the season', () => {
  const all = nitqSites();
  const only = (...slugs: string[]) => buildNitqSeasonView(all.filter((s) => slugs.includes(s.site.slug)));

  it('before any site is posted: no weekend yet, the first next, nothing qualified', () => {
    const view = buildNitqSeasonView([]);
    expect(view.current).toBeNull();
    expect(view.next?.heading).toBe('First weekend');
    expect(view.next?.dates).toBe('Dec 12–13');
    expect(view.filled).toBe(0);
    expect(view.status).toBe('6 weekends, starting Dec 12 · 0 of 14 sites played · 0 of 324 NIT places decided');
  });

  it('with the first weekend played: it is the last weekend, and the next lists its sites unposted', () => {
    const view = only('collegeville');
    expect(view.current?.heading).toBe('Last weekend');
    expect(view.current?.sites.map((s) => [s.slug, s.state, s.official])).toEqual([['collegeville', 'final', true]]);
    expect(view.next?.heading).toBe('Next');
    expect(view.next?.sites.map((s) => s.slug)).toEqual(nitqWeekends()[1]!.sites.map((s) => s.slug));
    expect(view.filled).toBe(24);
    expect(view.status).toBe('Weekend 1 of 6 · 1 of 14 sites played · 24 of 324 NIT places decided');
  });

  it('groups each age group’s qualified teams by site, in the host table’s order', () => {
    const view = only('collegeville', 'brighton');
    expect(view.ages.map((a) => a.sites.map((g) => g.slug))).toEqual([
      ['collegeville', 'brighton'],
      ['collegeville', 'brighton'],
    ]);
    expect(view.ages[0]!.meta).toBe('24 of 168 places decided');
  });
});

describe('a site’s pages', () => {
  it('link only within the site and to the season hub among the event pages', () => {
    for (const [name, html] of Object.entries(PAGES)) {
      expect(html, name).not.toMatch(/href="\/(?:tournaments\/)?(festival|shootingstar)/);
      expect(html, name).toContain(`href="${BASE}/schedule"`);
      expect(html, name).toContain(`href="${SEASON_BASE}"`);
      expect(html, name).not.toMatch(/href="\/nitq\/(schedule|clubs|teams|u16|u19)\b/);
    }
  });

  it('call the placement games crossovers, never finals, and name no champion', () => {
    for (const [name, html] of Object.entries(PAGES)) {
      const t = stripTags(html);
      // "final" is a game's status ("0 of 41 games final") and a pool's "final order"; a placement game is never one.
      expect(t, name).not.toMatch(/\bfinals\b|\bFinal:|\b(?:1st|2nd|3rd|4th) v \S+ final\b/i);
      expect(t, name).not.toMatch(/champion|eliminat/i);
      expect(t, name).not.toMatch(/\bundefined\b|\bNaN\b/);
    }
    expect(stripTags(schedule)).toContain('1st v 1st crossover');
  });

  it('print the venue’s single site nowhere on a game row: "Field 1" alone', () => {
    const statuses = [...schedule.matchAll(/<div class="sx-game-status"><span>([^<]*)<\/span>/g)].map((x) => x[1]);
    expect(statuses.length).toBe(FILE.games.length);
    for (const s of statuses) expect(s).toMatch(/^Field \d+$/);
  });
});

describe('a site’s hub', () => {
  it('ships a hidden "Your teams" card for every team, each shown by its own slug in the season’s follow list', () => {
    expect(hub.match(/data-fest-card="/g)?.length).toBe(FILE.teams.length);
    expect(hub).toContain('[data-nitq-follow~=u16-sf-hawks] [data-fest-empty]');
    expect(hub).not.toContain('html[data-nitq-follow] [data-fest-empty]');
    expect(hub).not.toMatch(/\[data-(fest|star)-follow/);
  });

  it('has a California section with SF Hawks’ two teams', () => {
    expect(hub).toContain('id="california"');
    const t = text(hub);
    expect(t).toContain('Northern California');
    expect(t).toContain('SF Hawks U16');
    expect(t).toContain('SF Hawks U19');
  });

  it('says what the qualifier is, where its rules come from, and that it has no live state', () => {
    const t = text(hub);
    expect(t).toContain('one of USA Field Hockey’s fourteen regional National Indoor Tournament Qualifiers');
    expect(t).toContain('12 teams of each age group at each site go to the NIT');
    expect(t).toContain('two 12.5-minute halves');
    expect(t).toContain('Tied — shoot-out');
    expect(t).toContain('only as to come or final');
    expect(hub).toContain(`href="${EVENT.rulesUrl}"`);
    expect(hub).toContain(`href="${EVENT.infoUrl}"`);
    expect(hub).toContain(`href="${SEASON_BASE}#qualified"`);
  });
});

describe('who has qualified for the NIT (DESIGN §49.7)', () => {
  it('the hub opens with each age group’s 12, pool winners first, and links USA Field Hockey’s list', () => {
    const t = text(hub);
    expect(hub.indexOf('id="qualified"')).toBeGreaterThan(-1);
    expect(hub.indexOf('id="qualified"')).toBeLessThan(hub.indexOf('id="your-teams"'));
    expect(t).toContain('Qualified for the NIT 24 of 24 places decided');
    expect(t).toContain('each pool’s winner and the winner of each 2nd v 3rd crossover');
    expect(t).toMatch(/U16 12 of 12 places decided( · Official)? 1st v 1st, both already qualified Pinnacle Sky Following 5–3 Texas Pride Red/);
    expect(t).toMatch(/Won a 2nd v 3rd crossover .*SF Hawks U19 Following 4–1 FDL U19 White/);
    expect(hub).toContain(`href="${NITQ_SEASON.qualifiedUrl}"`);
  });

  it('a site USA Field Hockey has listed says so, and names its list’s teams', () => {
    const t = text(collegeville);
    expect(t).toContain('U16 12 of 12 places decided · Official');
    expect(t).toContain('As USA Field Hockey lists them');
    for (const name of ['Electric Surge', 'X-Calibur FHC U16 Steel']) expect(t).toContain(name);
  });

  it('every card and team page says whether its team qualified, and how', () => {
    expect(hub.match(/data-nit-qualify="qualified"/g)?.length).toBeGreaterThanOrEqual(24);
    const california = text(hub.slice(hub.indexOf('id="california"'), hub.indexOf('id="latest"')));
    expect(california).toContain('Qualified for the NIT · Won 2nd v 3rd crossover');
    expect(california).toContain('Did not qualify for the NIT · 4th in Pool E');
    expect(text(team)).toContain('NIT Did not qualify · 4th in Pool E');
  });

  it('the division page lists its own age group’s 12', () => {
    const t = text(division);
    expect(division).toContain('href="#qualified"');
    expect(t).toContain('Qualified for the NIT 12 of 12 places decided');
    expect(t).not.toContain('SF Hawks U19');
  });
});

describe('crossovers', () => {
  it('the division page lists each pair of pools’ pairings, the mirrored 2nd v 3rd once', () => {
    const t = text(division);
    expect(t).toContain('Pool A v Pool F: 1st v 1st, 2nd v 3rd both ways and 4th v 4th');
    expect(t).toContain('A crossover level at the end goes straight to a shoot-out.');
    expect(division).toContain('id="bracket"');
    expect(t).toContain('TourneyMachine’s order among them settles nothing.');
    expect(t).not.toContain('alphabetically');
  });

  it('a team page names the crossover it played', () => {
    const t = text(team);
    const sf = FILE.teams.find((x) => x.slug === 'u16-sf-hawks')!;
    const named = FILE.games.find((g) => g.kind === 'placement' && g.sides.some((x) => x.teamId === sf.id))!;
    expect(t).toContain(`${named.number} in the crossovers`);
    expect(t).not.toContain('If 1st in Pool E');
  });

  it('crossoversSummary of no columns says only what holds for any', () => {
    expect(crossoversSummary([])).toMatch(/^No knockout bracket\./);
  });
});

describe('the layouts', () => {
  it('a site’s ships its teams’ follow marks, keyed off data-nitq-follow; the season’s none', async () => {
    const site = render((await R.Layout({ children: createElement('main') })) as React.ReactElement);
    expect(site).toContain('[data-nitq-follow~=u16-sf-hawks]');
    expect(site).not.toMatch(/\[data-(fest|star)-follow/);
    const all = render((await SEASON.Layout({ children: createElement('main') })) as React.ReactElement);
    expect(all).not.toContain('[data-nitq-follow~=');
    // Both lead up to their series and /tournaments (DESIGN §57).
    for (const html of [site, all]) expect(html).toMatch(/<nav aria-label="Breadcrumb"[^>]*>.*href="\/tournaments"/);
    expect(site).toContain('href="/tournaments/nitq-brighton"');
    expect(all).toContain('href="/tournaments/nitq"');
  });
});

/**
 * What the copy says of every site, held against the data here (ci, and the refresh's non-blocking check) and not in
 * tests/data/nitq-file.test.ts (which every refresh runs before it commits): a site played to another format must not
 * stop the scores updating, but should be seen so the copy is fixed.
 */
describe('the event as the copy describes it', () => {
  it('pairs pools for the crossovers by place at every site: 1st v 1st, 2nd v 3rd both ways, 4th v 4th', () => {
    for (const { site, file } of nitqSites()) {
      for (const g of file.games.filter((x) => x.kind === 'placement')) {
        const [a, b] = g.sides.map((s) => s.source!);
        expect(a!.poolId, `${site.slug} ${g.number}`).not.toBe(b!.poolId);
        expect([a!.place, b!.place].sort().join(' v '), `${site.slug} ${g.number}`).toMatch(/^(1 v 1|2 v 3|4 v 4)$/);
      }
    }
  });

  it('has no crossover game between named teams of two pools at any site (all are fed from places)', () => {
    for (const { site, file } of nitqSites()) expect(file.games.every((g) => g.kind !== 'crossover'), site.slug).toBe(true);
  });

  it('gives each site’s age groups U-16 and U-19 girls’ divisions, indoors', () => {
    for (const { site, file } of nitqSites()) {
      for (const d of file.divisions) expect([d.slug, d.name, d.short, d.format], site.slug).toEqual([d.slug, `U-${d.short.slice(1)} Girls`, d.short, 'Indoor']);
      expect(file.divisions.map((d) => d.slug).every((s) => s === 'u16' || s === 'u19'), site.slug).toBe(true);
    }
  });
});

/** The names the pages print (ci only), as TourneyMachine and USA Field Hockey published them on 2026-12-18. */
describe('the event’s names as published on 2026-12-18', () => {
  it('Brighton is the 2026 Legacy Center Sports Complex NITQ, Dec 19–20, at the Legacy Center in Brighton, Mich.', () => {
    const t = FILE.tournament;
    expect([t.id, t.name, t.startDate, t.endDate, t.timeZone, t.utcOffset]).toEqual([
      EVENT.tournamentId,
      '2026 Legacy Center Sports Complex NITQ',
      '2026-12-19',
      '2026-12-20',
      'America/New_York',
      '-05:00',
    ]);
    expect([t.venue.name, t.venue.city, t.venue.state]).toEqual(['Legacy Center', 'Brighton', 'MI']);
    expect(stripTags(hub)).toContain('Brighton, MI');
  });

  it('lists SF Hawks in both of Brighton’s divisions, under San Francisco Hawks', () => {
    for (const slug of ['u16-sf-hawks', 'u19-sf-hawks'])
      expect(
        FILE.teams.some((t) => t.slug === slug),
        slug,
      ).toBe(true);
    expect(stripTags(clubs)).toContain('San Francisco Hawks');
    expect(stripTags(club)).toContain('SF Hawks U16');
  });
});
