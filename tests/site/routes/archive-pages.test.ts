/**
 * The archived editions' pages under /tournaments, through the real route files (DESIGN §44, §58, §74): the index has
 * every tournament with results as one line, its years the links, and no team; a series page lists its editions, the
 * NITQ's every site's past seasons; an edition's page leads with who won each division, then the California teams, and is
 * the division's page where it has one alone; a division's page prints its tables, games and rosters; every team's name
 * leads to its club's one page. The archive is reached from the clubs' pages, the club calendar, this year's event pages
 * and the sitemap. The view helpers rank pools, word finishes and count records.
 *
 * What each game was and who won is tests/site/features/tournaments/archive-division.test.ts'.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import sitemap from '../../../app/sitemap';
import DivisionRoute, { generateMetadata as divisionMetadataRoute, generateStaticParams as divisionParams } from '../../../app/tournaments/[series]/[edition]/[division]/page';
import EditionLayoutRoute from '../../../app/tournaments/[series]/[edition]/layout';
import EditionRoute, { generateMetadata as editionMetadataRoute, generateStaticParams as editionParams } from '../../../app/tournaments/[series]/[edition]/page';
import IndexRoute from '../../../app/tournaments/page';
import SeriesRoute, { generateStaticParams as seriesParams } from '../../../app/tournaments/[series]/page';
import { FIXED_PAGES } from '../../../scripts/checks/lib/prerender/fixed-pages';
import { playsForTitle, sharesFirst, type ArchiveEdition } from '../../../src/domain/tournaments/archive-editions';
import { editionOfFestivalKey, nitqSeasonEdition, seriesPath } from '../../../src/domain/tournaments/editions';
import type { PastDivision, PastEdition, PastPoolRow } from '../../../src/domain/tournaments/past-results-schema';
import { eventRow } from '../../../src/site/features/club-calendar/calendar-view';
import { divisionHref, editionHref, nextLink } from '../../../src/site/features/tournaments/archive/archive-links';
import { divisionWords } from '../../../src/site/features/tournaments/archive/division-words';
import { playedGames } from '../../../src/site/features/tournaments/archive/edition-view';
import { underWay } from '../../../src/site/features/tournaments/archive/under-way';
import { finishWords, poolRanks, teamRecord } from '../../../src/site/features/tournaments/archive/team-results';
import { buildTournamentsIndex } from '../../../src/site/features/tournaments/index/tournaments-view';
import { MORE_LINKS } from '../../../src/site/shell/nav-links';
import { getClubEvents } from '../../../src/store/clubs/club-events';
import { archiveEditionOfId, archiveEditions } from '../../../src/store/tournaments/archive';
import { archivedTeamClubPage } from '../../../src/store/tournaments/club-pages';
import { getFestival, hasFestival } from '../../../src/store/tournaments/live-event-files';
import { getPastEditions, getPastMissing } from '../../../src/store/tournaments/past-results';
import { builtEditions, builtSeries, lastArchiveEdition, seriesName } from '../../../src/store/tournaments/tournaments';
import { lastResultsWords } from '../../../src/site/features/tournaments/event/pages/HubPage';
import { UPCOMING_EVENTS } from '../../../src/domain/tournaments/upcoming-events';
import { clubLinks, clubOfPath, isClubPath, renderClubPage } from '../../support/club-paths';
import { textOf } from '../../support/html-text';
import { festivalRoutes, params, upcomingRoutes } from '../../support/tournament-routes';

// This year's event pages, at /tournaments/<series>/<edition> (DESIGN §57), through the real route files.
const SUNSHINE = upcomingRoutes('sunshine');
const { Hub: FestivalPage } = festivalRoutes('festival');
const { Hub: ShootingStarPage } = festivalRoutes('shootingstar');
const { Hub: SunshinePage } = SUNSHINE;
const render = (node: React.ReactElement) => renderToStaticMarkup(node);

const index = render(createElement(IndexRoute));
const all = archiveEditions();

/** An archived file's edition and division pages, through the real route files, by the file's id. */
const editionOf = (id: string): ArchiveEdition => archiveEditionOfId(id)!;
const fileOf = (id: string): PastEdition => editionOf(id).file;
const routeParams = (id: string) => ({ series: editionOf(id).series, edition: editionOf(id).edition });
const pages = new Map<string, Promise<string>>();
const once = (key: string, make: () => Promise<React.ReactElement>) => {
  if (!pages.has(key)) pages.set(key, make().then(render));
  return pages.get(key)!;
};
const editionPage = (id: string) => once(id, () => EditionRoute(params(routeParams(id))));
const divisionPage = (id: string, division: string) => once(`${id}/${division}`, () => DivisionRoute(params({ ...routeParams(id), division })));
/** The page a division is on: the edition's own, where it is the only one. */
const pageOfDivision = (id: string, division: string) => (fileOf(id).divisions.length === 1 ? editionPage(id) : divisionPage(id, division));
const seriesPageOf = (series: string) => once(`/${series}`, () => SeriesRoute(params({ series })));
const clubPages = new Map<string, string>();
/** A registry club's one page (DESIGN §75.1). */
const clubPage = (club: string) => clubPages.get(club) ?? clubPages.set(club, renderClubPage(club)).get(club)!;
/** The edition's page inside its layout (the breadcrumb). */
const withLayout = async (id: string, html: string) =>
  render((await EditionLayoutRoute({ children: createElement('div', { dangerouslySetInnerHTML: { __html: html } }), params: Promise.resolve(routeParams(id)) } as never)) as React.ReactElement);
const href = (id: string) => editionHref(fileOf(id));

/** The section headed by this id, or ''. */
const section = (html: string, id: string) => {
  const from = html.indexOf(`<section aria-labelledby="${id}"`);
  return from < 0 ? '' : html.slice(from, html.indexOf('</section>', from));
};
const links = (html: string) => [...html.matchAll(/ href="([^"]*)"/g)].map((m) => m[1]!.replaceAll('&amp;', '&'));
const escaped = (s: string) => s.replaceAll('&', '&amp;');
const championsOf = (e: PastEdition) =>
  e.divisions.flatMap((d) => {
    const team = d.teams.find((t) => t.key === d.placements.find((p) => p.place === 1)?.team);
    return team ? [{ division: d, team }] : [];
  });

