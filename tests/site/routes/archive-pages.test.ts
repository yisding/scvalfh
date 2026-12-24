/**
 * The archived editions' pages (DESIGN §44, §58), under /tournaments: the index's Last season lists every past
 * edition by region with its champions and the local clubs' teams, says which events published nothing, and lists the
 * ranking-results editions by series; an edition page lists its divisions, its series' other years and its sources;
 * a division page prints the pool tables and every game; both carry the edition's tabs and the breadcrumb; a
 * ranking-only edition reads right with its sparser fields; and the archive is reached from the club pages, the club
 * calendar, this year's event pages, the More sheet and the sitemap. The view helpers rank pools and word finishes.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import ClubPage from '../../../app/clubs/[slug]/page';
import sitemap from '../../../app/sitemap';
import DivisionRoute, { generateMetadata as divisionMetadataRoute, generateStaticParams as divisionParams } from '../../../app/tournaments/[series]/[edition]/[division]/page';
import EditionLayoutRoute from '../../../app/tournaments/[series]/[edition]/layout';
import EditionRoute, { generateMetadata as editionMetadataRoute, generateStaticParams as editionParams } from '../../../app/tournaments/[series]/[edition]/page';
import IndexRoute from '../../../app/tournaments/page';
import SeriesRoute from '../../../app/tournaments/[series]/page';
import { eventRow } from '../../../src/site/features/club-calendar/calendar-view';
import { MORE_LINKS } from '../../../src/site/shell/nav-links';
import { buildHubView } from '../../../src/site/features/tournaments/index/archive-index-view';
import {
  divisionHref,
  editionHref,
  nextLink,
} from '../../../src/site/features/tournaments/archive/archive-links';
import {
  finishWords,
  poolRanks,
  teamRecord,
} from '../../../src/site/features/tournaments/archive/team-results';
import { playedGames, underWay } from '../../../src/site/features/tournaments/archive/edition-view';
import { getPastEditions, getPastMissing } from '../../../src/store/tournaments/past-results';
import { getRankingEditions } from '../../../src/store/tournaments/ranking-results';
import type { PastDivision, PastEdition, PastPoolRow } from '../../../src/domain/tournaments/past-results-schema';
import { getClubEvents } from '../../../src/store/clubs/club-events';
import { archiveAddress } from '../../../src/domain/tournaments/editions';
import { FIXED_PAGES } from '../../../scripts/checks/lib/prerender/fixed-pages';
import { stripTags } from '../../support/html-text';
import { festivalRoutes, params, upcomingRoutes } from '../../support/tournament-routes';

// This year's event pages, at /tournaments/<series>/<edition> (DESIGN §57), through the real route files.
const SUNSHINE = upcomingRoutes('sunshine');
const { Hub: FestivalPage } = festivalRoutes('festival');
const { Hub: ShootingStarPage } = festivalRoutes('shootingstar');
const { Hub: SunshinePage } = SUNSHINE;
const render = (node: React.ReactElement) => renderToStaticMarkup(node);

const hub = render(createElement(IndexRoute));
const editions = getPastEditions();
const sunshine = editions.find((e) => e.id === 'sunshine-showcase-2026')!;

/** An archived file's edition and division pages, through the real route files, by the file's id. */
const fileOf = (id: string): PastEdition => [...editions, ...getRankingEditions()].find((e) => e.id === id)!;
const routeParams = (id: string) => {
  const { series, edition } = archiveAddress(fileOf(id));
  return { series, edition };
};
const EditionPage = (id: string) => EditionRoute(params(routeParams(id)));
const DivisionPage = (id: string, division: string) => DivisionRoute(params({ ...routeParams(id), division }));
/** The edition's page inside its layout (the breadcrumb). */
const withLayout = async (id: string, page: React.ReactElement) =>
  render((await EditionLayoutRoute({ children: page, params: Promise.resolve(routeParams(id)) } as never)) as React.ReactElement);
const href = (id: string) => editionHref(fileOf(id));

