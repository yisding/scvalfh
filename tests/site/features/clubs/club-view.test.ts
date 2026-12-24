/**
 * `src/site/features/clubs/club-view.ts` and the clubs routes (/clubs, /clubs/[slug]) over the committed
 * data/field-hockey/clubs.json, data/field-hockey/rosters.json and data/field-hockey/rosters-enrichment.json
 * (DATA-SOURCES §1.1j2, DESIGN §17).
 *
 * The pages make promises a test can hold them to:
 *   - privacy: only players on the tracked varsity rosters are named, by the roster's spelling, and
 *     nothing the data file keeps but never renders (a quote, a basis, a confidence) reaches a
 *     page — checked with scripts/checks/lib/copy/private-quotes.ts `affiliationLeaks`, the rule assert-copy applies
 *     to the build;
 *   - honesty: a tie that is only listed is never worded as current, and every row links the
 *     pages it rests on, each labelled by its kind and host, never by its path;
 *   - order: regions in CLUB_REGIONS order, clubs in src/store/clubs/clubs.ts' display order (DESIGN §17.5),
 *     players current first, then by last name.
 *
 * Each promise is held over every club and every tie the files hold, whatever they hold: no player, club, count
 * or date of one sweep is written here, so a new sweep or a roster refresh needs no edit. The wording rules
 * (status words, count lines) are held on objects built in the test.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import AboutPage from '../../../../app/about/page';
import ClubPage, { generateMetadata, generateStaticParams } from '../../../../app/clubs/[slug]/page';
import ClubsPage, { metadata as clubsMetadata } from '../../../../app/clubs/page';
import TeamPage from '../../../../app/teams/[slug]/page';
import TeamLevelRoster from '../../../../src/site/features/levels/TeamLevelRoster';
import { buildTeamJvRosterView } from '../../../../src/site/features/levels/level-roster-view';
import { buildClubPageView } from '../../../../src/site/features/clubs/club-view';
import { type ClubPageView } from '../../../../src/site/shared/clubs/club-page';
import { REGION_WORDS } from '../../../../src/site/shared/clubs/region-words';
import { buildClubsIndexView, countLine } from '../../../../src/site/features/clubs/clubs-index-view';
import { sourceLabel, sourceName } from '../../../../src/site/shared/clubs/source-words';
import { statusWords } from '../../../../src/site/shared/clubs/tie-words';
import {
  getAffiliatedPlayer,
  getClub,
  getClubAffiliations,
  getClubJvAffiliations,
  getClubSlugs,
  getClubs,
  getClubsFile,
} from '../../../../src/store/clubs/clubs';
import {
  CLUB_REGIONS, type ClubRegion,
  clubSiteKey,
  type Club,
  type ClubAffiliation,
  clubDisplayName,
} from '../../../../src/domain/clubs/clubs-schema';
import { getEnrichedTeamRoster, getRosters } from '../../../../src/store/players/rosters';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import { nationalPageOfSiteClub, tournamentsPlayed } from '../../../../src/store/tournaments/national-club-directory';
import { affiliationLeaks } from '../../../../scripts/checks/lib/copy/private-quotes';
import { PUBLIC_TERMS } from '../../../../scripts/checks/lib/public-terms';
import { textOf } from '../../../support/html-text';

const file = getClubsFile();
const club = (slug: string): Club => getClub(slug)!;
const views: Array<{ slug: string; view: ClubPageView }> = getClubSlugs().map((slug) => ({
  slug,
  view: buildClubPageView(slug)!,
}));

// A page is rendered once for the file: most tests below read every club's page.
const rendered = new Map<string, Promise<string>>();
function once(key: string, render: () => string | Promise<string>): Promise<string> {
  let html = rendered.get(key);
  if (!html) {
    html = Promise.resolve().then(render);
    rendered.set(key, html);
  }
  return html;
}
const renderClub = (slug: string) =>
  once(`/clubs/${slug}`, async () => renderToStaticMarkup(await ClubPage({ params: Promise.resolve({ slug }) } as never)));
const renderTeam = (slug: string) =>
  once(`/teams/${slug}`, async () => renderToStaticMarkup(await TeamPage({ params: Promise.resolve({ slug }) } as never)));
const renderIndex = () => once('/clubs', () => renderToStaticMarkup(createElement(ClubsPage)));
const renderAbout = () => once('/about', () => renderToStaticMarkup(createElement(AboutPage)));

/** Heading levels in document order. */
const headings = (html: string) => [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));

