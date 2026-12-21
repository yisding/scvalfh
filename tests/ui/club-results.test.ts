/**
 * Last season's club results (app/club-results, DESIGN §44): the hub lists every edition by region with its champions
 * and the local clubs' teams, says which events published nothing; an edition page lists its divisions and sources; a
 * division page prints the pool tables and every game; and the archive is reached from the club pages, the club
 * calendar, last year's event pages, the More sheet and the sitemap. The view helpers rank pools and word finishes.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import DivisionPage, { generateStaticParams as divisionParams } from '../../app/club-results/[edition]/[division]/page';
import EditionPage, { generateStaticParams as editionParams } from '../../app/club-results/[edition]/page';
import ClubResultsPage from '../../app/club-results/page';
import ClubPage from '../../app/clubs/[slug]/page';
import sitemap from '../../app/sitemap';
import { eventRow } from '../../components/club-calendar/calendar-view';
import { MORE_LINKS } from '../../components/layout/BottomTabBar';
import { buildHubView, finishWords, nextLink, poolRanks, teamRecord } from '../../components/past-results/past-results-view';
import { getPastEditions, getPastMissing } from '../../lib/past-results/past-results';
import type { PastDivision, PastPoolRow } from '../../lib/past-results/schema';
import { getClubEvents } from '../../lib/players/club-events';
import { FIXED_PAGES } from '../../scripts/lib/prerender-expectations';
import { stripTags } from './html-text';
import { festivalRoutes, params, upcomingRoutes } from './tournament-routes';

// This year's event pages, at /tournaments/<series>/<edition> (DESIGN §57), through the real route files.
const SUNSHINE = upcomingRoutes('sunshine');
const { Hub: FestivalPage } = festivalRoutes('festival');
const { Hub: ShootingStarPage } = festivalRoutes('shootingstar');
const { Hub: SunshinePage } = SUNSHINE;
const render = (node: React.ReactElement) => renderToStaticMarkup(node);

const hub = render(createElement(ClubResultsPage));
const editions = getPastEditions();
const sunshine = editions.find((e) => e.id === 'sunshine-showcase-2026')!;

describe('the hub', () => {
  it('lists every edition under its region, with its champions', () => {
    for (const e of editions) expect(hub).toContain(`href="/club-results/${e.id}"`);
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
  it('build a page for every edition and division, and only those', () => {
    expect(editionParams()).toEqual(editions.map((e) => ({ edition: e.id })));
    expect(divisionParams()).toEqual(editions.flatMap((e) => e.divisions.map((d) => ({ edition: e.id, division: d.slug }))));
  });

  it('an edition lists its divisions and quotes its sources', async () => {
    const html = render(await EditionPage(params({ edition: sunshine.id })));
    for (const d of sunshine.divisions) expect(html).toContain(`href="/club-results/${sunshine.id}/${d.slug}"`);
    for (const s of sunshine.sources) expect(html).toContain(s.url.replace(/&/g, '&amp;'));
    expect(stripTags(html)).toContain('SF Hawks U16');
  });

  it('a division prints its pool tables and every game, the local teams marked', async () => {
    const d = sunshine.divisions.find((x) => x.slug === 'u16-girls')!;
    const html = render(await DivisionPage(params({ edition: sunshine.id, division: d.slug })));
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
    const html = render(await DivisionPage(params({ edition: cal.id, division: d.slug })));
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
    const html = render(await DivisionPage(params({ edition: cal.id, division: d.slug })));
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
    const html = render(await DivisionPage(params({ edition: gold.id, division: 'u-12' })));
    expect(html).not.toContain('id="rosters"');
    expect(html).not.toContain('break-inside-avoid');
  });

  it('a division with only champions says so rather than print empty tables', async () => {
    const stanford = editions.find((e) => e.id === 'stanford-6s-2026')!;
    const html = render(await DivisionPage(params({ edition: stanford.id, division: stanford.divisions[0].slug })));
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
    for (const [edition, division] of squad) expect(hub).toContain(`href="/club-results/${edition}/${division}#t-rush-devils"`);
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
      const html = render(await EditionPage(params({ edition: id })));
      expect(stripTags(html), id).toContain('California clubs’ teams');
      expect(html.split(JOINT).length - 1, id).toBe(squad.filter(([e]) => e === id).length);
    }
    for (const [edition, division, name] of squad) {
      const html = render(await DivisionPage(params({ edition, division })));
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
      for (const [edition, division] of squad) expect(section, `${slug} ${edition}`).toContain(`href="/club-results/${edition}/${division}#t-rush-devils"`);
      const label = `<span>Joint squad with <a class="inline-flex min-h-6 items-center" href="/clubs/${other}">${otherName}</a></span>`;
      expect(section.split(label).length - 1, slug).toBe(squad.length);
    }
  });
});

describe('surfacing', () => {
  it('a club page has a recent-results section, each team with a published roster linked to it', async () => {
    const html = render(await ClubPage(params({ slug: 'sf-hawks' })));
    expect(html).toContain('id="last-season"');
    expect(html).toContain(`href="/club-results/${sunshine.id}/u16-girls#t-`);
    expect(html).not.toContain('#roster-');
    const infinity = render(await ClubPage(params({ slug: 'infinity' })));
    expect(infinity).toContain('href="/club-results/cal-cup-2025/u19-women#roster-infinity"');
  });

  it('the club calendar links an entry to its own results or last year’s', () => {
    const events = getClubEvents();
    const sunshine2027 = events.find((e) => e.id === 'sunshine-showcase-2027');
    if (sunshine2027)
      expect(eventRow(sunshine2027).results).toEqual({
        href: `/club-results/${sunshine.id}`,
        label: 'Last year’s results',
      });
    for (const e of editions.filter((x) => x.calendarId)) {
      expect(eventRow(events.find((x) => x.id === e.calendarId)!).results).toEqual({ href: `/club-results/${e.id}`, label: 'Results' });
    }
  });

  it('this year’s Sunshine page leads to last year’s results', async () => {
    expect(render(await SunshinePage())).toContain(`href="/club-results/${sunshine.id}"`);
    expect(SUNSHINE.base).toBe('/tournaments/sunshine-showcase/2027');
    expect(nextLink(sunshine)).toEqual({
      href: SUNSHINE.base,
      label: 'This year’s event page',
    });
  });

  it('the Festival and Shooting Star pages lead to last year’s editions', async () => {
    const festival = render(await FestivalPage());
    const shootingstar = render(await ShootingStarPage());
    expect(festival).toContain('href="/club-results/national-hockey-festival-2025"');
    expect(shootingstar).toContain('href="/club-results/shootingstar-2025"');
  });

  it('the More sheet, the sitemap and the prerender gate list the pages', () => {
    expect(MORE_LINKS).toContainEqual({
      href: '/club-results',
      label: 'Club results',
    });
    expect(FIXED_PAGES).toContain('club-results');
    const urls = sitemap().map((u) => new URL(u.url).pathname);
    expect(urls).toContain('/club-results');
    for (const e of editions) {
      expect(urls).toContain(`/club-results/${e.id}`);
      for (const d of e.divisions) expect(urls).toContain(`/club-results/${e.id}/${d.slug}`);
    }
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