/** An NITQ site's series, and one of the nine regions' outside California: not lines of their own on the index. */
const isSite = (series: string) => /^nitq-/.test(series);
/** The teams of an edition whose club's page here is a California club's, or that carry a /clubs club's mark. */
const californian = (e: PastEdition, d: PastDivision) => d.teams.filter((t) => t.club !== null || t.joint || archivedTeamClubPage(e, d.slug, t.key)?.california);
/** An edition page's divisions, each with its pool winners' games. */
const divisionRows = (html: string) => section(html, 'divisions').split('<li class="min-w-0 border-b').slice(1);
const isRegion = (series: string) => /^rcc-region-/.test(series) && series !== 'rcc-region-11';

describe('the tournaments index', () => {
  const GROUPS = ['california', 'national', 'clubs-and-leagues'];

  it('has what is on, what is coming, every tournament by group, then how it was made, with links to each', () => {
    const order = [...index.matchAll(/<section aria-labelledby="([^"]+)"/g)].map((m) => m[1]!);
    expect(order.filter((id) => id !== 'current')).toEqual(['coming', ...GROUPS, 'how-made']);
    expect(order.indexOf('current')).toBeLessThanOrEqual(0);
    const jump = index.slice(index.indexOf('aria-label="On this page"'), index.indexOf('</nav>', index.indexOf('aria-label="On this page"')));
    expect(links(jump)).toEqual(['coming', ...GROUPS].map((id) => `#${id}`));
    for (const id of ['coming', ...GROUPS]) expect(index).toContain(` id="${id}"`);
    // The way between the tournaments, the clubs and the calendar.
    expect([...index.matchAll(/<a class="sx-tab"[^>]*href="([^"]*)"/g)].map((m) => m[1])).toEqual(['/tournaments', '/clubs', '/club-calendar']);
  });

  it('has each tournament with results as one line, under its name, its years the links', () => {
    const lines = GROUPS.flatMap((id) => section(index, id).split(/<li class="min-w-0/).slice(1));
    const own = [...new Set(all.map((e) => e.series))].filter((s) => !isSite(s) && !isRegion(s));
    for (const series of own) {
      const line = lines.filter((l) => l.includes(` href="${seriesPath(series)}"`));
      expect(line, series).toHaveLength(1);
      expect(textOf(line[0]!), series).toContain(seriesName(series));
      const years = links(line[0]!).filter((l) => l !== seriesPath(series));
      const archived = all.filter((e) => e.series === series).sort((a, b) => b.file.start.localeCompare(a.file.start));
      // A live edition's year may lead the archive's.
      expect(years.filter((y) => archived.some((e) => e.path === y)), series).toEqual(archived.map((e) => e.path));
      expect(years.slice(0, years.length - archived.length).every((y) => y.startsWith(`${seriesPath(series)}/`)), series).toBe(true);
    }
    // The other regions' championships are one line, a link per region; the qualifiers' sites are on their season's.
    const regions = [...new Set(all.map((e) => e.series).filter(isRegion))];
    const row = lines.filter((l) => regions.some((r) => l.includes(` href="${seriesPath(r)}"`)));
    expect(row).toHaveLength(1);
    expect(links(row[0]!).sort()).toEqual(regions.map(seriesPath).sort());
    expect(index).toContain(` href="${seriesPath('nitq')}"`);
    expect(links(index).filter((l) => /^\/tournaments\/nitq-/.test(l))).toEqual([]);
  });

  it('puts the tournaments of California’s own regions in its group, and no other', () => {
    const california = links(section(index, 'california'));
    for (const e of all.filter((x) => !isSite(x.series) && !isRegion(x.series))) {
      const local = all.some((x) => x.series === e.series && x.file.region !== 'national');
      expect(california.includes(seriesPath(e.series)), e.series).toBe(local);
    }
  });

  it('says who won the newest finished edition, where its source names three champions or fewer', () => {
    for (const row of buildTournamentsIndex().groups.flatMap((g) => g.rows)) {
      const newest = all
        .filter((e) => e.series === row.series && !underWay(e.file) && championsOf(e.file).length > 0)
        .sort((a, b) => b.file.start.localeCompare(a.file.start))[0];
      const won = newest ? championsOf(newest.file) : [];
      if (won.length === 0 || won.length > 3) {
        expect(row.won, row.series).toBeNull();
        continue;
      }
      expect(row.won!.startsWith(`${newest!.label}: `), row.series).toBe(true);
      expect(row.won, row.series).toMatch(/ won\b/);
      for (const { division, team } of won) {
        const club = archivedTeamClubPage(newest!.file, division.slug, team.key)?.name;
        expect([team.name, club].some((name) => name && row.won!.includes(name)), `${row.series} ${division.slug}`).toBe(true);
        if (newest!.file.divisions.length > 1) expect(row.won, row.series).toContain(divisionWords(division.name).replace(/ Girls$/, ''));
      }
      expect(textOf(index)).toContain(row.won!);
    }
    expect(textOf(index)).toContain('2026: WC Eagles won U14, U16 and U19');
  });

  it('lists no team, club or division: a club’s page and an edition’s have them', () => {
    expect(links(index).filter((l) => /#(t|roster)-/.test(l))).toEqual([]);
    expect(links(index).filter((l) => /^\/(clubs|national-clubs)\//.test(l))).toEqual([]);
    const divisions = new Set(divisionParams().map((p) => `/tournaments/${p.series}/${p.edition}/${p.division}`));
    expect(links(index).filter((l) => divisions.has(l))).toEqual([]);
  });

  it('keeps the anchor each past edition had on the archive’s old hub', () => {
    for (const e of getPastEditions()) expect(index, e.id).toContain(`<li id="${e.id}"`);
  });

  it('lists what is coming once each, the soonest first, and says when its dates were read', () => {
    const { coming, current, datesRead } = buildTournamentsIndex();
    const starts = new Map(getClubEvents().map((e) => [e.id, e.start]));
    for (const [id, u] of Object.entries(UPCOMING_EVENTS)) starts.set(upcomingRoutes(id).base, u.startDate);
    for (const key of ['festival', 'shootingstar', 'winterescape'] as const) if (hasFestival(key)) starts.set(festivalRoutes(key).base, getFestival(key).tournament.startDate);
    const days = coming.map((e) => starts.get(e.key));
    expect(days.every(Boolean)).toBe(true);
    expect([...days].sort()).toEqual(days);
    expect(new Set(coming.map((e) => e.href)).size).toBe(coming.length);
    for (const e of current) expect(coming.map((c) => c.href), e.path).not.toContain(e.path);
    const text = textOf(section(index, 'coming'));
    for (const e of coming) expect(text).toContain(e.name);
    expect(text).toContain(`Dates as the organizers listed them on ${datesRead}.`);
  });

  it('folds the events with no published results, with the pages read', () => {
    const fold = index.slice(index.indexOf('<details id="not-found"'), index.indexOf('</details>'));
    const { events } = getPastMissing();
    expect(textOf(fold)).toMatch(new RegExp(`\\b${events.length} events? with no published results found`));
    for (const m of events) {
      expect(textOf(fold)).toContain(m.name);
      for (const l of m.looked) expect(links(fold)).toContain(l.url);
    }
  });
});

describe('a series page', () => {
  it('lists its editions newest first, each with the champions its source states', async () => {
    expect(seriesParams().map((p) => p.series).sort()).toEqual(builtSeries().map((s) => s.slug).sort());
    for (const { slug } of builtSeries()) {
      const rows = section(await seriesPageOf(slug), 'editions').split('<li').slice(1);
      const archived = all.filter((e) => e.series === slug).sort((a, b) => b.file.start.localeCompare(a.file.start) || b.label.localeCompare(a.label));
      const paths = rows.map((r) => links(r)[0]);
      // The live edition, where there is one, is the newest.
      expect(paths.slice(-archived.length || paths.length), slug).toEqual(archived.map((e) => e.path));
      expect([...paths].sort(), slug).toEqual(builtEditions().filter((e) => e.series === slug).map((e) => e.path).sort());
      for (const e of archived) {
        const text = textOf(rows[paths.indexOf(e.path)]!);
        const won = championsOf(e.file);
        expect(/Champions?:/.test(text), e.path).toBe(won.length > 0);
        for (const c of won) expect(text, e.path).toContain(`${divisionWords(c.division.name)}, ${c.team.name}`);
      }
    }
  });

  it('of the qualifiers lists every site’s past seasons, and a site’s page leads back to it', async () => {
    const html = await seriesPageOf('nitq');
    const season = nitqSeasonEdition();
    expect(links(section(html, 'editions'))).toContain(season.path);
    const sites = section(html, 'sites');
    const past = all.filter((e) => isSite(e.series));
    expect(past.length).toBeGreaterThan(20);
    expect(links(sites).sort()).toEqual([...new Set([...past.map((e) => seriesPath(e.series)), ...past.map((e) => e.path)])].sort());
    expect(textOf(sites)).toContain('NIT Qualifier, Brighton, 2025–26 NIT Qualifier, Brighton, 2024–25');
    // This season's sites are on the season's page alone.
    expect(links(sites).filter((l) => festivalRoutes('nitq/brighton').base === l)).toEqual([]);
    for (const series of new Set(past.map((e) => e.series))) {
      const crumbs = (await seriesPageOf(series)).split('</nav>')[0]!;
      expect(links(crumbs), series).toEqual(['/tournaments', seriesPath('nitq')]);
    }
  });
});

describe('an edition’s page', () => {
  it('is built for every edition, and a division’s for each of an edition with two or more', () => {
    const divisions = new Set(divisionParams().map((p) => `/tournaments/${p.series}/${p.edition}/${p.division}`));
    const editions = new Set(editionParams().map((p) => `/tournaments/${p.series}/${p.edition}`));
    for (const { path, file } of all) {
      expect(editions, path).toContain(path);
      for (const d of file.divisions) {
        expect(divisions.has(`${path}/${d.slug}`), `${path}/${d.slug}`).toBe(file.divisions.length > 1);
        expect(divisionHref(file, d)).toBe(file.divisions.length > 1 ? `${path}/${d.slug}` : path);
      }
    }
    expect(href('national-hockey-festival-2025')).toBe('/tournaments/festival/2025');
    expect(href('cal-cup-2026')).toBe('/tournaments/cal-cup/2026');
    expect(divisionHref(fileOf('cal-cup-2026'), { slug: 'u14-girls' })).toBe('/tournaments/cal-cup/2026/u14-girls');
  });

  it('of one division is that division’s page, its tabs the year’s other age groups', async () => {
    const single = all.filter((e) => e.file.divisions.length === 1);
    expect(single.length).toBeGreaterThan(20);
    for (const { archiveId, path, file } of single) {
      const html = await editionPage(archiveId);
      const [d] = file.divisions;
      expect(section(html, 'divisions'), path).toBe('');
      expect(html.includes('<section aria-labelledby="pools"'), path).toBe(d!.pools.length > 0);
      for (const t of d!.teams) expect(html.includes(` id="t-${t.key}"`), `${path} ${t.key}`).toBe(true);
      expect(links(html).filter((l) => l.startsWith(`${path}/`)), path).toEqual([]);
    }
    const html = await editionPage('rcc-region-3-u14-2026');
    expect([...html.matchAll(/<a class="sx-tab"([^>]*)>([^<]*)</g)].map((m) => [links(m[1]!)[0], m[2], m[1]!.includes('aria-current="page"')])).toEqual([
      ['/tournaments/rcc-region-3/u14-2026', 'U14', true],
      ['/tournaments/rcc-region-3/u16-2026', 'U16', false],
      ['/tournaments/rcc-region-3/u19-2026', 'U19', false],
    ]);
    expect(textOf(html)).toMatch(/^ ?Regional Club Championship, Region 3, 2026 Epping, N\.H\. Jun 6–7, 2026 U14 Girls/);
    // The other year's three.
    expect(textOf(html)).toContain('2025 (U19)');
  });

  it('leads with who won each division, its age the link, then the California teams, then About', async () => {
    for (const { archiveId, path, file } of all.filter((e) => e.file.divisions.length > 1)) {
      const html = await editionPage(archiveId);
      const tied = file.divisions.some((d) => californian(file, d).length > 0);
      expect([...html.matchAll(/<section aria-labelledby="([^"]+)"/g)].map((m) => m[1]), path).toEqual(['divisions', ...(tied ? ['california'] : []), 'about']);
      const rows = divisionRows(html);
      expect(rows.map((r) => links(r)[0]), path).toEqual(file.divisions.map((d) => `${path}/${d.slug}`));
      file.divisions.forEach((d, i) => {
        const text = textOf(rows[i]!);
        const champion = championsOf(file).find((c) => c.division === d)?.team.name;
        if (champion === undefined) expect(text, `${path} ${d.slug}`).not.toMatch(/ won\b/);
        if (champion) expect(text, `${path} ${d.slug}`).toContain(`${divisionWords(d.name)} ${champion} won`);
      });
    }
    const ncc = textOf(section(await editionPage('ncc-2026'), 'divisions'));
    expect(ncc).toContain('U14 Girls WC Eagles won, 7–0 v Texas Pride');
    expect(ncc).toContain('U16 Girls WC Eagles won, 2–0 v AGH');
    expect(ncc).toContain('U19 Girls WC Eagles won, 6–1 v Focus');
  });

  it('says so of a division whose source names no champion, at an event played for a title', async () => {
    const wrong: string[] = [];
    for (const { archiveId, path, file } of all.filter((e) => e.file.divisions.length > 1 && !underWay(e.file))) {
      const rows = divisionRows(await editionPage(archiveId));
      file.divisions.forEach((d, i) => {
        const named = championsOf(file).some((c) => c.division === d);
        const says = / · (no champion named|1st place shared)/.exec(textOf(rows[i]!))?.[1];
        const owed = named || !playsForTitle(file) ? undefined : sharesFirst(d) ? '1st place shared' : 'no champion named';
        if (says !== owed) wrong.push(`${path}/${d.slug}: ${says}, not ${owed}`);
      });
    }
    expect(wrong).toEqual([]);
    const text = async (id: string, division: string) => textOf(divisionRows(await editionPage(id))[fileOf(id).divisions.findIndex((d) => d.slug === division)]!);
    // Region 6's U19 final was level, and its organizer lists both sides 1st.
    expect(textOf(await editionPage('rcc-region-6-u19-2026'))).not.toContain('no champion named');
    // An event that names pool winners is not short of a champion.
    expect(await text('national-hockey-festival-2025', 'u16-girls-11v11')).not.toMatch(/champion/i);
  });

  it('of an event with no champion says who the pool winners beat, and who else won a pool', async () => {
    const qualifier = divisionRows(await editionPage('nitq-collegeville-2025')).map(textOf);
    const d = fileOf('nitq-collegeville-2025').divisions[0]!;
    const winners = d.pools.map((p) => d.teams.find((t) => t.key === p.rows[0]!.team)!.name);
    const firsts = qualifier[0]!.split('1st v 1st')[1]!;
    for (const name of winners) expect(firsts).toContain(name);
    // The festivals' other pool winners, each named beside its pool.
    const file = fileOf('national-hockey-festival-2025');
    const rows = divisionRows(await editionPage(file.id));
    file.divisions.forEach((x, i) => {
      if (!x.pools.some((p) => p.rows.some((r) => r.w !== null))) return;
      for (const p of x.pools) expect(textOf(rows[i]!), `${x.slug} ${p.name}`).toContain(x.teams.find((t) => t.key === p.rows[0]!.team)!.name);
    });
    // The Winter Escape names nobody (DESIGN §54).
    expect(textOf(section(await editionPage('winter-escape-2026'), 'divisions'))).not.toMatch(/pool winner/);
  });

  it('lists the California clubs’ teams with record and finish, each leading to its games', async () => {
    const html = section(await editionPage('ncc-2026'), 'california');
    const rows = html.split(/<li class="min-w-0/).slice(1).map((r) => [links(r)[0], textOf(`<li ${r}`).trim()]);
    expect(rows.map(([to]) => to)).toEqual(['u16-girls#t-rush-devils', 'u16-girls#t-sf-hawks', 'u19-girls#t-htc-ca', 'u19-girls#t-rush-devils'].map((x) => `/tournaments/ncc/2026/${x}`));
    expect(rows[1]![1]).toBe('SF Hawks U16 Girls 0-5-0 24th place');
    // Every tied team of every edition, and its games' anchor.
    for (const { archiveId, path, file } of all.filter((e) => e.file.divisions.length > 1)) {
      const listed = links(section(await editionPage(archiveId), 'california')).filter((l) => l.startsWith('/tournaments/'));
      expect(listed, path).toEqual(file.divisions.flatMap((d) => californian(file, d).map((t) => `${path}/${d.slug}#t-${t.key}`)));
      for (const l of listed) {
        const [page, anchor] = l.split('#') as [string, string];
        expect(await divisionPage(archiveId, page.slice(path.length + 1)), l).toContain(` id="${anchor}"`);
      }
    }
  });

  it('and its divisions carry the tab row and the breadcrumb, the current tab lit', async () => {
    const cal = fileOf('cal-cup-2026');
    const html = await withLayout(cal.id, await editionPage(cal.id));
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('href="/tournaments"');
    expect(html).toContain('href="/tournaments/cal-cup">Cal Cup</a>');
    expect(html).toContain('<ul class="sx-tabs">');
    expect(html.match(/class="sx-tab"/g)?.length).toBe(1 + cal.divisions.length);
    const lit = (h: string) => [...h.matchAll(/<a [^>]*aria-current="page"[^>]*>([^<]*)<\/a>/g)].map((x) => [links(x[0])[0], x[1]]);
    expect(lit(html)).toEqual([[href(cal.id), 'Overview']]);
    const division = await divisionPage(cal.id, 'u14-girls');
    expect(lit(division)).toEqual([[`${href(cal.id)}/u14-girls`, 'U14 Girls']]);
    // No live furniture: no freshness line, no follow marks.
    expect(division).not.toContain('data-fest-stamp');
    expect(html).not.toContain('<style');
  });

  it('links its series’ other years, the live edition among them, and not itself', async () => {
    const html = await editionPage('national-hockey-festival-2025');
    const row = html.slice(html.indexOf('<ul class="sx-linkrow">'), html.indexOf('</ul>', html.indexOf('<ul class="sx-linkrow">')));
    expect(links(row)).toEqual(expect.arrayContaining(['/tournaments/festival/2026', '/tournaments/festival/2024']));
    expect(links(row)).not.toContain('/tournaments/festival/2025');
  });

  it('names its sources and quotes them, with the organizer’s own name for the event', async () => {
    for (const { archiveId, path, file } of all) {
      const about = section(await editionPage(archiveId), 'about');
      for (const s of file.sources) {
        expect(links(about), path).toContain(s.url);
        expect(textOf(about), path).toContain(`“${s.quote.replace(/\s+/g, ' ')}”`);
      }
      expect(textOf(about), path).toContain(`${file.organizer}, calls it the ${file.name}${file.name.endsWith('.') ? '' : '.'}`);
      expect(textOf(about), path).toContain(file.sources.length === 1 ? 'are from this page:' : 'are from these pages:');
    }
  });

  it('ends no sentence on a state’s abbreviation with a second period', async () => {
    const doubled = new Set<string>();
    for (const { archiveId } of all) for (const m of textOf(section(await editionPage(archiveId), 'about')).matchAll(/\S+ [A-Z][A-Za-z.]*\.\.(?!\.)/g)) doubled.add(m[0]);
    expect([...doubled]).toEqual([]);
  });

  it('has metadata at its own address: the edition, the division and the year in the title', async () => {
    const m = await editionMetadataRoute(params(routeParams('sunshine-showcase-2026')));
    expect(m.alternates?.canonical).toBe(href('sunshine-showcase-2026'));
    expect(m.title).toBe('Sunshine Showcase 2026 results');
    const d = await divisionMetadataRoute(params({ ...routeParams('sunshine-showcase-2026'), division: 'u16-girls' }));
    expect(d.alternates?.canonical).toBe(`${href('sunshine-showcase-2026')}/u16-girls`);
    expect(String(d.title)).toContain('Sunshine Showcase 2026');
  });

  it('shares its title with no other page of the archive', async () => {
    const titles = new Map<string, string[]>();
    const add = (title: unknown, path: string) => titles.set(String(title), [...(titles.get(String(title)) ?? []), path]);
    for (const { path, archiveId } of all) add((await editionMetadataRoute(params(routeParams(archiveId)))).title, path);
    for (const p of divisionParams().filter((x) => all.some((e) => e.series === x.series && e.edition === x.edition)))
      add((await divisionMetadataRoute(params({ ...p }))).title, `/tournaments/${p.series}/${p.edition}/${p.division}`);
    expect([...titles].filter(([, paths]) => paths.length > 1).map(([title, paths]) => `${title}: ${paths.join(' ')}`)).toEqual([]);
  });
});

describe('a division’s page', () => {
  const sunshine = fileOf('sunshine-showcase-2026');
  const cal = fileOf('cal-cup-2026');

  it('runs in order: how it was won, the bracket, the finishes, the pools, the rosters', async () => {
    const order = ['won', 'bracket', 'teams', 'pools', 'rosters'];
    for (const { archiveId, path, file } of all) {
      for (const d of file.divisions) {
        const found = [...(await pageOfDivision(archiveId, d.slug)).matchAll(/<section aria-labelledby="([^"]+)"/g)].map((m) => m[1]!).filter((id) => order.includes(id));
        expect([...found].sort((a, b) => order.indexOf(a) - order.indexOf(b)), `${path} ${d.slug}`).toEqual(found);
      }
    }
  });

  it('prints every pool’s table as the source has it, a California team marked', async () => {
    const d = sunshine.divisions.find((x) => x.slug === 'u16-girls')!;
    const pools = section(await divisionPage(sunshine.id, d.slug), 'pools');
    const tables = pools.split('<table').slice(1);
    expect(tables).toHaveLength(d.pools.length);
    const marked = new Set(californian(sunshine, d));
    d.pools.forEach((p, i) => {
      const rows = tables[i]!.split('<tbody>')[1]!.split('<tr').slice(1);
      expect(textOf(tables[i]!)).toContain(`U16 Girls ${p.name}`);
      expect(rows).toHaveLength(p.rows.length);
      p.rows.forEach((r, n) => {
        const t = d.teams.find((x) => x.key === r.team)!;
        expect(textOf(`<tr${rows[n]}`), p.name).toContain(t.name);
        expect(rows[n]!.includes('sx-self'), t.name).toBe(marked.has(t));
      });
    });
    expect(d.teams.some((t) => t.club === 'sf-hawks')).toBe(true);
  });

  it('has a game’s day, time and field on the line under it, not beside the teams’ names', async () => {
    // A field's name can be longer than a phone's line ("Arroyo Vista Community Park Field 4"): the line under wraps.
    const d = cal.divisions.find((x) => x.slug === 'u14-girls')!;
    const html = await divisionPage(cal.id, d.slug);
    const games = [...html.matchAll(/<li class="min-w-0 border-t[^"]*">(.*?)<\/li>/g)].map((m) => m[1]!);
    const under = games.map((g) => /<span class="block text-cell text-ink-2">([^<]*)<\/span>$/.exec(g)![1]!);
    const drawn = html.match(/class="sx-tie"/g)!.length;
    expect(under).toHaveLength(d.games.length - drawn);
    const fields = new Set(d.games.flatMap((g) => (g.field ? [g.field] : [])));
    for (const [i, u] of under.entries()) {
      expect(u).toMatch(/[A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2}, \d{1,2}:\d\d [AP]M/);
      expect([...fields].some((f) => u.endsWith(escaped(f))), u).toBe(true);
      expect([...fields].some((f) => textOf(games[i]!.slice(0, -u.length - 7)).includes(f)), u).toBe(false);
    }
  });

  it('with published rosters lists each team’s players, numbered where the source numbers them', async () => {
    const d = cal.divisions.find((x) => x.slug === 'super-mens')!;
    const html = await divisionPage(cal.id, d.slug);
    expect(html).toContain('href="#rosters"');
    const rosters = html.slice(html.indexOf('<section aria-labelledby="rosters"'));
    for (const r of d.rosters!) {
      expect(rosters).toContain(`id="roster-${r.team}"`);
      expect(links(rosters)).toContain(r.url);
      // The team's own row leads to it, the champion's too.
      expect(section(html, 'teams'), r.team).toContain(`href="#roster-${r.team}"`);
      for (const p of r.players) expect(textOf(rosters)).toContain(p.name);
    }
    expect(rosters.match(/<li class="break-inside-avoid/g)?.length).toBe(d.rosters!.reduce((n, r) => n + r.players.length, 0));
  });

  it('without rosters has no roster section, and no division under U14 has one', async () => {
    for (const { archiveId, path, file } of all) {
      for (const d of file.divisions.filter((x) => !x.rosters?.length)) {
        const html = await pageOfDivision(archiveId, d.slug);
        expect(html.includes('id="rosters"') || html.includes('break-inside-avoid'), `${path} ${d.slug}`).toBe(false);
      }
    }
    const young = all.flatMap((e) => e.file.divisions.filter((d) => /\bU(?:8|10|12)\b/.test(divisionWords(d.name))));
    expect(young.length).toBeGreaterThan(10);
    expect(young.filter((d) => d.rosters?.length).map((d) => d.name)).toEqual([]);
  });

  it('with only a champion says who won and prints no empty table', async () => {
    const stanford = fileOf('stanford-6s-2026');
    for (const d of stanford.divisions) {
      const html = await divisionPage(stanford.id, d.slug);
      const champion = d.teams.find((t) => t.key === d.placements[0]!.team)!.name;
      expect(textOf(html)).toContain(`Winner ${champion} won. The source gives no scores.`);
      expect(html).not.toContain('<table');
      expect(section(html, 'games')).toBe('');
    }
  });

  it('with no place named says so', async () => {
    const d = fileOf('rcc-region-9-2025').divisions.find((x) => x.slug === 'u16-girls')!;
    expect(d.placements).toEqual([]);
    const text = textOf(await divisionPage('rcc-region-9-2025', d.slug));
    expect(text).toContain('No champion is named');
    expect(text).toContain('Pinnacle Field Hockey 2–1 Fer De Lance in the final');
  });
});

describe('a team’s name', () => {
  it('leads to its club’s one page, opened at the event, on every page of both National Club Championships', async () => {
    for (const id of ['ncc-2025', 'ncc-2026']) {
      const { file, edition } = editionOf(id);
      expect(file.divisions).toHaveLength(3);
      for (const d of file.divisions) {
        // The teams' own games name each opponent in plain text, under a row that is the team's; and a pool can have a
        // team's name for its own.
        const html = (await divisionPage(id, d.slug)).replace(/<ul class="sx-run">.*?<\/ul>|<h3[^>]*>[^<]*<\/h3>/g, '');
        for (const t of d.teams) {
          const tags = [...html.matchAll(new RegExp(`<(\\w+)([^>]*)>${escaped(t.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</`, 'g'))];
          expect(tags.length, `${id} ${t.name}`).toBeGreaterThan(1);
          for (const [, tag, attributes] of tags) {
            expect(tag, `${id} ${d.slug} ${t.name}`).toBe('a');
            const [page, anchor] = links(attributes!)[0]!.split('#') as [string, string];
            // A California team's name in the sentence of them leads to its games, on this page.
            if (page === '') {
              expect(anchor).toBe(`t-${t.key}`);
              continue;
            }
            const club = clubOfPath(page);
            expect(club, `${id} ${t.name}: ${page}`).not.toBeNull();
            expect(anchor).toBe(`ncc-${edition}`);
            expect(clubPage(club!), page).toContain(` id="${anchor}"`);
          }
        }
      }
    }
  });

  it('is a link wherever the team has a club, and plain text where it is tied to none', async () => {
    let plain = 0;
    for (const { archiveId, path, file } of all) {
      for (const d of file.divisions) {
        const html = await pageOfDivision(archiveId, d.slug);
        for (const t of d.teams) {
          const club = archivedTeamClubPage(file, d.slug, t.key);
          if (!club) plain += 1;
          const named = [...html.matchAll(new RegExp(`<a class="sx-link[^>]*href="([^"]*)"[^>]*>${escaped(t.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</a>`, 'g'))].map((m) => m[1]!);
          expect([...new Set(named)], `${path} ${d.slug} ${t.name}`).toEqual(club ? [club.href] : []);
        }
      }
    }
    expect(plain).toBeGreaterThan(0);
  });

  it('is never a link to a page or a place that is not there', async () => {
    const missing = new Set<string>();
    for (const { archiveId, file } of all) {
      const htmls = [await editionPage(archiveId), ...(file.divisions.length > 1 ? await Promise.all(file.divisions.map((d) => divisionPage(archiveId, d.slug))) : [])];
      for (const l of new Set(htmls.flatMap(links).filter(isClubPath))) {
        const [, anchor] = l.split('#');
        const club = clubOfPath(l);
        if (club === null || (anchor !== undefined && !clubPage(club).includes(` id="${anchor}"`))) missing.add(l);
      }
    }
    expect([...missing]).toEqual([]);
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
  const games = (edition: string, division: string) => `${divisionHref(fileOf(edition), { slug: division })}#t-rush-devils`;

  it('is among its editions’ California teams, with each of its clubs', async () => {
    for (const id of ['ncc-2026', 'rcc-region-11-2026']) {
      const rows = section(await editionPage(id), 'california').split(/<li class="min-w-0/).slice(1);
      const own = rows.filter((r) => links(r)[0]!.endsWith('#t-rush-devils'));
      expect(own.map((r) => links(r)[0]), id).toEqual(squad.filter(([e]) => e === id).map(([e, d]) => games(e, d)));
      for (const r of own) expect(textOf(r).replace(/\s+/g, ' '), id).toContain('Joint squad of RUSH and VCRD');
    }
  });

  it('is marked on its division’s page, its name leading to the squad’s own page', async () => {
    for (const [edition, division, name] of squad) {
      const html = await pageOfDivision(edition, division);
      const at = `${edition} ${division}`;
      const club = archivedTeamClubPage(fileOf(edition), division, 'rush-devils')!.href;
      expect(club, at).toMatch(/^\/national-clubs\/rush-devils#/);
      const row = [...html.matchAll(/<tr.*?<\/tr>/g)].map((m) => m[0]).find((r) => r.includes(`>${name}</a>`))!;
      expect(row, at).toMatch(/^<tr[^>]*sx-self/);
      expect(links(row), at).toEqual([club]);
      expect(textOf(html), at).toMatch(new RegExp(`California teams:.*${name}`));
    }
  });

  it('is on the squad’s own page, and on neither club’s (§52.2)', () => {
    for (const [edition, division] of squad) {
      const link = `href="${games(edition, division)}"`;
      expect(clubPage('rush-devils'), edition).toContain(link);
      for (const club of ['rush', 'vcrd']) expect(clubPage(club), `${club} ${edition}`).not.toContain(link);
    }
  });
});

describe('a club named beside a team', () => {
  it('leads to its one page, opened at the event, as the team’s own name does (DESIGN §74.1)', async () => {
    // Where the team's name does not say the club ("SJK"), and a joint squad's clubs: RUSH and VCRD had no team of their own
    // at RUSH Devils' events, so there the links are to the tops of their pages.
    const elsewhere = new Set<string>();
    for (const { archiveId } of all) {
      const at = `#${href(archiveId).split('/').slice(2).join('-')}`;
      for (const { club, anchor } of clubLinks(await editionPage(archiveId))) if (club === null || anchor !== at) elsewhere.add(`${href(archiveId)} to ${club}${anchor ?? ''}`);
    }
    expect([...elsewhere].sort()).toEqual(
      ['/tournaments/ncc/2026', '/tournaments/rcc-region-11/2026'].flatMap((e) => ['rush', 'vcrd'].map((club) => `${e} to ${club}`)),
    );
  });
});

describe('surfacing', () => {
  it('a club’s results are on its page, each leading to the team’s games', async () => {
    const results = links(clubPage('sf-hawks'));
    expect(results.some((l) => l.startsWith(`${href('sunshine-showcase-2026')}/u16-girls#t-`))).toBe(true);
    // A team with a published roster: its row on the edition's page has the way to it.
    const infinity = links(clubPage('infinity-sports')).filter((l) => l.startsWith('/tournaments/cal-cup/2025/'));
    expect(infinity).toContain('/tournaments/cal-cup/2025/u19-women#t-infinity');
    expect(await divisionPage('cal-cup-2025', 'u19-women')).toContain('id="roster-infinity"');
  });

  it('the club calendar links an entry to its own results or last year’s', () => {
    const events = getClubEvents();
    const sunshine2027 = events.find((e) => e.id === 'sunshine-showcase-2027');
    if (sunshine2027)
      expect(eventRow(sunshine2027).results).toEqual({
        href: href('sunshine-showcase-2026'),
        label: 'Last year’s results',
      });
    for (const e of getPastEditions().filter((x) => x.calendarId)) {
      expect(eventRow(events.find((x) => x.id === e.calendarId)!).results).toEqual({ href: editionHref(e), label: 'Results' });
    }
  });

  it('this year’s Sunshine page leads to last year’s results, and they to it', async () => {
    expect(render(await SunshinePage())).toContain(`href="${href('sunshine-showcase-2026')}"`);
    expect(SUNSHINE.base).toBe('/tournaments/sunshine-showcase/2027');
    expect(nextLink(fileOf('sunshine-showcase-2026'))).toEqual({ href: SUNSHINE.base, label: 'The next one' });
    expect(links(await editionPage('sunshine-showcase-2026'))).toContain(SUNSHINE.base);
  });

  it('the Festival, Shooting Star and an NITQ site’s pages lead to last year’s editions, through the series', async () => {
    const festival = render(await FestivalPage());
    const shootingstar = render(await ShootingStarPage());
    expect(festival).toContain('href="/tournaments/festival/2025"');
    expect(shootingstar).toContain('href="/tournaments/shootingstar/2025"');
    // A ranking-only edition: Brighton's 2025-26 qualifier, which no next.href names.
    const brighton = render(await festivalRoutes('nitq/brighton').Hub());
    expect(brighton).toContain('href="/tournaments/nitq-brighton/2026"');
    expect(textOf(brighton)).toContain('Last year’s results, every division’s');
  });

  it('a site that had no qualifier last season does not call its last one last year’s', () => {
    const words = (key: 'nitq/meadowbrook' | 'nitq/state-college') => lastResultsWords(editionOfFestivalKey(key), lastArchiveEdition(editionOfFestivalKey(key))!);
    expect(words('nitq/meadowbrook')).toBe('Last year’s results');
    expect(words('nitq/state-college')).toBe('The last results here');
  });

  it('the More sheet has no row of its own for the archive, and the sitemap and the prerender gate list the pages', async () => {
    expect(MORE_LINKS.map((l) => l.href)).not.toContain('/club-results');
    expect(MORE_LINKS).toContainEqual({ href: '/tournaments', label: 'Tournaments' });
    expect(FIXED_PAGES).not.toContain('club-results');
    expect(FIXED_PAGES).toContain('tournaments');
    const urls = new Set((await sitemap()).map((u) => new URL(u.url).pathname));
    expect([...urls].filter((u) => u.startsWith('/club-results'))).toEqual([]);
    for (const { path, file } of all) {
      expect(urls, path).toContain(path);
      for (const d of file.divisions) expect(urls.has(`${path}/${d.slug}`), `${path}/${d.slug}`).toBe(file.divisions.length > 1);
    }
  });
});

describe('a ranking-only edition (data/field-hockey/ranking-results, DESIGN §58)', () => {
  it('its page reads right with the sparser fields: California teams by the club registry, no next edition, one source in the singular', async () => {
    const html = await editionPage('ncc-2025');
    const text = textOf(html);
    // The file marks no club; the registry says which teams are California clubs'.
    expect(fileOf('ncc-2025').divisions.flatMap((d) => d.teams).filter((t) => t.club !== null || t.joint)).toEqual([]);
    expect(links(section(html, 'california')).filter((l) => l.startsWith('/tournaments/ncc/2025/')).length).toBeGreaterThan(0);
    expect(text).not.toContain('The next one');
    expect(text).toContain('The organizer, USA Field Hockey, calls it the 2025 National Club Championships.');
    expect(fileOf('ncc-2025').sources).toHaveLength(2);
    expect(text).toContain('from these pages:');
    expect(fileOf('nit-u14-2025').sources).toHaveLength(1);
    expect(textOf(await editionPage('nit-u14-2025'))).toContain('from this page:');
    expect(text).toContain('Virginia Beach, Va.');
    // Its series' other year, past-results' 2026 edition.
    expect(links(html)).toContain('/tournaments/ncc/2026');
  });

  it('a regional championship’s division prints its champion, its table and its games, with no club marks and no rosters', async () => {
    const file = fileOf('rcc-region-10-2026');
    const d = file.divisions.find((x) => x.name === 'U-14 Girls')!;
    const html = await divisionPage(file.id, d.slug);
    const text = textOf(html);
    expect(text).toContain('How Texas Pride won');
    expect(text).not.toContain('California teams');
    expect(html).not.toContain('id="rosters"');
    expect(html).not.toContain('sx-self');
    expect(html.match(/<li class="min-w-0 border-t/g)?.length).toBe(d.games.length);
    expect(d.note && text).toContain('qualified for the National Club Championship.');
  });

  it('a league with no pool tables names none on its page, prints its forfeits, and spans two years in words (§68.3)', async () => {
    const text = textOf(await editionPage('jpil-2026'));
    expect(text).toContain('Dec 20, 2025–Feb 14, 2026');
    expect(text).not.toMatch(/\bpool/i);
    expect((await editionMetadataRoute(params(routeParams('jpil-2026')))).description).not.toMatch(/pool/);
    const division = textOf(await divisionPage('jpil-2026', 'u19'));
    expect(division).toContain('How Alley Cats won');
    expect(division).toContain('Forfeit');
    // A pool game's forfeit is named too: it has no score to show it was decided.
    const pooled = fileOf('jpol-2026').divisions.find((d) => d.name === 'U-14 Combined')!;
    const forfeits = pooled.games.filter((g) => g.stage === 'pool' && g.score === null && g.winner !== null);
    expect(forfeits).toHaveLength(2);
    const pooledText = textOf(await divisionPage('jpol-2026', pooled.slug));
    expect(pooledText.match(/Forfeit/g)!.length).toBeGreaterThanOrEqual(forfeits.length);
  });

  it('a league’s season read while it is played says so, and lists its games to come', async () => {
    const e = fileOf('jpil-2027');
    const text = textOf(await editionPage(e.id));
    const games = e.divisions.flatMap((d) => d.games);
    const over = games.filter((g) => g.score !== null || g.winner !== null || /forfeit$/i.test(g.label ?? '')).length;
    const series = textOf(await seriesPageOf('jpil'));
    if (e.capturedOn <= e.end! && over < games.length) {
      expect(text).toContain('The season is under way: these are the scores posted by');
      expect(textOf(await divisionPage(e.id, 'u16'))).toContain('The season is under way: the scores posted by');
      expect(series).toContain(`Under way · ${over} of ${games.length} games played`);
      expect(textOf(index)).toContain('2027, under way');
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

  it('word a finish: a stated place first, else the pool place with the game after it', () => {
    const team = (key: string) => ({ key, name: key, club: null });
    const crossover = (a: string, b: string, score: [number, number]): PastDivision['games'][number] => ({
      number: null,
      date: '2026-05-02',
      time: '15:00',
      field: null,
      stage: 'bracket',
      label: null,
      pool: null,
      sides: [
        { team: a, label: a, seed: null },
        { team: b, label: b, seed: null },
      ],
      score,
      winner: score[0] === score[1] ? null : score[0] > score[1] ? 0 : 1,
    });
    const d: Pick<PastDivision, 'games' | 'placements' | 'pools' | 'teams'> = {
      teams: ['a', 'b', 'c', 'd', 'w', 'x', 'y'].map(team),
      games: [crossover('b', 'x', [1, 0]), crossover('y', 'c', [2, 2])],
      placements: [
        { place: 1, team: 'a' },
        { place: 3, team: 'd' },
      ],
      pools: [
        { name: 'Pool A', rows: [row('a', 3, 0, 0, 9), row('b', 1, 1, 1, 4), row('c', 1, 1, 1, 4), row('d', 0, 3, 0, 0)] },
        { name: 'Pool B', rows: [row('w', 2, 0, 0, 6), row('x', 1, 1, 0, 3), row('y', 0, 2, 0, 0)] },
      ],
    };
    const words = (key: string) => finishWords({ series: 'nitq-brighton' }, d, key);
    expect(words('a')).toBe('Champion');
    expect(words('d')).toBe('3rd place');
    expect(words('b')).toBe('tied 2nd in Pool A, won the 2nd v 2nd crossover');
    expect(words('x')).toBe('2nd in Pool B, lost the 2nd v 2nd crossover');
    expect(words('y')).toBe('3rd in Pool B, level in the 3rd v 3rd crossover');
    expect(words('w')).toBe('1st in Pool B');
    expect(words('z')).toBeNull();
  });

  it('count a record over every scored game, a level one a tie whoever won its shoot-out (DESIGN §74.5)', () => {
    const game = (a: number, b: number, winner: 0 | 1 | null, score = true) =>
      ({
        sides: [{ team: 'x' }, { team: 'y' }],
        score: score ? [a, b] : null,
        winner,
      }) as unknown as PastDivision['games'][number];
    const d = {
      // A forfeit has a winner and no score: it is in no record.
      games: [game(2, 0, 0), game(1, 1, 1), game(0, 0, null), game(0, 3, 1), game(0, 0, null, false), game(0, 0, 0, false)],
    };
    expect(teamRecord(d, 'x')).toEqual({ w: 1, l: 1, t: 2, games: 4 });
    expect(teamRecord(d, 'y')).toEqual({ w: 1, l: 1, t: 2, games: 4 });
  });
});