/** `<section aria-labelledby="id"…>` up to the next section (sections are not nested on these pages). */
function sectionOf(html: string, id: string): string {
  const start = html.indexOf(`<section aria-labelledby="${id}"`);
  if (start < 0) return '';
  const next = html.indexOf('<section', start + 1);
  return html.slice(start, next < 0 ? html.length : next);
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const squashWs = (t: string) => t.replace(/\s+/g, '');

describe('status words (DESIGN §17.3)', () => {
  type Source = ClubAffiliation['sources'][number];
  const source = (kind: Source['kind'], sourceDate: string | null = null): Source =>
    ({ url: `https://example.invalid/${kind}`, kind, sourceDate }) as Source;
  const anyClub = getClubs()[0];
  const words = (status: ClubAffiliation['status'], asOf: string | null, sources: Source[] = [source('ncsa')]) =>
    statusWords({ status, asOf, sources }, anyClub);

  it('words each status with each shape of date as the table says', () => {
    expect(words('current', '2026-07-08')).toBe('Current, as of Jul 8, 2026');
    expect(words('current', '2025-10')).toBe('Current, as of Oct 2025');
    expect(words('current', '2026')).toBe('Current, as of 2026');
    expect(words('current', '2025-26')).toBe('Current, 2025-26 season');
    expect(words('current', '2025-2026')).toBe('Current, 2025–2026');
    expect(words('current', null)).toBe('Current');
    expect(words('past', '2025-07-18')).toBe('Earlier, Jul 18, 2025');
    expect(words('past', '2024-25')).toBe('Earlier, 2024-25 season');
    expect(words('past', '2019-2022')).toBe('Earlier, 2019–2022');
    expect(words('past', null)).toBe('Earlier');
    expect(words('unknown', '2025')).toBe('Listed by NCSA, 2025');
    expect(words('unknown', '2024-25')).toBe('Listed by NCSA, 2024-25 season');
    expect(words('unknown', null)).toBe('Listed by NCSA; no date given');
  });

  it('names, for a listing, the source whose own date is the tie’s, else the first source', () => {
    const dated = [source('ncsa'), source('maxpreps-career', '2025-10-19')];
    expect(words('unknown', '2025-10-19', dated)).toBe('Listed by MaxPreps, Oct 19, 2025');
    // No source is dated "2025", so the first one lists it.
    expect(words('unknown', '2025', dated)).toBe('Listed by NCSA, 2025');
  });

  it('never words a listed or earlier tie as current, nor a current one as listed', () => {
    for (const a of file.affiliations) {
      const words = statusWords(a, club(a.club));
      if (a.status === 'current') expect(words, a.fullName).not.toMatch(/listed|not/i);
      else expect(words, `${a.fullName} @ ${a.club}`).not.toMatch(/^Current/);
      if (a.status === 'unknown') expect(words, a.fullName).toMatch(/^Listed by /);
      if (a.status === 'past') expect(words, a.fullName).toMatch(/^Earlier/);
    }
  });
});

describe('source labels: the kind and the host, never the path', () => {
  it('names a page by whose site it is on: this club’s, another club’s, or the bare host', () => {
    const withSite = getClubs().filter((c) => c.website !== null);
    const here = withSite[0];
    const there = withSite.find((c) => clubSiteKey(c.website!) !== clubSiteKey(here.website!))!;
    expect(there, 'two clubs of the file have a site each').toBeDefined();
    const page = { url: here.website!, kind: 'club-site' } as const;
    expect(sourceLabel(page, here)).toMatch(/^club (site|roster)$/);
    expect(sourceName(page, here)).toBe('the club’s site');
    // The same page on another club's page is named for the club whose site it is.
    expect([`${clubDisplayName(here)} site`, `${clubDisplayName(here)} roster`]).toContain(sourceLabel(page, there));
    expect(sourceName(page, there)).toBe(`${clubDisplayName(here)}’s site`);
    // A host no club record names is printed as it is, never read from its path.
    const stray = { url: 'https://old-club-site.invalid/coaches/a-coachs-name/', kind: 'club-site' } as const;
    expect(sourceLabel(stray, here)).toBe('old-club-site.invalid');
    expect(sourceName(stray, here)).toBe('old-club-site.invalid');
  });

  it('names a recruiting page by its platform and its kind', () => {
    const anyClub = getClubs()[0];
    expect(sourceLabel({ url: 'https://sportsrecruits.com/athlete/a_player', kind: 'sportsrecruits' }, anyClub)).toBe('SportsRecruits profile');
    expect(sourceLabel({ url: 'https://sportsrecruits.com/clubs/a_club/teams/1', kind: 'sportsrecruits' }, anyClub)).toBe('SportsRecruits team page');
    expect(sourceLabel({ url: 'https://www.ncsasports.org/a-player', kind: 'ncsa' }, anyClub)).toBe('NCSA profile');
    expect(sourceLabel({ url: 'https://www.maxpreps.com/ca/a-player/', kind: 'maxpreps-career' }, anyClub)).toBe('MaxPreps profile');
  });

  it('every label on every club page is a closed-set word, another club’s site, or the bare host', () => {
    const fixed = new Set([
      'SportsRecruits profile',
      'SportsRecruits team page',
      'NCSA profile',
      'Hudl profile',
      'FieldLevel profile',
      'MaxPreps profile',
      'MaxPreps roster',
      'MaxPreps page',
      'club roster',
      'club site',
      'Stick Together',
      'Gilroy Dispatch',
      'SCVAL',
      'NFHCA',
      'MAX Field Hockey',
      'Saint Francis athletics',
      ...getClubs().flatMap((c) => [`${clubDisplayName(c)} site`, `${clubDisplayName(c)} roster`]),
    ]);
    let checked = 0;
    for (const { slug, view } of views) {
      for (const row of view.groups.flatMap((g) => g.rows)) {
        for (const s of row.sources) {
          const label = s.label.replace(/ \(\d+\)$/, '');
          const host = new URL(s.url).hostname.replace(/^www\./, '');
          expect(fixed.has(label) || label === host, `${slug} / ${row.name}: ${s.label} (${s.url})`).toBe(true);
          checked += 1;
        }
      }
    }
    expect(checked).toBe([...file.affiliations, ...file.jvAffiliations].reduce((n, a) => n + new Set(a.sources.map((s) => s.url)).size, 0));
  });
});

describe('buildClubsIndexView (/clubs)', () => {
  const index = buildClubsIndexView();
  /** The regions of the clubs file, then the clubs known from the tournaments alone (DESIGN §75.3). */
  const isRegion = (id: string): id is ClubRegion => (CLUB_REGIONS as readonly string[]).includes(id);
  const regions = index.regions.flatMap((r) => (isRegion(r.id) ? [{ ...r, id: r.id }] : []));
  const more = index.regions.filter((r) => !isRegion(r.id));
  const rows = regions.flatMap((r) => r.clubs);

  it('groups the clubs by region, in CLUB_REGIONS order, each club once in display order', () => {
    const withClubs = CLUB_REGIONS.filter((id) => getClubs().some((c) => c.region === id));
    expect(index.regions.map((r) => r.id)).toEqual([...withClubs, ...more.map((r) => r.id)]);
    for (const r of regions) {
      expect(r.heading, r.id).toBe(REGION_WORDS[r.id].label);
      expect(r.meta, r.id).toBe(r.clubs.length === 1 ? '1 club' : `${r.clubs.length} clubs`);
      for (const c of r.clubs) expect(club(c.slug).region, c.slug).toBe(r.id);
    }
    expect(rows.map((r) => r.slug)).toEqual(getClubSlugs());
    expect(rows.map((r) => r.slug)).toEqual(getClubs().map((c) => c.slug));
  });

  it('never says an area holds no club when it holds one, or when it was not searched for every club', () => {
    const labels = index.regions.map((r) => r.heading);
    for (const label of index.regionsWithoutClubs) expect(labels, label).not.toContain(label);
    for (const label of index.regionsNotSearched) {
      expect(index.regionsWithoutClubs, label).not.toContain(label);
      expect(index.regionsWithoutClubsSentence ?? '', label).not.toContain(label);
    }
    expect(index.regionsWithoutClubsSentence === null).toBe(index.regionsWithoutClubs.length === 0);
    expect(index.regionsNotSearchedSentence === null).toBe(index.regionsNotSearched.length === 0);
  });

  it('counts each club’s tied players, varsity and JV, current apart from the rest, and lists their schools', () => {
    for (const r of rows) {
      const ties = [...getClubAffiliations(r.slug), ...getClubJvAffiliations(r.slug)];
      expect(r.current + r.other, r.slug).toBe(ties.length);
      expect(r.current, r.slug).toBe(ties.filter((a) => a.status === 'current').length);
      expect(r.href, r.slug).toBe(`/clubs/${r.slug}`);
      expect(r.schools, r.slug).toEqual([...new Set(ties.map((a) => getTeamBySlug(a.teamSlug)!.name))].sort((a, b) => a.localeCompare(b)));
      // A club with neither says no player was found; one with tournaments and no player says the tournaments.
      const national = nationalPageOfSiteClub(r.slug);
      expect(r.tournaments, r.slug).toBe(national ? tournamentsPlayed(national.slug) : 0);
      const said = r.tournaments === 1 ? '1 tournament' : `${r.tournaments} tournaments`;
      expect(r.countLine, r.slug).toBe(r.tournaments === 0 ? countLine(ties) : ties.length === 0 ? said : `${countLine(ties)} · ${said}`);
    }
  });

  it('has the California clubs known from the tournaments alone last, by half of the state, at their own pages', () => {
    expect(more.map((r) => [r.id, r.siteRegion, r.heading])).toEqual([['more-socal', 'socal', 'More Southern California clubs']]);
    const clubs = more.flatMap((r) => r.clubs);
    expect(clubs.map((c) => c.slug).sort()).toEqual(['hb-field-hockey', 'rush-devils', 'socal-whipits']);
    for (const c of clubs) {
      expect(c.href).toBe(`/national-clubs/${c.slug}`);
      expect(c.tournaments, c.slug).toBeGreaterThan(0);
      expect(getClubSlugs()).not.toContain(c.slug);
    }
  });

  it('countLine says "earlier" alone when nothing is merely listed, and words a lone tie', () => {
    expect(countLine([{ status: 'current' }, { status: 'current' }])).toBe('2 current players');
    expect(countLine([{ status: 'current' }, { status: 'past' }])).toBe('2 players: 1 current, 1 earlier');
    expect(countLine([{ status: 'current' }, { status: 'past' }, { status: 'unknown' }])).toBe('3 players: 1 current, 2 earlier or not known to be current');
    expect(countLine([{ status: 'past' }, { status: 'past' }])).toBe('2 players, all earlier');
    expect(countLine([{ status: 'past' }, { status: 'unknown' }])).toBe('2 players, all earlier or not known to be current');
    expect(countLine([{ status: 'unknown' }])).toBe('1 player, earlier or not known to be current');
    expect(countLine([])).toBe('No player from these rosters found');
  });

  it('answers the page’s question in its lede, counted from the files', () => {
    const ties = getClubSlugs().flatMap((slug) => [...getClubAffiliations(slug), ...getClubJvAffiliations(slug)]);
    expect(index.trackedTeams).toBe(getRosters().teams.length);
    expect(index.clubCount).toBe(getClubs().length + more.flatMap((r) => r.clubs).length);
    expect(index.clubsWithPlayers).toBe(rows.filter((r) => r.current + r.other > 0).length);
    expect(index.schoolCount).toBe(new Set(rows.flatMap((r) => r.schools)).size);
    // A player tied to two clubs is one player.
    expect(index.playerCount).toBe(new Set(ties.map((a) => `${a.teamSlug} ${a.playerId}`)).size);
    expect(index.lede).toContain(`this site’s ${getRosters().teams.length} varsity rosters`);
    if (index.clubsWithPlayers > 1) {
      expect(index.lede).toContain(
        `${index.playerCount} players from ${index.schoolCount} schools are tied to ${index.clubsWithPlayers} of these ${getClubs().length} clubs`,
      );
    }
  });
});

describe('the JV roster’s club line', () => {
  it('links a JV player’s clubs as the varsity roster does, found by name', () => {
    for (const teamSlug of new Set(file.jvAffiliations.map((a) => a.teamSlug))) {
      const view = buildTeamJvRosterView(teamSlug)!;
      const html = renderToStaticMarkup(createElement(TeamLevelRoster, { view }));
      for (const a of file.jvAffiliations.filter((x) => x.teamSlug === teamSlug)) {
        const name = getAffiliatedPlayer(a).fullName;
        const row = view.rows.find((r) => r.name === name);
        expect(row, `${teamSlug} / ${name}`).toBeDefined();
        expect(row!.clubs.flatMap((g) => g.clubs.map((c) => c.name)), `${teamSlug} / ${name}`).toContain(clubDisplayName(club(a.club)));
        expect(html, `${teamSlug} / ${name}`).toContain(`href="/clubs/${a.club}"`);
      }
    }
  });
});

describe('buildClubPageView (/clubs/[slug])', () => {
  it('is null for a slug the file does not hold', () => {
    expect(buildClubPageView('nope')).toBeNull();
  });

  it('lists current ties first, then the rest, each by last name, then school', () => {
    for (const { slug, view } of views) {
      expect(view.groups.map((g) => g.id), slug).toEqual(
        [view.groups.some((g) => g.id === 'current') ? 'current' : null, view.groups.some((g) => g.id === 'other') ? 'other' : null].filter(Boolean),
      );
      const ties = [
        ...getClubAffiliations(slug).map((a) => ({ a, key: `${a.teamSlug}-${a.playerId}` })),
        ...getClubJvAffiliations(slug).map((a) => ({ a, key: `jv-${a.teamSlug}-${a.playerId}` })),
      ];
      for (const g of view.groups) {
        expect(g.rows.every((r) => (g.id === 'current') === (r.statusKind === 'current')), `${slug} ${g.id}`).toBe(true);
        const keys = g.rows.map((r) => {
          const p = getAffiliatedPlayer(ties.find((t) => t.key === r.key)!.a);
          return { last: p.lastName ?? p.fullName, full: p.fullName, school: r.school.name, jv: r.key.startsWith('jv-') };
        });
        const sorted = [...keys].sort(
          (x, y) =>
            x.last.localeCompare(y.last) || x.full.localeCompare(y.full) || x.school.localeCompare(y.school) || Number(x.jv) - Number(y.jv),
        );
        expect(keys, `${slug} ${g.id}`).toEqual(sorted);
      }
      // "Earlier" alone when no row of the group is merely listed, as countLine words it.
      for (const g of view.groups) {
        const listed = g.rows.some((r) => r.statusKind === 'unknown');
        expect(g.heading, `${slug} ${g.id}`).toBe(g.id === 'current' ? 'Current' : listed ? 'Earlier, or not known to be current' : 'Earlier');
      }
    }
  });

  it('names exactly the club’s tied players, a varsity row of that team or a JV row marked JV, by the name the roster shows (its spelling, with any nickname)', () => {
    for (const { slug, view } of views) {
      const rows = view.groups.flatMap((g) => g.rows);
      const ties = getClubAffiliations(slug);
      const jvTies = getClubJvAffiliations(slug);
      expect(rows.map((r) => r.key).sort(), slug).toEqual(
        [...ties.map((a) => `${a.teamSlug}-${a.playerId}`), ...jvTies.map((a) => `jv-${a.teamSlug}-${a.playerId}`)].sort(),
      );
      expect(view.playerCount, slug).toBe(ties.length + jvTies.length);
      for (const a of ties) {
        const row = rows.find((r) => r.key === `${a.teamSlug}-${a.playerId}`)!;
        const merged = getEnrichedTeamRoster(a.teamSlug)!.players.find((p) => p.playerId === a.playerId)!;
        expect(merged, `${slug} / ${a.fullName}`).toBe(getAffiliatedPlayer(a));
        expect(merged.level, `${slug} / ${a.fullName}`).toBe('varsity');
        expect(row.name, slug).toBe(merged.shownName);
        expect(row.school.href, slug).toBe(`/teams/${a.teamSlug}#roster`);
        expect(row.school.name, slug).toBe(getTeamBySlug(a.teamSlug)!.name);
        expect(row.facts[0], slug).not.toBe('JV');
      }
      for (const a of jvTies) {
        const row = rows.find((r) => r.key === `jv-${a.teamSlug}-${a.playerId}`)!;
        expect(getAffiliatedPlayer(a).level, `${slug} / ${a.fullName}`).toBe('jv');
        expect(row.name, slug).toBe(getAffiliatedPlayer(a).fullName);
        expect(row.school.href, slug).toBe(`/teams/${a.teamSlug}#jv-roster`);
        expect(row.facts[0], slug).toBe('JV');
      }
    }
  });

  it('links each source of a row once, under a distinct label', () => {
    for (const { slug, view } of views) {
      for (const row of view.groups.flatMap((g) => g.rows)) {
        const urls = row.sources.map((s) => s.url);
        const labels = row.sources.map((s) => s.label);
        expect(new Set(urls).size, `${slug} / ${row.name}`).toBe(urls.length);
        expect(new Set(labels).size, `${slug} / ${row.name}`).toBe(labels.length);
        expect(row.sources.length, `${slug} / ${row.name}`).toBeGreaterThan(0);
      }
    }
  });

  it('lists each of the club’s pages once, under roster pages or under pages about the club', () => {
    for (const { slug, view } of views) {
      const c = club(slug);
      expect(view.sources.map((s) => s.label), slug).toEqual(c.sources.filter((s) => !c.rosterPages.includes(s.url)).map((s) => s.what));
      // Nothing is lost: every source is under one heading or the other, and no URL under both.
      const urls = [...view.rosterPages, ...view.sources].map((l) => l.url);
      expect(new Set(urls).size, slug).toBe(urls.length);
      for (const src of c.sources) expect(urls, `${slug} ${src.url}`).toContain(src.url);
      const names = [...view.rosterPages, ...view.sources].map((l) => l.label);
      expect(new Set(names).size, slug).toBe(names.length);
    }
  });

  it('links the page most programs were read from once, under the list, and keeps a row’s own link only when it differs', () => {
    // The shared page is the one most programs cite (two or more), and a row has a link exactly when its page is
    // another.
    for (const { slug, view } of views) {
      const c = club(slug);
      expect(view.programs.map((p) => p.name), slug).toEqual(c.programs.map((p) => p.name));
      const counts = c.programs.map((p) => c.programs.filter((q) => q.source === p.source).length);
      const most = Math.max(0, ...counts);
      if (most < 2) expect(view.programsSource, slug).toBeNull();
      else expect(c.programs.filter((p) => p.source === view.programsSource?.url), slug).toHaveLength(most);
      view.programs.forEach((p, i) => {
        const own = c.programs[i].source !== view.programsSource?.url;
        expect(p.source === null ? null : p.source.url, `${slug} / ${p.name}`).toBe(own ? c.programs[i].source : null);
      });
      if (view.programsSource) {
        const all = view.programs.every((p) => p.source === null);
        expect(view.programsSource.lead.startsWith(all ? 'Listed on ' : 'Programs without a link of their own are listed on '), slug).toBe(true);
      }
    }
  });
});

describe('the clubs routes, rendered', () => {
  it('prerenders exactly the clubs of the file, and 404s anything else at no metadata cost', async () => {
    expect(generateStaticParams()).toEqual(getClubSlugs().map((slug) => ({ slug })));
    await expect(renderClub('nope')).rejects.toThrow();
    const meta = await generateMetadata({ params: Promise.resolve({ slug: 'nope' }) } as never);
    expect(meta.title).toBe('Club not found');
  });

  it('every page has one h1, the club’s name, skips no heading level, and labels its sections', async () => {
    for (const { slug, view } of views) {
      const html = await renderClub(slug);
      expect(textOf(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)![1]).trim(), slug).toBe(view.name);
      const levels = headings(html);
      expect(levels.filter((l) => l === 1), slug).toHaveLength(1);
      expect(levels[0], slug).toBe(1);
      levels.forEach((l, i) => {
        if (i > 0) expect(l, `${slug}: h${levels[i - 1]} then h${l}`).toBeLessThanOrEqual(levels[i - 1] + 1);
      });
      for (const id of ['players', 'sources']) expect(html, `${slug} #${id}`).toContain(`<section aria-labelledby="${id}"`);
      expect(html.includes('aria-labelledby="programs"'), slug).toBe(club(slug).programs.length > 0);
      expect(html, slug).toContain('href="/clubs"');
      // How players are matched is said once, on /about: the club's last line links it.
      expect(html, slug).toContain('href="/about#clubs-matched"');
      // A breadcrumb back to /clubs, and the row of jumps of a page with the club's tournaments on it (DESIGN §75.1).
      expect(html, slug).not.toContain('<nav aria-label="Recruiting"');
      expect(html.match(/class="sx-tabs"/g) ?? [], slug).toHaveLength(nationalPageOfSiteClub(slug) ? 1 : 0);
    }
    const index = buildClubsIndexView();
    const html = await renderIndex();
    // One h2 per region with a club; the method is on /about, not a section here.
    expect(headings(html)).toEqual([1, ...index.regions.map(() => 2)]);
    expect(html).toContain('<a class="sx-tab" aria-current="page" href="/clubs">Clubs</a>');
    expect(html).toMatch(/<h1[^>]*>California clubs<\/h1>/);
    // Each region's section carries its half of the site's scope.
    for (const r of index.regions) expect(html, r.id).toContain(`<section aria-labelledby="${r.id}" data-region-scope="${r.siteRegion}"`);
    expect(html).not.toContain('how-matched');
    expect(html).toContain('href="/about#clubs-matched"');
    const about = await renderAbout();
    expect(about).toContain('<section aria-labelledby="clubs-matched"');
    if (index.regionsNotSearchedSentence !== null) expect(textOf(sectionOf(about, 'clubs-matched'))).toContain(index.regionsNotSearchedSentence);
    for (const slug of getClubSlugs()) expect(html).toContain(`href="/clubs/${slug}"`);
  });

  it('labels the two player groups only when both exist', async () => {
    for (const { slug, view } of views) {
      const players = sectionOf(await renderClub(slug), 'players');
      expect([...players.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1]), slug).toEqual(view.groups.length > 1 ? view.groups.map((g) => g.heading) : []);
    }
  });

  it('renders each player row as its view and nothing more, with sources named for the player', async () => {
    for (const { slug, view } of views) {
      if (view.groups.length === 0) continue;
      const players = sectionOf(await renderClub(slug), 'players');
      // The aria-hidden cells that finish a short last row are not rows.
      const items = [...players.matchAll(/<li\b(?![^>]*aria-hidden)[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
      const rows = view.groups.flatMap((g) => g.rows);
      expect(items, slug).toHaveLength(rows.length);
      rows.forEach((row, i) => {
        const expected = [
          row.name,
          `${row.school.name} roster`,
          // Each fact is its own element, and the sources are one line, "Sources: A, B".
          ...row.facts,
          row.status,
          'Sources:',
          ...row.sources.map((s, j) => `${j ? ', ' : ''}${row.name}: ${s.label} (opens in a new tab)`),
        ].join(' ');
        expect(squashWs(textOf(items[i])), `${slug} / ${row.name}`).toBe(squashWs(expected));
        expect(items[i], `${slug} / ${row.name}`).toContain(`href="${row.school.href}"`);
        for (const s of row.sources) {
          expect(items[i], `${slug} / ${row.name}`).toContain(`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"`);
          expect(items[i], `${slug} / ${row.name}`).toContain(`<span><span class="sr-only">${esc(row.name)}: </span>${esc(s.label)}</span>`);
        }
        // No confidence word in a row (a club team like "High Performance" is a fact, not a mark).
        expect(textOf(items[i]), `${slug} / ${row.name}`).not.toMatch(/confidence|\bmedium\b/i);
      });
    }
  });

  it('links a shared program page once, under the list, under a name of its own', async () => {
    for (const { slug, view } of views) {
      if (view.programs.length === 0) continue;
      const html = await renderClub(slug);
      const programs = sectionOf(html, 'programs');
      const items = [...programs.matchAll(/<li\b(?![^>]*aria-hidden)[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
      expect(items, slug).toHaveLength(view.programs.length);
      view.programs.forEach((p, i) => {
        expect((items[i].match(/<a /g) ?? []).length, `${slug} / ${p.name}`).toBe(p.source ? 1 : 0);
        if (p.source) expect(items[i], `${slug} / ${p.name}`).toContain(`<span><span class="sr-only">${esc(p.name)}: </span>${esc(p.source.label)}</span>`);
      });
      // Every link in the section: the rows' own, then the shared one after the list, each once.
      const links = [...programs.matchAll(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ url: m[1], name: textOf(m[2]).replace(/\s+/g, ' ').trim() }));
      const shared = view.programsSource;
      expect(links.length, slug).toBe(view.programs.filter((p) => p.source).length + (shared ? 1 : 0));
      expect(new Set(links.map((l) => l.name)).size, slug).toBe(links.length);
      if (shared) {
        const after = programs.slice(programs.lastIndexOf('</ul>'));
        expect(textOf(after).replace(/\s+/g, ' '), slug).toContain(`${shared.lead}: Teams and programs: ${shared.label} (opens in a new tab)`);
        expect(after, slug).toContain(`<a href="${esc(shared.url)}" target="_blank" rel="noopener noreferrer"`);
        // The same page under "Pages about the club" goes by its plain name, so the two read apart.
        const about = [...sectionOf(html, 'sources').matchAll(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
          .filter((m) => m[1] === esc(shared.url))
          .map((m) => textOf(m[2]).replace(/\s+/g, ' ').trim());
        for (const name of about) expect(name, slug).not.toBe(links[links.length - 1].name);
      }
    }
  });

  it('says recall is partial on every club page, listed players or not, and draws no list for a club with no tied player', async () => {
    for (const { slug, view } of views) {
      const section = sectionOf(await renderClub(slug), 'players');
      const players = textOf(section);
      if (view.groups.length === 0) {
        expect(players, slug).toContain(`No player on this site’s varsity rosters and JV lists is tied to ${view.name}.`);
        expect(players, slug).toContain('that does not mean none plays for it.');
        expect(section, slug).not.toContain('<ul');
      } else expect(players, slug).toContain(`Recall is partial: a player not listed here may still play for ${view.name}.`);
    }
  });

  it('defines each status word on /about#clubs-matched as the rows use it', async () => {
    const how = squashWs(textOf(sectionOf(await renderAbout(), 'clubs-matched')));
    expect(how).toContain(squashWs(`“Current” means a source from the ${buildClubsIndexView().currentSeasons} club season`));
    expect(how).toContain(squashWs('“Listed by” means a source names the club without saying whether the player is still with it'));
    expect(how).toContain(squashWs('such a tie is not shown as current.'));
  });

  it('names no player in any page’s metadata, and counts the club’s tied players in its description', async () => {
    const names = [...new Set([...file.affiliations, ...file.jvAffiliations].map((a) => a.fullName))];
    const texts: string[] = [JSON.stringify(clubsMetadata)];
    for (const { slug, view } of views) {
      const meta = await generateMetadata({ params: Promise.resolve({ slug }) } as never);
      expect(meta.title, slug).toBe(club(slug).name);
      expect(meta.description, slug).toMatch(/ Unofficial and incomplete\.$/);
      expect(meta.description, slug).toContain(
        view.playerCount === 0
          ? 'No player on this site’s varsity rosters and JV lists is tied to it by a public page we found.'
          : view.playerCount === 1
            ? '1 player on this site’s varsity rosters and JV lists is tied to it, with a source.'
            : `${view.playerCount} players on this site’s varsity rosters and JV lists are tied to it, each with a source.`,
      );
      texts.push(JSON.stringify(meta));
    }
    for (const text of texts) for (const name of names) expect(text, name).not.toContain(name);
  });

  it('shows no quote or basis from the data file on any clubs page or team page with a club line', async () => {
    const pages: Array<[string, string]> = [['/clubs', await renderIndex()]];
    for (const slug of getClubSlugs()) pages.push([`/clubs/${slug}`, await renderClub(slug)]);
    const teams = [...new Set(file.affiliations.map((a) => a.teamSlug))];
    expect(teams.length, 'the file ties players of some team to a club').toBeGreaterThan(0);
    for (const slug of teams) pages.push([`/teams/${slug}`, await renderTeam(slug)]);
    for (const [route, html] of pages) expect(affiliationLeaks(html, file, { publicTerms: PUBLIC_TERMS }), route).toEqual([]);
  });

  it('links /clubs from /about’s sources section', async () => {
    const para = /<p id="clubs-coverage"[^>]*>([\s\S]*?)<\/p>/.exec(await renderAbout());
    expect(para).not.toBeNull();
    expect(para![1]).toContain('href="/clubs"');
    expect(textOf(para![1])).toContain(`list ${getClubs().length} youth clubs`);
    expect(textOf(para![1])).toContain('recall is partial');
  });
});