describe('the hub', () => {
  it('lists every edition under its region, with its champions', () => {
    for (const e of editions) expect(hub).toContain(`href="${editionHref(e)}"`);
    const text = stripTags(hub);
    expect(text).toContain('Northern California');
    for (const d of sunshine.divisions) {
      const champ = d.teams.find((t) => t.key === d.placements.find((p) => p.place === 1)!.team)!;
      expect(text).toContain(champ.name);
    }
  });

  it('says which events published no results, with the pages read', () => {
    const text = stripTags(hub);
    for (const m of getPastMissing().events) {
      expect(text).toContain(m.name);
      for (const l of m.looked) expect(hub).toContain(`href="${l.url.replace(/&/g, '&amp;')}"`);
    }
    expect(text).toContain('UC Davis');
  });

  it('links each club with teams to its own page', () => {
    const view = buildHubView(editions, getPastMissing().events);
    expect(view.clubs.map((c) => c.slug)).toContain('sf-hawks');
    expect(hub).toContain('href="/clubs/sf-hawks#last-season"');
  });

  it('says which players are listed, and that only U14 and older divisions are', () => {
    expect(stripTags(hub)).toContain('by name and shirt number only');
    expect(stripTags(hub)).toContain('only in U14 and older divisions.');
  });
});

describe('an edition and a division', () => {
  it('build a page for every edition and division at its address under /tournaments', () => {
    for (const e of editions) {
      expect(editionParams()).toContainEqual(routeParams(e.id));
      for (const d of e.divisions) expect(divisionParams()).toContainEqual({ ...routeParams(e.id), division: d.slug });
    }
    expect(href('national-hockey-festival-2025')).toBe('/tournaments/festival/2025');
    expect(href('cal-cup-2026')).toBe('/tournaments/cal-cup/2026');
    expect(divisionHref(fileOf('cal-cup-2026'), { slug: 'u14-girls' })).toBe('/tournaments/cal-cup/2026/u14-girls');
  });

  it('an edition lists its divisions and quotes its sources', async () => {
    const html = render(await EditionPage(sunshine.id));
    for (const d of sunshine.divisions) expect(html).toContain(`href="${href(sunshine.id)}/${d.slug}"`);
    for (const s of sunshine.sources) expect(html).toContain(s.url.replace(/&/g, '&amp;'));
    expect(stripTags(html)).toContain('SF Hawks U16');
  });

  it('an edition and its divisions carry the tab row and the breadcrumb, the current tab lit', async () => {
    const cal = fileOf('cal-cup-2026');
    const page = await EditionPage(cal.id);
    const html = await withLayout(cal.id, page);
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('href="/tournaments"');
    expect(html).toContain('href="/tournaments/cal-cup">Cal Cup</a>');
    expect(html).toContain('<ul class="sx-tabs">');
    expect(html.match(/class="sx-tab"/g)?.length).toBe(1 + cal.divisions.length);
    const lit = (h: string) => [...h.matchAll(/<a [^>]*aria-current="page"[^>]*>([^<]*)<\/a>/g)].map((x) => [x[0].match(/href="([^"]*)"/)![1], x[1]]);
    expect(lit(html)).toEqual([[href(cal.id), 'Overview']]);
    const division = render(await DivisionPage(cal.id, 'u14-girls'));
    expect(lit(division)).toEqual([[`${href(cal.id)}/u14-girls`, cal.divisions.find((d) => d.slug === 'u14-girls')!.name]]);
    // No live furniture: no freshness line, no follow marks.
    expect(division).not.toContain('data-fest-stamp');
    expect(html).not.toContain('<style');
  });

  it('an edition lists its series’ other years, the live edition among them', async () => {
    const html = render(await EditionPage('national-hockey-festival-2025'));
    const other = html.slice(html.indexOf('id="other-years"'), html.indexOf('</section>', html.indexOf('id="other-years"')));
    expect(other).toContain('href="/tournaments/festival/2026"');
    expect(other).toContain('href="/tournaments/festival/2024"');
    expect(other).not.toContain('href="/tournaments/festival/2025"');
  });

  it('the metadata name the edition and the division, canonical at the new address', async () => {
    const m = await editionMetadataRoute(params(routeParams(sunshine.id)));
    expect(m.alternates?.canonical).toBe(href(sunshine.id));
    const d = await divisionMetadataRoute(params({ ...routeParams(sunshine.id), division: 'u16-girls' }));
    expect(d.alternates?.canonical).toBe(`${href(sunshine.id)}/u16-girls`);
    expect(String(d.title)).toContain(sunshine.name);
  });

  it('a division prints its pool tables and every game, the local teams marked', async () => {
    const d = sunshine.divisions.find((x) => x.slug === 'u16-girls')!;
    const html = render(await DivisionPage(sunshine.id, d.slug));
    for (const p of d.pools) expect(stripTags(html)).toContain(p.name);
    const hawks = d.teams.find((t) => t.club === 'sf-hawks')!;
    expect(html).toContain(`id="t-${hawks.key}"`);
    expect(html).toContain('sx-self');
    expect(html.match(/class="sx-game[ "]/g)?.length ?? 0).toBe(d.games.length);
  });

  it('a game’s field is on its note line, so the narrow status slot holds the time alone', async () => {
    // The status slot is 4.25rem and never wraps: "Youth Field A" under the time ran on under the team names, and
    // "Arroyo Vista Community Park Field 4" across them. The note line wraps.
    const cal = editions.find((e) => e.id === 'cal-cup-2026')!;
    const d = cal.divisions.find((x) => x.slug === 'u14-girls')!;
    const html = render(await DivisionPage(cal.id, d.slug));
    const statuses = [...html.matchAll(/<div class="sx-game-status">(.*?)<\/div>/g)].map((x) => x[1]!);
    expect(statuses.length).toBe(d.games.length);
    for (const s of statuses) expect(s).toMatch(/^(<span>\d{1,2}:\d\d [AP]M<\/span>)?$/);
    const notes = [...html.matchAll(/<div class="sx-game-note">([^<]*)<\/div>/g)].map((x) => x[1]!);
    expect(notes.length).toBe(d.games.length);
    // The page orders the games by day and time: compare the fields as sets of rows.
    const fields = new Set(d.games.map((g) => g.field).filter((f): f is string => f !== null));
    expect(fields.size).toBeGreaterThan(0);
    const noted = notes.map((n) => n.split(' · ').at(-1)!).filter((f) => fields.has(f));
    expect(noted.sort()).toEqual(d.games.flatMap((g) => (g.field ? [g.field] : [])).sort());
    // A crossover's label is "Crossover": its note says so once.
    expect(notes.some((n) => n.startsWith('Crossover: in neither pool table'))).toBe(true);
    expect(notes.join('\n')).not.toContain('Crossover, Crossover');
  });

  it('a division with published rosters lists each team’s players, numbered where the source numbers them', async () => {
    const cal = editions.find((e) => e.id === 'cal-cup-2026')!;
    const d = cal.divisions.find((x) => x.slug === 'super-mens')!;
    const html = render(await DivisionPage(cal.id, d.slug));
    expect(html).toContain('href="#rosters"');
    expect(html).toContain('id="rosters"');
    for (const r of d.rosters!) {
      expect(html).toContain(`id="roster-${r.team}"`);
      expect(html).toContain(`href="${r.url}"`);
    }
    const text = stripTags(html);
    const first = d.rosters![0].players[0];
    expect(text).toContain(first.name);
    expect(html.match(/<li class="break-inside-avoid/g)?.length).toBe(d.rosters!.reduce((n, r) => n + r.players.length, 0));
  });

  it('a division without rosters, U12’s among them, has no roster section', async () => {
    const gold = editions.find((e) => e.id === 'usa-gold-cup-2026')!;
    const html = render(await DivisionPage(gold.id, 'u-12'));
    expect(html).not.toContain('id="rosters"');
    expect(html).not.toContain('break-inside-avoid');
  });

  it('a division with only champions says so rather than print empty tables', async () => {
    const stanford = editions.find((e) => e.id === 'stanford-6s-2026')!;
    const html = render(await DivisionPage(stanford.id, stanford.divisions[0].slug));
    expect(stripTags(html)).toContain('Champion');
    expect(html).not.toContain('<table');
  });
});

describe('a joint squad of clubs on this site (Rush Devils, DESIGN §51.3)', () => {
  const squad = [
    ['ncc-2026', 'u16-girls', 'Rush Devils'],
    ['ncc-2026', 'u19-girls', 'Rush Devils'],
    ['rcc-region-11-2026', 'u16-girls', 'Rush Devils'],
    ['rcc-region-11-2026', 'u19-girls', 'Rush Devils'],
    ['winter-escape-2026', 'open-division', 'RUSH Devils'],
  ] as const;
  const JOINT =
    '<span>Joint squad of <a class="inline-flex min-h-6 items-center" href="/clubs/rush">RUSH</a> and <a class="inline-flex min-h-6 items-center" href="/clubs/vcrd">VCRD</a></span>';

  it('is among the hub’s local teams and its By club list, with each of its clubs', () => {
    for (const [edition, division] of squad) expect(hub).toContain(`href="${href(edition)}/${division}#t-rush-devils"`);
    expect(hub.split(JOINT).length - 1).toBe(squad.length);
    const view = buildHubView(editions, getPastMissing().events);
    for (const slug of ['rush', 'vcrd']) {
      const club = view.clubs.find((c) => c.slug === slug)!;
      expect(club.events, slug).toBeGreaterThanOrEqual(3);
      expect(hub).toContain(`href="/clubs/${slug}#last-season"`);
    }
  });

  it('is on its edition pages’ list of California clubs’ teams and on its division pages, marked in the pool table', async () => {
    for (const id of ['ncc-2026', 'rcc-region-11-2026', 'winter-escape-2026']) {
      const html = render(await EditionPage(id));
      expect(stripTags(html), id).toContain('California clubs’ teams');
      expect(html.split(JOINT).length - 1, id).toBe(squad.filter(([e]) => e === id).length);
    }
    for (const [edition, division, name] of squad) {
      const html = render(await DivisionPage(edition, division));
      const at = `${edition} ${division}`;
      const local = html.slice(html.indexOf('id="clubs-teams"'), html.indexOf('</section>', html.indexOf('id="clubs-teams"')));
      expect(stripTags(local).replace(/\s+/g, ' '), at).toContain(`${name} Joint squad of RUSH and VCRD`);
      expect(html, at).toMatch(/<tr id="t-rush-devils" class="scroll-mt-24 sx-self">/);
      const row = html.slice(html.indexOf('<tr id="t-rush-devils"'), html.indexOf('</tr>', html.indexOf('<tr id="t-rush-devils"')));
      expect(row, at).toContain('<a href="/clubs/rush">RUSH</a> and <a href="/clubs/vcrd">VCRD</a>');
      expect(html, at).toContain('<a href="#t-rush-devils" class="sx-game-name font-bold">');
    }
  });

  it('is on both clubs’ recent results, labelled with the other club', async () => {
    for (const [slug, other, otherName] of [
      ['rush', 'vcrd', 'VCRD'],
      ['vcrd', 'rush', 'RUSH'],
    ] as const) {
      const html = render(await ClubPage(params({ slug })));
      const section = html.slice(html.indexOf('id="last-season"'), html.indexOf('</section>', html.indexOf('id="last-season"')));
      for (const [edition, division] of squad) expect(section, `${slug} ${edition}`).toContain(`href="${href(edition)}/${division}#t-rush-devils"`);
      const label = `<span>Joint squad with <a class="inline-flex min-h-6 items-center" href="/clubs/${other}">${otherName}</a></span>`;
      expect(section.split(label).length - 1, slug).toBe(squad.length);
    }
  });
});

describe('surfacing', () => {
  it('a club page has a recent-results section, each team with a published roster linked to it', async () => {
    const html = render(await ClubPage(params({ slug: 'sf-hawks' })));
    expect(html).toContain('id="last-season"');
    expect(html).toContain(`href="${href(sunshine.id)}/u16-girls#t-`);
    expect(html).toContain('href="/tournaments#last-season"');
    expect(html).not.toContain('#roster-');
    const infinity = render(await ClubPage(params({ slug: 'infinity' })));
    expect(infinity).toContain('href="/tournaments/cal-cup/2025/u19-women#roster-infinity"');
  });

  it('the club calendar links an entry to its own results or last year’s', () => {
    const events = getClubEvents();
    const sunshine2027 = events.find((e) => e.id === 'sunshine-showcase-2027');
    if (sunshine2027)
      expect(eventRow(sunshine2027).results).toEqual({
        href: href(sunshine.id),
        label: 'Last year’s results',
      });
    for (const e of editions.filter((x) => x.calendarId)) {
      expect(eventRow(events.find((x) => x.id === e.calendarId)!).results).toEqual({ href: editionHref(e), label: 'Results' });
    }
  });

  it('this year’s Sunshine page leads to last year’s results', async () => {
    expect(render(await SunshinePage())).toContain(`href="${href(sunshine.id)}"`);
    expect(SUNSHINE.base).toBe('/tournaments/sunshine-showcase/2027');
    expect(nextLink(sunshine)).toEqual({
      href: SUNSHINE.base,
      label: 'This year’s event page',
    });
  });

  it('the Festival, Shooting Star and an NITQ site’s pages lead to last year’s editions, through the series', async () => {
    const festival = render(await FestivalPage());
    const shootingstar = render(await ShootingStarPage());
    expect(festival).toContain('href="/tournaments/festival/2025"');
    expect(shootingstar).toContain('href="/tournaments/shootingstar/2025"');
    // A ranking-only edition: Brighton's 2025-26 qualifier, which no next.href names.
    const brighton = render(await festivalRoutes('nitq/brighton').Hub());
    expect(brighton).toContain('href="/tournaments/nitq-brighton/2026"');
  });

  it('the More sheet has no row of its own for the archive, and the sitemap and the prerender gate list the pages', async () => {
    expect(MORE_LINKS.map((l) => l.href)).not.toContain('/club-results');
    expect(MORE_LINKS).toContainEqual({ href: '/tournaments', label: 'Tournaments' });
    expect(FIXED_PAGES).not.toContain('club-results');
    expect(FIXED_PAGES).toContain('tournaments');
    const urls = (await sitemap()).map((u) => new URL(u.url).pathname);
    expect(urls.filter((u) => u.startsWith('/club-results'))).toEqual([]);
    for (const e of [...editions, ...getRankingEditions().filter((r) => !['nitq-brighton-2027', 'nitq-collegeville-2027', 'nitq-ithaca-2027'].includes(r.id))]) {
      expect(urls).toContain(editionHref(e));
      for (const d of e.divisions) expect(urls).toContain(divisionHref(e, d));
    }
  });
});

describe('the index takes over the archive’s hub', () => {
  it('has an On this page row, then the live and coming editions, Last season and the rest, in that order', () => {
    const order = ['id="current"', 'id="coming"', 'id="last-season"', 'id="by-club"', 'id="not-found"', 'id="how-made"', 'id="more-results"'].map((id) =>
      hub.indexOf(id),
    );
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const jump = hub.slice(hub.indexOf('aria-label="On this page"'), hub.indexOf('</nav>', hub.indexOf('aria-label="On this page"')));
    for (const id of ['#current', '#coming', '#last-season', '#by-club', '#more-results']) expect(jump).toContain(`href="${id}"`);
    // The anchors of /club-results, which redirects here: each region and each edition.
    for (const id of ['norcal', 'socal', 'national', 'cal-cup-2026', 'sunshine-showcase-2026']) expect(hub).toContain(`id="${id}"`);
  });

  it('lists every ranking-only edition by series, each series linked to its page', () => {
    const more = hub.slice(hub.indexOf('id="more-results"'));
    const live = new Set(['nitq-brighton-2027', 'nitq-collegeville-2027', 'nitq-ithaca-2027']);
    for (const e of getRankingEditions()) {
      if (live.has(e.id)) continue;
      expect(more, e.id).toContain(`href="${editionHref(e)}"`);
    }
    for (const series of ['rcc-region-3', 'nitq-brighton', 'nif', 'festival']) expect(more).toContain(`href="/tournaments/${series}"`);
    expect(stripTags(more)).toContain('Regional Club Championship, Region 3');
    expect(stripTags(more)).toContain('2026 (U-14)');
    expect(stripTags(more)).toContain('not tied to the clubs on this site');
  });
});

describe('a ranking-only edition (data/field-hockey/ranking-results, DESIGN §58)', () => {
  it('its page reads right with the sparser fields: no club teams, no next edition, one source in the singular', async () => {
    const html = render(await EditionPage('ncc-2025'));
    const text = stripTags(html);
    expect(html).not.toContain('id="clubs-teams"');
    expect(text).not.toContain('This year’s');
    expect(text).not.toContain('no page of the site prints it');
    expect(text).toContain('Its teams are not tied to the clubs on this site.');
    expect(text).toContain('from this page:');
    expect(text).toContain('Played in Virginia Beach, Va. and run by USA Field Hockey.');
    // Its series' other year, past-results' 2026 edition.
    expect(html).toContain('href="/tournaments/ncc/2026"');
  });

  it('a regional championship of one age group is its region’s series, its edition the age and year', async () => {
    expect(routeParams('rcc-region-3-u14-2026')).toEqual({ series: 'rcc-region-3', edition: 'u14-2026' });
    const html = render(await EditionPage('rcc-region-3-u14-2026'));
    expect(stripTags(html)).toContain('Regional Club Championship, Region 3 (U-14)');
    const other = html.slice(html.indexOf('id="other-years"'));
    expect(stripTags(other)).toContain('2025 (U-19)');
  });

  it('its division prints its placements, pool tables and games, with no club marks and no rosters', async () => {
    const file = fileOf('rcc-region-10-2026');
    const d = file.divisions.find((x) => x.name === 'U-14 Girls')!;
    const html = render(await DivisionPage(file.id, d.slug));
    const text = stripTags(html).replace(/\s+/g, ' ');
    expect(text).toContain('Champion: Texas Pride');
    expect(html).not.toContain('id="clubs-teams"');
    expect(html).not.toContain('id="rosters"');
    expect(html).not.toContain('sx-self');
    expect(html.match(/class="sx-game[ "]/g)?.length ?? 0).toBe(d.games.length);
    expect(d.note && text).toContain('qualified for the National Club Championship.');
  });

  it('a league with no pool tables says nothing of any, prints its forfeits, and spans two years in words (§68.3)', async () => {
    const html = render(await EditionPage('jpil-2026'));
    const text = stripTags(html);
    expect(text).toContain('Dec 20, 2025–Feb 14, 2026');
    expect(text).toContain('open one for every score.');
    expect(text).not.toMatch(/pool table/i);
    expect((await editionMetadataRoute(params(routeParams('jpil-2026')))).description).not.toMatch(/pool table/);
    const division = stripTags(render(await DivisionPage('jpil-2026', 'u19')));
    expect(division.replace(/\s+/g, ' ')).toContain('Champion: Alley Cats');
    expect(division).toContain('Forfeit');
    expect(division).not.toMatch(/pool table/i);
    // A pool game's forfeit is named too: it has no score to show it was decided.
    const pooled = fileOf('jpol-2026').divisions.find((d) => d.name === 'U-14 Combined')!;
    const forfeits = pooled.games.filter((g) => g.stage === 'pool' && g.score === null && g.winner !== null);
    expect(forfeits).toHaveLength(2);
    const pooledText = stripTags(render(await DivisionPage('jpol-2026', pooled.slug)));
    for (const g of forfeits) expect(pooledText).toContain(`${g.pool}, forfeit`);
  });

  it('a league’s season read while it is played says so, and lists its games to come', async () => {
    const e = fileOf('jpil-2027');
    const text = stripTags(render(await EditionPage(e.id)));
    const played = e.divisions.flatMap((d) => d.games).filter((g) => g.score !== null).length;
    const series = stripTags(render(await SeriesRoute(params({ series: 'jpil' }))));
    if (e.capturedOn <= e.end!) {
      expect(text).toContain('The season is under way: these are the scores posted by');
      expect(stripTags(render(await DivisionPage(e.id, 'u16')))).toContain('The season is under way: the scores posted by');
      expect(series).toContain(`Under way · ${played} of 101 games played`);
    } else expect(series).not.toContain('Under way');
  });

  it('a season whose last game open is a forfeit by both sides is not under way (§68.3)', () => {
    const e = fileOf('jpol-2025');
    const open = e.divisions.flatMap((d) => d.games).filter((g) => g.score === null && g.winner === null);
    expect(open.map((g) => /forfeit$/i.test(g.label ?? ''))).toEqual([true]);
    const lastDay = { ...e, capturedOn: e.end! };
    expect(underWay(lastDay)).toBe(false);
    expect(playedGames(lastDay)).toBe(442);
  });

  it('a division with no place named says so', async () => {
    const file = getRankingEditions().find((e) => e.series.startsWith('nitq-') && e.divisions.some((d) => d.placements.length === 0))!;
    const d = file.divisions.find((x) => x.placements.length === 0)!;
    const html = render(await DivisionPage(file.id, d.slug));
    expect(stripTags(html)).toContain('The source names no champion for this division.');
  });

  it('a series page lists the years newest first, with each one’s champions', async () => {
    const html = render(await SeriesRoute(params({ series: 'rcc-region-10' })));
    const text = stripTags(html);
    expect(text.indexOf('2026')).toBeLessThan(text.indexOf('2025'));
    expect(text).toContain('U-16 Girls, Windy City');
    const nitq = render(await SeriesRoute(params({ series: 'nitq-brighton' })));
    const years = [...nitq.matchAll(/href="\/tournaments\/nitq-brighton\/(\d{4})"/g)].map((x) => x[1]);
    expect(years).toEqual(['2027', '2026', '2025']);
  });
});

describe('the view helpers', () => {
  const row = (team: string, w: number, l: number, t: number, pts: number): PastPoolRow => ({ team, w, l, t, pts, gd: 0, gf: 1, ga: 1 });

  it('rank a pool as printed, rows level on every figure sharing a place', () => {
    expect(poolRanks([row('a', 3, 0, 0, 9), row('b', 1, 1, 1, 4), row('c', 1, 1, 1, 4), row('d', 0, 3, 0, 0)])).toEqual([
      { rank: 1, tied: false },
      { rank: 2, tied: true },
      { rank: 2, tied: true },
      { rank: 4, tied: false },
    ]);
  });

  it('word a finish: a placement first, else the pool place', () => {
    const d = {
      placements: [
        { place: 1, team: 'a' },
        { place: 3, team: 'd' },
      ],
      pools: [
        {
          name: 'Pool A',
          rows: [row('a', 3, 0, 0, 9), row('b', 1, 1, 1, 4), row('c', 1, 1, 1, 4), row('d', 0, 3, 0, 0)],
        },
      ],
    } as Pick<PastDivision, 'placements' | 'pools'>;
    expect(finishWords(d, 'a')).toBe('Champion');
    expect(finishWords(d, 'd')).toBe('3rd place');
    expect(finishWords(d, 'b')).toBe('tied 2nd in Pool A');
    expect(finishWords(d, 'z')).toBeNull();
  });

  it('count a record over scored games, a shoot-out winner as a win', () => {
    const game = (a: number, b: number, winner: 0 | 1 | null, score = true) =>
      ({
        sides: [{ team: 'x' }, { team: 'y' }],
        score: score ? [a, b] : null,
        winner,
      }) as unknown as PastDivision['games'][number];
    const d = {
      games: [game(2, 0, 0), game(1, 1, 1), game(0, 0, null), game(0, 3, 1), game(0, 0, null, false)],
    };
    expect(teamRecord(d, 'x')).toEqual({ w: 1, l: 2, t: 1, games: 4 });
  });
});
